import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('processed_events')
@Index(['event_id'], { unique: true })
@Index(['consumer_group', 'event_type'])
export class Processed_Events {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', unique: true })
  event_id: string;

  @Column({ type: 'varchar', default: 'notification-service-group' })
  consumer_group: string;

  @Column({ type: 'varchar' })
  event_type: string;

  @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  processed_at: Date;
}
