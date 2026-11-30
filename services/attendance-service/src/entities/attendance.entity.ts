import { Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { AttendanceBreaksEntity } from "./attendance.breaks.entity";

export enum AttendanceStatus {
    PRESENT = 'present',
    ABSENT = 'absent',
    LATE = 'late',
    HALF_DAY = 'half_day',
    ON_LEAVE = 'on_leave',
    WEEK_OFF = 'week_off',
    HOLIDAY = 'holiday',
    LOP = 'lop'
}

export enum AttendanceSessionState {
    NOT_STARTED = 'NOT_STARTED',
    CLOCKED_IN = 'CLOCKED_IN',
    ON_BREAK = 'ON_BREAK',
    CLOCKED_OUT = 'CLOCKED_OUT'
}

export enum VerificationMethod {
    MANUAL = 'manual',
    FACE = 'face',
    QR = 'qr',
    PIN = 'pin',
    GEO = 'geo',
    DEVICE = 'device'
}

@Entity('attendance')
@Index(['employee_id', 'date'], { unique: true })
@Index(['tenant_id', 'employee_id', 'date'])
export class Attendance {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column()
    employee_id!: string;

    @Column({ type: 'date' })
    date!: string;

    @Column({ type: 'timestamptz' })
    clock_in!: Date;

    @Column({ type: 'timestamptz', nullable: true })
    clock_out?: Date;

    @Column({ type: 'int', default: 0 })
    total_work_minutes?: number;

    @Column({ type: 'int', default: 0 })
    total_break_minutes?: number;

    @Column({ type: 'int', default: 0 })
    late_minutes?: number;

    @Column({ type: 'int', default: 0 })
    early_leave_minutes?: number;

    @Column({ type: 'int', default: 0 })
    overtime_minutes?: number;

    @Column({ type: 'uuid', nullable: true })
    shift_id?: string;

    @Column({ type: 'timestamptz', nullable: true })
    shift_start?: Date;

    @Column({ type: 'timestamptz', nullable: true })
    shift_end?: Date;

    @Column({ type: 'enum', enum: AttendanceStatus })
    status!: AttendanceStatus;

    @Column({ type: 'enum', enum: AttendanceSessionState, default: AttendanceSessionState.CLOCKED_IN })
    attendance_state!: AttendanceSessionState;

    @Column({ type: 'enum', enum: VerificationMethod, default: VerificationMethod.MANUAL })
    verification_method!: VerificationMethod;

    @Column({ default: false })
    geofence_verified?: boolean;

    @Column({ type: 'uuid', nullable: true })
    location_id?: string;

    @Column({ type: 'double precision', nullable: true })
    distance_meters?: number;

    @Column({ type: 'double precision', nullable: true })
    gps_accuracy?: number;

    @Column({ default: false })
    face_verified?: boolean;

    @Column({ default: false })
    liveness_verified?: boolean;

    @Column({ default: false })
    is_regularized!: boolean;

    @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true })
    face_confidence?: string;

    @Column({ type: 'float', nullable: true })
    verification_score?: number;

    @Column({ type: 'boolean', default: true })
    verified?: boolean;

    @Column({ nullable: true })
    clock_in_image?: string;

    @Column({ nullable: true })
    clock_out_image?: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at?: Date;

    @UpdateDateColumn({ type: 'timestamptz', nullable: true })
    updated_at?: Date;

    @OneToMany(() => AttendanceBreaksEntity, b => b.attendance)
    breaks?: AttendanceBreaksEntity[];

    @Column({ type: 'boolean', default: true })
    is_active!: boolean;

    @Column({ type: 'boolean', default: false })
    is_deleted!: boolean;
}