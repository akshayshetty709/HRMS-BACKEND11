import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_audit_logs')
export class TenantAuditLog {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    actor_user_id!: string;

    @Column({ nullable: true })
    tenant_id!: string;

    @Column()
    action!: string;

    @Column({ nullable: true })
    resource!: string;

    @Column({ nullable: true })
    resource_id!: string;

    @Column({ nullable: true })
    permission!: string;

    @Column({ nullable: true })
    result!: string; // 'ALLOW' | 'DENY'

    @Column({ nullable: true })
    ip_address!: string;

    @Column({ nullable: true })
    user_agent!: string;

    @Column({ type: 'jsonb', nullable: true })
    metadata!: any;

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at!: Date;
}
