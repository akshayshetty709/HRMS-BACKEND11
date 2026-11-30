import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_features')
export class TenantFeature {

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant: string;

  @Column()
  feature_code: string; // PAYROLL / LMS / AI_ANALYTICS

  @Column({ default: true })
  is_enabled: boolean;

  @Column({ nullable: true })
  limit_value: number;
}
