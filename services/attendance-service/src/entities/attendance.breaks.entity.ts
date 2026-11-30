import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Attendance } from "./attendance.entity";

export enum breakType {
    TEA = 'tea',
    LUNCH = 'lunch',
    PERSONAL = 'personal',
    OTHERS = 'others'
}

export enum VerificationMethodBreak {
    MANUAL = 'manual',
    FACE = 'face',
    GEO = 'geo'
}

export enum BreakStatus {
    ACTIVE = 'active',
    COMPLETED = 'completed'
}

@Entity('attendance_breaks')
@Index(['attendance', 'break_out', 'break_in'])
@Index(['tenant_id', 'employee_id'])
export class AttendanceBreaksEntity {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'uuid', nullable: true })
    employee_id?: string;

    @ManyToOne(() => Attendance)
    @JoinColumn({ name: 'attendance_id' })
    attendance!: Attendance;

    @Column({ type: 'int', default: 1 })
    break_number!: number;

    @Column({ type: 'timestamptz' })
    break_in!: Date;

    @Column({ type: 'timestamptz', nullable: true })
    break_out?: Date;

    @Column({ type: 'enum', enum: breakType, default: breakType.LUNCH })
    break_type!: string;

    @Column({ type: 'enum', enum: BreakStatus, default: BreakStatus.ACTIVE })
    status!: BreakStatus;

    @Column({ type: 'boolean', default: true })
    verified!: boolean;

    @Column({ type: 'enum', enum: VerificationMethodBreak, default: VerificationMethodBreak.MANUAL })
    verfifcation_method!: string;

    @Column({ nullable: true })
    break_in_image?: string;

    @Column({ nullable: true })
    break_out_image?: string;

    @Column({ default: 0 })
    durations!: number;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz', nullable: true })
    updated_at?: Date;

    @Column({ type: 'boolean', default: true })
    is_active!: boolean;

    @Column({ type: 'boolean', default: false })
    is_deleted!: boolean;
}