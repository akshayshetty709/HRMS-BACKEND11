import { title } from "process";
import { Sending_Status, Status_Enum } from "../enum/notification.enum";
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";


@Entity('notification_consumer')

export class Notification_Receiver {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    // @Column()
    // tenant_id: string;

    // @Column()
    // number_id:string;

    @Column()
    title: string;

    @Column()
    user: string;

    @Column({ type: 'enum', default: Sending_Status.SEND, enum: Sending_Status })
    status:Sending_Status;

    @CreateDateColumn({ type: 'timestamptz', nullable: true })
    created_at: Date;
}