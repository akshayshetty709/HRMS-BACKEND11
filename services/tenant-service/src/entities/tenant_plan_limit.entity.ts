import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_plan_limits')
export class TenantPlanLimit {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  plan_code: string;

  @Column()
  limit_code: string; // MAX_USERS / MAX_STORAGE

  @Column()
  limit_value: number;
}
