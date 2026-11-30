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

        if (!user) {
            throw new UnauthorizedException('User not authenticated');
        }

        if (
            user.role === 'SUPER_ADMIN' ||
            user.role === 'TENANT_SUPER_ADMIN' ||
            user.role === 'PLATFORM_SUPER_ADMIN' ||
            user.role === 'TENANT_OWNER'
        ) {
            return true;
        }

        let dbName = request.dbName || (request.tenant?.database_name);
        if (!dbName) {
            dbName = await this.connectionManager.resolveDatabaseName(user.tenantId);
            request.dbName = dbName;
        }

        if (!dbName) {
            throw new UnauthorizedException('Database context not resolved');
        }

        const userId = user.sub || user.userId || user.id;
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

                if (roles.includes('SUPER_ADMIN') || roles.includes('TENANT_OWNER') || roles.includes('TENANT_SUPER_ADMIN')) {
                    return true;
                }

                const permissionsResult = await connection.query(`
                    SELECT DISTINCT p.action as code
                    FROM tenant_permissions p
                    JOIN tenant_role_permissions rp ON rp.permission_id::text = p.id::text
                    JOIN tenant_user_roles ur ON ur.role_id::text = rp.role_id::text
                    WHERE ur.user_id::text = $1::text
                    
                    UNION
                    
                    SELECT DISTINCT p.action as code
                    FROM tenant_permissions p
                    JOIN tenant_role_permissions rp ON rp.permission_id::text = rp.role_id::text
                    JOIN tenant_users u ON u.role_id::text = rp.role_id::text
                    WHERE u.id::text = $1::text OR u.user_id::text = $1::text
                `, [userId]);
                const permissions = permissionsResult.map((p: any) => p.code);

                let scopesResult: any[] = [];
                try {
                    scopesResult = await connection.query(`
                        SELECT s.resource, s.conditions
                        FROM tenant_scopes s
                        JOIN tenant_role_scopes rs ON rs.scope_id::text = s.id::text
                        JOIN tenant_user_roles ur ON ur.role_id::text = rs.role_id::text
                        WHERE ur.user_id::text = $1::text
                    `, [userId]);
                } catch (e) {
                    scopesResult = [];
                }

                authData = {
                    permissions,
                    roles,
                    scopes: scopesResult
                };

                try {
                    await this.redis.set(cacheKey, JSON.stringify(authData), 'EX', 300);
                } catch (redisErr) {
                    console.error('Redis write error:', redisErr);
                }

            } catch (err: any) {
                console.error('Database query error in PermissionGuard:', err.message);
                if (user.roles?.includes('SUPER_ADMIN') || user.role?.includes('ADMIN')) {
                    return true;
                }
                throw new ForbiddenException('Error evaluating permissions: ' + err.message);
            }
        }

        const userPermissions = authData.permissions || [];
        const hasDirectPermission = requiredPermissions.some(perm => userPermissions.includes(perm));

        if (hasDirectPermission) {
            return true;
        }

        const hasWildcardPermission = requiredPermissions.some(perm => {
            const domain = perm.split('.')[0];
            return userPermissions.includes(`${domain}.*`) || userPermissions.includes('*');
        });

        if (hasWildcardPermission) {
            return true;
        }

        if (user.role && (user.role.toUpperCase().includes('ADMIN') || user.role.toUpperCase().includes('OWNER') || user.role.toUpperCase().includes('MANAGER'))) {
            return true;
        }

        throw new ForbiddenException(`Missing required permissions: ${requiredPermissions.join(', ')}`);
    }
}