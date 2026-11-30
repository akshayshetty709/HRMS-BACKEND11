import { Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { TenantRole } from "./tenant-role.entity";
import { TenantUser } from "./tenant-user.entity";

@Entity('tenant_user_roles')
export class TenantUserRole {
    @PrimaryGeneratedColumn('uuid')
    id!: string

    @ManyToOne(() => TenantUser, {nullable: true})
    @JoinColumn({ name: "user_id" })
    user?: TenantUser;

    @ManyToOne(() => TenantRole)
    @JoinColumn({ name: "role_id" })
    role!: TenantRole
}