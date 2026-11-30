import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ClientTenantService } from "../clients/clientTenant.service";

@Injectable()
export class TenantLoginGuard implements CanActivate {
  constructor(private readonly clientTenantService: ClientTenantService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();

    if (req.tenant && req.tenant.database_name && req.tenant.is_active) {
      req.dbName = req.tenant.database_name;
      return true;
    }

    let tenantCode =
      (req.headers["x-tenant"] as string) ||
      (req.headers["X-Tenant"] as string) ||
      (req.headers["X-TENANT"] as string) ||
      (req.headers["x-tenant-id"] as string) ||
      (req.headers["x-tenant-domain"] as string) ||
      (req.headers["x-tenant-code"] as string) ||
      req.tenantIdentifier ||
      req.query?.tenant ||
      req.query?.domain ||
      req.query?.tenant_code ||
      req.body?.tenant ||
      req.body?.tenant_code ||
      req.body?.tenantCode ||
      req.body?.tenantId ||
      req.body?.domain;

    if (!tenantCode || !String(tenantCode).trim()) {
      // Database-driven discovery login mode: Email determines the tenant
      req.isDiscovery = true;
      return true;
    }

    const normalizedCode = tenantCode.trim().toLowerCase();

    const tenantResult =
      (await this.clientTenantService.getTenantConfig(normalizedCode)) ||
      (await this.clientTenantService.getTenantWithDomain(normalizedCode));

    const tenantData = tenantResult?.data || tenantResult;

    if (!tenantData || !tenantData.database_name || !tenantData.is_active) {
      throw new NotFoundException({
        success: false,
        message: "Tenant not found or inactive",
      });
    }

    req.tenant = tenantData;
    req.tenantId = tenantData.id;
    req.dbName = tenantData.database_name;

    return true;
  }
}