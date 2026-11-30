import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum ContractStatus {
    DRAFT = 'Draft',
    ACTIVE = 'Active',
    EXPIRING = 'Expiring',
    EXPIRED = 'Expired',
    RENEWED = 'Renewed',
    TERMINATED = 'Terminated',
}

export enum ContractType {
    FULL_TIME = 'Full Time',
    PART_TIME = 'Part Time',
    CONTRACT = 'Contract',
    PROBATION = 'Probation',
    INTERNSHIP = 'Internship',
}

@Entity('payroll_contracts')
export class PayrollContracts {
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

    @Column({ nullable: true })
    designation: string;

    @Column({ default: 'Standard Employment Contract' })
    contract_title: string;

    @Column({
        type: 'varchar',
        default: ContractType.FULL_TIME
    })
    contract_type: ContractType;

    @Column({ type: 'numeric', precision: 12, scale: 2 })
    salary: string;

    @Column({ type: 'date', nullable: true })
    start_date: string;

    @Column({ type: 'date', nullable: true })
    end_date: string;

    @Column({ type: 'date', nullable: true })
    renewal_date: string;

    @Column({
        type: 'varchar',
        default: ContractStatus.ACTIVE
    })
    status: ContractStatus;

    @Column({ type: 'text', nullable: true })
    terms: string;

    @Column({ type: 'text', nullable: true })
    compensation_details: string;

    @Column({ nullable: true })
    document_url: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
