import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { createComponentDto } from "src/dto/create-payroll-component.dto";
import { PayrollLock } from "src/Entities/payroll.lock.entity";
import { PayrollComponents } from "src/Entities/payroll_components.entity";
import { Repository } from "typeorm";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollComponentService {
    constructor(
        @InjectRepository(PayrollComponents) private payrollComponentRepo: Repository<PayrollComponents>,
        @InjectRepository(PayrollLock) private payrollLockRepo: Repository<PayrollLock>,
        private readonly connectionManager: ConnectionManagerService,
    ) { }

    private async getComponentRepo(tenantId?: string): Promise<Repository<PayrollComponents>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollComponents);
        } catch {
            return this.payrollComponentRepo;
        }
    }

    private async getLockRepo(tenantId?: string): Promise<Repository<PayrollLock>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollLock);
        } catch {
            return this.payrollLockRepo;
        }
    }

    async createComponent(dto: createComponentDto, tenantId: string) {
        try {
            const repo = await this.getComponentRepo(tenantId);
            const component = repo.create({
                tenant_id: tenantId,
                component_name: dto.name,
                component_code: dto.code,
                component_type: dto.componentType,
                calculation_type: dto.calculationType,
                percentage_of: dto.percentageOf,
                default_amount: dto.defaultAmount,
                taxable: dto.taxable ?? true
            });

            await repo.save(component);

            return {
                success: true,
                message: `Payroll component ${component.component_name} added successfully`
            }
        } catch (error) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error getting in create payroll component' },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    async getActiveComponents(tenantId: string) {
        try {
            const repo = await this.getComponentRepo(tenantId);
            const activeComponent = await repo.find({
                where: { is_active: true }
            });

            return {
                success: true,
                message: 'Payroll active components retrieved successfully',
                data: activeComponent
            }
        } catch (error) {
            throw new HttpException(
                { success: false, message: error?.message },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }
    
    async isPayrollLock (data: any, dbName) {
        try {
            const repo = await this.getLockRepo(dbName);
            const isPayrollLock = await repo.find({
                where: { month: data.month, year: data.year }
            });

            if(!isPayrollLock) {
                throw new NotFoundException('Payroll not found')
            }

            return {
                success: true,
                message: 'PayrollLock details retrieved successfully'
            }
        } catch (error) {
            throw new HttpException(
                {success: false, error: error?.message},
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }
}