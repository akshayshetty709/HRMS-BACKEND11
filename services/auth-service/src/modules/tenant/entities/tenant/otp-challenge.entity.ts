import { Column, Entity, PrimaryGeneratedColumn, CreateDateColumn, Index } from "typeorm";

@Entity("otp_challenges")
@Index(["challenge_id"], { unique: true })
@Index(["user_id", "tenant_id"])
export class OtpChallenge {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", unique: true })
  challenge_id!: string;

  @Column({ type: "text", nullable: true })
  user_id!: string;

  @Column({ type: "text", nullable: true })
  tenant_id!: string;

  @Column({ type: "text" })
  email!: string;

  @Column({ type: "text" })
  otp_hash!: string;

  @Column({ type: "int", default: 0 })
  attempts!: number;

  @Column({ type: "int", default: 5 })
  max_attempts!: number;

  @Column({ type: "timestamptz" })
  expires_at!: Date;

  @Column({ type: "timestamptz", nullable: true })
  resend_available_at!: Date;

  @Column({ type: "timestamptz", nullable: true })
  consumed_at!: Date | null;

  @Column({ type: "text", default: "REFRESH_TOKEN_RECOVERY" })
  scope!: string;

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;
}
