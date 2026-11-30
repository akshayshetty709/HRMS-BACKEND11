import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum DeviceStatus {
    ACTIVE = 'active',
    REVOKED = 'revoked',
    BLOCKED = 'blocked'
}

@Entity('employee_devices')
@Index(['tenant_id', 'employee_id', 'device_id'], { unique: true })
@Index(['tenant_id', 'status'])
export class EmployeeDevice {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'uuid' })
    employee_id!: string;

    @Column()
    device_id!: string;

    @Column({ default: 'Unknown Device' })
    device_name!: string;

    @Column({ default: 'web' })
    platform!: string;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    last_seen_at!: Date;

    @Column({ type: 'enum', enum: DeviceStatus, default: DeviceStatus.ACTIVE })
    status!: DeviceStatus;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    registered_at!: Date;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}
