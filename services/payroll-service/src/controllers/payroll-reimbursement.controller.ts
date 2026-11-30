import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { PayrollReimbursementService } from "../services/payroll_reimbursement.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('reimbursements')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollReimbursementController {
    constructor(private readonly reimbursementService: PayrollReimbursementService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return req.dbName || req.tenant?.database_name || req.user?.tenantId || headerTenant || headerTenantId || 'hrms_pg_db';
    }

    @Get('')
    @Permission('reimbursement.read')
    async getReimbursements(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.getReimbursements(dbName, query);
    }

    @Get(':id')
    @Permission('reimbursement.read')
    async getReimbursementById(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.getReimbursementById(dbName, id);
    }

    @Post('create')
    @Permission('reimbursement.create')
    async createReimbursement(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.createReimbursement(dbName, dto, req.user);
    }

    @Put(':id')
    @Permission('reimbursement.update')
    async updateReimbursement(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.updateReimbursement(dbName, id, dto, req.user);
    }

    @Post(':id/approve')
    @Permission('reimbursement.approve')
    async approveReimbursement(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() body: { comment?: string }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.approveReimbursement(dbName, id, req.user, body?.comment);
    }

    @Post(':id/reject')
    @Permission('reimbursement.reject')
    async rejectReimbursement(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() body: { reason: string }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.rejectReimbursement(dbName, id, req.user, body?.reason);
    }

    @Post(':id/mark-paid')
    @Permission('reimbursement.process')
    async markPaid(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.markPaidReimbursement(dbName, id, req.user);
    }

    @Delete(':id')
    @Permission('reimbursement.delete')
    async deleteReimbursement(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.deleteReimbursement(dbName, id, req.user);
    }

    @Post('bulk-approve')
    @Permission('reimbursement.approve')
    async bulkApprove(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() body: { ids: string[] }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.bulkApprove(dbName, body?.ids || [], req.user);
    }

    @Post('bulk-reject')
    @Permission('reimbursement.reject')
    async bulkReject(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() body: { ids: string[]; reason: string }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.reimbursementService.bulkReject(dbName, body?.ids || [], req.user, body?.reason);
    }
}
