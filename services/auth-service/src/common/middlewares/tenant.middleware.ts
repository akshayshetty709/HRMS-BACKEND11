import { Injectable, NestMiddleware, Logger, BadRequestException, NotFoundException } from "@nestjs/common";
import { NextFunction, Request, Response } from "express";
import { ClientTenantService } from "../clients/clientTenant.service";

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantMiddleware.name);

  constructor(private readonly clientTenantService: ClientTenantService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    try {
      // 1. Extract X-Tenant header case-insensitively
      const rawTenant =
        (req.headers["x-tenant"] as string) ||
        (req.headers["X-Tenant"] as string) ||
        (req.headers["X-TENANT"] as string) ||
        (req.headers["x-tenant-id"] as string) ||
        (req.headers["x-tenant-domain"] as string);

      if (!rawTenant) {
        return next();
      }

      const tenantCode = rawTenant.trim().toLowerCase();
      req["tenantIdentifier"] = tenantCode;

      // 2. Resolve tenant context from platform registry / cache
      const tenantResult =
        (await this.clientTenantService.getTenantConfig(tenantCode)) ||
        (await this.clientTenantService.getTenantWithDomain(tenantCode));

      const tenantData = tenantResult?.data || tenantResult;

      if (tenantData && tenantData.database_name) {
        req["tenant"] = tenantData;
        req["tenantId"] = tenantData.id;
        req["dbName"] = tenantData.database_name;
        this.logger.log(`Tenant Header: ${tenantCode} | Resolved Tenant ID: ${tenantData.id}`);
      }

      next();
    } catch (error: any) {
      next(error);
    }
  }
}