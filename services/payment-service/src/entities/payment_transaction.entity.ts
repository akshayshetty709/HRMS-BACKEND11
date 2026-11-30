import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export enum PaymentStatus {
  INITIATED = "INITIATED",
  PENDING = "PENDING",
  AUTHORIZED = "AUTHORIZED",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
  REFUNDED = "REFUNDED",
}

export enum PaymentGateway {
  STRIPE = "STRIPE",
  RAZORPAY = "RAZORPAY",
  PAYPAL = "PAYPAL",
  TEST = "TEST",
}

@Entity("payment_transactions")
@Index(["tenant_id", "status"])
@Index(["idempotency_key"], { unique: true })
export class PaymentTransaction {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 100 })
  tenant_id: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  plan_id: string;

  @Column({ type: "varchar", length: 150, nullable: true })
  plan_name: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  subscription_id: string;

  @Column({ type: "numeric", precision: 12, scale: 2 })
  amount: number;

  @Column({ type: "varchar", length: 10, default: "USD" })
  currency: string;

  @Column({
    type: "enum",
    enum: PaymentStatus,
    default: PaymentStatus.INITIATED,
  })
  status: PaymentStatus;

  @Column({
    type: "enum",
    enum: PaymentGateway,
    default: PaymentGateway.STRIPE,
  })
  gateway: PaymentGateway;

  @Column({ type: "varchar", length: 255, nullable: true })
  gateway_transaction_id: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  gateway_order_id: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  gateway_signature: string;

  @Column({ type: "varchar", length: 150, nullable: true })
  idempotency_key: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  customer_email: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  customer_name: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  invoice_number: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  receipt_url: string;

  @Column({ type: "varchar", length: 50, default: "monthly" })
  billing_cycle: string;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, any>;

  @Column({ type: "text", nullable: true })
  failure_reason: string;

  @CreateDateColumn({ type: "timestamptz" })
  created_at: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updated_at: Date;
}
