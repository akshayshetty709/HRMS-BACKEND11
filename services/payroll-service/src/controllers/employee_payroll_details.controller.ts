import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { EmployeePayrollDetailsService } from "../services/employee_payroll_details.service";
import { 
    CreateEmployeePayrollDetailsDto, 
    QueryEmployeePayrollDetailsDto, 
    UpdateEmployeePayrollDetailsDto 
} from "../dto/employee-payroll-details.dto";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('employee-details')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class EmployeePayrollDetailsController {
    constructor(private readonly service: EmployeePayrollDetailsService) {}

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
    @Permission('payroll.details.read')
    async getEmployeePayrollList(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: QueryEmployeePayrollDetailsDto
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.service.getEmployeePayrollList(dbName, query);
    }

    @Get('employee/:employeeId')
    @Permission('payroll.details.read')
    async getByEmployeeId(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('employeeId') employeeId: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.service.getByEmployeeId(dbName, employeeId);
    }

    @Get(':id')
    @Permission('payroll.details.read')
    async getEmployeePayrollDetailById(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.service.getEmployeePayrollDetailById(dbName, id);
    }

    @Post('')
    @Permission('payroll.details.create')
    async createEmployeePayrollDetails(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: CreateEmployeePayrollDetailsDto
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.service.createEmployeePayrollDetails(dbName, dto, req.user);
    }

    @Put(':id')
    @Permission('payroll.details.update')
    async updateEmployeePayrollDetails(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: UpdateEmployeePayrollDetailsDto
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.service.updateEmployeePayrollDetails(dbName, id, dto, req.user);
    }

    @Delete(':id')
    @Permission('payroll.details.delete')
    async deleteEmployeePayrollDetails(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.service.deleteEmployeePayrollDetails(dbName, id, req.user);
    }
}
