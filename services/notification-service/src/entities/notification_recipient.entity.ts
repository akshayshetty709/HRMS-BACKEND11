import { Delivery_Enum } from "../enum/notification.enum";
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";


@Entity('notification_recipient')

export class Notification_Recipient{
    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @Column()
    notification_id:string;

    @Column()
    recipient_id:string;

    @Column({type:'varchar'}) //it will become enum
    recipient_type:string

    @Column({type:'enum',default:Delivery_Enum.UNREAD,enum:Delivery_Enum})
    delivery_status:Delivery_Enum;

    @CreateDateColumn({type:'timestamptz',nullable:true})
    delivered_at:Date;

    @UpdateDateColumn({type:'timestamptz',nullable:true})
    read_at:Date;
}