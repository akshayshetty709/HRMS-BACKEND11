import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";


@Entity('notification_template')

export class Notification_Template{

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @Column({type:'varchar',nullable:true})
    template_name:string;

    @Column({type:'varchar'})
    channel:string;

    @Column({type:'varchar'})
    subject_template:string;

    @Column({type:'text'})
    body_template:string;

    @Column({type:'boolean',default:true})
    is_active:boolean;

    @CreateDateColumn({type:'timestamptz'})
    created_at:Date;
}