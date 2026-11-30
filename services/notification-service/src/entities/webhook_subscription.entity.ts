import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity('webhook_subscriptions')
export class WebhookSubscription {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default' })
    tenant_id: string;

    @Column({ type: 'varchar', default: 'Webhook Endpoint' })
    name: string;

    @Column({ type: 'varchar' })
    url: string;

    @Column({ type: 'simple-array', default: '' })
    events: string[];

    @Column({ type: 'varchar', nullable: true })
    secret: string;

    @Column({ type: 'boolean', default: true })
    is_active: boolean;

    @Column({ type: 'int', default: 3 })
    retry_limit: number;

    @Column({ type: 'jsonb', nullable: true })
    custom_headers: Record<string, string>;

    @Column({ type: 'varchar', nullable: true })
    created_by: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at: Date;
}
