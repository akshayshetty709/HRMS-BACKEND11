import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { TenantRole } from "./tenant-role.entity";
import { TenantPermission } from "./tenant-permission.entity";

@Entity('tenant_role_permissions')
export class TenantRolePermission {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => TenantRole, (role) => role.permissions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: "role_id" })
    role!: TenantRole;

    @ManyToOne(() => TenantPermission, (permission) => permission.roles, { onDelete: 'CASCADE' })
    @JoinColumn({ name: "permission_id" })
    permission!: TenantPermission;

    @Column({ type: 'varchar', default: 'TENANT' })
    scope!: string; // 'TENANT' | 'LOCATION' | 'DEPARTMENT' | 'TEAM' | 'ASSIGNED' | 'SELF'

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updated_at!: Date;
}