import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { EmployeePayrollDetails, PayrollStatus } from "../Entities/employee_payroll_details.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { 
    CreateEmployeePayrollDetailsDto, 
    QueryEmployeePayrollDetailsDto, 
    UpdateEmployeePayrollDetailsDto 
} from "../dto/employee-payroll-details.dto";

@Injectable()
export class EmployeePayrollDetailsService {
    constructor(
        @InjectRepository(EmployeePayrollDetails)
        private readonly defaultRepo: Repository<EmployeePayrollDetails>,
        private readonly connectionManager: ConnectionManagerService,
        private readonly auditService: PayrollAuditService,
    ) {}

    private async getRepository(tenantId?: string): Promise<Repository<EmployeePayrollDetails>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(EmployeePayrollDetails);
        } catch (err: any) {
            console.warn(`[EmployeePayrollDetails] Fallback to default repository:`, err.message);
            return this.defaultRepo;
        }
    }

    // Helper: Autofill employee metadata from tenant database if not provided
    private async enrichEmployeeMetadata(tenantId: string, employeeId: string, dto: any) {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            const rows = await connection.query(
                `SELECT e.id, e.first_name, e.last_name, e.email, 
                        ed.department, ed.designation, ed.employment_type, ed.join_date, ed.employee_id as emp_code
                 FROM employees e
                 LEFT JOIN employment_details ed ON ed.employee_id::text = e.id::text OR ed."employeeId"::text = e.id::text
                 WHERE e.id::text = $1::text OR e.email = $1::text OR ed.employee_id::text = $1::text
                 LIMIT 1`,
                [employeeId]
            );

            if (rows && rows.length > 0) {
                const r = rows[0];
                if (!dto.employee_name) dto.employee_name = `${r.first_name || ''} ${r.last_name || ''}`.trim() || 'Employee';
                if (!dto.employee_code) dto.employee_code = r.emp_code || r.id?.slice(0, 8)?.toUpperCase() || 'EMP';
                if (!dto.department) dto.department = r.department || 'General';
                if (!dto.designation) dto.designation = r.designation || 'Staff';
                if (!dto.employment_type) dto.employment_type = r.employment_type || 'Full Time';
                if (!dto.joining_date && r.join_date) dto.joining_date = r.join_date;
            }
        } catch (err: any) {
            console.warn('[EmployeePayrollDetails] Employee enrichment notice:', err.message);
        }
    }

    // Calculate Gross and Net totals from Basic and Components
    private calculateTotals(basicSalary: number, earningsComponents: any[] = [], deductionsComponents: any[] = []) {
        const basic = Number(basicSalary) || 0;
        let totalEarnings = basic;
        let totalDeductions = 0;

        for (const comp of earningsComponents || []) {
            let amount = 0;
            if (comp.calculation_type === 'fixed') {
                amount = Number(comp.amount) || 0;
            } else if (comp.calculation_type === 'percentage') {
                const base = comp.percentage_of === 'gross' ? totalEarnings : basic;
                amount = (base * (Number(comp.percentage) || 0)) / 100;
            }
            totalEarnings += amount;
        }

        for (const comp of deductionsComponents || []) {
            let amount = 0;
            if (comp.calculation_type === 'fixed') {
                amount = Number(comp.amount) || 0;
            } else if (comp.calculation_type === 'percentage') {
                const base = comp.percentage_of === 'basic' ? basic : totalEarnings;
                amount = (base * (Number(comp.percentage) || 0)) / 100;
            }
            totalDeductions += amount;
        }

        return {
            basic_salary: basic,
            gross_salary: Math.round((totalEarnings + Number.EPSILON) * 100) / 100,
            net_salary: Math.round((Math.max(0, totalEarnings - totalDeductions) + Number.EPSILON) * 100) / 100,
        };
    }

    // --- LIST & FILTER ---
    async getEmployeePayrollList(tenantId: string, query: QueryEmployeePayrollDetailsDto) {
        try {
            const page = Math.max(1, Number(query.page) || 1);
            const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
            const skip = (page - 1) * limit;

            const repo = await this.getRepository(tenantId);
            const isDedicated = typeof tenantId === 'string' && tenantId.startsWith('tenant_hrms_');
            const qb = repo.createQueryBuilder('ep')
                .where('ep.is_active = :active', { active: true });

            if (!isDedicated && tenantId && tenantId !== 'hrms_pg_db' && tenantId !== 'postgres') {
                qb.andWhere('(ep.tenant_id = :tenantId OR ep.tenant_id = :shortTenant)', { 
                    tenantId, 
                    shortTenant: tenantId.replace('tenant_', '') 
                });
            }

            if (query.search && query.search.trim()) {
                const term = `%${query.search.trim()}%`;
                qb.andWhere(
                    '(ep.employee_name ILIKE :term OR ep.employee_code ILIKE :term OR ep.department ILIKE :term OR ep.designation ILIKE :term)',
                    { term }
                );
            }

            if (query.department && query.department !== 'all') {
                qb.andWhere('LOWER(ep.department) = LOWER(:department)', { department: query.department });
            }

            if (query.designation && query.designation !== 'all') {
                qb.andWhere('LOWER(ep.designation) = LOWER(:designation)', { designation: query.designation });
            }

            if (query.employment_type && query.employment_type !== 'all') {
                qb.andWhere('LOWER(ep.employment_type) = LOWER(:employment_type)', { employment_type: query.employment_type });
            }

            if (query.payroll_status && query.payroll_status !== 'all') {
                qb.andWhere('ep.payroll_status = :payroll_status', { payroll_status: query.payroll_status });
            }

            if (query.employee_id) {
                qb.andWhere('ep.employee_id = :employee_id', { employee_id: query.employee_id });
            }

            if (query.min_salary !== undefined && !isNaN(Number(query.min_salary))) {
                qb.andWhere('ep.gross_salary >= :min_salary', { min_salary: Number(query.min_salary) });
            }

            if (query.max_salary !== undefined && !isNaN(Number(query.max_salary))) {
                qb.andWhere('ep.gross_salary <= :max_salary', { max_salary: Number(query.max_salary) });
            }

            const sortBy = query.sort_by || 'created_at';
            const sortOrder = query.sort_order === 'ASC' ? 'ASC' : 'DESC';
            const allowedSorts = ['employee_name', 'employee_code', 'department', 'designation', 'basic_salary', 'gross_salary', 'net_salary', 'effective_from', 'created_at'];
            qb.orderBy(`ep.${allowedSorts.includes(sortBy) ? sortBy : 'created_at'}`, sortOrder);

            qb.skip(skip).take(limit);

            const [items, total] = await qb.getManyAndCount();

            return {
                success: true,
                data: items,
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit) || 1,
            };
        } catch (error: any) {
            console.error('[EmployeePayrollDetails] getEmployeePayrollList error:', error);
            throw new HttpException({ success: false, message: error.message }, HttpStatus.BAD_REQUEST);
        }
    }

    // --- GET SINGLE DETAIL ---
    async getEmployeePayrollDetailById(tenantId: string, id: string) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { id, is_active: true }
        });

        if (!item) {
            throw new NotFoundException(`Payroll details with ID ${id} not found`);
        }

        return { success: true, data: item };
    }

    // --- GET BY EMPLOYEE ID ---
    async getByEmployeeId(tenantId: string, employeeId: string) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { employee_id: employeeId, is_active: true }
        });

        return { success: true, data: item || null };
    }

    // --- CREATE ---
    async createEmployeePayrollDetails(tenantId: string, dto: CreateEmployeePayrollDetailsDto, userContext?: any) {
        try {
            const repo = await this.getRepository(tenantId);

            // Check if already active details exist for this employee
            const existing = await repo.findOne({
                where: { employee_id: dto.employee_id, is_active: true }
            });

            if (existing) {
                // If existing record exists, mark it inactive with effective_to or prompt update
                existing.effective_to = dto.effective_from || new Date().toISOString().split('T')[0];
                existing.is_active = false;
                await repo.save(existing);
            }

            // Autofill employee metadata from database
            await this.enrichEmployeeMetadata(tenantId, dto.employee_id, dto);

            // Compute totals
            const totals = this.calculateTotals(dto.basic_salary, dto.earnings_components, dto.deductions_components);

            const record = repo.create({
                tenant_id: tenantId,
                employee_id: dto.employee_id,
                employee_name: dto.employee_name || 'Employee',
                employee_code: dto.employee_code || 'EMP01',
                department: dto.department || 'General',
                designation: dto.designation || 'Staff',
                employment_type: dto.employment_type || 'Full Time',
                joining_date: dto.joining_date,
                payroll_status: dto.payroll_status || PayrollStatus.ACTIVE,
                salary_structure_id: dto.salary_structure_id,
                salary_structure_name: dto.salary_structure_name,
                basic_salary: totals.basic_salary,
                gross_salary: dto.gross_salary !== undefined ? Number(dto.gross_salary) : totals.gross_salary,
                net_salary: dto.net_salary !== undefined ? Number(dto.net_salary) : totals.net_salary,
                currency: dto.currency || 'USD',
                earnings_components: dto.earnings_components || [],
                deductions_components: dto.deductions_components || [],
                overtime_eligible: dto.overtime_eligible !== undefined ? dto.overtime_eligible : true,
                overtime_rate_type: dto.overtime_rate_type,
                overtime_rate: dto.overtime_rate !== undefined ? dto.overtime_rate : 1.5,
                shift_id: dto.shift_id,
                payment_mode: dto.payment_mode || 'Bank Transfer',
                bank_name: dto.bank_name,
                account_number: dto.account_number,
                ifsc_code: dto.ifsc_code,
                pan_number: dto.pan_number,
                pf_number: dto.pf_number,
                uan_number: dto.uan_number,
                esi_number: dto.esi_number,
                effective_from: dto.effective_from || new Date().toISOString().split('T')[0],
                effective_to: dto.effective_to,
                is_active: true,
                created_by: userContext?.sub || userContext?.userId || 'SYSTEM'
            });

            const saved = await repo.save(record);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub || userContext?.userId,
                userName: userContext?.username || userContext?.email,
                action: 'PAYROLL_DETAILS_CREATED',
                entity: 'EmployeePayrollDetails',
                entityId: saved.id,
                newValue: saved,
                details: `Configured payroll details for ${saved.employee_name} (${saved.employee_code}) - Gross: ${saved.gross_salary}`
            });

            return {
                success: true,
                message: 'Employee payroll details created successfully',
                data: saved
            };
        } catch (error: any) {
            console.error('[EmployeePayrollDetails] create error:', error);
            throw new HttpException({ success: false, message: error.message || 'Failed to create payroll details' }, HttpStatus.BAD_REQUEST);
        }
    }

    // --- UPDATE ---
    async updateEmployeePayrollDetails(tenantId: string, id: string, dto: UpdateEmployeePayrollDetailsDto, userContext?: any) {
        try {
            const repo = await this.getRepository(tenantId);
            const item = await repo.findOne({
                where: { id }
            });

            if (!item) {
                throw new NotFoundException(`Payroll details with ID ${id} not found`);
            }

            const prevValue = { ...item };

            // Recompute totals if basic or components change
            const newBasic = dto.basic_salary !== undefined ? Number(dto.basic_salary) : Number(item.basic_salary);
            const newEarnings = dto.earnings_components !== undefined ? dto.earnings_components : item.earnings_components;
            const newDeductions = dto.deductions_components !== undefined ? dto.deductions_components : item.deductions_components;
            const totals = this.calculateTotals(newBasic, newEarnings, newDeductions);

            Object.assign(item, {
                ...dto,
                basic_salary: totals.basic_salary,
                gross_salary: dto.gross_salary !== undefined ? Number(dto.gross_salary) : totals.gross_salary,
                net_salary: dto.net_salary !== undefined ? Number(dto.net_salary) : totals.net_salary,
                earnings_components: newEarnings,
                deductions_components: newDeductions,
                updated_by: userContext?.sub || userContext?.userId || 'SYSTEM'
            });

            const updated = await repo.save(item);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub || userContext?.userId,
                userName: userContext?.username || userContext?.email,
                action: 'PAYROLL_DETAILS_UPDATED',
                entity: 'EmployeePayrollDetails',
                entityId: id,
                previousValue: prevValue,
                newValue: updated,
                details: `Updated payroll details for ${updated.employee_name} (${updated.employee_code})`
            });

            return {
                success: true,
                message: 'Employee payroll details updated successfully',
                data: updated
            };
        } catch (error: any) {
            console.error('[EmployeePayrollDetails] update error:', error);
            throw new HttpException({ success: false, message: error.message || 'Failed to update payroll details' }, HttpStatus.BAD_REQUEST);
        }
    }

    // --- DELETE ---
    async deleteEmployeePayrollDetails(tenantId: string, id: string, userContext?: any) {
        try {
            const repo = await this.getRepository(tenantId);
            const item = await repo.findOne({
                where: { id }
            });

            if (!item) {
                throw new NotFoundException(`Payroll details with ID ${id} not found`);
            }

            item.is_active = false;
            await repo.save(item);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub || userContext?.userId,
                userName: userContext?.username || userContext?.email,
                action: 'PAYROLL_DETAILS_DELETED',
                entity: 'EmployeePayrollDetails',
                entityId: id,
                previousValue: item,
                details: `Deleted payroll details for ${item.employee_name} (${item.employee_code})`
            });

            return {
                success: true,
                message: 'Employee payroll details deleted successfully'
            };
        } catch (error: any) {
            console.error('[EmployeePayrollDetails] delete error:', error);
            throw new HttpException({ success: false, message: error.message || 'Failed to delete payroll details' }, HttpStatus.BAD_REQUEST);
        }
    }
}
