import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { Plans } from "./plans.entity";
import { PlanFeatures } from "./plan_features.entity";

@Entity("plan_versions")
export class PlanVersions {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => Plans, (p) => p.versions, { onDelete: "CASCADE" })
  @JoinColumn({ name: "plan_id" })
  plan!: Plans;

  @Column({ default: 1 })
  version!: number;

  @Column("decimal", { precision: 12, scale: 2 })
  price!: number;

  @Column({
    type: "enum",
    enum: ["MONTHLY", "YEARLY"],
    default: "MONTHLY",
  })
  billing_cycle!: "MONTHLY" | "YEARLY";

  @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  effective_from!: Date;

  @Column({ type: "timestamptz", nullable: true })
  effective_to!: Date;

  @Column({ default: true })
  is_active!: boolean;

  @OneToMany(() => PlanFeatures, (pf) => pf.plan_version, {
    cascade: true,
  })
  features!: PlanFeatures[];

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}