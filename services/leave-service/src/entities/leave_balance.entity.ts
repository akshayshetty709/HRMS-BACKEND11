import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { LeaveTypes } from "./leave_types.entity";

@Entity('leave_balance')
@Unique(['employee_id', 'leave_type', 'year'])
export class LeaveBalance {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({type: 'uuid'})
    tenant_id!: string;

    @Column({type: 'uuid'})
    employee_id!: string;

    @ManyToOne(() => LeaveTypes, { nullable: true, onDelete: 'SET NULL'})
    @JoinColumn({name: 'leave_type_id'})
    leave_type!: LeaveTypes;

    @Column({type: 'int'})
    year!: number;

    @Column({type: 'decimal', precision: 5, scale: 2})
    opening_balance!: number;

    @Column({type: 'decimal', precision: 5, scale: 2})
    accrued!: number;

    @Column({type: 'decimal', precision: 5, scale: 2})
    used!: number;

    @Column({type: 'decimal', precision: 5, scale: 2})
    available!: number;

    @Column({type: "timestamptz", default: () => "CURRENT_TIMESTAMP"})
    created_at!: Date;

    @Column({type: "timestamptz", nullable: true})
    updated_at!: Date;
}