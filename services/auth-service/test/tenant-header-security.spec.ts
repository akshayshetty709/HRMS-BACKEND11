import { ExecutionContext, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { TenantGuard as AuthTenantGuard } from '../src/common/guards/tenant.guard';
import { TenantLoginGuard } from '../src/common/guards/tenant_login.guard';
import { TenantMiddleware } from '../src/common/middlewares/tenant.middleware';

describe('Enterprise X-Tenant Header Resolution & Security Test Suite', () => {
  let mockClientTenantService: any;
  let authTenantGuard: AuthTenantGuard;
  let tenantLoginGuard: TenantLoginGuard;
  let tenantMiddleware: TenantMiddleware;

  const validTenant = {
    id: 'tenant-uuid-1234',
    tenant_code: 'csktech',
    domain: 'csktech',
    database_name: 'hrms_tenant_csktech',
    is_active: true,
  };

  const inactiveTenant = {
    id: 'tenant-uuid-inactive',
    tenant_code: 'inactivecorp',
    domain: 'inactivecorp',
    database_name: 'hrms_tenant_inactive',
    is_active: false,
  };

  beforeEach(() => {
    mockClientTenantService = {
      getTenantConfig: jest.fn(async (identifier: string) => {
        if (identifier === 'csktech' || identifier === 'tenant-uuid-1234') return { data: validTenant };
        if (identifier === 'inactivecorp' || identifier === 'tenant-uuid-inactive') return { data: inactiveTenant };
        return null;
      }),
      getTenantWithDomain: jest.fn(async (domain: string) => {
        if (domain === 'csktech') return { data: validTenant };
        if (domain === 'inactivecorp') return { data: inactiveTenant };
        return null;
      }),
    };

    authTenantGuard = new AuthTenantGuard(mockClientTenantService);
    tenantLoginGuard = new TenantLoginGuard(mockClientTenantService);
    tenantMiddleware = new TenantMiddleware(mockClientTenantService);
  });

  function createMockExecutionContext(req: any): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({}),
        getNext: () => ({}),
      }),
    } as unknown as ExecutionContext;
  }

  describe('1. X-Tenant Header Resolution in Middleware', () => {
    it('should resolve tenant and attach req.tenant, req.tenantId, req.dbName for valid X-Tenant header', async () => {
      const req: any = {
        headers: { 'x-tenant': 'csktech' },
      };
      const next = jest.fn();

      await tenantMiddleware.use(req, {} as any, next);

      expect(next).toHaveBeenCalled();
      expect(req.tenant).toEqual(validTenant);
      expect(req.tenantId).toBe('tenant-uuid-1234');
      expect(req.dbName).toBe('hrms_tenant_csktech');
    });

    it('should handle case-insensitive X-Tenant header (e.g. X-Tenant, X-TENANT)', async () => {
      const req: any = {
        headers: { 'X-Tenant': 'CSKTECH' },
      };
      const next = jest.fn();

      await tenantMiddleware.use(req, {} as any, next);

      expect(next).toHaveBeenCalled();
      expect(req.tenant).toEqual(validTenant);
      expect(req.tenantId).toBe('tenant-uuid-1234');
    });
  });

  describe('2. TenantLoginGuard Validation', () => {
    it('should throw 400 Bad Request when X-Tenant header is missing', async () => {
      const req: any = {
        headers: {},
      };
      const context = createMockExecutionContext(req);

      await expect(tenantLoginGuard.canActivate(context)).rejects.toThrow(BadRequestException);
    });

    it('should throw 404 Not Found when X-Tenant does not exist', async () => {
      const req: any = {
        headers: { 'x-tenant': 'non_existent_tenant' },
      };
      const context = createMockExecutionContext(req);

      await expect(tenantLoginGuard.canActivate(context)).rejects.toThrow(NotFoundException);
    });

    it('should reject inactive tenant', async () => {
      const req: any = {
        headers: { 'x-tenant': 'inactivecorp' },
      };
      const context = createMockExecutionContext(req);

      await expect(tenantLoginGuard.canActivate(context)).rejects.toThrow(NotFoundException);
    });

    it('should allow valid active tenant and attach dbName to req', async () => {
      const req: any = {
        headers: { 'x-tenant': 'csktech' },
      };
      const context = createMockExecutionContext(req);

      const result = await tenantLoginGuard.canActivate(context);
      expect(result).toBe(true);
      expect(req.dbName).toBe('hrms_tenant_csktech');
    });
  });

  describe('3. JWT + Tenant Cross-Tenant Security Validation (TenantGuard)', () => {
    it('should allow request when JWT tenantId matches header X-Tenant', async () => {
      const req: any = {
        headers: { 'x-tenant': 'csktech' },
        user: { id: 'user-1', tenantId: 'tenant-uuid-1234', role: 'EMPLOYEE' },
      };
      const context = createMockExecutionContext(req);

      const result = await authTenantGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should throw 403 Forbidden when JWT tenantId belongs to tenant A but X-Tenant is tenant B', async () => {
      const req: any = {
        headers: { 'x-tenant': 'other_company' },
        user: { id: 'user-1', tenantId: 'tenant-uuid-1234', role: 'EMPLOYEE' },
      };
      const context = createMockExecutionContext(req);

      await expect(authTenantGuard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('should allow SUPER_ADMIN to bypass single tenant assertion', async () => {
      const req: any = {
        headers: { 'x-tenant': 'csktech' },
        user: { id: 'admin-1', role: 'SUPER_ADMIN' },
      };
      const context = createMockExecutionContext(req);

      const result = await authTenantGuard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  describe('4. Database Isolation Security', () => {
    it('should never allow direct arbitrary database injection via X-Tenant', async () => {
      const req: any = {
        headers: { 'x-tenant': 'raw_postgres_system_db' },
      };
      const context = createMockExecutionContext(req);

      await expect(tenantLoginGuard.canActivate(context)).rejects.toThrow(NotFoundException);
    });
  });
});
