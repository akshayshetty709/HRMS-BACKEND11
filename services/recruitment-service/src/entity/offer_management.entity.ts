import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApplicationPipeline } from './application_pipeline.entity';

export enum OfferStatus {
  PENDING = 'pending',
  SENT = 'sent',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  EXPIRED = 'expired'
}

@Entity('offer_management')
export class OfferManagement {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @ManyToOne(() => ApplicationPipeline, (application) => application.offers)
  @JoinColumn({ name: 'application_id' })
  offermanagement: ApplicationPipeline;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  offered_salary: number;

  @Column({
    type: 'enum',
    enum: OfferStatus,
    default: OfferStatus.PENDING
  })
  offer_status: OfferStatus;

  @Column({ type: 'varchar' })
  offer_letter_url: string;

  @Column({ type: 'timestamp', nullable: true })
  accepted_at: Date;

  @Column({ type: 'timestamp', nullable: true })
  rejected_at: Date;
}