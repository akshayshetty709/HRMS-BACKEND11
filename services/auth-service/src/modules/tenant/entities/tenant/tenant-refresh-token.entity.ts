import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { TenantUser } from "./tenant-user.entity";

@Entity('tenant_refresh_tokens')

export class TenantRefreshToken {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => TenantUser, (user) => user.id, { onDelete: 'CASCADE' })
    @JoinColumn({name: 'user_id'})
    user!: TenantUser;

    @Column()
    tokenHash!: string;

    @Column({default: 'TENANT'})
    scope!: 'TENANT';

    @Column({ type: 'timestamptz' })
    expiresAt!: Date;

    @Column({ default: false })
    revoked!: boolean
}