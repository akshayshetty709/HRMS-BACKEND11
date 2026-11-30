import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum ComponentType {
    EARNING = 'earning',
    DEDUCTION = 'deduction'
}

export enum CalculationType {
    FIXED = 'fixed',
    PERCENTAGE = 'percentage'
}

export enum PercentageOf {
    BASIC = 'Basic Pay',
    GROSS = 'Gross Pay',
    WORK_TYPE = 'Work Type',
}

@Entity('payroll_components')
export class PayrollComponents {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column()
    component_name: string;

    @Column({ nullable: true })
    component_code: string;

    @Column({ type: 'varchar', default: ComponentType.EARNING })
    component_type: ComponentType;

    @Column({ type: 'varchar', default: CalculationType.FIXED })
    calculation_type: CalculationType;

    @Column({ type: 'varchar', default: 'Basic Pay', nullable: true })
    percentage_of: string;

    @Column({ type: 'varchar', default: 'Basic Pay', nullable: true })
    based_on: string;

    @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
    default_amount: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0, nullable: true })
    rate: number;

    @Column({ default: true })
    taxable: boolean;

    @Column({ default: false })
    is_condition_based: boolean;

    @Column({ nullable: true })
    condition: string;

    @Column({ default: false })
    is_fixed: boolean;

    @Column({ default: false })
    is_statutory: boolean;

    @Column({ type: 'text', array: true, default: '{}' })
    excluded_employees: string[];

    @Column({ type: 'text', array: true, default: '{}' })
    excluded_departments: string[];

    @Column({ default: true })
    is_global: boolean;

    @Column({ default: true })
    is_active: boolean;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}