import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LeaveTypes } from "./leave_types.entity";

export enum LeaveRequestStatus {
  REQUESTED = "requested",
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
  CANCELLED = "cancelled",
}

@Entity("leave_requests")
@Index(["employee_id", "status"])
@Index(["tenant_id"])
export class LeaveRequests {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid" })
  tenant_id!: string;

  @Column({ type: "uuid" })
  employee_id!: string;

  @Column({ type: "varchar", nullable: true })
  employee_name?: string;

  @Column({ type: "varchar", nullable: true })
  employee_email?: string;

  @Column({ type: "varchar", nullable: true })
  department?: string;

  @Column({ type: "varchar", nullable: true })
  designation?: string;

  @ManyToOne(() => LeaveTypes, { nullable: true, onDelete: "SET NULL", eager: true })
  @JoinColumn({ name: "leave_type_id" })
  leave_type!: LeaveTypes;

  @Column({ type: "date" })
  start_date!: Date;

  @Column({ type: "date" })
  end_date!: Date;

  @Column({ type: "boolean", default: false })
  is_half_day!: boolean;

  @Column({ type: "decimal", precision: 5, scale: 1, default: 1 })
  total_days!: number;

  @Column({ type: "text", nullable: true })
  reason?: string;

  @Column({ type: "text", nullable: true })
  attachment_url?: string;

  @Column({ type: "varchar", length: 50, default: "requested" })
  status!: string;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  applied_on!: Date;

  @Column({ type: "uuid", nullable: true })
  approved_by?: string;

  @Column({ type: "varchar", nullable: true })
  approved_by_name?: string;

  @Column({ type: "timestamptz", nullable: true })
  approved_on?: Date;

  @Column({ type: "text", nullable: true })
  rejection_reason?: string;

  @Column({ type: "uuid", nullable: true })
  cancelled_by?: string;

  @Column({ type: "timestamptz", nullable: true })
  cancelled_on?: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}