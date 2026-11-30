import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { AttendanceLocation } from "./attendance.location.entity";

@Entity('employee_location_assignments')
@Index(['tenant_id', 'employee_id', 'location_id'], { unique: true })
@Index(['tenant_id', 'employee_id', 'status'])
export class EmployeeLocationAssignment {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ nullable: true })
    tenant_id?: string;

    @Column({ type: 'uuid' })
    employee_id!: string;

    @Column({ type: 'uuid' })
    location_id!: string;

    @ManyToOne(() => AttendanceLocation, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'location_id' })
    location?: AttendanceLocation;

    @Column({ type: 'date', default: () => 'CURRENT_DATE' })
    effective_from!: string;

    @Column({ type: 'date', nullable: true })
    effective_to?: string;

    @Column({ type: 'boolean', default: true })
    is_primary!: boolean;

    @Column({ type: 'varchar', default: 'active' })
    status!: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}
