import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn, JoinColumn } from 'typeorm';
import { OffboardingPipeline } from './offboarding_pipeline.entity';

export enum ExitStageType {
  NOTICE_PERIOD = 'Notice Period',
  EXIT_INTERVIEW = 'Exit Interview',
  WORK_HANDOVER = 'Work Handover',
  FNF = 'FNF',
  FAREWELL = 'Farewell',
  COMPLETED = 'Completed',
  ARCHIVED = 'Archived',
}

@Entity('offboarding_stage_records')
export class OffboardingStageRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', nullable: true })
  tenant_id: string;

  @Column({ type: 'uuid', nullable: true })
  pipeline_id: string;

  @ManyToOne(() => OffboardingPipeline, (pipeline) => pipeline.stage_records, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'pipeline_id' })
  pipeline: OffboardingPipeline;

  @Column({ type: 'varchar', nullable: true })
  employee_id: string;

  @Column()
  employee_name: string;

  @Column({ default: 'PEP01' })
  employee_code: string;

  @Column({ nullable: true })
  avatar_url: string;

  @Column({ default: 'Engineering' })
  department: string;

  @Column({
    type: 'enum',
    enum: ExitStageType,
    default: ExitStageType.NOTICE_PERIOD,
  })
  stage: ExitStageType;

  @Column({ default: 'In 1 week, 5 days' })
  notice_period_duration: string;

  @Column({ type: 'date', nullable: true })
  start_date: string;

  @Column({ type: 'date', nullable: true })
  end_date: string;

  @Column({ default: 0 })
  completed_tasks_count: number;

  @Column({ default: 1 })
  total_tasks_count: number;

  // Specific Stage Checklists
  @Column({ nullable: true })
  resignation_letter_status: string;

  @Column({ default: 'Todo' })
  exit_checklist_status: string;

  @Column({ default: 'Todo' })
  collect_feedback_status: string;

  @Column({ default: 'In progress' })
  knowledge_transfer_status: string;

  @Column({ default: 'Todo' })
  return_assets_status: string;

  @Column({ default: 'In progress' })
  settle_dues_status: string;

  @Column({ default: 'In progress' })
  clearance_form_status: string;

  @Column({ default: 'Completed' })
  farewell_note_status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
