import { Column, Entity, PrimaryGeneratedColumn, Index } from "typeorm";

@Entity("leave_types")
@Index(["tenant_id"])
export class LeaveTypes {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", nullable: false })
  tenant_id!: string;

  @Column({ unique: false, nullable: true })
  code!: string;

  @Column()
  name!: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ default: true })
  is_paid!: boolean;

  @Column({ type: "varchar", default: "PAID" })
  payment_type!: string; // PAID, UNPAID

  @Column({ default: false })
  allow_half_day!: boolean;

  @Column({ default: false })
  allow_negative!: boolean;

  @Column({ type: "int", default: 10 })
  max_per_year!: number;

  @Column({ type: "int", default: 10 })
  total_days!: number;

  @Column({ default: true })
  approval_required!: boolean;

  @Column({ default: false })
  carry_forward!: boolean;

  @Column({ type: "int", default: 0 })
  max_carry_forward_days!: number;

  @Column({ default: false })
  is_encashable!: boolean;

  @Column({ type: "int", default: 0 })
  max_encashable_days!: number;

  @Column({ type: "varchar", default: "ALL" })
  applicable_gender!: string; // ALL, MALE, FEMALE

  @Column({ type: "varchar", default: "ALL" })
  applicable_employee_type!: string; // ALL, FULL_TIME, CONTRACT, INTERN

  @Column({ type: "jsonb", nullable: true, default: [] })
  applicable_departments?: string[];

  @Column({ type: "jsonb", nullable: true, default: [] })
  applicable_locations?: string[];

  @Column({ type: "int", default: 0 })
  min_employment_period_months!: number;

  @Column({ type: "int", default: 30 })
  max_consecutive_days!: number;

  @Column({ default: false })
  requires_document!: boolean;

  @Column({ default: false })
  requires_reason!: boolean;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}