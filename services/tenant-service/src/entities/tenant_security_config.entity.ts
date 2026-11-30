import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_security_config')

export class TenantSecurityConfig {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant: string;

    @Column({default: false})
    mfa_enabled: boolean;

    @Column({default: false})
    ip_whitelist_enabled: boolean;

    @Column({type: 'jsonb', nullable: true})
    ip_whitelist: string[];

    @Column({default: false})
    password_policy_enabled: boolean
}