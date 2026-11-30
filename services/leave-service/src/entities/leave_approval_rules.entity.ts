import { Column, Entity, PrimaryGeneratedColumn, Index } from "typeorm";

@Entity("leave_approval_rules")
@Index(["tenant_id"])
export class LeaveApprovalRules {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", nullable: false })
  tenant_id!: string;

  @Column({ type: "varchar", length: 255, nullable: false })
  name!: string;

  @Column({ type: "uuid", nullable: true })
  leave_type_id?: string;

  @Column({ type: "varchar", nullable: true })
  leave_type_name?: string;

  @Column({ type: "varchar", default: "ROLE" })
  approver_type!: string; // ROLE, MANAGER, TEAM_LEAD, USER

  @Column({ type: "jsonb", nullable: false, default: [] })
  levels!: Array<{
    level: number;
    approverRole?: string;
    approverType: string;
    specificUserId?: string;
    description?: string;
  }>;

  @Column({ type: "boolean", default: true })
  is_sequential!: boolean;

  @Column({ type: "int", default: 1 })
  minimum_approvals!: number;

  @Column({ type: "boolean", default: true })
  is_active!: boolean;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}
