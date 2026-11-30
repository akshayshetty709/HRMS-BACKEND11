import { Column, Entity, PrimaryGeneratedColumn, Index } from "typeorm";

@Entity("restricted_leave_periods")
@Index(["tenant_id", "start_date"])
export class RestrictedLeavePeriods {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", nullable: false })
  tenant_id!: string;

  @Column({ type: "varchar", length: 255, nullable: false })
  name!: string;

  @Column({ type: "date", nullable: false })
  start_date!: Date;

  @Column({ type: "date", nullable: false })
  end_date!: Date;

  @Column({ type: "text", nullable: true })
  reason?: string;

  @Column({ type: "jsonb", nullable: true, default: [] })
  applicable_departments?: string[];

  @Column({ type: "jsonb", nullable: true, default: [] })
  applicable_locations?: string[];

  @Column({ type: "jsonb", nullable: true, default: [] })
  applicable_leave_types?: string[];

  @Column({ type: "boolean", default: true })
  is_active!: boolean;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}
