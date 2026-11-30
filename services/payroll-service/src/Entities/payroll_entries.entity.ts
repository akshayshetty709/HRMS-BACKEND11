import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { PayrollRuns } from "./payroll.runs.entity";

export enum PayslipStatus {
    DRAFT = 'Draft',
    CALCULATED = 'Calculated',
    REVIEW_ONGOING = 'Review Ongoing',
    CONFIRMED = 'Confirmed',
    PAID = 'Paid',
    LOCKED = 'Locked',
}

@Entity('payroll_entries')
export class PayrollEntries {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @ManyToOne(() => PayrollRuns, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'payroll_run_id' })
    payroll_run: PayrollRuns;

    @Column({ type: 'varchar', nullable: true })
    payroll_run_id: string;

    @Column({ type: 'varchar', nullable: true, default: '00000000-0000-0000-0000-000000000000' })
    employee_id: string;

    @Column({ default: 'Employee' })
    employee_name: string;

    @Column({ default: 'PEP00' })
    employee_code: string;

    @Column({ nullable: true })
    department: string;

    @Column({ nullable: true })
    designation: string;

    @Column({ nullable: true })
    payslip_number: string;

    @Column({ default: 'Monthly Payroll Batch' })
    batch_name: string;

    @Column({ type: 'date', nullable: true })
    start_date: string;

    @Column({ type: 'date', nullable: true })
    end_date: string;

    // --- EARNINGS ---
    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    basic_salary: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    hra: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    allowances: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    bonuses: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    overtime: string;

    @Column({ type: 'numeric', precision: 8, scale: 2, default: 0 })
    overtime_hours: number;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    reimbursements: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    other_earnings: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    gross_salary: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    total_earnings: string;

    // --- DEDUCTIONS ---
    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    income_tax: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    provident_fund: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    professional_tax: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    insurance: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    loan_deduction: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    lop_deduction: string; // Loss of Pay deduction

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    late_deduction: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    other_deductions: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    total_deductions: string;

    // --- NET SALARY ---
    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    net_salary: string;

    // --- ATTENDANCE SNAPSHOT FIELDS ---
    @Column({ type: 'int', default: 30 })
    attendance_days: number;

    @Column({ type: 'int', default: 30 })
    working_days: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    lop_days: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    paid_leave_days: number;

    @Column({ type: 'numeric', precision: 8, scale: 2, default: 0 })
    worked_hours: number;

    // Structured JSON for exact itemized breakdown
    @Column({ type: 'jsonb', default: {} })
    breakdown_json: Record<string, any>;

    @Column({
        type: 'varchar',
        default: PayslipStatus.DRAFT
    })
    status: PayslipStatus;

    @Column({ default: 'Bank Transfer' })
    payment_method: string;

    @Column({ nullable: true })
    bank_name: string;

    @Column({ nullable: true })
    account_number: string;

    @Column({ default: 'default_enterprise_v1' })
    template_version: string;

    @Column({ nullable: true })
    pdf_url: string;

    @Column({ default: false })
    sent_email: boolean;

    @Column({ default: 'PENDING' })
    email_status: string;

    @Column({ type: 'timestamptz', nullable: true })
    sent_at: Date;

    @Column({ type: 'text', nullable: true })
    email_error: string | null;

    @Column({ type: 'timestamptz', nullable: true })
    generated_at: Date;

    @Column({ default: true })
    is_active: boolean;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}