import { Retry_Status_Enum } from "../enum/notification.enum";
import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";


@Entity('notification_retry_queue')

export class Notification_Retry_Queue {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant_id: string;

    @Column()
    notification_id: string;

    @UpdateDateColumn({ type: 'timestamptz', nullable: true })
    next_retry_at: Date;

    @Column({ type: 'int', nullable: true })
    retry_count: number;

    @Column({ type: 'int' })
    max_retries: number;

    @Column({ type: 'enum', default: Retry_Status_Enum.PENDING, enum: Retry_Status_Enum })
    status: Retry_Status_Enum;
}