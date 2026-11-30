import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TicketComment } from './ticket_comment.entity';
import { TicketStatusHistory } from './ticket_status_history.entity';
import { TicketAttachment } from './ticket_attachment.entity';

export enum TicketStatus {
  NEW = 'NEW',
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  PENDING = 'PENDING',
  ON_HOLD = 'ON_HOLD',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  REOPENED = 'REOPENED',
  CANCELLED = 'CANCELLED',
}

export enum TicketPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

@Entity('ticket')
export class Ticket {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  tenant_id: string;

  @Column({ type: 'varchar', length: 100, unique: true, nullable: true })
  ticket_code: string;

  @Column({ type: 'varchar', length: 255 })
  subject: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ nullable: true })
  requester_id: string;

  @Column({ type: 'varchar', length: 255, default: 'Adam Admin' })
  requester_name: string;

  @Column({ type: 'varchar', length: 255, default: 'admin@company.com' })
  requester_email: string;

  @Column({ type: 'varchar', length: 50, default: 'PEP00' })
  requester_code: string;

  @Column({ type: 'varchar', length: 100, default: 'Engineering' })
  department: string;

  @Column({ type: 'varchar', length: 100, default: 'IT Support' })
  category: string;

  @Column({ type: 'varchar', length: 100, default: 'Hardware Issue' })
  subcategory: string;

  @Column({
    type: 'enum',
    enum: TicketPriority,
    default: TicketPriority.HIGH,
  })
  priority: TicketPriority;

  @Column({
    type: 'enum',
    enum: TicketStatus,
    default: TicketStatus.OPEN,
  })
  status: TicketStatus;

  @Column({ nullable: true })
  assigned_to: string;

  @Column({ type: 'varchar', length: 255, default: 'Rajesh Sharma' })
  assignee_name: string;

  @Column({ type: 'varchar', length: 50, default: 'PEP04' })
  assignee_code: string;

  @Column({ type: 'varchar', length: 100, default: 'IT Helpdesk Team' })
  team: string;

  @Column({ type: 'int', default: 24 })
  sla_hours: number;

  @Column({ type: 'varchar', length: 50, default: 'Within SLA' })
  sla_status: string;

  @Column({ type: 'timestamptz', nullable: true })
  due_date: Date;

  @Column({ default: false })
  is_escalated: boolean;

  @Column({ type: 'simple-array', nullable: true })
  tags: string[];

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @OneToMany(() => TicketComment, (comment) => comment.ticket, { cascade: true })
  comments: TicketComment[];

  @OneToMany(() => TicketStatusHistory, (history) => history.ticket, { cascade: true })
  statusHistory: TicketStatusHistory[];

  @OneToMany(() => TicketAttachment, (attachment) => attachment.ticket, { cascade: true })
  attachments: TicketAttachment[];

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}