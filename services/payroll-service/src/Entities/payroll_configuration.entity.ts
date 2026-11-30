import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity('payroll_configuration')
export class PayrollConfiguration {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ default: true })
    auto_generation_enabled: boolean;

    @Column({ default: 28 })
    generation_day: number;

    @Column({ default: true })
    auto_email_delivery: boolean;

    @Column({ default: 5 })
    locking_days_after_generation: number;

    @Column({ default: true })
    approval_required: boolean;

    @Column({ default: 'monthly' })
    pay_cycle: string;

    @Column({ default: 'USD' })
    currency: string;

    @Column({ default: '$' })
    currency_symbol: string;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 12.0 })
    pf_employee_percent: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 12.0 })
    pf_employer_percent: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0.75 })
    esi_employee_percent: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 3.25 })
    esi_employer_percent: number;

    @Column({ default: 'Silicon Valley Bank' })
    disbursement_bank_name: string;

    @Column({ default: 'CALENDAR_MONTH' })
    payroll_period_type: string;

    @Column({ default: 1 })
    payroll_period_start_day: number;

    @Column({ default: 0 })
    payroll_period_end_day: number;

    @Column({ default: 30 })
    payroll_generation_day: number;

    @Column({ default: 'default_enterprise_v1' })
    payslip_template_id: string;

    @Column({ type: 'jsonb', nullable: true, default: {} })
    payslip_template_config: Record<string, any>;

    @Column({ nullable: true })
    company_name: string;

    @Column({ nullable: true })
    company_address: string;

    @Column({ nullable: true })
    company_email: string;

    @Column({ nullable: true })
    company_logo_url: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
