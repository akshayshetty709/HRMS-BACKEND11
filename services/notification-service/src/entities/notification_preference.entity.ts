import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";


@Entity('notification_preference')

export class Notification_Preference{

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @Column()
    user_id:string;

    @Column({type:'varchar',nullable:true})
    notification_type:string;

    @Column({type:'boolean',default:true})
    email_enabled:boolean;

    @Column({type:'boolean',default:true})
    sms_enabled:boolean;

    @Column({type:'boolean',default:false})
    push_enabled:boolean;

    @Column({type:'boolean',default:true})
    in_app_enabled:boolean;

    @UpdateDateColumn({type:'timestamptz'})
    updated_at:Date;
}