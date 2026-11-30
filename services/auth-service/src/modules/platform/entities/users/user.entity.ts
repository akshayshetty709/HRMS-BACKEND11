import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { PlatformRole } from "../roles&permission/role.entity";

@Entity('users')

export class User {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column()
    tenant_id!: string;

    @Column({ unique: true })
    email!: string;

    @Column({ unique: true, nullable: true })
    phone!: string;

    @Column()
    password!: string;

    @Column({ nullable: true})
    domain!: string;

    @Column({ nullable: true})
    db_name!: string;

    @Column({ nullable: true})
    status!: string;

    @ManyToOne(() => PlatformRole)
    @JoinColumn({ name: 'role_id' })
    role!: PlatformRole;

    @Column({ default: true })
    is_active!: boolean;

    @Column({ default: false })
    is_deleted!: boolean;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP'})
    created_at!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP'})
    updated_at!: Date;
}