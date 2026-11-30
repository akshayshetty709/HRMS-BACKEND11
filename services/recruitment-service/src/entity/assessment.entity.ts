import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CandidateMaster } from './candidate_master.entity';

export enum AssessmentResultStatus {
  PENDING = 'pending',
  PASS = 'pass',
  FAIL = 'fail'
}

@Entity('assessment')
export class Assessment {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'varchar' })
  assessment_type: string;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  score: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  max_score: number;

  @Column({
    type: 'enum',
    enum: AssessmentResultStatus,
    default: AssessmentResultStatus.PENDING
  })
  result_status: AssessmentResultStatus;

  @Column({ type: 'timestamp' })
  completed_at: Date;

  @ManyToOne(() => CandidateMaster, (candidate) => candidate.assessments)
  @JoinColumn({ name: 'candidate_id' })
  candidate: CandidateMaster;

}