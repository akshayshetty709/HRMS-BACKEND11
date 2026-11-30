import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PayrollComponents, ComponentType, CalculationType } from "../Entities/payroll_components.entity";
import { PayrollConfiguration } from "../Entities/payroll_configuration.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { PayrollPeriodService, PayrollPeriodResult } from "./payroll_period.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollConfigService {
    constructor(
        @InjectRepository(PayrollComponents) private readonly componentsRepo: Repository<PayrollComponents>,
        @InjectRepository(PayrollConfiguration) private readonly configRepo: Repository<PayrollConfiguration>,
        private readonly periodService: PayrollPeriodService,
        private readonly auditService: PayrollAuditService,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getComponentsRepo(tenantId?: string): Promise<Repository<PayrollComponents>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollComponents);
        } catch {
            return this.componentsRepo;
        }
    }

    private async getConfigRepo(tenantId?: string): Promise<Repository<PayrollConfiguration>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollConfiguration);
        } catch {
            return this.configRepo;
        }
    }

    // Allowances
    async getAllowances(tenantId: string, query?: { search?: string }) {
        const repo = await this.getComponentsRepo(tenantId);
        const qb = repo.createQueryBuilder('c')
            .where('c.component_type = :type', { type: ComponentType.EARNING })
            .andWhere('c.is_active = :active', { active: true });

        if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
            qb.andWhere('c.tenant_id = :tenantId', { tenantId });
        }

        if (query?.search) {
            qb.andWhere('c.component_name ILIKE :search', { search: `%${query.search}%` });
        }

        qb.orderBy('c.created_at', 'ASC');
        const data = await qb.getMany();

        if (data.length === 0) {
            const initial = [
                {
                    tenant_id: tenantId,
                    component_name: "House Rent Allowance (HRA)",
                    component_code: "HRA",
                    component_type: ComponentType.EARNING,
                    calculation_type: CalculationType.PERCENTAGE,
                    based_on: "Basic Pay",
                    percentage_of: "Basic Pay",
                    rate: 50.0,
                    default_amount: 0,
                    taxable: true,
                    is_condition_based: false,
                    condition: "No",
                    is_fixed: false,
                    excluded_employees: [],
                    excluded_departments: []
                },
                {
                    tenant_id: tenantId,
                    component_name: "Transport Allowance",
                    component_code: "TRANSPORT",
                    component_type: ComponentType.EARNING,
                    calculation_type: CalculationType.FIXED,
                    based_on: "Work Type",
                    percentage_of: "Work Type",
                    rate: 0,
                    default_amount: 5000,
                    taxable: true,
                    is_condition_based: false,
                    condition: "No",
                    is_fixed: true,
                    excluded_employees: [],
                    excluded_departments: []
                }
            ];

            for (const item of initial) {
                const created = repo.create(item);
                await repo.save(created);
            }
            return { success: true, data: await repo.find({ where: { component_type: ComponentType.EARNING, is_active: true } }) };
        }

        return { success: true, data };
    }

    // Deductions
    async getDeductions(tenantId: string, query?: { search?: string }) {
        const repo = await this.getComponentsRepo(tenantId);
        const qb = repo.createQueryBuilder('c')
            .where('c.component_type = :type', { type: ComponentType.DEDUCTION })
            .andWhere('c.is_active = :active', { active: true });

        if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
            qb.andWhere('c.tenant_id = :tenantId', { tenantId });
        }

        if (query?.search) {
            qb.andWhere('c.component_name ILIKE :search', { search: `%${query.search}%` });
        }

        qb.orderBy('c.created_at', 'ASC');
        const data = await qb.getMany();

        if (data.length === 0) {
            const initial = [
                {
                    tenant_id: tenantId,
                    component_name: "Provident Fund (PF)",
                    component_code: "PF",
                    component_type: ComponentType.DEDUCTION,
                    calculation_type: CalculationType.PERCENTAGE,
                    based_on: "Basic Pay",
                    percentage_of: "Basic Pay",
                    rate: 12.0,
                    default_amount: 1800,
                    taxable: false,
                    is_statutory: true,
                    is_fixed: false,
                    excluded_employees: [],
                    excluded_departments: []
                },
                {
                    tenant_id: tenantId,
                    component_name: "Professional Tax (PT)",
                    component_code: "PT",
                    component_type: ComponentType.DEDUCTION,
                    calculation_type: CalculationType.FIXED,
                    based_on: "Basic Pay",
                    percentage_of: "Basic Pay",
                    rate: 0,
                    default_amount: 200,
                    taxable: false,
                    is_statutory: true,
                    is_fixed: true,
                    excluded_employees: [],
                    excluded_departments: []
                }
            ];

            for (const item of initial) {
                const created = repo.create(item);
                await repo.save(created);
            }
            return { success: true, data: await repo.find({ where: { component_type: ComponentType.DEDUCTION, is_active: true } }) };
        }

        return { success: true, data };
    }

    async createComponent(tenantId: string, dto: any, userContext?: any) {
        try {
            const repo = await this.getComponentsRepo(tenantId);
            const comp = repo.create({
                tenant_id: tenantId,
                component_name: dto.component_name || dto.name,
                component_code: dto.component_code || dto.code,
                component_type: dto.component_type || ComponentType.EARNING,
                calculation_type: dto.calculation_type || CalculationType.FIXED,
                percentage_of: dto.percentage_of || 'Basic Pay',
                based_on: dto.based_on || dto.percentage_of || 'Basic Pay',
                default_amount: Number(dto.default_amount || dto.defaultAmount || 0),
                rate: Number(dto.rate || 0),
                taxable: dto.taxable !== undefined ? dto.taxable : true,
                is_condition_based: dto.is_condition_based ?? false,
                condition: dto.condition || null,
                is_fixed: dto.is_fixed ?? false,
                is_statutory: dto.is_statutory ?? false,
                excluded_employees: dto.excluded_employees || [],
                excluded_departments: dto.excluded_departments || []
            });

            const saved = await repo.save(comp);
            return { success: true, message: `Component ${saved.component_name} added successfully`, data: saved };
        } catch (error: any) {
            throw new HttpException({ success: false, message: error?.message || 'Failed to create component' }, HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    async updateComponent(tenantId: string, id: string, dto: any, userContext?: any) {
        const repo = await this.getComponentsRepo(tenantId);
        const comp = await repo.findOne({ where: { id } });
        if (!comp) throw new NotFoundException('Payroll component not found');

        Object.assign(comp, dto);
        const updated = await repo.save(comp);
        return { success: true, message: 'Payroll component updated successfully', data: updated };
    }

    async deleteComponent(tenantId: string, id: string, userContext?: any) {
        const repo = await this.getComponentsRepo(tenantId);
        const comp = await repo.findOne({ where: { id } });
        if (!comp) throw new NotFoundException('Payroll component not found');

        comp.is_active = false;
        await repo.save(comp);
        return { success: true, message: 'Payroll component removed' };
    }

    // Auto Generation & Period Configuration
    async getConfiguration(tenantId: string) {
        const repo = await this.getConfigRepo(tenantId);
        let config = await repo.findOne({ where: {} });

        if (!config) {
            config = repo.create({
                tenant_id: tenantId,
                auto_generation_enabled: true,
                generation_day: 28,
                auto_email_delivery: true,
                locking_days_after_generation: 5,
                approval_required: true,
                pay_cycle: 'monthly',
                currency: 'USD',
                currency_symbol: '$',
                pf_employee_percent: 12.0,
                pf_employer_percent: 12.0,
                esi_employee_percent: 0.75,
                esi_employer_percent: 3.25,
                disbursement_bank_name: 'Silicon Valley Bank',
                payroll_period_type: 'CALENDAR_MONTH',
                payroll_period_start_day: 1,
                payroll_period_end_day: 0,
                payroll_generation_day: 30,
                payslip_template_id: 'default_enterprise_v1',
                payslip_template_config: {},
                company_name: 'Traqq, LLC',
                company_address: '1234 Oak Street, Springfield, IL 62701',
                company_email: 'info@traqq.com'
            });
            config = await repo.save(config);
        }

        return { success: true, data: config };
    }

    async updateConfiguration(tenantId: string, dto: any, userContext?: any) {
        const repo = await this.getConfigRepo(tenantId);
        let config = await repo.findOne({ where: {} });

        if (!config) {
            config = repo.create({ tenant_id: tenantId });
        }

        Object.assign(config, dto);
        const saved = await repo.save(config);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'PAYROLL_CONFIGURATION_UPDATED',
            entity: 'PayrollConfiguration',
            entityId: saved.id,
            newValue: saved,
            details: 'Updated company payroll auto generation configuration'
        });

        return {
            success: true,
            message: 'Payroll configuration updated successfully',
            data: saved
        };
    }

    // Period Preview Calculation (Dynamic 15th-14th, Calendar Month, etc.)
    async getPeriodPreview(tenantId: string, month: number, year: number) {
        const repo = await this.getConfigRepo(tenantId);
        const config = await repo.findOne({ where: {} });

        const periodResult = this.periodService.calculatePeriod(Number(month) || new Date().getMonth() + 1, Number(year) || new Date().getFullYear(), {
            payroll_period_type: config?.payroll_period_type,
            payroll_period_start_day: config?.payroll_period_start_day,
            payroll_period_end_day: config?.payroll_period_end_day,
            payroll_generation_day: config?.payroll_generation_day,
        });

        return {
            success: true,
            data: periodResult
        };
    }
}
