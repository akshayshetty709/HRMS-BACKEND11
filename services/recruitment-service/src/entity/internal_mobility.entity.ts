import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { JobRequisition } from "./job_requisition.entity";

export enum Status {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected'
}

@Entity('internal_mobility')
export class InternalMobility {

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;



    @Column()
    employee_id:string;

    @ManyToOne(()=> JobRequisition , (jobre)=>jobre.requiremobility)
    @JoinColumn({name:'requisition_id'})
    requisition_id:JobRequisition;

    @Column({type:'enum',enum:Status,default:Status.APPROVED})
    application_status:Status;


    @Column({type:'timestamp'})
    applied_at:Date;

}