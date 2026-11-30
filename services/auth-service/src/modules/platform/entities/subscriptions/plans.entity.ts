import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { PlanVersions } from "./plan_versions.entity";

@Entity("subscription_plans")
export class Plans {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  code!: string;

  @Column({ nullable: true })
  name?: string;

  @Column({ nullable: true })
  description?: string;

  @Column("decimal", { precision: 12, scale: 2, default: 0 })
  price!: number;

  @Column({ default: "USD" })
  currency!: string;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ default: false })
  is_deleted!: boolean;

  @OneToMany(() => PlanVersions, (v) => v.plan, { cascade: true })
  versions!: PlanVersions[];

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}