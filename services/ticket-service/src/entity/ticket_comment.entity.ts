import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Ticket } from './ticket.entity';

@Entity('ticket_comment')
export class TicketComment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  tenant_id: string;

  @Column({ nullable: true })
  ticket_id: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  sender_id: string;

  @Column({ type: 'varchar', length: 255, default: 'Employee' })
  sender_name: string;

  @Column({ type: 'varchar', length: 50, default: 'User' })
  sender_role: string;

  @Column({ nullable: true })
  sender_avatar: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'boolean', default: false })
  is_internal_note: boolean;

  @Column({ nullable: true })
  attachment_url: string;

  @Column({ nullable: true })
  attachment_name: string;

  @ManyToOne(() => Ticket, (ticket) => ticket.comments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}