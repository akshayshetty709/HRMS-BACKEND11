import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { JobRequisition } from "./job_requisition.entity";


@Entity('hiring_analytics')
export class HiringAnalytics {

    @PrimaryGeneratedColumn('uuid')
    id:string;

    @Column()
    tenant_id:string;

    @ManyToOne(()=> JobRequisition,(require)=> require.requirehire)
    @JoinColumn({name:'requisition_id'})
     requisition_id:JobRequisition;


    @Column({type:'int'})
    total_applications:number;

  @Column({ type:'int', nullable:true })
shortlisted_count:number;

    @Column({type:'int'})
    offer_count:number;

    @Column({type:'int'})
    hire_count:number;

    @Column({type:'int'})
    time_to_hire_days:number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
cost_per_hire: number;
}