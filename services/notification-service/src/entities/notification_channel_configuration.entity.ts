import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";


@Entity('channel_configuration')

export class Channel_Configuration{

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @Column({type:'varchar'})
    channel_type:string;

    @Column({type:'varchar'})
    provider_name:string;

    @Column({type:'text'})
    api_key_encrypted:string;
    
    @Column({type:'varchar'})
    sender_identity:string;

    @Column({type:'boolean',default:true})
    is_enabled:boolean;

    @CreateDateColumn({type:'timestamptz'})
    created_at:Date;
}