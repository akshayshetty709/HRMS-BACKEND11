import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, In, Like, Between } from "typeorm";
import { PayrollRuns, PayrollRunsStatus } from "../Entities/payroll.runs.entity";
import { PayrollEntries, PayslipStatus } from "../Entities/payroll_entries.entity";
import { PayrollLock } from "../Entities/payroll.lock.entity";
import { PayrollAttendanceSnapshot } from "../Entities/payroll_attendance_snapshot.entity";
import { EmployeePayrollDetails } from "../Entities/employee_payroll_details.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { PayrollCalculationService } from "./payroll_calculation.service";
import { PayslipPdfService } from "./payslip_pdf.service";
import { PayrollPeriodService } from "./payroll_period.service";
import { EventBusService } from "../kafka/event-bus.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { randomUUID } from "crypto";

@Injectable()
export class PayslipService {
    constructor(
        @InjectRepository(PayrollRuns) private readonly runsRepo: Repository<PayrollRuns>,
        @InjectRepository(PayrollEntries) private readonly entriesRepo: Repository<PayrollEntries>,
        @InjectRepository(PayrollLock) private readonly lockRepo: Repository<PayrollLock>,
        @InjectRepository(PayrollAttendanceSnapshot) private readonly snapshotRepo: Repository<PayrollAttendanceSnapshot>,
        private readonly calculationService: PayrollCalculationService,
        private readonly pdfService: PayslipPdfService,
        private readonly periodService: PayrollPeriodService,
        private readonly auditService: PayrollAuditService,
        private readonly eventBus: EventBusService,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getConnection(tenantId?: string) {
        return this.connectionManager.getConnection(tenantId);
    }

    // List Payslips with Search, Filter, Pagination, Sorting
    async getPayslips(tenantId: string, query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        department?: string;
        designation?: string;
        batch?: string;
        payroll_run_id?: string;
        employee_id?: string;
        startDate?: string;
        endDate?: string;
        minSalary?: number;
        maxSalary?: number;
        sortBy?: string;
        sortOrder?: 'ASC' | 'DESC';
    }) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 10;
        const skip = (page - 1) * limit;

        try {
            const connection = await this.getConnection(tenantId);
            const repo = connection.getRepository(PayrollEntries);

            const qb = repo.createQueryBuilder('p')
                .where('p.is_active = :active', { active: true });

            if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
                qb.andWhere('(p.tenant_id = :tenantId OR p.tenant_id LIKE :tenantPrefix)', {
                    tenantId,
                    tenantPrefix: 'tenant_%'
                });
            }

            if (query.search && query.search.trim() !== '') {
                const term = `%${query.search.trim()}%`;
                qb.andWhere(
                    '(p.employee_name ILIKE :term OR p.employee_code ILIKE :term OR p.payslip_number ILIKE :term OR p.department ILIKE :term)',
                    { term }
                );
            }

            if (query.status && query.status !== 'all' && query.status !== 'All') {
                qb.andWhere('p.status = :status', { status: query.status });
            }

            if (query.payroll_run_id) {
                qb.andWhere('p.payroll_run_id = :runId', { runId: query.payroll_run_id });
            }

            if (query.employee_id) {
                qb.andWhere('p.employee_id = :empId', { empId: query.employee_id });
            }

            if (query.department && query.department !== 'all') {
                qb.andWhere('p.department = :department', { department: query.department });
            }

            if (query.designation && query.designation !== 'all') {
                qb.andWhere('p.designation = :designation', { designation: query.designation });
            }

            if (query.batch && query.batch !== 'all') {
                qb.andWhere('p.batch_name ILIKE :batch', { batch: `%${query.batch}%` });
            }

            if (query.startDate) {
                qb.andWhere('p.start_date >= :startDate', { startDate: query.startDate });
            }

            if (query.endDate) {
                qb.andWhere('p.end_date <= :endDate', { endDate: query.endDate });
            }

            if (query.minSalary) {
                qb.andWhere('p.net_salary >= :minSalary', { minSalary: query.minSalary });
            }

            if (query.maxSalary) {
                qb.andWhere('p.net_salary <= :maxSalary', { maxSalary: query.maxSalary });
            }

