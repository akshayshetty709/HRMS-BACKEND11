import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

export enum RiskLevel {
    LOW = 'LOW',
    MEDIUM = 'MEDIUM',
    HIGH = 'HIGH'
}

@Entity('attendance_risk_events')
@Index(['tenant_id', 'employee_id', 'created_at'])
@Index(['tenant_id', 'risk_level'])
export class AttendanceRiskEvent {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'uuid' })
    employee_id!: string;

    @Column({ type: 'uuid', nullable: true })
    attendance_id?: string;

    @Column()
    risk_type!: string; // GPS_OUTSIDE_GEOFENCE, LOW_GPS_ACCURACY, FACE_MISMATCH, MULTIPLE_DEVICES, RAPID_LOCATION_CHANGE, DUPLICATE_REQUEST

    @Column({ type: 'enum', enum: RiskLevel, default: RiskLevel.LOW })
    risk_level!: RiskLevel;

    @Column({ type: 'int', default: 10 })
    risk_score!: number;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: any;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;
}
