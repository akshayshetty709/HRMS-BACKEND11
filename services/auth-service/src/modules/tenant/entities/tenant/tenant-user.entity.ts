import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { TenantRole } from "./tenant-role.entity";

@Entity('tenant_users')

export class TenantUser {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid', unique: true, nullable: false })
    user_id!: string;

    @Column()
    first_name!: string;

    @Column()
    last_name!: string;

    @Column()
    employee_id!: string;

    @Column()
    tenant_id!: string;

    @Column()
    designation!: string;

    @Column()
    department!: string;

    @Column({ unique: true })
    email!: string;

    @Column({ unique: true })
    phone!: string;

    @Column()
    password!: string;

    @ManyToOne(() => TenantRole)
    @JoinColumn({ name: 'role_id' })
    role!: TenantRole;

    @Column({ default: true })
    is_active!: boolean;

    @Column({ default: false })
    is_deleted!: boolean;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP'})
    created_at!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP'})
    updated_at!: Date;
}