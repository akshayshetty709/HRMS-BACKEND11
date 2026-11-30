import { Column, Entity, PrimaryGeneratedColumn, Unique } from "typeorm";

@Entity("tenant_product_tour_progress")
@Unique(["tenant_id", "user_id", "tour_id"])
export class TenantProductTourProgress {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", nullable: false })
  tenant_id!: string;

  @Column({ type: "uuid", nullable: false })
  user_id!: string;

  @Column({ type: "varchar", length: 100, nullable: false })
  tour_id!: string;

  @Column({ type: "varchar", length: 30, default: "v1.0.0" })
  tour_version!: string;

  @Column({
    type: "varchar",
    length: 30,
    default: "NOT_STARTED",
  })
  status!: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED";

  @Column({ type: "int", default: 0 })
  current_step!: number;

  @Column({ type: "timestamptz", nullable: true })
  completed_at?: Date | null;

  @Column({ type: "timestamptz", nullable: true })
  skipped_at?: Date | null;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}
