import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum PayrollStatus {
    ACTIVE = 'active',
    INACTIVE = 'inactive',
    ON_HOLD = 'on_hold',
    PROBATION = 'probation',
    SUSPENDED = 'suspended',
}

export enum OvertimeRateType {
    MULTIPLIER = 'multiplier',
    HOURLY = 'hourly',
    FIXED = 'fixed',
}

@Entity('employee_payroll_details')
export class EmployeePayrollDetails {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ type: 'varchar', nullable: false })
    employee_id!: string;

    @Column({ default: 'Employee' })
    employee_name!: string;

    @Column({ default: 'PEP00' })
    employee_code!: string;

    @Column({ nullable: true })
    department!: string;

    @Column({ nullable: true })
    designation!: string;

    @Column({ default: 'Full Time' })
    employment_type!: string;

    @Column({ type: 'date', nullable: true })
    joining_date!: string;

    @Column({
        type: 'varchar',
        default: PayrollStatus.ACTIVE
    })
    payroll_status!: PayrollStatus;

    @Column({ type: 'varchar', nullable: true })
    salary_structure_id!: string;

    @Column({ nullable: true })
    salary_structure_name!: string;

    // --- SALARY SUMMARY ---
    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    basic_salary: number;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    gross_salary: number;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    net_salary: number;

    @Column({ default: 'USD' })
    currency: string;

    // --- CONFIGURABLE COMPONENTS JSON ---
    // Stores specific custom earnings & deductions allowances for this employee
    @Column({ type: 'jsonb', default: [] })
    earnings_components: Array<{
        component_id?: string;
        name: string;
        calculation_type: 'fixed' | 'percentage' | 'formula';
        amount?: number;
        percentage?: number;
        percentage_of?: 'basic' | 'gross';
        is_taxable?: boolean;
    }>;

    @Column({ type: 'jsonb', default: [] })
    deductions_components: Array<{
        component_id?: string;
        name: string;
        calculation_type: 'fixed' | 'percentage' | 'formula';
        amount?: number;
        percentage?: number;
        percentage_of?: 'basic' | 'gross';
        is_statutory?: boolean;
    }>;

    // --- OVERTIME & ELIGIBILITY ---
    @Column({ default: true })
    overtime_eligible: boolean;

    @Column({
        type: 'varchar',
        default: OvertimeRateType.MULTIPLIER
    })
    overtime_rate_type: OvertimeRateType;

    @Column({ type: 'numeric', precision: 6, scale: 2, default: 1.5 })
    overtime_rate: number;

    @Column({ type: 'varchar', nullable: true })
    shift_id: string;

    // --- PAYMENT & STATUTORY INFO ---
    @Column({ default: 'Bank Transfer' })
    payment_mode: string;

    @Column({ nullable: true })
    bank_name: string;

    @Column({ nullable: true })
    account_number: string;

    @Column({ nullable: true })
    ifsc_code: string;

    @Column({ nullable: true })
    pan_number: string;

    @Column({ nullable: true })
    pf_number: string;

    @Column({ nullable: true })
    uan_number: string;

    @Column({ nullable: true })
    esi_number: string;

    // --- EFFECTIVE DATES ---
    @Column({ type: 'date', nullable: true })
    effective_from: string;

    @Column({ type: 'date', nullable: true })
    effective_to: string;

    @Column({ default: true })
    is_active: boolean;

    @Column({ nullable: true })
    created_by: string;

    @Column({ nullable: true })
    updated_by: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
