import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, ManyToOne, JoinColumn, UpdateDateColumn } from "typeorm";
import { TenantUser } from "./tenant-user.entity";
import { TenantPermission } from "./tenant-permission.entity";

@Entity('tenant_user_permissions')
export class TenantUserPermission {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => TenantUser, { onDelete: 'CASCADE' })
    @JoinColumn({ name: "user_id" })
    user!: TenantUser;

    @ManyToOne(() => TenantPermission, { onDelete: 'CASCADE' })
    @JoinColumn({ name: "permission_id" })
    permission!: TenantPermission;

    @Column({ type: 'varchar', default: 'ALLOW' })
    effect!: string; // 'ALLOW' | 'DENY'

    @Column({ type: 'varchar', nullable: true })
    scope?: string; // Optional scope override: 'TENANT' | 'LOCATION' | 'DEPARTMENT' | 'TEAM' | 'ASSIGNED' | 'SELF'

    @Column({ type: 'varchar', nullable: true })
    reason?: string;

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updated_at!: Date;
}
