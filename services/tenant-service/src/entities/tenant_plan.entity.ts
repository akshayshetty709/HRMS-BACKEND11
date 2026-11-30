import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_plans')
export class TenantPlan {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  plan_code: string;

  @Column()
  plan_name: string;

  @Column()
  price: number;

  @Column()
  billing_cycle: string;
}
