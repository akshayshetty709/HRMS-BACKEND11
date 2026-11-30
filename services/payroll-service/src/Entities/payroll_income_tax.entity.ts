import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum TaxRegime {
    NEW = 'New Regime',
    OLD = 'Old Regime',
}

export enum TaxStatus {
    DRAFT = 'Draft',
    SUBMITTED = 'Submitted',
    UNDER_REVIEW = 'Under Review',
    APPROVED = 'Approved',
    REJECTED = 'Rejected',
}

@Entity('payroll_income_tax')
export class PayrollIncomeTax {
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

    @Column({ default: '2026-2027' })
    tax_year: string;

    @Column({
        type: 'varchar',
        default: TaxRegime.NEW
    })
    regime: TaxRegime;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    gross_income: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 50000 })
    standard_deduction: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    section_80c: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    section_80d: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    other_exemptions: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    taxable_income: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    total_tax: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    tax_paid_to_date: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    monthly_tds: string;

    @Column({
        type: 'varchar',
        default: TaxStatus.SUBMITTED
    })
    status: TaxStatus;

    @Column({ type: 'varchar', nullable: true })
    approved_by: string;

    @Column({ nullable: true })
    approved_by_name: string;

    @Column({ type: 'timestamptz', nullable: true })
    approved_at: Date;

    @Column({ type: 'text', nullable: true })
    rejection_reason: string;

    @Column({ type: 'text', array: true, default: '{}' })
    document_urls: string[];

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
