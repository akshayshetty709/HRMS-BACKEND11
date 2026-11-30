import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('payroll_audit_logs')
export class PayrollAuditLogs {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ type: 'varchar', nullable: true })
    user_id: string;

    @Column({ default: 'System' })
    user_name: string;

    @Column()
    action: string;

    @Column()
    entity: string;

    @Column({ nullable: true })
    entity_id: string;

    @Column({ type: 'jsonb', nullable: true })
    previous_value: any;

    @Column({ type: 'jsonb', nullable: true })
    new_value: any;

    @Column({ type: 'text', nullable: true })
    details: string;

    @Column({ nullable: true })
    ip_address: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;
}
