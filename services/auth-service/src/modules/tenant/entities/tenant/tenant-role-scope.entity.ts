import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity('tenant_role_scopes')
export class TenantRoleScope {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column()
    role_id!: string;

    @Column()
    permission_code!: string;

    @Column({ type: 'varchar', default: 'SELF' })
    scope_type!: 'SELF' | 'TEAM' | 'DEPARTMENT' | 'LOCATION' | 'TENANT' | 'GLOBAL';

    @Column({ nullable: true })
    department_id!: string;

    @Column({ nullable: true })
    team_id!: string;

    @Column({ nullable: true })
    location_id!: string;

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updated_at!: Date;
}
