import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { Feature } from "src/decorators/feature.decorator";
import { createComponentDto } from "src/dto/create-payroll-component.dto";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { PayrollComponentService } from "src/services/payroll_component.service";

@Controller('')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollController {
    constructor (
        private readonly payrollService: PayrollComponentService
    ) {}

    @Get('payroll')
    isPayrollLock (@Body() data: {tenantId: string, month: number, year: number}, @Req() dbName: string) {
        return this.payrollService.isPayrollLock(data, dbName)
    }

    @Post('component-create')
    createComponent (@Body() dto: createComponentDto, tenantId: string) {
        return this.payrollService.createComponent(dto, tenantId)
    }

    @Get('component/:tenantId')
    getActiveComponents (@Param('tenantId') tenantId: string) {
        return this.payrollService.getActiveComponents(tenantId)
    }
}