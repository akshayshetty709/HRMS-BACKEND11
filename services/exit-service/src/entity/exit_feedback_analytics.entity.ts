import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('exit_feedback_analytics')
export class ExitFeedbackAnalytics {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'int' })
  total_exits: number;

  @Column({ type: 'int' })
  voluntary_exits: number;

  @Column({ type: 'int' })
  involuntary_exits: number;

  @Column({ type: 'int' })
  average_notice_period: number;
}
