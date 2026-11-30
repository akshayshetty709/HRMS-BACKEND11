import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('notice_period_tracking')
export class NoticePeriodTracking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'uuid' })
  employee_id: string;

  @Column({ type: 'date' })
  start_date: string;

  @Column({ type: 'date' })
  end_date: string;

  @Column({ type: 'int', default: 0 })
  remaining_days: number;
}
