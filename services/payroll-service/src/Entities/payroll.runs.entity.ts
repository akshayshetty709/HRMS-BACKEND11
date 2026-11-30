import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum PayrollRunsStatus {
    DRAFT = 'draft',
    CALCULATING = 'calculating',
    CALCULATED = 'calculated',
    REVIEW = 'review',
    CONFIRMED = 'confirmed',
    APPROVED = 'approved',
    LOCKED = 'locked',
    PAID = 'paid',
    FAILED = 'failed',
}

@Entity('payroll_runs')
export class PayrollRuns {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ default: 'Standard Monthly Payroll' })
    batch_name: string;

    @Column()
    month: number;

    @Column()
    year: number;

    @Column({ type: 'date', nullable: true })
    start_date: string;

    @Column({ type: 'date', nullable: true })
    end_date: string;

    @Column({
        type: 'varchar',
        default: PayrollRunsStatus.DRAFT
    })
    status: PayrollRunsStatus;

    @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
    total_gross: string;

    @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
    total_deductions: string;

    @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
    total_net: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    total_overtime_pay: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    total_lop_deductions: string;

    @Column({ type: 'int', default: 0 })
    employees_count: number;

    @Column({ type: 'text', nullable: true })
    notes: string;

    @Column({ type: 'varchar', nullable: true })
    processed_by: string;

    @Column({ type: 'timestamptz', nullable: true })
    processed_at: Date;

    @Column({ type: 'varchar', nullable: true })
    confirmed_by: string;

    @Column({ type: 'timestamptz', nullable: true })
    confirmed_at: Date;

    @Column({ type: 'varchar', nullable: true })
    approved_by: string;

    @Column({ type: 'timestamptz', nullable: true })
    approved_at: Date;

    @Column({ type: 'varchar', nullable: true })
    locked_by: string;

    @Column({ type: 'timestamptz', nullable: true })
    locked_at: Date;

    @Column({ type: 'timestamptz', nullable: true })
    paid_at: Date;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}