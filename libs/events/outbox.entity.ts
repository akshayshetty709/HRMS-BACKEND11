import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum OutboxStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  PUBLISHED = 'PUBLISHED',
  FAILED = 'FAILED',
}

@Entity('outbox_events')
@Index(['tenant_id', 'status'])
@Index(['status', 'available_at'])
export class OutboxEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', unique: true })
  event_id: string;

  @Column({ type: 'varchar' })
  tenant_id: string;

  @Column({ type: 'varchar' })
  event_type: string;

  @Column({ type: 'int', default: 1 })
  event_version: number;

  @Column({ type: 'varchar' })
  aggregate_type: string;

  @Column({ type: 'varchar' })
  aggregate_id: string;

  @Column({ type: 'varchar', nullable: true })
  correlation_id?: string;

  @Column({ type: 'jsonb', nullable: true })
  actor?: any;

  @Column({ type: 'varchar' })
  source_service: string;

  @Column({ type: 'jsonb' })
  payload: any;

  @Column({
    type: 'enum',
    enum: OutboxStatus,
    default: OutboxStatus.PENDING,
  })
  status: OutboxStatus;

  @Column({ type: 'int', default: 0 })
  retry_count: number;

  @Column({ type: 'text', nullable: true })
  error_message?: string;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  available_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  published_at?: Date;

  @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  updated_at: Date;
}
