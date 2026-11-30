import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { JobRequisition } from "./job_requisition.entity";

@Entity('job_posting')
export class JobPosting {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant_id: string;

    @Column()
    posting_title: string;

    @Column()
    description: string;

    @Column()
    posting_channel: string;

    @Column()
    is_internal: boolean;

    @Column()
    is_external: boolean;

    @Column()
    published_at: Date;

    @Column()
    expiry_date: Date;

    @Column()
    status: string;

    @ManyToOne(() => JobRequisition)
    @JoinColumn({ name: 'jobrequistion_id' })
    jobRequisition: JobRequisition;
}