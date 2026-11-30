import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

export enum AttendanceEventType {
    CLOCK_IN = 'CLOCK_IN',
    BREAK_IN = 'BREAK_IN',
    BREAK_OUT = 'BREAK_OUT',
    CLOCK_OUT = 'CLOCK_OUT',
    CORRECTION = 'CORRECTION'
}

@Entity('attendance_events')
@Index(['tenant_id', 'employee_id', 'occurred_at'])
@Index(['tenant_id', 'attendance_id'])
export class AttendanceEvent {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'uuid' })
    attendance_id!: string;

    @Column({ type: 'uuid' })
    employee_id!: string;

    @Column({ type: 'enum', enum: AttendanceEventType })
    event_type!: AttendanceEventType;

    @Column({ type: 'timestamptz' })
    occurred_at!: Date;

    @Column({ type: 'double precision', nullable: true })
    latitude?: number;

    @Column({ type: 'double precision', nullable: true })
    longitude?: number;

    @Column({ type: 'double precision', nullable: true })
    gps_accuracy?: number;

    @Column({ type: 'uuid', nullable: true })
    geofence_id?: string;

    @Column({ type: 'double precision', nullable: true })
    distance_from_geofence?: number;

    @Column({ type: 'boolean', default: false })
    face_verified!: boolean;

    @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true })
    face_confidence?: string;

    @Column({ type: 'boolean', default: false })
    liveness_verified!: boolean;

    @Column({ nullable: true })
    device_id?: string;

    @Column({ nullable: true })
    ip_address?: string;

    @Column({ nullable: true })
    user_agent?: string;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: any;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;
}
