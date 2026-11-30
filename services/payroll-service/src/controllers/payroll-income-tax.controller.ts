import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { PayrollIncomeTaxService } from "../services/payroll_income_tax.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('income-tax')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollIncomeTaxController {
    constructor(private readonly incomeTaxService: PayrollIncomeTaxService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return req.dbName || req.tenant?.database_name || req.user?.tenantId || headerTenant || headerTenantId || 'hrms_pg_db';
    }

    @Get('')
    @Permission('income_tax.read')
    async getIncomeTax(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.incomeTaxService.getTaxDeclarations(dbName, query);
    }

    @Get(':id')
    @Permission('income_tax.read')
    async getIncomeTaxById(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.incomeTaxService.getTaxDeclarationById(dbName, id);
    }

    @Post('create')
    @Permission('income_tax.create')
    async createIncomeTax(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.incomeTaxService.submitTaxDeclaration(dbName, dto, req.user);
    }

    @Put(':id')
    @Permission('income_tax.update')
    async updateIncomeTax(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.incomeTaxService.updateTaxDeclaration(dbName, id, dto, req.user);
    }

    @Post(':id/approve')
    @Permission('income_tax.approve')
    async approveIncomeTax(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.incomeTaxService.approveTaxDeclaration(dbName, id, req.user);
    }

    @Post(':id/reject')
    @Permission('income_tax.reject')
    async rejectIncomeTax(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() body: { reason: string }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.incomeTaxService.rejectTaxDeclaration(dbName, id, { reason: body?.reason || '' }, req.user);
    }
}
