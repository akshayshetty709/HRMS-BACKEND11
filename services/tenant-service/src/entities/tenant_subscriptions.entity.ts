import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Tenants } from "./tenant.entity";

export enum SubscriptionPlans {
    BASIC = 'basic',
    PRO = 'pro',
    ENTERPRISE = 'enterprise'
}

export enum SubscriptionStatus {
    ACTIVE = 'active',
    TRIAL = 'trial',
    EXPIRED = 'expired',
    SUSPENDED = 'suspended'
}
@Entity('tenant_subscriptions')

export class TenantSubscriptions {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => Tenants)
    @JoinColumn({name: 'tenant_id'})
    tenant!: string;

    @Column({ type: 'varchar', length: 50, nullable: true })
    plan!: string;

    @Column({ type: 'varchar', length: 50, nullable: true, default: 'ACTIVE' })
    status!: string;

    @Column({type: 'timestamp'})
    start_date!: Date;

    @Column({type: 'timestamp'})
    end_date!: Date;

    @Column({default: false})
    auto_renew!: boolean;
}