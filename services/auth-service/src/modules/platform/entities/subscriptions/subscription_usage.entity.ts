import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  Index,
  Unique,
} from "typeorm";

@Entity("subscription_usage")
@Unique(["tenant_id", "feature_code"])
export class SubscriptionUsage {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index()
  @Column()
  tenant_id!: string;

  @Column()
  feature_code!: string;

  @Column({ default: 0 })
  used_value!: number;

  @Column({ nullable: true })
  reset_at!: Date;
}