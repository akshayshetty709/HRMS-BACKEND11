import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  UnauthorizedException,
  Logger,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RedisService } from "../redis/redis.service";
import { ConnectionManagerService } from "../../config/db_connection_manager.service";

export enum Scope {
  TENANT = "TENANT",
  LOCATION = "LOCATION",
  DEPARTMENT = "DEPARTMENT",
  TEAM = "TEAM",
  ASSIGNED = "ASSIGNED",
  SELF = "SELF",
}

export const SCOPE_HIERARCHY: Record<string, number> = {
  TENANT: 6,
  GLOBAL: 6,
  LOCATION: 5,
  DEPARTMENT: 4,
  TEAM: 3,
  ASSIGNED: 2,
  SELF: 1,
};

@Injectable()
export class PermissionGuard implements CanActivate {
  private readonly logger = new Logger(PermissionGuard.name);

  constructor(
    private reflector: Reflector,
    private connectionManager: ConnectionManagerService,
    private redisService: RedisService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      "permissions",
      [context.getHandler(), context.getClass()]
    );

    if (!requiredPermissions || requiredPermissions.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const dbName =
      request.dbName ||
      request.tenant?.database_name ||
      request.headers["x-tenant-db"] ||
      (request.headers["x-tenant"] as string);

    if (!user) {
      throw new UnauthorizedException("User not authenticated");
    }

    if (!dbName) {
      throw new UnauthorizedException("Database context not resolved");
    }

    // Super administrators and tenant owners bypass all individual permission and scope checks (100% unrestricted)
    const userRoles = Array.isArray(user.roles) ? user.roles : [user.role || "EMPLOYEE"];
    const isOwner =
      userRoles.some((r: any) => {
        const code = typeof r === "string" ? r : r?.code || r?.name || "";
        const norm = code.trim().toLowerCase().replace(/[\s_-]+/g, "");
        return (
          norm === "tenantowner" ||
          norm === "superadmin" ||
          norm === "platformsuperadmin" ||
          norm === "tenantsuperadmin"
        );
      }) || user.isOwner === true;

    if (isOwner) {
      return true;
    }

    const userId = user.sub || user.userId || user.id;
    const cacheKey = `authz:${dbName}:${userId}`;

    let authData: {
      permissions: string[];
      roles: string[];
      permissionScopes: Record<string, string>;
      overrides: Array<{ code: string; effect: string; scope?: string }>;
    } | null = null;

    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached && cached.permissions) {
        authData = cached;
      }
    } catch (err: any) {
      this.logger.warn(`Redis read error in PermissionGuard: ${err.message}`);
    }

    if (!authData) {
      try {
        const connection = await this.connectionManager.getConnection(dbName);

        // 1. Roles
        const rolesResult = await connection.query(
          `
            SELECT DISTINCT r.code 
            FROM tenant_roles r
            LEFT JOIN tenant_user_roles ur ON ur.role_id::text = r.id::text
            LEFT JOIN tenant_users u ON u.role_id::text = r.id::text
            WHERE ur.user_id::text = $1::text OR u.id::text = $1::text OR u.user_id::text = $1::text
        `,
          [userId]
        );
        const roles = rolesResult.map((r: any) => r.code);

        // 2. User Permission Overrides (Explicit ALLOW / DENY)
        const overridesResult = await connection.query(
          `
            SELECT p.code, up.effect, up.scope
            FROM tenant_user_permissions up
            JOIN tenant_permissions p ON up.permission_id::text = p.id::text
            JOIN tenant_users u ON up.user_id::text = u.id::text
            WHERE u.id::text = $1::text OR u.user_id::text = $1::text
        `,
          [userId]
        ).catch(() => []);

        // 3. Role Permissions with Scope
        const rolePermsResult = await connection.query(
          `
            SELECT p.code, COALESCE(rp.scope, 'TENANT') as scope
            FROM tenant_user_roles ur
            JOIN tenant_role_permissions rp ON ur.role_id::text = rp.role_id::text
            JOIN tenant_permissions p ON rp.permission_id::text = p.id::text
            WHERE ur.user_id::text = $1::text
            UNION
            SELECT p.code, COALESCE(rp.scope, 'TENANT') as scope
            FROM tenant_users u
            JOIN tenant_role_permissions rp ON u.role_id::text = rp.role_id::text
            JOIN tenant_permissions p ON rp.permission_id::text = p.id::text
            WHERE u.id::text = $1::text OR u.user_id::text = $1::text
        `,
          [userId]
        ).catch(() => []);

        // 4. Role scopes fallback (from tenant_role_scopes table if present)
        const legacyScopesResult = await connection.query(
          `
            SELECT s.permission_code as "permissionCode", s.scope_type as "scopeType"
            FROM tenant_role_scopes s
            LEFT JOIN tenant_user_roles ur ON ur.role_id::text = s.role_id::text
            LEFT JOIN tenant_users u ON u.role_id::text = s.role_id::text
            WHERE ur.user_id::text = $1::text OR u.id::text = $1::text OR u.user_id::text = $1::text
        `,
          [userId]
        ).catch(() => []);

        // DETERMINISTIC EVALUATION:
        // Build map: code -> widest scope
        const permissionScopeMap: Record<string, string> = {};

        for (const rp of rolePermsResult) {
          const currentScope = permissionScopeMap[rp.code];
          const newScope = rp.scope || "TENANT";
          if (!currentScope || (SCOPE_HIERARCHY[newScope] || 0) > (SCOPE_HIERARCHY[currentScope] || 0)) {
            permissionScopeMap[rp.code] = newScope;
          }
        }

        for (const ls of legacyScopesResult) {
          if (ls.permissionCode) {
            const currentScope = permissionScopeMap[ls.permissionCode];
            const newScope = ls.scopeType || "TENANT";
            if (!currentScope || (SCOPE_HIERARCHY[newScope] || 0) > (SCOPE_HIERARCHY[currentScope] || 0)) {
              permissionScopeMap[ls.permissionCode] = newScope;
            }
          }
        }

        // Apply User Overrides:
        for (const ov of overridesResult) {
          if (ov.effect === "DENY") {
            delete permissionScopeMap[ov.code]; // Deny removes permission entirely
          } else if (ov.effect === "ALLOW") {
            permissionScopeMap[ov.code] = ov.scope || "TENANT";
          }
        }

        const effectivePermissions = Object.keys(permissionScopeMap);

        authData = {
          permissions: effectivePermissions,
          roles,
          permissionScopes: permissionScopeMap,
          overrides: overridesResult,
        };

        await this.redisService.set(cacheKey, authData, 3600);
      } catch (err: any) {
        this.logger.error(`Permission resolution failed for user ${userId}: ${err.message}`);
        // Fallback to JWT permissions if available
        if (user.permissions && Array.isArray(user.permissions)) {
          const fallbackMap: Record<string, string> = {};
          user.permissions.forEach((p: string) => { fallbackMap[p] = "TENANT"; });
          authData = {
            permissions: user.permissions,
            roles: user.roles || [user.role],
            permissionScopes: fallbackMap,
            overrides: [],
          };
        } else {
          throw new ForbiddenException("Failed to resolve user permissions");
        }
      }
    }

    // Attach resolved authorization context to request object
    request.user.effectivePermissions = authData.permissions;
    request.user.permissionScopes = authData.permissionScopes;

    // Check if user has all required permissions
    const missingPermissions = requiredPermissions.filter(
      (p) => !authData!.permissions.includes(p)
    );

    if (missingPermissions.length > 0) {
      throw new ForbiddenException(
        `Access denied: Missing required permission(s): ${missingPermissions.join(", ")}`
      );
    }

    // Evaluate scope enforcement for required permissions
    for (const reqPerm of requiredPermissions) {
      const scopeType = authData.permissionScopes[reqPerm] || "TENANT";

      if (scopeType === "TENANT" || scopeType === "GLOBAL") {
        continue;
      }

      const targetEmployeeId =
        request.params?.employeeId ||
        request.params?.id ||
        request.query?.employeeId ||
        request.body?.employeeId;

      if (scopeType === "SELF") {
        if (
          targetEmployeeId &&
          targetEmployeeId !== user.userId &&
          targetEmployeeId !== user.sub &&
          targetEmployeeId !== user.id
        ) {
          throw new ForbiddenException(
            `Access denied: Action for '${reqPerm}' restricted to own records (SELF scope)`
          );
        }
      }

      if (scopeType === "DEPARTMENT") {
        const userDept = user.department;
        if (
          targetEmployeeId &&
          targetEmployeeId !== user.userId &&
          targetEmployeeId !== user.sub &&
          targetEmployeeId !== user.id
        ) {
          const connection = await this.connectionManager.getConnection(dbName);
          const employee = await connection.query(
            `SELECT department FROM tenant_users WHERE id::text = $1::text OR user_id::text = $1::text`,
            [targetEmployeeId]
          );
          if (employee.length > 0 && employee[0].department !== userDept) {
            throw new ForbiddenException(
              `Access denied: Action for '${reqPerm}' restricted to department records (DEPARTMENT scope)`
            );
          }
        }
      }
    }

    return true;
  }
}