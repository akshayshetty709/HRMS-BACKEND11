import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
} from "typeorm";

@Entity("payment_platform_configs")
export class PaymentConfig {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  stripe_publishable_key: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  stripe_secret_key: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  razorpay_key_id: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  razorpay_key_secret: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  razorpay_webhook_secret: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  paypal_client_id: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  paypal_secret_key: string;

  @Column({ type: "boolean", default: true })
  is_test_mode: boolean;

  @UpdateDateColumn({ type: "timestamptz" })
  updated_at: Date;
}
