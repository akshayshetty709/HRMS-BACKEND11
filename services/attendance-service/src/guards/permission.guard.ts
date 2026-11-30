import { CanActivate, ExecutionContext, Injectable, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { InjectRedis } from "@nestjs-modules/ioredis";
import Redis from "ioredis";
import { ConnectionManagerService } from "src/config/db_connection_manager.service";

@Injectable()
export class PermissionGuard implements CanActivate {
    constructor(
        private reflector: Reflector,
        private connectionManager: ConnectionManagerService,
        @InjectRedis() private readonly redis: Redis
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredPermissions = this.reflector.get<string[]>('permissions', context.getHandler());
        if (!requiredPermissions || requiredPermissions.length === 0) return true;

        const request = context.switchToHttp().getRequest();
        const user = request.user;
        const dbName = request.dbName || (request.tenant?.database_name);

        if (!user) {
            throw new UnauthorizedException('User not authenticated');
        }

        if (
            user.role === 'SUPER_ADMIN' ||
            user.role === 'TENANT_SUPER_ADMIN' ||
            user.role === 'PLATFORM_SUPER_ADMIN' ||
            user.role === 'TENANT_OWNER' ||
            (Array.isArray(user.roles) && user.roles.some((r: string) => ['SUPER_ADMIN', 'TENANT_OWNER'].includes(r)))
        ) {
            return true;
        }

        if (!dbName) {
            throw new UnauthorizedException('Database context not resolved');
        }

        const userId = user.sub;
        const cacheKey = `authz:${dbName}:${userId}`;

        let authData: { permissions: string[]; roles: string[]; scopes: any[] } | null = null;

        try {
            const cached = await this.redis.get(cacheKey);
            if (cached) {
                authData = JSON.parse(cached);
            }
        } catch (err) {
            console.error('Redis read error:', err);
        }

        if (!authData) {
            try {
                const connection = await this.connectionManager.getConnection(dbName);
                
                const rolesResult = await connection.query(`
                    SELECT DISTINCT r.code 
                    FROM tenant_roles r
                    LEFT JOIN tenant_user_roles ur ON ur.role_id::text = r.id::text
                    LEFT JOIN tenant_users u ON u.role_id::text = r.id::text
                    WHERE ur.user_id::text = $1::text OR u.id::text = $1::text OR u.user_id::text = $1::text
                `, [userId]);
                const roles = rolesResult.map((r: any) => r.code);

                const permsResult = await connection.query(`
                    SELECT p.code
                    FROM tenant_user_roles ur
                    JOIN tenant_role_permissions rp ON ur.role_id::text = rp.role_id::text
                    JOIN tenant_permissions p ON rp.permission_id::text = p.id::text
                    WHERE ur.user_id::text = $1::text
                    UNION
                    SELECT p.code
                    FROM tenant_users u
                    JOIN tenant_role_permissions rp ON u.role_id::text = rp.role_id::text
                    JOIN tenant_permissions p ON rp.permission_id::text = p.id::text
                    WHERE u.id::text = $1::text OR u.user_id::text = $1::text
                    UNION
                    SELECT p.code
                    FROM tenant_user_permissions up
                    JOIN tenant_permissions p ON up.permission_id::text = p.id::text
                    JOIN tenant_users u ON up.user_id::text = u.id::text OR up.user_id::text = u.user_id::text
                    WHERE u.id::text = $1::text OR u.user_id::text = $1::text
                `, [userId]);
                const permissions = permsResult.map((p: any) => p.code).filter(Boolean);

                const scopesResult = await connection.query(`
                    SELECT s.permission_code as "permissionCode", s.scope_type as "scopeType", 
                           s.department_id as "departmentId", s.team_id as "teamId", s.location_id as "locationId"
                    FROM tenant_role_scopes s
                    LEFT JOIN tenant_user_roles ur ON ur.role_id::text = s.role_id::text
                    LEFT JOIN tenant_users u ON u.role_id::text = s.role_id::text
                    WHERE ur.user_id::text = $1::text OR u.id::text = $1::text OR u.user_id::text = $1::text
                `, [userId]);

                authData = { permissions, roles, scopes: scopesResult };

                await this.redis.set(cacheKey, JSON.stringify(authData), 'EX', 3600);
            } catch (err) {
                console.error('Database query error:', err);
                if (user.permissions && Array.isArray(user.permissions)) {
                    authData = { permissions: user.permissions, roles: [user.role || 'EMPLOYEE'], scopes: [] };
                } else {
                    throw new ForbiddenException('Failed to resolve permissions');
                }
            }
        }

        const hasPermission = requiredPermissions.every(p => authData!.permissions.includes(p));
        if (!hasPermission) {
            throw new ForbiddenException('Access denied. Insufficient permissions.');
        }

        for (const reqPerm of requiredPermissions) {
            const scopeRule = (authData.scopes || []).find(s => s.permissionCode === reqPerm);
            if (scopeRule) {
                const scopeType = scopeRule.scopeType;

                if (scopeType === 'GLOBAL' || scopeType === 'TENANT') {
                    continue;
                }

                if (scopeType === 'SELF') {
                    const targetEmployeeId = request.params?.employeeId || request.params?.id || request.query?.employeeId || request.body?.employeeId;
                    const selfIds = [user.sub, user.userId, user.id, user.employeeId, user.employee_id].filter(Boolean);
                    if (targetEmployeeId && !selfIds.includes(targetEmployeeId)) {
                        throw new ForbiddenException('Access denied: Action restricted to own records (SELF scope).');
                    }
                }

                if (scopeType === 'DEPARTMENT') {
                    const userDept = user.department;
                    const targetEmployeeId = request.params?.employeeId || request.params?.id || request.query?.employeeId || request.body?.employeeId;
                    const selfIds = [user.sub, user.userId, user.id, user.employeeId, user.employee_id].filter(Boolean);
                    if (targetEmployeeId && !selfIds.includes(targetEmployeeId)) {
                        const connection = await this.connectionManager.getConnection(dbName);
                        const employee = await connection.query(`SELECT department FROM tenant_users WHERE id = $1 OR user_id = $1`, [targetEmployeeId]);
                        if (employee.length > 0 && employee[0].department !== userDept) {
                            throw new ForbiddenException('Access denied: Action restricted to department records (DEPARTMENT scope).');
                        }
                    }
                }
            }
        }

        return true;
    }
}