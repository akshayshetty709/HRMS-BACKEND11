import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApplicationPipeline } from './application_pipeline.entity';
import { IntterviewFeedback } from './interview_feedback.entity';

export enum InterviewStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  RESCHEDULED = 'rescheduled',
}

@Entity('interview_schedule')
export class InterviewSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column({ type: 'varchar' })
  interview_type: string;

  @Column({ type: 'timestamp' })
  scheduled_at: Date;

  @Column()
  interviewer_id: string;

  @Column({ type: 'varchar' })
  meeting_link: string;

  @Column({
    type: 'enum',
    enum: InterviewStatus,
    default: InterviewStatus.SCHEDULED,
  })
  status: InterviewStatus;

  @ManyToOne(() => ApplicationPipeline, (apply) => apply.interviews)
  @JoinColumn({ name: 'application_id' })
  application: ApplicationPipeline;

  @OneToMany(() => IntterviewFeedback, (feedback) => feedback.interview)
  feedbacks: IntterviewFeedback[];
}
