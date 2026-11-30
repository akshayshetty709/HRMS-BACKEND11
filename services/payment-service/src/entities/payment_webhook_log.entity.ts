import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("payment_webhook_logs")
@Index(["gateway", "event_id"], { unique: true })
export class PaymentWebhookLog {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 50 })
  gateway: string;

  @Column({ type: "varchar", length: 255 })
  event_id: string;

  @Column({ type: "varchar", length: 150 })
  event_type: string;

  @Column({ type: "varchar", length: 150, nullable: true })
  idempotency_key: string;

  @Column({ type: "jsonb" })
  payload: Record<string, any>;

  @Column({ type: "boolean", default: false })
  processed: boolean;

  @Column({ type: "text", nullable: true })
  processing_error: string;

  @CreateDateColumn({ type: "timestamptz" })
  created_at: Date;
}
