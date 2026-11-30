import { Controller, Get, Headers, Query, Req, UseGuards } from "@nestjs/common";
import { PayrollDashboardService } from "../services/payroll_dashboard.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('dashboard')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollDashboardController {
    constructor(private readonly dashboardService: PayrollDashboardService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return req.dbName || req.tenant?.database_name || req.user?.tenantId || headerTenant || headerTenantId || 'hrms_pg_db';
    }

    @Get('')
    @Permission('payroll.read')
    async getDashboardStats(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.dashboardService.getDashboardMetrics(dbName, query || {});
    }
}
