import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('notification_audit_trail')

export class Notification_Audit_Trail{

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @Column()
    notification_id:string;

    @Column({type:'varchar',nullable:true})
    action:string;

    @Column()
    performed_by:string;

    @Column({type:'text'})
    old_value:string;

    @Column({type:'text',nullable:true})
    new_value:string;

    @Column({type:'timestamptz',nullable:true})
    performed_at:Date;
}