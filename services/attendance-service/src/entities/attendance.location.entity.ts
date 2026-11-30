import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum LocationStatus {
    ACTIVE = 'active',
    INACTIVE = 'inactive'
}

@Entity('attendance_locations')
@Index(['tenant_id', 'code'], { unique: true })
@Index(['tenant_id', 'status'])
export class AttendanceLocation {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column()
    name!: string;

    @Column()
    code!: string;

    @Column({ type: 'double precision' })
    latitude!: number;

    @Column({ type: 'double precision' })
    longitude!: number;

    @Column({ type: 'int', default: 200 })
    radius_meters!: number;

    @Column({ type: 'int', default: 100 })
    max_accuracy_meters!: number;

    @Column({ type: 'enum', enum: LocationStatus, default: LocationStatus.ACTIVE })
    status!: LocationStatus;

    @Column({ default: '' })
    address?: string;

    @Column({ type: 'boolean', default: true })
    is_active!: boolean;

    @Column({ type: 'boolean', default: false })
    is_deleted!: boolean;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}
