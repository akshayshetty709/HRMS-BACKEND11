import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { PayrollConfigService } from "../services/payroll_config.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('config')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollConfigController {
    constructor(private readonly configService: PayrollConfigService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return req.dbName || req.tenant?.database_name || req.user?.tenantId || headerTenant || headerTenantId || 'hrms_pg_db';
    }

    @Get('allowances')
    @Permission('payroll_config.read')
    async getAllowances(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.getAllowances(dbName, query);
    }

    @Get('deductions')
    @Permission('payroll_config.read')
    async getDeductions(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.getDeductions(dbName, query);
    }

    @Post('component')
    @Permission('payroll_config.create')
    async createComponent(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.createComponent(dbName, dto, req.user);
    }

    @Put('component/:id')
    @Permission('payroll_config.update')
    async updateComponent(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.updateComponent(dbName, id, dto, req.user);
    }

    @Delete('component/:id')
    @Permission('payroll_config.delete')
    async deleteComponent(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.deleteComponent(dbName, id, req.user);
    }

    @Get('settings')
    @Permission('payroll_config.read')
    async getSettings(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.getConfiguration(dbName);
    }

    @Put('settings')
    @Permission('payroll_config.update')
    async updateSettings(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.updateConfiguration(dbName, dto, req.user);
    }

    @Get('period-preview')
    @Permission('payroll_config.read')
    async getPeriodPreview(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query('month') month: number,
        @Query('year') year: number
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.getPeriodPreview(dbName, month, year);
    }

    @Post('payslip-template/restore-default')
    @Permission('payroll_config.update')
    async restoreDefaultTemplate(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.configService.updateConfiguration(dbName, {
            payslip_template_id: 'default_enterprise_v1',
            payslip_template_config: {}
        }, req.user);
    }
}
