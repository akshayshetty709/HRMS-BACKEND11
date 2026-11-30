import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Ticket } from './ticket.entity';

@Entity('ticket_status_history')
export class TicketStatusHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  tenant_id: string;

  @Column({ nullable: true })
  ticket_id: string;

  @ManyToOne(() => Ticket, (status) => status.statusHistory, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @Column({ type: 'varchar', nullable: true })
  old_status: string;

  @Column({ type: 'varchar', nullable: true })
  new_status: string;

  @Column({ type: 'varchar', nullable: true })
  status_changed_by: string;

  @Column({ type: 'text', nullable: true })
  remarks: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}