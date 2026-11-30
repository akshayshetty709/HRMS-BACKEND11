import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { PayrollLoanService } from "../services/payroll_loan.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('loans')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollLoanController {
    constructor(private readonly loanService: PayrollLoanService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return req.dbName || req.tenant?.database_name || req.user?.tenantId || headerTenant || headerTenantId || 'hrms_pg_db';
    }

    @Get('')
    @Permission('loan.read')
    async getLoans(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.getLoans(dbName, query);
    }

    @Get(':id')
    @Permission('loan.read')
    async getLoanById(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.getLoanById(dbName, id);
    }

    @Post('create')
    @Permission('loan.create')
    async createLoan(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.createLoan(dbName, dto, req.user);
    }

    @Put(':id')
    @Permission('loan.update')
    async updateLoan(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.updateLoan(dbName, id, dto, req.user);
    }

    @Post(':id/approve')
    @Permission('loan.approve')
    async approveLoan(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() body: { comment?: string }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.approveLoan(dbName, id, req.user, body?.comment);
    }

    @Post(':id/reject')
    @Permission('loan.reject')
    async rejectLoan(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() body: { reason: string }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.rejectLoan(dbName, id, req.user, body?.reason);
    }

    @Delete(':id')
    @Permission('loan.delete')
    async deleteLoan(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.loanService.deleteLoan(dbName, id, req.user);
    }
}
