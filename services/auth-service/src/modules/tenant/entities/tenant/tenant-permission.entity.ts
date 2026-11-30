import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { TenantRolePermission } from "./tenant-role-permission.entity";

@Entity('tenant_permissions')
export class TenantPermission {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    module?: string; // e.g., 'employee', 'payroll', 'attendance', 'leave'

    @Column({ nullable: true })
    resource?: string; // e.g., 'employee', 'leave', 'candidate'

    @Column({ nullable: true })
    action?: string; // e.g., 'read', 'create', 'update', 'approve'

    @Column({ unique: true, nullable: true })
    code?: string; // e.g., 'employee.read'

    @Column({ nullable: true })
    name?: string; // Display name, e.g., 'View Employees'

    @Column({ nullable: true })
    description!: string;

    @Column({ default: true })
    is_system_permission!: boolean;

    @Column({ default: false })
    is_sensitive!: boolean;

    @OneToMany(() => TenantRolePermission, (rp) => rp.permission)
    roles!: TenantRolePermission[];

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updated_at!: Date;
}