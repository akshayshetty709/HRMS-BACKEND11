import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { OffboardingStageRecord } from './offboarding_stage_record.entity';

@Entity('offboarding_pipelines')
export class OffboardingPipeline {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  tenant_id: string;

  @Column({ default: 'Offboarding 2025' })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ default: 'Adam Admin' })
  managers: string;

  @Column({ default: 'Ongoing' })
  status: string;

  @OneToMany(() => OffboardingStageRecord, (record) => record.pipeline, { cascade: true })
  stage_records: OffboardingStageRecord[];

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
