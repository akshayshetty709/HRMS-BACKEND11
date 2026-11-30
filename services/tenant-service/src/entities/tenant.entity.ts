import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum TenantDatabaseStrategy {
  SHARED = "SHARED",
  DEDICATED = "DEDICATED",
}

export enum TenantProvisioningStatus {
  PENDING = "PENDING",
  PROVISIONING = "PROVISIONING",
  READY = "READY",
  FAILED = "FAILED",
  SUSPENDED = "SUSPENDED",
}

@Entity("tenants")
export class Tenants {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  tenant_code!: string;

  @Column()
  tenant_name!: string;

  @Column({ unique: true })
  company_email!: string;

  @Column({ nullable: true, default: null })
  password!: string;

  @Column({ unique: true })
  company_name!: string;

  @Column({ unique: true })
  company_phone!: string;

  @Column()
  domain!: string;

  @Column()
  database_name!: string;

  @Column({
    type: "varchar",
    default: TenantDatabaseStrategy.SHARED,
  })
  db_strategy!: TenantDatabaseStrategy;

  @Column({
    type: "varchar",
    default: TenantProvisioningStatus.READY,
  })
  provisioning_status!: TenantProvisioningStatus;

  @Column({ default: "Professional" })
  plan!: string;

  @Column({ default: "monthly" })
  billing_cycle!: string;

  @Column({ default: 50 })
  licenses!: number;

  @Column("simple-array", {
    nullable: true,
    default: "Core HR,Attendance,Leave Management,Payroll,Asset Management,HelpDesk",
  })
  enabled_modules!: string[];

  @Column({ nullable: true })
  error_message?: string;

  @Column()
  industry!: string;

  @Column()
  country!: string;

  @Column({ nullable: true })
  timezone?: string;

  @Column()
  currency!: string;

  @Column({ type: "jsonb", nullable: true, default: {} })
  preferences?: Record<string, any>;

  @Column({ default: true })
  is_active!: boolean;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}