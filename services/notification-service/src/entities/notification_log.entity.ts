import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Notification_Master } from "./notification_master.entity";

@Entity('notification_log')

export class Notification_log {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant_id: string;

    // @Column()
    // notification_id:string; // many to one

    @ManyToOne(() => Notification_Master, (data) => data.id)
    @JoinColumn({ name: 'notification_id' })
    notification: Notification_Master

    @Column({ type: 'varchar' })
    channel: string;

    @Column({ type: 'text' })
    provider_responce: string;

    @Column({ type: 'varchar' })
    status_code: string;

    @Column({ type: 'text' })
    error_message: string;

    @Column({ type: 'int' })
    attempt_count: number;

    @Column({ type: 'timestamptz', nullable: true })
    logged_at: Date;

}