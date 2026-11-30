import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";
import { LeaveTypes } from "./leave_types.entity";

export enum AccrualType {
  MONTHLY = "monthly",
  YEARLY = "yearly",
  NONE = "none",
}

@Entity("leave_policy")
export class LeavePolicy {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "text", nullable: true })
  tenant_id!: string;

  @ManyToOne(() => LeaveTypes, { eager: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "leave_type_id" })
  leave_type!: LeaveTypes;

  @Column({ type: "text", default: "monthly" })
  accrual_type!: AccrualType;

  @Column({ type: "decimal", precision: 5, scale: 2, default: 1.25 })
  accrual_value?: number;

  @Column({ type: "int", default: 20 })
  max_balance?: number;

  @Column({ type: "int", default: 5 })
  max_days_per_request!: number;

  @Column({ type: "boolean", default: true })
  carry_forward!: boolean;

  @Column({ type: "int", default: 5 })
  carry_forward_limit!: number;

  @Column({ type: "int", default: 0 })
  applies_after_days!: number;

  @Column({ type: "boolean", default: true })
  is_active!: boolean;

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}