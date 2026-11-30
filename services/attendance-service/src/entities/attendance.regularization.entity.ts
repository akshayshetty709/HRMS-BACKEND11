import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Attendance } from "./attendance.entity";

export enum Status {
    PENDING = 'pending',
    REJECTED = 'rejected',
    APPROVED = 'approved'
}
@Entity('attendance_regularization')
@Index(['status', 'attendance'])
export class AttendanceRegularization {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => Attendance)
    @JoinColumn({ name: 'attendance_id' })
    attendance!: Attendance;

    @Column({ type: 'uuid' })
    employee_id!: string;

    @Column({ type: 'timestamptz' })
    requested_clock_in!: Date;

    @Column({ type: 'timestamptz' })
    requested_clock_out!: Date;

    @Column()
    requested_break_minutes?: number;

    @Column()
    reason!: string;

    @Column({ type: 'enum', enum: Status, default: Status.PENDING })
    status!: string;

    @Column({ type: 'uuid', nullable: true })
    approver_id?: string;

    @Column({ type: 'timestamptz', nullable: true })
    approved_at?: Date;

    @Column({nullable: true})
    remarks?: string;

    @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_DATE' })
    created_at!: Date;

    @CreateDateColumn({ type: 'timestamptz', nullable: true })
    updated_at?: Date;

    @Column({ type: 'boolean', default: true })
    is_active!: boolean;

    @Column({ type: 'boolean', default: false })
    is_deleted!: boolean;
}