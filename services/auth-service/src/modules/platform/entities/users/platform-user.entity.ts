import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("platform_users")
@Index(["tenant_id", "normalized_email"], { unique: true })
@Index(["normalized_email"])
@Index(["tenant_id"])
@Index(["status"])
@Index(["is_active"])
export class PlatformUser {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 64 })
  tenant_id!: string;

  @Column({ type: "uuid" })
  tenant_user_id!: string;

  @Column({ type: "varchar", length: 255 })
  email!: string;

  @Column({ type: "varchar", length: 255 })
  normalized_email!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  username?: string;

  @Column({ type: "varchar", length: 50, default: "EMPLOYEE" })
  user_type!: string;

  @Column({ type: "varchar", length: 50, default: "ACTIVE" })
  status!: string;

  @Column({ type: "boolean", default: true })
  is_active!: boolean;

  @Column({ type: "boolean", default: false })
  email_verified!: boolean;

  @Column({ type: "timestamptz", nullable: true })
  last_login_at?: Date;

  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updated_at!: Date;
}
