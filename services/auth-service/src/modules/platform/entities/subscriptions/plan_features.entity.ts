import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { PlanVersions } from "./plan_versions.entity";
import { Features } from "./features.entity";

@Entity("plan_features")
export class PlanFeatures {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => PlanVersions, (pv) => pv.features, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "plan_version_id" })
  plan_version!: PlanVersions;

  @ManyToOne(() => Features, {
    eager: true,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "feature_id" })
  feature!: Features;

  @Column({ nullable: true, type: "int" })
  limit_value!: number;

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}