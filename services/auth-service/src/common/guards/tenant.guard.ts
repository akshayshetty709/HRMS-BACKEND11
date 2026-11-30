import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ClientTenantService } from "../clients/clientTenant.service";

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly clientTenant: ClientTenantService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const user = req.user;

    if (!user) {
      throw new UnauthorizedException({
        success: false,
        message: "User not authenticated",
      });
    }

    const tenantId = user.tenantId || user.tenant_id;
    const rawRequestedTenant =
      (req.headers["x-tenant"] as string) ||
      (req.headers["X-Tenant"] as string) ||
      (req.headers["X-TENANT"] as string) ||
      (req.headers["x-tenant-id"] as string) ||
      (req.headers["x-tenant-db"] as string) ||
      req.tenantIdentifier;

    const lookupTarget = tenantId || rawRequestedTenant;

    if (!lookupTarget) {
      throw new UnauthorizedException({
        success: false,
        message: "Tenant context missing from token and request",
      });
    }

    const tenantResponse =
      (await this.clientTenant.getTenantConfig(lookupTarget)) ||
      (await this.clientTenant.getTenantWithDomain(lookupTarget));
    const tenantData = tenantResponse?.data || tenantResponse;

    if (!tenantData || !tenantData.database_name || !tenantData.is_active) {
      throw new UnauthorizedException({
        success: false,
        message: "Tenant not found or inactive",
      });
    }

    if (rawRequestedTenant && user.role !== "SUPER_ADMIN" && user.role !== "TENANT_OWNER") {
      const requestedTenant = rawRequestedTenant.trim().toLowerCase();
      const matchesCode =
        tenantData.tenant_code &&
        tenantData.tenant_code.toLowerCase() === requestedTenant;
      const matchesDomain =
        tenantData.domain &&
        tenantData.domain.toLowerCase() === requestedTenant;
      const matchesId = tenantData.id?.toLowerCase() === requestedTenant;

      if (!matchesCode && !matchesDomain && !matchesId) {
        // Resolve requested tenant to verify if it belongs to the same tenant ID
        const resolvedReqTenant =
          (await this.clientTenant.getTenantConfig(requestedTenant)) ||
          (await this.clientTenant.getTenantWithDomain(requestedTenant));
        const resolvedData = resolvedReqTenant?.data || resolvedReqTenant;

        if (!resolvedData || resolvedData.id !== tenantData.id) {
          throw new ForbiddenException({
            success: false,
            message: "Tenant context does not match authenticated user",
          });
        }
      }
    }

    req.tenant = tenantData;
    req.tenantId = tenantData.id;
    req.dbName = tenantData.database_name;

    return true;
  }
}
