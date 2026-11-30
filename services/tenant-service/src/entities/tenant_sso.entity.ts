import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_sso_config')

export class TenantSSOConfig {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant: string;

    @Column()
    provider: string;

    @Column()
    client_id: string;

    @Column()
    client_secret: string;

    @Column()
    redirect_url: string;

    @Column({default: false})
    is_enabled: string;
}