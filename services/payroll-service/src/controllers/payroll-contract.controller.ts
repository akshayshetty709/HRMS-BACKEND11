import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { PayrollContractService } from "../services/payroll_contract.service";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { Feature } from "src/decorators/feature.decorator";
import { Permission } from "src/decorators/permission.decorator";

@Controller('contracts')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('PAYROLL_MANAGEMENT')
export class PayrollContractController {
    constructor(private readonly contractService: PayrollContractService) {}

    private getDbName(req: any, headerTenant?: string, headerTenantId?: string): string {
        return req.dbName || req.tenant?.database_name || req.user?.tenantId || headerTenant || headerTenantId || 'hrms_pg_db';
    }

    @Get('')
    @Permission('contract.read')
    async getContracts(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Query() query: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.contractService.getContracts(dbName, query);
    }

    @Get(':id')
    @Permission('contract.read')
    async getContractById(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.contractService.getContractById(dbName, id);
    }

    @Post('create')
    @Permission('contract.create')
    async createContract(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.contractService.createContract(dbName, dto, req.user);
    }

    @Put(':id')
    @Permission('contract.update')
    async updateContract(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() dto: any
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.contractService.updateContract(dbName, id, dto, req.user);
    }

    @Post(':id/renew')
    @Permission('contract.update')
    async renewContract(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string,
        @Body() body: { new_end_date: string; new_rate?: number }
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.contractService.renewContract(dbName, id, body, req.user);
    }

    @Delete(':id')
    @Permission('contract.delete')
    async deleteContract(
        @Req() req: any,
        @Headers('x-tenant') headerTenant: string,
        @Headers('x-tenant-id') headerTenantId: string,
        @Param('id') id: string
    ) {
        const dbName = this.getDbName(req, headerTenant, headerTenantId);
        return this.contractService.deleteContract(dbName, id, req.user);
    }
}
