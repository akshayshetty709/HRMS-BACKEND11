import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Attendance } from "./attendance.entity";

export enum AuditSource {
    SYSTEM = 'system',
    ADMIN = 'admin',
    HR = 'hr',
    EMPLOYEE = 'employee'
}

export enum AuditAction {
    CLOCK_IN = 'clock_in',
    CLOCK_OUT = 'clock_out',
    BREAK_IN = 'break_in',
    BREAK_OUT = 'break_out',
    REGULARIZATION_APPLIED = 'regularization_applied'
}

@Entity('attendance_audit_logs')
@Index(['attendance', 'action'])
export class AttendanceAuditLogs {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(()=> Attendance)
    @JoinColumn({name: 'attendance_id'})
    attendance!: Attendance;

    @Column({type: 'uuid'})
    employee_id!: string;

    @Column()
    action!: string;

    @Column({ type: 'uuid' })
    performed_by!: string;

    @Column({ type: 'jsonb' })
    old_value!: string;

    @Column({ type: 'jsonb' })
    new_value!: string;

    @Column({ type: 'enum', enum: AuditSource, default: AuditSource.SYSTEM })
    source!: AuditSource;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @CreateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;

    @Column({ type: 'boolean', default: true })
    is_active!: boolean;

    @Column({ type: 'boolean', default: false })
    is_deleted!: boolean;
}