import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { TenantRolePermission } from "./tenant-role-permission.entity";

@Entity('tenant_roles')
export class TenantRole {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ unique: true, nullable: true })
    code?: string; // e.g., 'HR_ADMIN', 'EMPLOYEE'

    @Column({ nullable: true })
    name?: string; // Display name

    @Column({ nullable: true })
    description!: string;

    @Column({ default: false })
    is_system_role!: boolean;

    @Column({ default: true })
    is_active!: boolean;

    @Column({ nullable: true })
    tenant_id?: string;

    @OneToMany(() => TenantRolePermission, (rp) => rp.role)
    permissions!: TenantRolePermission[];

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updated_at!: Date;
}