import { Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Priority_Enum, Status_Enum } from "../enum/notification.enum";
import { Notification_log } from "./notification_log.entity";

@Entity('notification_master')
@Index(['tenant_id', 'recipient_user_id'])
@Index(['recipient_user_id', 'is_read'])
@Index(['tenant_id', 'created_at'])
export class Notification_Master {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ nullable: true })
    tenant_id: string;

    @Column({ type: 'varchar', nullable: true })
    recipient_user_id: string;

    @Column({ type: 'varchar', nullable: true })
    actor_user_id?: string;

    @Column({ type: 'varchar', nullable: true })
    notification_type: string; // e.g. 'REQUEST', 'APPROVAL', 'REJECTION', 'ALERT', 'REMINDER', 'INFO', 'SYSTEM'

    @Column({ type: 'varchar', default: 'GENERAL' })
    category: string; // e.g. 'LEAVE', 'ATTENDANCE', 'PAYROLL', 'SHIFT', 'ASSET', 'HELPDESK', 'TASK'

    @Column({ type: 'varchar', default: 'system' })
    module: string; // e.g. 'leave', 'attendance', 'payroll', 'shift', 'asset', 'ticket'

    @Column({ type: 'varchar', nullable: true })
    event?: string; // e.g. 'leave.request.created', 'shift.approved', 'attendance.missed_clock_out'

    @Column({ type: 'varchar' })
    title: string;

    @Column({ type: 'text' })
    message_body: string;

    @Column({ type: 'enum', default: Priority_Enum.NORMAL, enum: Priority_Enum })
    priority: Priority_Enum;

    @Column({ type: 'varchar', default: 'IN_APP' })
    channel: string;

    @Column({ type: 'enum', default: Status_Enum.IN_PROGRESS, enum: Status_Enum })
    status: Status_Enum;

    @Column({ type: 'varchar', nullable: true })
    entity_type?: string;

    @Column({ type: 'varchar', nullable: true })
    entity_id?: string;

    @Column({ type: 'varchar', nullable: true })
    action_url?: string;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: any;

    @Column({ type: 'boolean', default: false })
    is_read: boolean;

    @Column({ type: 'timestamptz', nullable: true })
    read_at?: Date;

    @UpdateDateColumn({ type: 'timestamptz', nullable: true })
    scheduled_at?: Date;

    @UpdateDateColumn({ type: 'timestamptz', nullable: true })
    sent_at?: Date;

    @Column({ nullable: true })
    created_by?: string;

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at: Date;

    @Column({ type: 'timestamptz', nullable: true })
    expires_at?: Date;

    @OneToMany(() => Notification_log, (data) => data.notification, { cascade: true })
    log: Notification_log[];
}