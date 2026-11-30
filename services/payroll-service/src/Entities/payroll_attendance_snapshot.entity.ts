import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('payroll_attendance_snapshots')
export class PayrollAttendanceSnapshot {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column({ type: 'varchar', nullable: false })
    payroll_run_id: string;

    @Column({ type: 'varchar', nullable: true })
    payroll_entry_id: string;

    @Column({ type: 'varchar', nullable: false })
    employee_id: string;

    @Column({ default: 'Employee' })
    employee_name: string;

    @Column({ default: 'PEP00' })
    employee_code: string;

    @Column()
    month: number;

    @Column()
    year: number;

    @Column({ type: 'date' })
    start_date: string;

    @Column({ type: 'date' })
    end_date: string;

    // --- CALENDAR & METRICS ---
    @Column({ type: 'int', default: 30 })
    calendar_days: number;

    @Column({ type: 'int', default: 22 })
    working_days: number;

    @Column({ type: 'int', default: 8 })
    weekly_off_days: number;

    @Column({ type: 'int', default: 0 })
    public_holidays: number;

    // --- ATTENDANCE SUMMARY ---
    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    present_days: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    absent_days: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    paid_leave_days: number;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    unpaid_leave_days: number; // Loss of Pay (LOP)

    @Column({ type: 'int', default: 0 })
    half_days: number;

    @Column({ type: 'int', default: 0 })
    late_days: number;

    @Column({ type: 'int', default: 0 })
    early_exit_days: number;

    // --- HOURS BREAKDOWN ---
    @Column({ type: 'numeric', precision: 8, scale: 2, default: 0 })
    worked_hours: number;

    @Column({ type: 'numeric', precision: 8, scale: 2, default: 0 })
    eligible_hours: number;

    @Column({ type: 'numeric', precision: 8, scale: 2, default: 0 })
    overtime_hours: number;

    @Column({ type: 'numeric', precision: 8, scale: 2, default: 0 })
    break_hours: number;

    @Column({ type: 'jsonb', default: [] })
    daily_attendance_log: Array<{
        date: string;
        status: string;
        clock_in?: string;
        clock_out?: string;
        worked_hours: number;
        overtime_hours: number;
        is_leave?: boolean;
        leave_type?: string;
        is_holiday?: boolean;
        is_weekend?: boolean;
    }>;

    @CreateDateColumn({ type: 'timestamptz' })
    snapshot_at: Date;
}
