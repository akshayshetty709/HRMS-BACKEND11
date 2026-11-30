import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('tenant_billing')

export class TenantBilling {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant: string;

    @Column()
    payment_gateway: string;

    @Column()
    customer_id: string;

    @Column()
    subscription_id: string;

    @Column({type: 'timestamp'})
    last_payment_date: Date;

    @Column({type: 'timestamp'})
    next_billing_date: Date;
}