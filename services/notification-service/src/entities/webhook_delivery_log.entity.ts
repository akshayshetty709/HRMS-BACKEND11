import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('webhook_delivery_logs')
export class WebhookDeliveryLog {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true })
    tenant_id: string;

    @Column({ type: 'varchar' })
    subscription_id: string;

    @Column({ type: 'varchar' })
    event: string;

    @Column({ type: 'jsonb', nullable: true })
    payload: any;

    @Column({ type: 'int', nullable: true })
    response_status: number;

    @Column({ type: 'text', nullable: true })
    response_body: string;

    @Column({ type: 'boolean', default: false })
    success: boolean;

    @Column({ type: 'int', default: 1 })
    attempts: number;

    @Column({ type: 'text', nullable: true })
    error_message: string;

    @Column({ type: 'timestamptz', nullable: true })
    delivered_at: Date;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;
}
