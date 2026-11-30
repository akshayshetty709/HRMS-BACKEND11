import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CandidateMaster } from './candidate_master.entity';
import { InterviewSchedule } from './interview _schedule.entity';
import { OfferManagement } from './offer_management.entity';

export enum PipelineStage {
  APPLIED = 'applied',
  SCREENING = 'screening',
  INTERVIEW = 'interview',
  OFFER = 'offer',
  HIRED = 'hired'
}

export enum StageStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  REJECTED = 'rejected'
}

@Entity('application_pipeline')
export class ApplicationPipeline {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column()
  requisition_id: string;

  @Column({
    type: 'enum',
    enum: PipelineStage,
    default: PipelineStage.APPLIED
  })
  current_stage: PipelineStage;

  @Column({
    type: 'enum',
    enum: StageStatus,
    default: StageStatus.PENDING
  })
  stage_status: StageStatus;

  @Column({ type: 'timestamp' })
  applied_at: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  last_updated_at: Date;

  // Candidate Relation
  @ManyToOne(() => CandidateMaster, (candidate) => candidate.applications)
  @JoinColumn({ name: 'candidate_id' })
  candidate: CandidateMaster;

  // Interview Relation
  @OneToMany(() => InterviewSchedule, (interview) => interview.application)
  interviews: InterviewSchedule[];

  // Offer Relation
  @OneToMany(() => OfferManagement, (offer) => offer.offermanagement)
  offers: OfferManagement[];

}