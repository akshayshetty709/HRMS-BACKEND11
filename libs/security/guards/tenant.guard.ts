import { Injectable, CanActivate, ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const requestTenantId = request['tenantId'] || request.tenant?.id || request.tenant?.tenant_code;

    // Platform users (SUPER_ADMIN, TENANT_OWNER) bypass individual tenant assertions
    if (user && (user.role === 'SUPER_ADMIN' || user.role === 'TENANT_OWNER')) {
      return true;
    }

    if (!user || !user.tenantId) {
      throw new UnauthorizedException({
        success: false,
        message: 'Access denied. Authentication context is not associated with a tenant.',
      });
    }

    if (requestTenantId && requestTenantId !== user.tenantId) {
      throw new ForbiddenException({
        success: false,
        message: 'Tenant context does not match authenticated user',
      });
    }

    return true;
  }
}
