import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Index,
  CreateDateColumn,
  JoinColumn,
} from "typeorm";
import { PlanVersions } from "./plan_versions.entity";

@Entity("tenant_subscriptions")
export class TenantSubscriptions {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index()
  @Column()
  tenant_id!: string;

  @ManyToOne(() => PlanVersions, { eager: true })
  @JoinColumn({ name: "plan_version_id" })
  plan_version!: PlanVersions;

  @Column({ type: "timestamp" })
  start_date!: Date;

  @Column({ type: "timestamp" })
  end_date!: Date;

  @Column({
    type: "varchar",
    length: 50,
    default: "ACTIVE",
  })
  status!: string;

  @CreateDateColumn({type: 'timestamptz'})
  created_at!: Date;
}