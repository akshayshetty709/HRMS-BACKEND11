import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { PlatformRolePermission } from "./platform-role-permission.entity";

@Entity("platform_permissions")
export class PlatformPermission {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ unique: true })
  code!: string; // e.g. 'tenant.create', 'plan.manage'

  @Column()
  name!: string; // e.g. 'Create Tenant', 'Manage Plans'

  @Column({ nullable: true })
  module?: string; // e.g. 'tenant_management', 'subscription_management'

  @Column({ nullable: true })
  action?: string; // e.g. 'create', 'read', 'update', 'delete', 'manage'

  @Column({ nullable: true })
  description!: string;

  @Column({ default: true })
  is_system_permission!: boolean;

  @OneToMany(() => PlatformRolePermission, (rp) => rp.permission)
  roles!: PlatformRolePermission[];

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}
