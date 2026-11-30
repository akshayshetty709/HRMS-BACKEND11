import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('payroll_loan_repayments')
export class PayrollLoanRepayments {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ type: 'varchar', nullable: true })
    loan_id: string;

    @Column({ type: 'varchar', nullable: true })
    employee_id: string;

    @Column()
    month: number;

    @Column()
    year: number;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    amount: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    principal_amount: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    interest_amount: string;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    remaining_balance_after: string;

    @Column({ type: 'varchar', nullable: true })
    payroll_entry_id: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;
}
