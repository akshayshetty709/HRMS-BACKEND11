import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { CreateTenantDto, UpdateTenantDto } from "../dto/create_tenant.dto";
import { TenantProvisioningService } from "../services/tenant_provisioning.service";

@Controller("")
export class TenantController {
  constructor(private readonly tenantService: TenantProvisioningService) {}

  // ================= PLATFORM DASHBOARD & HEALTH =================
  @Get("platform/dashboard-metrics")
  getPlatformDashboardMetrics() {
    return this.tenantService.getPlatformDashboardMetrics();
  }

  @Get("platform/system-health")
  getSystemHealth() {
    return this.tenantService.getSystemHealth();
  }

  @Get("platform/maintenance")
  getMaintenanceState() {
    return this.tenantService.getMaintenanceState();
  }

  @Post("platform/maintenance")
  setMaintenanceState(
    @Body()
    dto: {
      isActive: boolean;
      message?: string;
      startTime?: string;
      endTime?: string;
      allowedRoles?: string[];
    }
  ) {
    return this.tenantService.setMaintenanceState(dto);
  }

  @Get("platform/settings")
  getPlatformSettings() {
    return this.tenantService.getPlatformSettings();
  }

  @Post("platform/settings")
  updatePlatformSettings(@Body() settings: Record<string, any>) {
    return this.tenantService.updatePlatformSettings(settings);
  }

  // ================= TENANT MANAGEMENT =================
  @Get("")
  getAllTenants(
    @Query("page") page?: number,
    @Query("limit") limit?: number,
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("plan") plan?: string,
    @Query("dbStrategy") dbStrategy?: string
  ) {
    return this.tenantService.getAllTenants({
      page,
      limit,
      search,
      status,
      plan,
      dbStrategy,
    });
  }

  @Get("stats")
  getStats() {
    return this.tenantService.getTenantStats();
  }

  @Post("create")
  createTenant(@Body() dto: CreateTenantDto) {
    return this.tenantService.provisionTenant(dto);
  }

  @Get("domain/:domain")
  getTenantWithDomain(@Param("domain") domain: string) {
    return this.tenantService.getTenantWithDomain(domain);
  }

  // ================= TENANT SYSTEM PREFERENCES =================
  @Get(["preferences", "settings/preferences"])
  getPreferences(@Req() req: any) {
    const tenantId =
      req.user?.tenantId ||
      req.headers?.["x-tenant-id"] ||
      req.headers?.["x-tenant"] ||
      req.query?.tenant ||
      "bloomtech";
    return this.tenantService.getTenantPreferences(tenantId);
  }

  @Patch(["preferences", "settings/preferences"])
  updatePreferencesPatch(@Req() req: any, @Body() body: any) {
    const tenantId =
      req.user?.tenantId ||
      req.headers?.["x-tenant-id"] ||
      req.headers?.["x-tenant"] ||
      req.query?.tenant ||
      "bloomtech";
    return this.tenantService.updateTenantPreferences(tenantId, body);
  }

  @Post(["preferences", "settings/preferences"])
  updatePreferencesPost(@Req() req: any, @Body() body: any) {
    const tenantId =
      req.user?.tenantId ||
      req.headers?.["x-tenant-id"] ||
      req.headers?.["x-tenant"] ||
      req.query?.tenant ||
      "bloomtech";
    return this.tenantService.updateTenantPreferences(tenantId, body);
  }

  @Get(":tenantId")
  getTenant(@Param("tenantId") tenantId: string) {
    return this.tenantService.getTenant(tenantId);
  }

  @Get(":tenantId/database")
  getTenantDatabase(@Param("tenantId") tenantId: string) {
    return this.tenantService.getTenantDatabaseInfo(tenantId);
  }

  @Patch(":tenantId")
  updateTenant(
    @Param("tenantId") tenantId: string,
    @Body() dto: UpdateTenantDto
  ) {
    return this.tenantService.updateTenant(tenantId, dto);
  }

  @Patch(":tenantId/status")
  updateStatus(
    @Param("tenantId") tenantId: string,
    @Body("isActive") isActive: boolean
  ) {
    return this.tenantService.updateTenantStatus(tenantId, isActive);
  }

  @Delete(":tenantId")
  deleteTenant(@Param("tenantId") tenantId: string) {
    return this.tenantService.deleteTenant(tenantId);
  }
}
