import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  OneToMany,
  ManyToOne,
} from 'typeorm';
import { InternalMobility } from './internal_mobility.entity';
import { HiringAnalytics } from './hiring_analytics.entity';
import { JobPosting } from './job_posting.entity';

export enum Status{

  APPROVED = 'approved',
  REJECTED = 'rejected'
}


@Entity('job_requisition')
export class JobRequisition {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'varchar', length: 50 })
  requisition_code: string;

  @Column({  })
  department_id: string;

  @Column({ type: 'varchar', length: 150 })
  position_title: string;

  @Column({ type: 'varchar', length: 50 })
  employment_type: string;

  @Column({ type: 'uuid' })
  location_id: string;

  @Column({ type: 'int' })
  vacancy_count: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  budgeted_salary_min: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  budgeted_salary_max: number;

  @Column({ type: 'enum', enum: Status, default: Status.APPROVED })
  approval_status: string;

  @Column({ type: 'uuid' })
  requested_by: string;

  @Column({ type: 'uuid', nullable: true })
  approved_by: string;

  @CreateDateColumn()
  created_at: Date;

  @OneToMany(()=> InternalMobility,(internal)=> internal.requisition_id)
  requiremobility: InternalMobility[];

  @OneToMany(()=> HiringAnalytics,(hire)=>hire.requisition_id)
  requirehire: HiringAnalytics[];

  @OneToMany(()=> JobPosting,(posting)=>posting.jobRequisition)
  jobposting:JobPosting[];
}