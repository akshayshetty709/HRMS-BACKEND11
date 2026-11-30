import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity('attendance_policies')
@Index(['tenant_id'], { unique: true })
export class AttendancePolicy {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'boolean', default: true })
    clock_in_enabled!: boolean;

    @Column({ type: 'boolean', default: true })
    geofence_enabled!: boolean;

    @Column({ type: 'boolean', default: false })
    face_verification_enabled!: boolean;

    @Column({ type: 'boolean', default: true })
    clock_in_face_required!: boolean;

    @Column({ type: 'boolean', default: false })
    clock_out_face_required!: boolean;

    @Column({ type: 'boolean', default: false })
    break_in_face_required!: boolean;

    @Column({ type: 'boolean', default: false })
    break_out_face_required!: boolean;

    @Column({ type: 'boolean', default: false })
    liveness_enabled!: boolean;

    @Column({ type: 'int', default: 100 })
    gps_accuracy_limit!: number;

    @Column({ type: 'int', default: 15 })
    late_grace_minutes!: number;

    @Column({ type: 'boolean', default: true })
    early_leave_enabled!: boolean;

    @Column({ type: 'int', default: 15 })
    early_leave_grace_minutes!: number;

    @Column({ type: 'boolean', default: true })
    break_tracking_enabled!: boolean;

    @Column({ type: 'boolean', default: false })
    break_location_required!: boolean;

    @Column({ type: 'boolean', default: false })
    break_face_required!: boolean;

    @Column({ type: 'boolean', default: false })
    remote_clock_in_allowed!: boolean;

    @Column({ type: 'boolean', default: false })
    device_binding_enabled!: boolean;

    @Column({ type: 'boolean', default: true })
    overtime_enabled!: boolean;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}
