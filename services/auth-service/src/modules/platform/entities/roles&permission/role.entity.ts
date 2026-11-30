import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { PlatformRolePermission } from "./platform-role-permission.entity";

export enum RolesEnum {
  SUPER_ADMIN = "SUPER_ADMIN",
  TENANT_OWNER = "TENANT_OWNER",
  PLATFORM_ADMIN = "PLATFORM_ADMIN",
  PLATFORM_SUPPORT = "PLATFORM_SUPPORT",
  BILLING_ADMIN = "BILLING_ADMIN",
}

@Entity("roles")
export class PlatformRole {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({
    type: "enum",
    enum: RolesEnum,
    default: RolesEnum.SUPER_ADMIN,
    unique: true,
  })
  name!: RolesEnum;

  @Column({ nullable: true })
  description!: string;

  @Column({ default: true })
  is_active!: boolean;

  @OneToMany(() => PlatformRolePermission, (rp) => rp.role, {
    cascade: true,
  })
  permissions!: PlatformRolePermission[];

  @CreateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  created_at!: Date;

  @UpdateDateColumn({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
  updated_at!: Date;
}