import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, Res, UseGuards } from "@nestjs/common";
import { PayslipService } from "../services/payslip.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('payslips')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayslipController {
    constructor(private readonly payslipService: PayslipService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return (
            req.dbName ||
            req.tenant?.database_name ||
            req.user?.tenantId ||
            req.headers?.['x-tenant-id'] ||
            headerTenant ||
            headerTenantId ||
            'hrms_pg_db'
        );
    }

    @Get('')
    @Permission('payslip.read')
    async getPayslips(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        if (req.user?.role === 'EMPLOYEE' || req.user?.is_employee) {
            query.employee_id = req.user.employee_id || req.user.sub || req.user.userId;
        }
        return this.payslipService.getPayslips(dbName, query);
    }

    @Get('runs')
    @Permission('payslip.read')
    async getPayrollRuns(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.getPayrollRuns(dbName, query);
    }

    @Get('runs/:runId/summary')
    @Permission('payslip.read')
    async getPayrollRunSummary(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('runId') runId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.getPayrollRunSummary(dbName, runId);
    }

    @Get(':id')
    @Permission('payslip.read')
    async getPayslipById(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.getPayslipById(dbName, id);
    }

    @Post('create')
    @Permission('payslip.create')
    async createPayslip(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.createPayslip(dbName, dto, req.user);
    }

    @Post('preview')
    @Permission('payroll.read')
    async previewPayroll(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: {
            employee_id: string;
            month: number;
            year: number;
            start_date?: string;
            end_date?: string;
        }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.previewPayroll(dbName, dto);
    }

    @Post('run/calculate')
    @Permission('payroll.run.create')
    async calculatePayrollRun(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: {
            month: number;
            year: number;
            batch_name?: string;
            start_date?: string;
            end_date?: string;
            employee_ids?: string[];
        }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.calculatePayrollRun(dbName, dto, req.user);
    }

    @Post('run/generate')
    @Permission('payroll.run.create')
    async generateRun(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.calculatePayrollRun(dbName, dto, req.user);
    }

    @Post('runs/:runId/approve')
    @Permission('payroll.run.approve')
    async approvePayrollRun(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('runId') runId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.approvePayrollRun(dbName, runId, req.user);
    }

    @Post('runs/:runId/mark-paid')
    @Permission('payroll.run.process')
    async markRunAsPaid(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('runId') runId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.markRunAsPaid(dbName, runId, req.user);
    }

    @Post('runs/:runId/recalculate-employee/:employeeId')
    @Permission('payroll.run.create')
    async recalculateEmployee(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('runId') runId: string,
        @Param('employeeId') employeeId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.recalculateEmployee(dbName, runId, employeeId, req.user);
    }

    @Put(':id')
    @Permission('payslip.update')
    async updatePayslip(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.updatePayslip(dbName, id, dto, req.user);
    }

    @Delete(':id')
    @Permission('payslip.delete')
    async deletePayslip(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.deletePayslip(dbName, id, req.user);
    }

    @Post('bulk-send-email')
    @Permission('payslip.update')
    async bulkSendEmail(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() body: { ids: string[] }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.bulkSendEmail(dbName, body?.ids || [], req.user);
    }

    @Post('bulk-delete')
    @Permission('payslip.delete')
    async bulkDelete(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() body: { ids: string[] }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.bulkDelete(dbName, body?.ids || [], req.user);
    }

    @Get(':id/pdf')
    @Permission('payslip.read')
    async getPayslipPdf(
        @Req() req: any,
        @Res() res: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        const { buffer, filename } = await this.payslipService.generatePayslipPdf(dbName, id, req.user);
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${filename}"`,
            'Content-Length': buffer.length
        });
        return res.end(buffer);
    }

    @Post(':id/send-email')
    @Permission('payslip.update')
    async sendSingleEmail(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.sendPayslipEmail(dbName, id, req.user);
    }

    @Post('retry-failed-emails')
    @Permission('payslip.update')
    async retryFailedEmails(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.payslipService.retryFailedEmails(dbName, req.user);
    }
}
