import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum LoanStatus {
    DRAFT = 'Draft',
    REQUESTED = 'Requested',
    UNDER_REVIEW = 'Under Review',
    APPROVED = 'Approved',
    REJECTED = 'Rejected',
    ACTIVE = 'Active',
    COMPLETED = 'Completed',
    CANCELLED = 'Cancelled',
}

export enum LoanType {
    LOAN = 'Personal Loan',
    SALARY_ADVANCE = 'Salary Advance',
    HOME_LOAN = 'Home Loan',
    EDUCATION_LOAN = 'Education Loan',
    EMERGENCY_ADVANCE = 'Emergency Advance',
}

@Entity('payroll_loans')
export class PayrollLoans {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ type: 'varchar', nullable: true })
    employee_id: string;

    @Column({ default: 'Employee' })
    employee_name: string;

    @Column({ default: 'PEP00' })
    employee_code: string;

    @Column({ nullable: true })
    department: string;

    @Column({
        type: 'varchar',
        default: LoanType.LOAN
    })
    loan_type: LoanType;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    amount: string;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    interest_rate: string;

    @Column({ type: 'int', default: 12 })
    repayment_months: number;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    monthly_deduction: string;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    total_payable: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    paid_amount: string;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    remaining_balance: string;

    @Column({ type: 'date', nullable: true })
    start_date: string;

    @Column({ type: 'date', nullable: true })
    end_date: string;

    @Column({ type: 'text', nullable: true })
    reason: string;

    @Column({
        type: 'varchar',
        default: LoanStatus.REQUESTED
    })
    status: LoanStatus;

    @Column({ type: 'varchar', nullable: true })
    approved_by: string;

    @Column({ nullable: true })
    approved_by_name: string;

    @Column({ type: 'timestamptz', nullable: true })
    approved_at: Date;

    @Column({ type: 'text', nullable: true })
    rejection_reason: string;

    @Column({ type: 'text', nullable: true })
    approval_comments: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
