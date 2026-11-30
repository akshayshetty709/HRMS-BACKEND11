import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { TenantDashboardService } from "../services/tenant/tenant-dashboard.service";
import { JwtAuthGuard } from "../../../common/guards/jwt_auth.guard";
import { TenantGuard } from "../../../common/guards/tenant.guard";
import { PermissionGuard } from "../../../common/guards/permission.guard";
import { Permissions } from "../../../utils/permission.decorator";

@Controller("tenant/dashboard")
export class TenantDashboardController {
  constructor(private readonly dashboardService: TenantDashboardService) {}

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("general")
  async getGeneralDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const query = req.query || {};
    return this.dashboardService.getGeneralDashboard(req.user.sub, dbName, query, req.user?.role);
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("resolver")
  async resolveDashboards(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.dashboardService.resolveDashboardDetails(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Permissions("dashboard.employee.read")
  @Get("employee")
  async getEmployeeDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.dashboardService.getEmployeeDashboard(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permissions("dashboard.hr.read")
  @Get("hr")
  async getHRDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.dashboardService.getHRDashboard(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permissions("dashboard.manager.read")
  @Get("manager")
  async getManagerDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.dashboardService.getManagerDashboard(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permissions("dashboard.payroll.read")
  @Get("payroll")
  async getPayrollDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const hasSalaryPermission =
      req.user.role === "TENANT_OWNER" ||
      req.user.role === "SUPER_ADMIN" ||
      (await this.checkUserHasPermission(
        req.user.sub,
        ["salary.read", "payroll.read"],
        dbName
      ));
    return this.dashboardService.getPayrollDashboard(
      req.user.sub,
      dbName,
      hasSalaryPermission
    );
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permissions("dashboard.recruitment.read")
  @Get("recruitment")
  async getRecruitmentDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.dashboardService.getRecruitmentDashboard(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permissions("dashboard.organization.read")
  @Get("organization")
  async getOrganizationDashboardData(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.dashboardService.getOrganizationDashboard(req.user.sub, dbName);
  }

  private async checkUserHasPermission(
    userId: string,
    permissionCodes: string[],
    dbName: string
  ): Promise<boolean> {
    try {
      const connection = await this.dashboardService.connectionManager.getConnection(
        dbName
      );
      const permsResult = await connection.query(
        `
          SELECT p.code FROM tenant_user_roles ur
          JOIN tenant_role_permissions rp ON ur.role_id = rp.role_id
          JOIN tenant_permissions p ON rp.permission_id = p.id
          WHERE ur.user_id::text = $1::text
          UNION
          SELECT p.code FROM tenant_users u
          JOIN tenant_role_permissions rp ON u.role_id = rp.role_id
          JOIN tenant_permissions p ON rp.permission_id = p.id
          WHERE u.id::text = $1::text
          UNION
          SELECT p.code FROM tenant_user_permissions up
          JOIN tenant_permissions p ON up.permission_id = p.id
          JOIN tenant_users u ON up.user_id = u.id
          WHERE u.id::text = $1::text OR u.user_id::text = $1::text
      `,
        [userId]
      );
      const codes = permsResult.map((p: any) => p.code);
      return permissionCodes.some((c) => codes.includes(c));
    } catch (err) {
      return false;
    }
  }
}
