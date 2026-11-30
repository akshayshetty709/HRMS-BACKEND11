import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum ReimbursementType {
    REIMBURSEMENT = 'Reimbursement',
    LEAVE_ENCASHMENT = 'Leave Encashment',
    BONUS_ENCASHMENT = 'Bonus Encashment',
}

export enum ReimbursementStatus {
    DRAFT = 'Draft',
    REQUESTED = 'Requested',
    SUBMITTED = 'Submitted',
    UNDER_REVIEW = 'Under Review',
    APPROVED = 'Approved',
    REJECTED = 'Rejected',
    PROCESSING = 'Processing',
    PAID = 'Paid',
    CANCELLED = 'Cancelled',
}

@Entity('payroll_reimbursements')
export class PayrollReimbursements {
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
        default: ReimbursementType.REIMBURSEMENT
    })
    request_type: ReimbursementType;

    @Column({ default: 'General Expense' })
    category: string;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    amount: string;

    @Column({ type: 'date', nullable: true })
    expense_date: string;

    @Column({ type: 'date', nullable: true })
    submission_date: string;

    @Column({ type: 'text', nullable: true })
    description: string;

    @Column({ nullable: true })
    receipt_url: string;

    @Column({
        type: 'varchar',
        default: ReimbursementStatus.REQUESTED
    })
    status: ReimbursementStatus;

    @Column({ type: 'varchar', nullable: true })
    approved_by: string;

    @Column({ nullable: true })
    approved_by_name: string;

    @Column({ type: 'timestamptz', nullable: true })
    approved_at: Date;

    @Column({ type: 'text', nullable: true })
    rejection_reason: string;

    @Column({ type: 'text', nullable: true })
    comments: string;

    @Column({ type: 'timestamptz', nullable: true })
    paid_at: Date;

    @Column({ default: 'Bank Transfer' })
    payment_method: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