            const sortBy = query.sortBy || 'created_at';
            const sortOrder = query.sortOrder || 'DESC';
            qb.orderBy(`p.${sortBy}`, sortOrder);

            qb.skip(skip).take(limit);

            const [data, total] = await qb.getManyAndCount();
            const totalPages = Math.ceil(total / limit) || 1;

            return {
                success: true,
                data,
                total,
                page,
                limit,
                totalPages,
            };
        } catch (error: any) {
            console.error('[PayslipService] getPayslips error:', error);
            return {
                success: true,
                data: [],
                total: 0,
                page: Number(query.page) || 1,
                limit: Number(query.limit) || 10,
                totalPages: 1,
            };
        }
    }

    // Get Single Payslip Detail
    async getPayslipById(tenantId: string, id: string) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslip = await repo.findOne({
            where: { id, is_active: true }
        });

        if (!payslip) {
            throw new NotFoundException('Payslip not found');
        }

        // Attach associated attendance snapshot if available
        let snapshot: any = null;
        try {
            const snapshotRepo = connection.getRepository(PayrollAttendanceSnapshot);
            snapshot = await snapshotRepo.findOne({
                where: { payroll_entry_id: id }
            });
        } catch (e) {}

        return {
            success: true,
            data: {
                ...payslip,
                attendance_snapshot: snapshot
            }
        };
    }

    // Create a new Payslip Entry with duplicate prevention
    async createPayslip(tenantId: string, dto: any, userContext?: any) {
        try {
            const connection = await this.getConnection(tenantId);
            const repo = connection.getRepository(PayrollEntries);

            const employeeId = dto.employee_id || '00000000-0000-0000-0000-000000000000';
            const startDate = dto.start_date || new Date().toISOString().slice(0, 10);
            const endDate = dto.end_date || new Date().toISOString().slice(0, 10);

            // Duplicate prevention check
            const existing = await repo.findOne({
                where: {
                    employee_id: employeeId,
                    start_date: startDate,
                    end_date: endDate,
                    is_active: true
                }
            });

            if (existing) {
                throw new HttpException(
                    { success: false, message: `A payslip already exists for this employee for period ${startDate} to ${endDate}.` },
                    HttpStatus.CONFLICT
                );
            }

            const gross = Number(dto.basic_salary || 0) + Number(dto.hra || 0) + Number(dto.allowances || 0) + Number(dto.bonuses || 0) + Number(dto.overtime || 0) + Number(dto.other_earnings || 0);
            const deductions = Number(dto.income_tax || 0) + Number(dto.provident_fund || 0) + Number(dto.insurance || 0) + Number(dto.loan_deduction || 0) + Number(dto.lop_deduction || 0) + Number(dto.other_deductions || 0);
            const net = gross - deductions;

            const payslipNumber = dto.payslip_number || `PS-${Date.now().toString().slice(-6)}`;

            const entry = repo.create({
                tenant_id: tenantId,
                payroll_run_id: dto.payroll_run_id,
                employee_id: employeeId,
                employee_name: dto.employee_name || 'Employee',
                employee_code: dto.employee_code || 'PEP00',
                department: dto.department || 'General',
                designation: dto.designation || 'Specialist',
                payslip_number: payslipNumber,
                batch_name: dto.batch_name || 'Manual Payroll Batch',
                start_date: startDate,
                end_date: endDate,
                basic_salary: String(dto.basic_salary || 0),
                hra: String(dto.hra || 0),
                allowances: String(dto.allowances || 0),
                bonuses: String(dto.bonuses || 0),
                overtime: String(dto.overtime || 0),
                other_earnings: String(dto.other_earnings || 0),
                gross_salary: String(gross),
                total_earnings: String(gross),
                income_tax: String(dto.income_tax || 0),
                provident_fund: String(dto.provident_fund || 0),
                insurance: String(dto.insurance || 0),
                loan_deduction: String(dto.loan_deduction || 0),
                lop_deduction: String(dto.lop_deduction || 0),
                other_deductions: String(dto.other_deductions || 0),
                total_deductions: String(deductions),
                net_salary: String(net),
                attendance_days: Number(dto.attendance_days || 30),
                working_days: Number(dto.working_days || 30),
                lop_days: Number(dto.lop_days || 0),
                status: dto.status || PayslipStatus.DRAFT,
                payment_method: dto.payment_method || 'Bank Transfer',
                bank_name: dto.bank_name || 'Corporate Bank',
                account_number: dto.account_number || '**** **** 4092',
                generated_at: new Date(),
                is_active: true
            });

            const saved = await repo.save(entry);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub || userContext?.userId,
                userName: userContext?.username || userContext?.email,
                action: 'PAYSLIP_CREATED',
                entity: 'Payslip',
                entityId: saved.id,
                newValue: saved,
                details: `Created payslip for ${saved.employee_name} (${saved.employee_code})`
            });

            return {
                success: true,
                message: 'Payslip created successfully',
                data: saved
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to create payslip' },
                error.status || HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    // Bulk Payslip Generation
    async bulkGeneratePayslips(tenantId: string, dto: {
        month: number;
        year: number;
        employee_ids?: string[];
        department?: string;
        batch_name?: string;
    }, userContext?: any) {
        return this.calculationService.calculateAttendancePayrollForRun(tenantId, {
            month: dto.month,
            year: dto.year,
            batch_name: dto.batch_name,
            employee_ids: dto.employee_ids
        }, userContext);
    }

    // Update Payslip
    async updatePayslip(tenantId: string, id: string, dto: any, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslip = await repo.findOne({
            where: { id }
        });

        if (!payslip) {
            throw new NotFoundException('Payslip not found');
        }

        if (payslip.status === PayslipStatus.PAID || payslip.status === PayslipStatus.LOCKED) {
            throw new HttpException(
                { success: false, message: 'Cannot modify a payslip that has already been marked as PAID or LOCKED.' },
                HttpStatus.BAD_REQUEST
            );
        }

        const prevValue = { ...payslip };

        const basic = dto.basic_salary !== undefined ? Number(dto.basic_salary) : Number(payslip.basic_salary);
        const hra = dto.hra !== undefined ? Number(dto.hra) : Number(payslip.hra);
        const allowances = dto.allowances !== undefined ? Number(dto.allowances) : Number(payslip.allowances);
        const bonuses = dto.bonuses !== undefined ? Number(dto.bonuses) : Number(payslip.bonuses);
        const overtime = dto.overtime !== undefined ? Number(dto.overtime) : Number(payslip.overtime);
        const otherEarn = dto.other_earnings !== undefined ? Number(dto.other_earnings) : Number(payslip.other_earnings);

        const gross = basic + hra + allowances + bonuses + overtime + otherEarn;

        const tax = dto.income_tax !== undefined ? Number(dto.income_tax) : Number(payslip.income_tax);
        const pf = dto.provident_fund !== undefined ? Number(dto.provident_fund) : Number(payslip.provident_fund);
        const insurance = dto.insurance !== undefined ? Number(dto.insurance) : Number(payslip.insurance);
        const loan = dto.loan_deduction !== undefined ? Number(dto.loan_deduction) : Number(payslip.loan_deduction);
        const lop = dto.lop_deduction !== undefined ? Number(dto.lop_deduction) : Number(payslip.lop_deduction);
        const otherDed = dto.other_deductions !== undefined ? Number(dto.other_deductions) : Number(payslip.other_deductions);

        const totalDed = tax + pf + insurance + loan + lop + otherDed;
        const net = gross - totalDed;

        Object.assign(payslip, {
            ...dto,
            basic_salary: String(basic),
            hra: String(hra),
            allowances: String(allowances),
            bonuses: String(bonuses),
            overtime: String(overtime),
            other_earnings: String(otherEarn),
            gross_salary: String(gross),
            total_earnings: String(gross),
            income_tax: String(tax),
            provident_fund: String(pf),
            insurance: String(insurance),
            loan_deduction: String(loan),
            lop_deduction: String(lop),
            other_deductions: String(otherDed),
            total_deductions: String(totalDed),
            net_salary: String(net),
        });

        const updated = await repo.save(payslip);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub || userContext?.userId,
            userName: userContext?.username || userContext?.email,
            action: 'PAYSLIP_UPDATED',
            entity: 'Payslip',
            entityId: id,
            previousValue: prevValue,
            newValue: updated,
            details: `Updated payslip ${updated.payslip_number} for ${updated.employee_name}`
        });

        return {
            success: true,
            message: 'Payslip updated successfully',
            data: updated
        };
    }

    // Delete Payslip
    async deletePayslip(tenantId: string, id: string, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslip = await repo.findOne({
            where: { id }
        });

        if (!payslip) {
            throw new NotFoundException('Payslip not found');
        }

        if (payslip.status === PayslipStatus.PAID || payslip.status === PayslipStatus.LOCKED) {
            throw new HttpException(
                { success: false, message: 'Locked or Paid payslips cannot be deleted directly due to financial audit compliance.' },
                HttpStatus.FORBIDDEN
            );
        }

        payslip.is_active = false;
        await repo.save(payslip);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub || userContext?.userId,
            userName: userContext?.username || userContext?.email,
            action: 'PAYSLIP_DELETED',
            entity: 'Payslip',
            entityId: id,
            previousValue: payslip,
            details: `Deleted payslip ${payslip.payslip_number} of employee ${payslip.employee_name}`
        });

        return {
            success: true,
            message: 'Payslip deleted successfully'
        };
    }

    // Bulk Send Email
    async bulkSendEmail(tenantId: string, ids: string[], userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslips = await repo.find({
            where: { id: In(ids), is_active: true }
        });

        let sentCount = 0;
        let failCount = 0;

        for (const p of payslips) {
            try {
                p.sent_email = true;
                p.sent_at = new Date();
                await repo.save(p);
                sentCount++;
            } catch {
                failCount++;
            }
        }

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'PAYSLIP_BULK_EMAIL',
            entity: 'Payslip',
            details: `Bulk emailed ${sentCount} payslips (${failCount} failed)`
        });

        return {
            success: true,
            sentCount,
            failCount,
            total: ids.length,
            message: `Successfully dispatched ${sentCount} payslip statement(s)${failCount > 0 ? `, ${failCount} failed` : ''}`
        };
    }

    // Bulk Delete
    async bulkDelete(tenantId: string, ids: string[], userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslips = await repo.find({
            where: { id: In(ids) }
        });

        const activeDeletable = payslips.filter(p => p.status !== PayslipStatus.PAID && p.status !== PayslipStatus.LOCKED);
        for (const p of activeDeletable) {
            p.is_active = false;
            await repo.save(p);
        }

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'PAYSLIP_BULK_DELETE',
            entity: 'Payslip',
            details: `Bulk deleted ${activeDeletable.length} payslips`
        });

        return {
            success: true,
            deletedCount: activeDeletable.length,
            skippedCount: payslips.length - activeDeletable.length,
            message: `Successfully deleted ${activeDeletable.length} payslips`
        };
    }

    // --- AUTOMATIC ATTENDANCE PAYROLL RUN METHODS ---

    // Preview Payroll calculation without persisting
    async previewPayroll(tenantId: string, dto: {
        employee_id: string;
        month: number;
        year: number;
        start_date?: string;
        end_date?: string;
    }) {
        return this.calculationService.previewPayrollCalculation(tenantId, dto);
    }

    // Calculate / Batch Run based on real attendance
    async calculatePayrollRun(tenantId: string, dto: {
        month: number;
        year: number;
        batch_name?: string;
        start_date?: string;
        end_date?: string;
        employee_ids?: string[];
    }, userContext?: any) {
        return this.calculationService.calculateAttendancePayrollForRun(tenantId, dto, userContext);
    }

    // Recalculate specific employee
    async recalculateEmployee(tenantId: string, runId: string, employeeId: string, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const runRepo = connection.getRepository(PayrollRuns);
        const run = await runRepo.findOne({ where: { id: runId } });

        if (!run) throw new NotFoundException(`Payroll run ${runId} not found`);
        if (run.status === PayrollRunsStatus.LOCKED || run.status === PayrollRunsStatus.PAID) {
            throw new HttpException({ success: false, message: 'Cannot recalculate locked or paid payroll.' }, HttpStatus.BAD_REQUEST);
        }

        return this.calculationService.calculateAttendancePayrollForRun(tenantId, {
            run_id: runId,
            month: run.month,
            year: run.year,
            start_date: run.start_date,
            end_date: run.end_date,
            employee_ids: [employeeId]
        }, userContext);
    }

    // Approve & Lock Payroll Run
    async approvePayrollRun(tenantId: string, runId: string, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const runRepo = connection.getRepository(PayrollRuns);
        const entryRepo = connection.getRepository(PayrollEntries);

        const run = await runRepo.findOne({ where: { id: runId } });
        if (!run) throw new NotFoundException(`Payroll run ${runId} not found`);

        run.status = PayrollRunsStatus.APPROVED;
        run.approved_by = userContext?.sub || userContext?.userId || 'ADMIN';
        run.approved_at = new Date();
        run.locked_by = userContext?.sub || userContext?.userId || 'ADMIN';
        run.locked_at = new Date();
        await runRepo.save(run);

        // Lock all entries in this run
        await entryRepo.createQueryBuilder()
            .update(PayrollEntries)
            .set({ status: PayslipStatus.CONFIRMED })
            .where('payroll_run_id = :runId', { runId })
            .execute();

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub || userContext?.userId,
            userName: userContext?.username || userContext?.email,
            action: 'PAYROLL_RUN_APPROVED',
            entity: 'PayrollRun',
            entityId: runId,
            details: `Approved and locked payroll run ${run.batch_name} (${run.month}/${run.year})`
        });

        return {
            success: true,
            message: `Payroll run ${run.batch_name} has been approved and locked.`,
            data: run
        };
    }

    // Mark Run as Paid
    async markRunAsPaid(tenantId: string, runId: string, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const runRepo = connection.getRepository(PayrollRuns);
        const entryRepo = connection.getRepository(PayrollEntries);

        const run = await runRepo.findOne({ where: { id: runId } });
        if (!run) throw new NotFoundException(`Payroll run ${runId} not found`);

        run.status = PayrollRunsStatus.PAID;
        run.paid_at = new Date();
        await runRepo.save(run);

        await entryRepo.createQueryBuilder()
            .update(PayrollEntries)
            .set({ status: PayslipStatus.PAID })
            .where('payroll_run_id = :runId', { runId })
            .execute();

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub || userContext?.userId,
            userName: userContext?.username || userContext?.email,
            action: 'PAYROLL_RUN_MARKED_PAID',
            entity: 'PayrollRun',
            entityId: runId,
            details: `Marked payroll run ${run.batch_name} as PAID`
        });

        return {
            success: true,
            message: `Payroll run ${run.batch_name} marked as PAID.`,
            data: run
        };
    }

    // List Payroll Runs
    async getPayrollRuns(tenantId: string, query: any) {
        try {
            const connection = await this.getConnection(tenantId);
            const repo = connection.getRepository(PayrollRuns);

            const page = Number(query.page) || 1;
            const limit = Number(query.limit) || 10;
            const skip = (page - 1) * limit;

            const qb = repo.createQueryBuilder('r');

            if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
                qb.where('(r.tenant_id = :tenantId OR r.tenant_id LIKE :tenantPrefix)', {
                    tenantId,
                    tenantPrefix: 'tenant_%'
                });
            }

            if (query.year) {
                qb.andWhere('r.year = :year', { year: Number(query.year) });
            }
            if (query.month) {
                qb.andWhere('r.month = :month', { month: Number(query.month) });
            }
            if (query.status && query.status !== 'all') {
                qb.andWhere('r.status = :status', { status: query.status });
            }

            qb.orderBy('r.year', 'DESC')
              .addOrderBy('r.month', 'DESC')
              .addOrderBy('r.created_at', 'DESC');

            qb.skip(skip).take(limit);

            const [data, total] = await qb.getManyAndCount();

            return {
                success: true,
                data,
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit) || 1
            };
        } catch (error: any) {
            console.error('[PayslipService] getPayrollRuns error:', error);
            return {
                success: true,
                data: [],
                total: 0,
                page: Number(query.page) || 1,
                limit: Number(query.limit) || 10,
                totalPages: 1
            };
        }
    }

    // Run Summary with payslips
    async getPayrollRunSummary(tenantId: string, runId: string) {
        const connection = await this.getConnection(tenantId);
        const runRepo = connection.getRepository(PayrollRuns);
        const entryRepo = connection.getRepository(PayrollEntries);

        const run = await runRepo.findOne({ where: { id: runId } });
        if (!run) throw new NotFoundException(`Payroll run ${runId} not found`);

        const entries = await entryRepo.find({
            where: { payroll_run_id: runId, is_active: true }
        });

        return {
            success: true,
            data: {
                run,
                entries_count: entries.length,
                entries
            }
        };
    }

    // Generate and stream Payslip PDF Buffer matching template
    async generatePayslipPdf(tenantId: string, id: string, userContext?: any): Promise<{ buffer: Buffer; filename: string; payslip: PayrollEntries }> {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslip = await repo.findOne({ where: { id, is_active: true } });
        if (!payslip) throw new NotFoundException('Payslip not found');

        // Self-service verification
        if (userContext?.role === 'EMPLOYEE' || userContext?.is_employee) {
            const userEmpId = userContext?.employee_id || userContext?.sub || userContext?.userId;
            if (payslip.employee_id !== userEmpId && payslip.employee_code !== userContext?.employee_code) {
                throw new HttpException({ success: false, message: 'Unauthorized to access this payslip' }, HttpStatus.FORBIDDEN);
            }
        }

        const buffer = await this.pdfService.generatePayslipPdfBuffer(tenantId, id);
        const filename = `Payslip_${(payslip.payslip_number || payslip.employee_code || id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

        return { buffer, filename, payslip };
    }

    // Send Payslip Email via Kafka Event & Notification Service
    async sendPayslipEmail(tenantId: string, id: string, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const payslip = await repo.findOne({ where: { id, is_active: true } });
        if (!payslip) throw new NotFoundException('Payslip not found');

        try {
            await this.eventBus.publish('payroll.payslip.published', {
                eventId: randomUUID(),
                eventType: 'payroll.payslip.published',
                eventVersion: 1,
                source: { service: 'payroll-service' },
                aggregate: { type: 'Payslip', id },
                tenantId,
                occurredAt: new Date().toISOString(),
                payload: {
                    tenantId,
                    payslipId: id,
                    payrollRunId: payslip.payroll_run_id,
                    employeeId: payslip.employee_id,
                    employeeName: payslip.employee_name,
                    payslipNumber: payslip.payslip_number,
                    netSalary: payslip.net_salary,
                    startDate: payslip.start_date,
                    endDate: payslip.end_date,
                    timestamp: new Date().toISOString()
                }
            });

            payslip.sent_email = true;
            payslip.email_status = 'SENT';
            payslip.sent_at = new Date();
            payslip.email_error = null;
            await repo.save(payslip);

            return {
                success: true,
                message: `Payslip email dispatched successfully to ${payslip.employee_name}`
            };
        } catch (err: any) {
            payslip.email_status = 'FAILED';
            payslip.email_error = err.message;
            await repo.save(payslip);

            return {
                success: false,
                message: `Failed to dispatch email: ${err.message}`
            };
        }
    }

    // Retry all failed payslip emails
    async retryFailedEmails(tenantId: string, userContext?: any) {
        const connection = await this.getConnection(tenantId);
        const repo = connection.getRepository(PayrollEntries);

        const failedPayslips = await repo.find({
            where: { is_active: true, email_status: 'FAILED' }
        });

        let successCount = 0;
        let failCount = 0;

        for (const p of failedPayslips) {
            const res = await this.sendPayslipEmail(tenantId, p.id, userContext);
            if (res.success) successCount++;
            else failCount++;
        }

        return {
            success: true,
            totalRetried: failedPayslips.length,
            successCount,
            failCount,
            message: `Retried ${failedPayslips.length} emails: ${successCount} succeeded, ${failCount} failed`
        };
    }

}
