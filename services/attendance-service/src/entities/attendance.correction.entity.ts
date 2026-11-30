import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export enum CorrectionStatus {
    PENDING = 'PENDING',
    APPROVED = 'APPROVED',
    REJECTED = 'REJECTED'
}

@Entity('attendance_corrections')
@Index(['tenant_id', 'attendance_id'])
@Index(['tenant_id', 'status'])
export class AttendanceCorrection {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'uuid' })
    attendance_id!: string;

    @Column({ type: 'uuid' })
    employee_id!: string;

    @Column({ type: 'uuid' })
    requested_by!: string;

    @Column({ type: 'uuid', nullable: true })
    approved_by?: string;

    @Column({ type: 'text' })
    reason!: string;

    @Column({ type: 'jsonb' })
    old_value!: any;

    @Column({ type: 'jsonb' })
    new_value!: any;

    @Column({ type: 'enum', enum: CorrectionStatus, default: CorrectionStatus.PENDING })
    status!: CorrectionStatus;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @Column({ type: 'timestamptz', nullable: true })
    approved_at?: Date;
}
