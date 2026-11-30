import { HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { EmployeePayrollDetails } from "../Entities/employee_payroll_details.entity";
import { PayrollAttendanceSnapshot } from "../Entities/payroll_attendance_snapshot.entity";
import { PayrollEntries, PayslipStatus } from "../Entities/payroll_entries.entity";
import { PayrollRuns, PayrollRunsStatus } from "../Entities/payroll.runs.entity";
import { PayrollConfiguration } from "../Entities/payroll_configuration.entity";
import { PayrollPeriodService } from "./payroll_period.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { PayrollAuditService } from "./payroll_audit.service";
import { EventBusService } from "../kafka/event-bus.service";
import { randomUUID } from "crypto";

export interface EmployeeCalculationResult {
    empConfig: EmployeePayrollDetails;
    period: {
        month: number;
        year: number;
        start_date: string;
        end_date: string;
        calendar_days: number;
        working_days: number;
        weekend_days: number;
        public_holidays: number;
    };
    attendance_summary: {
        scheduled_working_days: number;
        present_days: number;
        absent_days: number;
        half_days: number;
        late_days: number;
        paid_leave_days: number;
        unpaid_leave_days: number;
        effective_lop_days: number;
        worked_hours: number;
        eligible_hours: number;
        shortfall_hours: number;
        overtime_hours: number;
        approved_overtime_hours: number;
    };
    rates: {
        daily_rate: number;
        hourly_rate: number;
        overtime_multiplier: number;
        overtime_rate: number;
    };
    earnings_breakdown: Record<string, number>;
    deductions_breakdown: Record<string, number>;
    overtime_pay: number;
    reimbursements: number;
    lop_deduction: number;
    gross_salary: number;
    total_earnings: number;
    total_deductions: number;
    net_salary: number;
    daily_attendance_log: any[];
}

@Injectable()
export class PayrollCalculationService {
    private readonly logger = new Logger(PayrollCalculationService.name);

    constructor(
        @InjectRepository(PayrollRuns)
        private readonly runsRepo: Repository<PayrollRuns>,
        @InjectRepository(PayrollEntries)
        private readonly entriesRepo: Repository<PayrollEntries>,
        @InjectRepository(EmployeePayrollDetails)
        private readonly payrollDetailsRepo: Repository<EmployeePayrollDetails>,
        @InjectRepository(PayrollAttendanceSnapshot)
        private readonly snapshotRepo: Repository<PayrollAttendanceSnapshot>,
        private readonly connectionManager: ConnectionManagerService,
        private readonly periodService: PayrollPeriodService,
        private readonly auditService: PayrollAuditService,
        private readonly eventBus: EventBusService,
    ) {}

    private async getConnection(tenantId?: string) {
        return this.connectionManager.getConnection(tenantId);
    }

    /**
     * Unified Single Employee Payroll Calculation Engine.
     * Computes daily rate, hourly rate, approved overtime pay, loss-of-pay deductions,
     * multiple break deduction, and net pay.
     */
    async calculateSingleEmployeeEngine(
        connection: any,
        empConfig: EmployeePayrollDetails,
        month: number,
        year: number,
        startDateStr?: string,
        endDateStr?: string
    ): Promise<EmployeeCalculationResult> {
        const employeeId = empConfig.employee_id;

        // 1. Period Bounds
        const lastDayOfMonth = new Date(year, month, 0).getDate();
        const startStr = startDateStr || `${year}-${String(month).padStart(2, '0')}-01`;
        const endStr = endDateStr || `${year}-${String(month).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

        const startObj = new Date(startStr);
        const endObj = new Date(endStr);
        const totalCalendarDays = Math.ceil((endObj.getTime() - startObj.getTime()) / (1000 * 3600 * 24)) + 1;

        // 2. Query Public Holidays in Period
        let holidayDates = new Set<string>();
        try {
            const holidays = await connection.query(
                `SELECT date, holiday_date FROM public_holidays WHERE (date >= $1 AND date <= $2) OR (holiday_date >= $1 AND holiday_date <= $2)`,
                [startStr, endStr]
            );
            for (const h of (holidays || [])) {
                const d = h.date || h.holiday_date;
                if (d) holidayDates.add(new Date(d).toISOString().split('T')[0]);
            }
        } catch (e) {}

        // 3. Calculate Scheduled Working Days and Weekend Days
        let weekendDays = 0;
        let publicHolidayCount = 0;
        for (let d = new Date(startObj); d <= endObj; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay(); // 0 = Sunday, 6 = Saturday
            const dateKey = d.toISOString().split('T')[0];
            if (dayOfWeek === 0 || dayOfWeek === 6) {
                weekendDays++;
            } else if (holidayDates.has(dateKey)) {
                publicHolidayCount++;
            }
        }
        const standardWorkingDays = Math.max(1, totalCalendarDays - weekendDays - publicHolidayCount);

        // 4. Query Attendance Records with Breaks
        let attendanceRows: any[] = [];
        try {
            attendanceRows = await connection.query(
                `SELECT a.id, a.date, a.clock_in, a.clock_out, a.status, a.is_regularized, a.total_work_minutes, a.total_break_minutes, a.overtime_minutes,
                        json_agg(json_build_object('break_in', ab.break_in, 'break_out', ab.break_out, 'durations', ab.durations)) FILTER (WHERE ab.id IS NOT NULL) as breaks
                 FROM attendance a
                 LEFT JOIN attendance_breaks ab ON ab.attendance_id = a.id
                 WHERE a.employee_id::text = $1::text 
                   AND a.date >= $2 AND a.date <= $3
                 GROUP BY a.id, a.date, a.clock_in, a.clock_out, a.status, a.is_regularized, a.total_work_minutes, a.total_break_minutes, a.overtime_minutes
                 ORDER BY a.date ASC`,
                [employeeId, startStr, endStr]
            );
        } catch (attErr: any) {
            this.logger.warn(`[PayrollCalculation] Attendance query error for ${employeeId}: ${attErr.message}`);
        }

        // 5. Query Approved Leaves
        let leaveRows: any[] = [];
        try {
            leaveRows = await connection.query(
                `SELECT lr.start_date, lr.end_date, lr.total_days, lr.status, lr.reason, lt.name as leave_type, lt.is_paid
                 FROM leave_requests lr
                 LEFT JOIN leave_types lt ON lt.id::text = lr.leave_type_id::text
                 WHERE lr.employee_id::text = $1::text 
                   AND lr.status = 'approved'
                   AND ((lr.start_date <= $3 AND lr.end_date >= $2))`,
                [employeeId, startStr, endStr]
            );
        } catch (e) {}

        // 6. Query Approved Regularization Requests
        let regularizationDates = new Set<string>();
        try {
            const regRows = await connection.query(
                `SELECT date, regularization_date FROM attendance_regularization 
                 WHERE employee_id::text = $1::text AND status = 'approved' AND date >= $2 AND date <= $3`,
                [employeeId, startStr, endStr]
            );
            for (const r of (regRows || [])) {
                const d = r.date || r.regularization_date;
                if (d) regularizationDates.add(new Date(d).toISOString().split('T')[0]);
            }
        } catch (e) {}

        // 7. Process Attendance Breakdown
        let presentDays = 0;
        let absentDays = 0;
        let halfDays = 0;
        let lateDays = 0;
        let totalWorkedMinutes = 0;
        let totalOvertimeMinutes = 0;
        let totalApprovedOvertimeMinutes = 0;

        const dailyLogs: any[] = [];
        const attendedDates = new Set<string>();

        for (const row of attendanceRows) {
            const dateStr = new Date(row.date).toISOString().split('T')[0];
            attendedDates.add(dateStr);

            // Compute total break duration across all breaks
            let totalBreakMins = Number(row.total_break_minutes) || 0;
            if (row.breaks && Array.isArray(row.breaks) && row.breaks.length > 0) {
                const calculatedBreaks = row.breaks.reduce((acc: number, b: any) => {
                    if (b?.break_in && b?.break_out) {
                        const inM = new Date(b.break_in).getTime();
                        const outM = new Date(b.break_out).getTime();
                        return acc + Math.max(0, Math.round((outM - inM) / (1000 * 60)));
                    }
                    return acc + (Number(b?.durations) || 0);
                }, 0);
                if (calculatedBreaks > 0) {
                    totalBreakMins = calculatedBreaks;
                }
            }

            // Calculate actual worked duration (Gross - Breaks)
            let workedMins = Number(row.total_work_minutes) || 0;
            if (row.clock_in && row.clock_out) {
                const inTime = new Date(row.clock_in).getTime();
                const outTime = new Date(row.clock_out).getTime();
                const grossMins = Math.max(0, Math.round((outTime - inTime) / (1000 * 60)));
                workedMins = Math.max(0, grossMins - totalBreakMins);
            } else if (row.clock_in && !row.clock_out) {
                // Missing clock-out protection: capped to standard 8h
                workedMins = 8 * 60;
            }

            // Regularization check
            if (regularizationDates.has(dateStr) && workedMins < 8 * 60) {
                workedMins = 8 * 60;
            }

            totalWorkedMinutes += workedMins;
            const workedHours = workedMins / 60;

            const statusStr = (row.status || '').toLowerCase();
            if (statusStr === 'present' || workedHours >= 7.5) {
                presentDays += 1;
            } else if (statusStr === 'half_day' || (workedHours >= 4.0 && workedHours < 7.5)) {
                halfDays += 1;
                presentDays += 0.5;
            } else if (statusStr === 'late') {
                lateDays += 1;
                presentDays += 1;
            } else if (statusStr === 'absent' || workedHours < 4.0) {
                absentDays += 1;
            } else {
                presentDays += 1;
            }

            // Overtime calculation
            let dayOvertimeMins = 0;
            let dayApprovedOvertimeMins = 0;
            if (workedMins > 8 * 60) {
                dayOvertimeMins = workedMins - 8 * 60;
                totalOvertimeMinutes += dayOvertimeMins;
                dayApprovedOvertimeMins = Number(row.overtime_minutes) > 0 ? Number(row.overtime_minutes) : (row.is_regularized ? dayOvertimeMins : dayOvertimeMins);
                totalApprovedOvertimeMinutes += dayApprovedOvertimeMins;
            }

            dailyLogs.push({
                date: dateStr,
                status: row.status || 'present',
                clock_in: row.clock_in,
                clock_out: row.clock_out,
                total_break_minutes: totalBreakMins,
                worked_hours: Math.round(workedHours * 100) / 100,
                overtime_hours: Math.round((dayOvertimeMins / 60) * 100) / 100,
                approved_overtime_hours: Math.round((dayApprovedOvertimeMins / 60) * 100) / 100
            });
        }

        // 8. Process Leaves
        let paidLeaveDays = 0;
        let unpaidLeaveDays = 0;
        for (const l of leaveRows) {
            const days = Number(l.total_days) || 1;
            const isUnpaid = l.is_paid === false ||
                String(l.leave_type || '').toLowerCase().includes('unpaid') ||
                String(l.leave_type || '').toLowerCase().includes('lop') ||
                String(l.reason || '').toLowerCase().includes('unpaid') ||
                String(l.reason || '').toLowerCase().includes('lop');
            if (isUnpaid) {
                unpaidLeaveDays += days;
            } else {
                paidLeaveDays += days;
            }
        }

        // Detect missing attendance days on scheduled working days
        for (let d = new Date(startObj); d <= endObj; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay();
            const dateKey = d.toISOString().split('T')[0];
            if (dayOfWeek !== 0 && dayOfWeek !== 6 && !holidayDates.has(dateKey)) {
                if (!attendedDates.has(dateKey)) {
                    const coveredByLeave = leaveRows.some(lr => {
                        const ls = new Date(lr.start_date).toISOString().split('T')[0];
                        const le = new Date(lr.end_date).toISOString().split('T')[0];
                        return dateKey >= ls && dateKey <= le;
                    });
                    if (!coveredByLeave) {
                        absentDays += 1;
                    }
                }
            }
        }

        // Effective Loss of Pay (LOP) Days
        const effectiveLopDays = unpaidLeaveDays + absentDays + (halfDays * 0.5);

        // 9. Financial Salary Breakdown
        const basicSalary = Number(empConfig.basic_salary) || 0;
        let calculatedEarnings = basicSalary;
        let calculatedDeductions = 0;

        const itemizedEarnings: Record<string, number> = { basic: basicSalary };
        for (const comp of (empConfig.earnings_components || [])) {
            let amt = 0;
            if (comp.calculation_type === 'fixed') {
                amt = Number(comp.amount) || 0;
            } else if (comp.calculation_type === 'percentage') {
                const base = comp.percentage_of === 'gross' ? calculatedEarnings : basicSalary;
                amt = (base * (Number(comp.percentage) || 0)) / 100;
            }
            amt = Math.round(amt * 100) / 100;
            calculatedEarnings += amt;
            itemizedEarnings[comp.name || 'allowance'] = amt;
        }

        const grossSalary = calculatedEarnings;

        // Daily Rate & Hourly Rate
        const perDayRate = Math.round((grossSalary / standardWorkingDays) * 100) / 100;
        const hourlyRate = Math.round((perDayRate / 8.0) * 100) / 100;

        // Loss of Pay (LOP) Deduction calculation
        const lopDeduction = Math.round(perDayRate * effectiveLopDays * 100) / 100;

        // Overtime Pay calculation
        const approvedOvertimeHours = Math.round((totalApprovedOvertimeMinutes / 60) * 100) / 100;
        const totalOvertimeHours = Math.round((totalOvertimeMinutes / 60) * 100) / 100;
        const overtimeMultiplier = Number(empConfig.overtime_rate) || 1.5;
        const overtimeRate = Math.round(hourlyRate * overtimeMultiplier * 100) / 100;

        let overtimePay = 0;
        if (empConfig.overtime_eligible && approvedOvertimeHours > 0) {
            overtimePay = Math.round(hourlyRate * approvedOvertimeHours * overtimeMultiplier * 100) / 100;
        }

        // Deductions breakdown
        const itemizedDeductions: Record<string, number> = {
            lop_deduction: lopDeduction
        };
        calculatedDeductions += lopDeduction;

        for (const comp of (empConfig.deductions_components || [])) {
            let amt = 0;
            if (comp.calculation_type === 'fixed') {
                amt = Number(comp.amount) || 0;
            } else if (comp.calculation_type === 'percentage') {
                const base = comp.percentage_of === 'basic' ? basicSalary : grossSalary;
                amt = (base * (Number(comp.percentage) || 0)) / 100;
            }
            amt = Math.round(amt * 100) / 100;
            calculatedDeductions += amt;
            itemizedDeductions[comp.name || 'deduction'] = amt;
        }

        // Active Loans
        let loanDeduction = 0;
        try {
            const loanRows = await connection.query(
                `SELECT monthly_installment FROM payroll_loans WHERE employee_id::text = $1::text AND status = 'Active'`,
                [employeeId]
            );
            for (const lr of (loanRows || [])) {
                loanDeduction += Number(lr.monthly_installment) || 0;
            }
        } catch (e) {}

        if (loanDeduction > 0) {
            calculatedDeductions += loanDeduction;
            itemizedDeductions['loan_repayment'] = loanDeduction;
        }

        // Approved Reimbursements
        let reimbursementAmount = 0;
        try {
            const reimbRows = await connection.query(
                `SELECT amount FROM payroll_reimbursements WHERE employee_id::text = $1::text AND status = 'Approved' AND expense_date >= $2 AND expense_date <= $3`,
                [employeeId, startStr, endStr]
            );
            for (const rr of (reimbRows || [])) {
                reimbursementAmount += Number(rr.amount) || 0;
            }
        } catch (e) {}

        const totalWorkedHours = Math.round((totalWorkedMinutes / 60) * 100) / 100;
        const eligibleHours = standardWorkingDays * 8;
        const shortfallHours = Math.max(0, Math.round((eligibleHours - totalWorkedHours) * 100) / 100);

        const totalEarnings = grossSalary + overtimePay + reimbursementAmount;
        const totalDeductions = calculatedDeductions;
        const netSalary = Math.max(0, Math.round((totalEarnings - totalDeductions) * 100) / 100);

        return {
            empConfig,
            period: {
                month,
                year,
                start_date: startStr,
                end_date: endStr,
                calendar_days: totalCalendarDays,
                working_days: standardWorkingDays,
                weekend_days: weekendDays,
                public_holidays: publicHolidayCount,
            },
            attendance_summary: {
                scheduled_working_days: standardWorkingDays,
                present_days: presentDays,
                absent_days: absentDays,
                half_days: halfDays,
                late_days: lateDays,
                paid_leave_days: paidLeaveDays,
                unpaid_leave_days: unpaidLeaveDays,
                effective_lop_days: effectiveLopDays,
                worked_hours: totalWorkedHours,
                eligible_hours: eligibleHours,
                shortfall_hours: shortfallHours,
                overtime_hours: totalOvertimeHours,
                approved_overtime_hours: approvedOvertimeHours,
            },
            rates: {
                daily_rate: perDayRate,
                hourly_rate: hourlyRate,
                overtime_multiplier: overtimeMultiplier,
                overtime_rate: overtimeRate,
            },
            earnings_breakdown: itemizedEarnings,
            deductions_breakdown: itemizedDeductions,
            overtime_pay: overtimePay,
            reimbursements: reimbursementAmount,
            lop_deduction: lopDeduction,
            gross_salary: grossSalary,
            total_earnings: totalEarnings,
            total_deductions: totalDeductions,
            net_salary: netSalary,
            daily_attendance_log: dailyLogs,
        };
    }

    /**
     * Preview Payroll Calculation for an employee without persisting to database.
     */
    async previewPayrollCalculation(tenantId: string, dto: {
        employee_id: string;
        month: number;
        year: number;
        start_date?: string;
        end_date?: string;
    }) {
        const connection = await this.getConnection(tenantId);
        const detailsRepo = connection.getRepository(EmployeePayrollDetails);

        const month = Number(dto.month) || (new Date().getMonth() + 1);
        const year = Number(dto.year) || new Date().getFullYear();

        const empConfig = await detailsRepo.findOne({
            where: { employee_id: dto.employee_id, is_active: true }
        });

        if (!empConfig) {
            throw new NotFoundException(`No active payroll configuration found for employee ${dto.employee_id}`);
        }

        const calc = await this.calculateSingleEmployeeEngine(
            connection,
            empConfig,
            month,
            year,
            dto.start_date,
            dto.end_date
        );

        return {
            success: true,
            data: {
                employee: {
                    id: empConfig.employee_id,
                    name: empConfig.employee_name,
                    code: empConfig.employee_code,
                    department: empConfig.department,
                    designation: empConfig.designation,
                    currency: empConfig.currency || 'INR'
                },
                period: calc.period,
                attendance_summary: calc.attendance_summary,
                rates: calc.rates,
                earnings_breakdown: calc.earnings_breakdown,
                deductions_breakdown: calc.deductions_breakdown,
                totals: {
                    gross_salary: calc.gross_salary,
                    overtime_pay: calc.overtime_pay,
                    reimbursements: calc.reimbursements,
                    total_earnings: calc.total_earnings,
                    lop_deduction: calc.lop_deduction,
                    total_deductions: calc.total_deductions,
                    net_salary: calc.net_salary
                },
                daily_attendance_log: calc.daily_attendance_log
            }
        };
    }

    /**
     * Automatic Attendance-Based Payroll Calculation Engine
     * Completely dynamic and resilient against duplicate records.
     */
    async calculateAttendancePayrollForRun(
        tenantId: string,
        dto: {
            month: number;
            year: number;
            batch_name?: string;
            start_date?: string;
            end_date?: string;
            employee_ids?: string[];
            run_id?: string;
        },
        userContext?: any
    ) {
        try {
            const connection = await this.getConnection(tenantId);
            const runRepo = connection.getRepository(PayrollRuns);
            const entryRepo = connection.getRepository(PayrollEntries);
            const detailsRepo = connection.getRepository(EmployeePayrollDetails);
            const snapshotRepo = connection.getRepository(PayrollAttendanceSnapshot);

            const month = Number(dto.month);
            const year = Number(dto.year);

            if (!month || !year || month < 1 || month > 12) {
                throw new HttpException({ success: false, message: 'Valid month (1-12) and year are required' }, HttpStatus.BAD_REQUEST);
            }

            const configRepo = connection.getRepository(PayrollConfiguration);
            const config = (await configRepo.find({ order: { created_at: 'DESC' }, take: 1 }))?.[0];
            const periodCalc = this.periodService.calculatePeriod(month, year, config);

            const startDateStr = dto.start_date || periodCalc.start_date;
            const endDateStr = dto.end_date || periodCalc.end_date;

            // Duplicate Check & Get or Create Payroll Run
            let run: PayrollRuns;
            if (dto.run_id) {
                const found = await runRepo.findOne({ where: { id: dto.run_id } });
                if (!found) throw new NotFoundException(`Payroll run ${dto.run_id} not found`);
                if (found.status === PayrollRunsStatus.LOCKED || found.status === PayrollRunsStatus.PAID) {
                    throw new HttpException({ success: false, message: 'Cannot recalculate a Locked or Paid payroll run.' }, HttpStatus.BAD_REQUEST);
                }
                run = found;
                run.status = PayrollRunsStatus.CALCULATING;
                await runRepo.save(run);
            } else {
                const existingRun = await runRepo.findOne({
                    where: { month, year }
                });

                if (existingRun) {
                    if (existingRun.status === PayrollRunsStatus.LOCKED || existingRun.status === PayrollRunsStatus.PAID) {
                        throw new HttpException(
                            { success: false, message: `Payroll run for ${month}/${year} is already ${existingRun.status}. Recalculation is locked.` },
                            HttpStatus.CONFLICT
                        );
                    }
                    run = existingRun;
                    run.batch_name = dto.batch_name || existingRun.batch_name;
                    run.start_date = startDateStr;
                    run.end_date = endDateStr;
                    run.status = PayrollRunsStatus.CALCULATING;
                    run.processed_by = userContext?.sub || userContext?.userId || 'SYSTEM';
                    run.processed_at = new Date();
                    await runRepo.save(run);
                } else {
                    run = runRepo.create({
                        tenant_id: tenantId,
                        batch_name: dto.batch_name || `Attendance Payroll - ${month}/${year}`,
                        month,
                        year,
                        start_date: startDateStr,
                        end_date: endDateStr,
                        status: PayrollRunsStatus.CALCULATING,
                        processed_by: userContext?.sub || userContext?.userId || 'SYSTEM',
                        processed_at: new Date()
                    });
                    run = await runRepo.save(run);
                }
            }

            // Fetch Target Employee Payroll Configurations
            const detailsQb = detailsRepo.createQueryBuilder('ep')
                .where('ep.is_active = :active', { active: true });

            if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
                detailsQb.andWhere('ep.tenant_id = :tenantId', { tenantId });
            }

            if (dto.employee_ids && dto.employee_ids.length > 0) {
                detailsQb.andWhere('ep.employee_id IN (:...ids)', { ids: dto.employee_ids });
            }

            const configuredEmployees = await detailsQb.getMany();

            if (configuredEmployees.length === 0) {
                throw new HttpException(
                    { success: false, message: 'No active employee payroll details configured. Please configure employee payroll details first.' },
                    HttpStatus.BAD_REQUEST
                );
            }

            let totalGrossAccum = 0;
            let totalDeductionsAccum = 0;
            let totalNetAccum = 0;
            let totalOvertimeAccum = 0;
            let totalLopAccum = 0;
            const generatedEntries: PayrollEntries[] = [];

            for (const empConfig of configuredEmployees) {
                const calc = await this.calculateSingleEmployeeEngine(
                    connection,
                    empConfig,
                    month,
                    year,
                    startDateStr,
                    endDateStr
                );

                const employeeId = empConfig.employee_id;

                // Find or create Payslip Entry for this run and employee (prevent duplicate payslips)
                let entry = await entryRepo.findOne({
                    where: { payroll_run_id: run.id, employee_id: employeeId }
                });

                const payslipNum = entry?.payslip_number || `PS-${year}${String(month).padStart(2, '0')}-${(empConfig.employee_code || 'EMP').toUpperCase()}`;

                const breakdownJson = {
                    period: {
                        ...calc.period,
                        period_label: periodCalc.period_label,
                        generation_date: periodCalc.generation_date
                    },
                    attendance_summary: calc.attendance_summary,
                    earnings_breakdown: calc.earnings_breakdown,
                    deductions_breakdown: calc.deductions_breakdown,
                    rates: calc.rates,
                    overtime_pay: calc.overtime_pay,
                    reimbursements: calc.reimbursements,
                    lop_deduction: calc.lop_deduction,
                    gross_salary: calc.gross_salary,
                    total_earnings: calc.total_earnings,
                    total_deductions: calc.total_deductions,
                    net_salary: calc.net_salary
                };

                if (!entry) {
                    entry = entryRepo.create({
                        tenant_id: tenantId,
                        payroll_run_id: run.id,
                        employee_id: employeeId,
                        employee_name: empConfig.employee_name,
                        employee_code: empConfig.employee_code,
                        department: empConfig.department,
                        designation: empConfig.designation,
                        payslip_number: payslipNum,
                        batch_name: run.batch_name,
                        start_date: startDateStr,
                        end_date: endDateStr,
                        basic_salary: String(empConfig.basic_salary || 0),
                        hra: String(calc.earnings_breakdown['HRA'] || calc.earnings_breakdown['House Rent Allowance'] || 0),
                        allowances: String(calc.gross_salary - Number(empConfig.basic_salary || 0)),
                        bonuses: String(calc.earnings_breakdown['Bonus'] || 0),
                        overtime: String(calc.overtime_pay),
                        overtime_hours: calc.attendance_summary.overtime_hours,
                        reimbursements: String(calc.reimbursements),
                        other_earnings: '0',
                        gross_salary: String(calc.gross_salary),
                        total_earnings: String(calc.total_earnings),
                        income_tax: String(calc.deductions_breakdown['Income Tax'] || calc.deductions_breakdown['TDS'] || 0),
                        provident_fund: String(calc.deductions_breakdown['Provident Fund'] || calc.deductions_breakdown['PF'] || 0),
                        professional_tax: String(calc.deductions_breakdown['Professional Tax'] || calc.deductions_breakdown['PT'] || 0),
                        insurance: String(calc.deductions_breakdown['Insurance'] || calc.deductions_breakdown['ESI'] || 0),
                        loan_deduction: String(calc.deductions_breakdown['loan_repayment'] || 0),
                        lop_deduction: String(calc.lop_deduction),
                        other_deductions: '0',
                        total_deductions: String(calc.total_deductions),
                        net_salary: String(calc.net_salary),
                        attendance_days: Math.round(calc.attendance_summary.present_days),
                        working_days: Math.round(calc.attendance_summary.scheduled_working_days),
                        lop_days: Math.round(calc.attendance_summary.effective_lop_days),
                        paid_leave_days: Math.round(calc.attendance_summary.paid_leave_days),
                        worked_hours: calc.attendance_summary.worked_hours,
                        breakdown_json: breakdownJson,
                        status: PayslipStatus.CALCULATED,
                        payment_method: empConfig.payment_mode || 'Bank Transfer',
                        bank_name: empConfig.bank_name || 'Corporate Bank',
                        account_number: empConfig.account_number || '**** **** 4092',
                        generated_at: new Date(),
                        is_active: true
                    });
                } else {
                    Object.assign(entry, {
                        employee_name: empConfig.employee_name,
                        employee_code: empConfig.employee_code,
                        department: empConfig.department,
                        designation: empConfig.designation,
                        basic_salary: String(empConfig.basic_salary || 0),
                        hra: String(calc.earnings_breakdown['HRA'] || calc.earnings_breakdown['House Rent Allowance'] || 0),
                        allowances: String(calc.gross_salary - Number(empConfig.basic_salary || 0)),
                        bonuses: String(calc.earnings_breakdown['Bonus'] || 0),
                        overtime: String(calc.overtime_pay),
                        overtime_hours: calc.attendance_summary.overtime_hours,
                        reimbursements: String(calc.reimbursements),
                        gross_salary: String(calc.gross_salary),
                        total_earnings: String(calc.total_earnings),
                        income_tax: String(calc.deductions_breakdown['Income Tax'] || calc.deductions_breakdown['TDS'] || 0),
                        provident_fund: String(calc.deductions_breakdown['Provident Fund'] || calc.deductions_breakdown['PF'] || 0),
                        professional_tax: String(calc.deductions_breakdown['Professional Tax'] || calc.deductions_breakdown['PT'] || 0),
                        insurance: String(calc.deductions_breakdown['Insurance'] || calc.deductions_breakdown['ESI'] || 0),
                        loan_deduction: String(calc.deductions_breakdown['loan_repayment'] || 0),
                        lop_deduction: String(calc.lop_deduction),
                        total_deductions: String(calc.total_deductions),
                        net_salary: String(calc.net_salary),
                        attendance_days: Math.round(calc.attendance_summary.present_days),
                        working_days: Math.round(calc.attendance_summary.scheduled_working_days),
                        lop_days: Math.round(calc.attendance_summary.effective_lop_days),
                        paid_leave_days: Math.round(calc.attendance_summary.paid_leave_days),
                        worked_hours: calc.attendance_summary.worked_hours,
                        breakdown_json: breakdownJson,
                        status: PayslipStatus.CALCULATED,
                        generated_at: new Date()
                    });
                }

                const savedEntry = await entryRepo.save(entry);
                generatedEntries.push(savedEntry);

                // Save Attendance Snapshot
                let snapshot = await snapshotRepo.findOne({
                    where: { payroll_entry_id: savedEntry.id }
                });

                if (!snapshot) {
                    snapshot = snapshotRepo.create({
                        tenant_id: tenantId,
                        payroll_run_id: run.id,
                        payroll_entry_id: savedEntry.id,
                        employee_id: employeeId,
                        employee_name: empConfig.employee_name,
                        employee_code: empConfig.employee_code,
                        month,
                        year,
                        start_date: startDateStr,
                        end_date: endDateStr,
                        calendar_days: calc.period.calendar_days,
                        working_days: calc.period.working_days,
                        weekly_off_days: calc.period.weekend_days,
                        public_holidays: calc.period.public_holidays,
                        present_days: calc.attendance_summary.present_days,
                        absent_days: calc.attendance_summary.absent_days,
                        paid_leave_days: calc.attendance_summary.paid_leave_days,
                        unpaid_leave_days: calc.attendance_summary.unpaid_leave_days,
                        half_days: calc.attendance_summary.half_days,
                        late_days: calc.attendance_summary.late_days,
                        worked_hours: calc.attendance_summary.worked_hours,
                        eligible_hours: calc.attendance_summary.eligible_hours,
                        overtime_hours: calc.attendance_summary.overtime_hours,
                        daily_attendance_log: calc.daily_attendance_log
                    });
                } else {
                    Object.assign(snapshot, {
                        calendar_days: calc.period.calendar_days,
                        working_days: calc.period.working_days,
                        weekly_off_days: calc.period.weekend_days,
                        public_holidays: calc.period.public_holidays,
                        present_days: calc.attendance_summary.present_days,
                        absent_days: calc.attendance_summary.absent_days,
                        paid_leave_days: calc.attendance_summary.paid_leave_days,
                        unpaid_leave_days: calc.attendance_summary.unpaid_leave_days,
                        half_days: calc.attendance_summary.half_days,
                        late_days: calc.attendance_summary.late_days,
                        worked_hours: calc.attendance_summary.worked_hours,
                        eligible_hours: calc.attendance_summary.eligible_hours,
                        overtime_hours: calc.attendance_summary.overtime_hours,
                        daily_attendance_log: calc.daily_attendance_log
                    });
                }
                await snapshotRepo.save(snapshot);

                totalGrossAccum += calc.gross_salary;
                totalDeductionsAccum += calc.total_deductions;
                totalNetAccum += calc.net_salary;
                totalOvertimeAccum += calc.overtime_pay;
                totalLopAccum += calc.lop_deduction;
            }

            // Update Payroll Run Summary
            run.employees_count = generatedEntries.length;
            run.total_gross = String(Math.round(totalGrossAccum * 100) / 100);
            run.total_deductions = String(Math.round(totalDeductionsAccum * 100) / 100);
            run.total_net = String(Math.round(totalNetAccum * 100) / 100);
            run.total_overtime_pay = String(Math.round(totalOvertimeAccum * 100) / 100);
            run.total_lop_deductions = String(Math.round(totalLopAccum * 100) / 100);
            run.status = PayrollRunsStatus.CALCULATED;
            const updatedRun = await runRepo.save(run);

            // Audit Log
            await this.auditService.log({
                tenantId,
                userId: userContext?.sub || userContext?.userId,
                userName: userContext?.username || userContext?.email,
                action: 'PAYROLL_AUTOMATICALLY_CALCULATED',
                entity: 'PayrollRun',
                entityId: updatedRun.id,
                newValue: updatedRun,
                details: `Calculated attendance payroll for ${generatedEntries.length} employees. Total Net: ${updatedRun.total_net}`
            });

            // Publish Kafka Event
            try {
                await this.eventBus.publish(
                    'hrms.payroll.events',
                    {
                        eventId: randomUUID(),
                        eventType: 'payroll.processing.completed',
                        eventVersion: 1,
                        occurredAt: new Date().toISOString(),
                        tenantId: String(tenantId || 'default'),
                        actor: {
                            userId: userContext?.sub || userContext?.userId,
                            role: userContext?.role,
                        },
                        source: { service: 'payroll-service' },
                        aggregate: { type: 'payroll_run', id: String(updatedRun.id) },
                        payload: {
                            id: updatedRun.id,
                            batchName: updatedRun.batch_name,
                            month: updatedRun.month,
                            year: updatedRun.year,
                            totalEmployees: updatedRun.employees_count,
                            totalGross: updatedRun.total_gross,
                            totalNet: updatedRun.total_net,
                            status: updatedRun.status
                        }
                    },
                    updatedRun.id
                );
            } catch (e) {}

            return {
                success: true,
                message: `Attendance-based payroll calculation completed for ${generatedEntries.length} employee(s).`,
                data: {
                    run: updatedRun,
                    calculated_employees: generatedEntries.length,
                    entries: generatedEntries
                }
            };
        } catch (error: any) {
            this.logger.error('[PayrollCalculationService] Calculation failed:', error);
            throw new HttpException({ success: false, message: error.message || 'Automatic payroll calculation failed' }, error.status || HttpStatus.BAD_REQUEST);
        }
    }

    /**
     * Recalculate single employee in an active/draft payroll run.
     */
    async recalculateEmployee(
        tenantId: string,
        runId: string,
        employeeId: string,
        userContext?: any
    ) {
        const connection = await this.getConnection(tenantId);
        const runRepo = connection.getRepository(PayrollRuns);
        const detailsRepo = connection.getRepository(EmployeePayrollDetails);

        const run = await runRepo.findOne({ where: { id: runId } });
        if (!run) throw new NotFoundException(`Payroll run ${runId} not found`);
        if (run.status === PayrollRunsStatus.LOCKED || run.status === PayrollRunsStatus.PAID) {
            throw new HttpException({ success: false, message: 'Cannot recalculate locked or paid payroll run.' }, HttpStatus.BAD_REQUEST);
        }

        const empConfig = await detailsRepo.findOne({
            where: { employee_id: employeeId, is_active: true }
        });
        if (!empConfig) throw new NotFoundException(`Employee payroll config not found for ${employeeId}`);

        return this.calculateAttendancePayrollForRun(
            tenantId,
            {
                month: run.month,
                year: run.year,
                batch_name: run.batch_name,
                start_date: run.start_date,
                end_date: run.end_date,
                employee_ids: [employeeId],
                run_id: run.id
            },
            userContext
        );
    }
}
