import {
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { PlatformRole } from "./role.entity";
import { PlatformPermission } from "./platform-permission.entity";

@Entity("platform_role_permissions")
@Unique(["role", "permission"])
export class PlatformRolePermission {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => PlatformRole, (role) => role.permissions, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "role_id" })
  role!: PlatformRole;

  @ManyToOne(() => PlatformPermission, (permission) => permission.roles, {
    onDelete: "CASCADE",
    eager: true,
  })
  @JoinColumn({ name: "permission_id" })
  permission!: PlatformPermission;
}
