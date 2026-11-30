import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Shift } from "./shift.entity";

@Entity('shift_requests')
export class ShiftRequest {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column()
    employee_id!: string;

    @Column()
    requested_shift_id!: string;

    @ManyToOne(() => Shift, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'requested_shift_id' })
    requestedShift!: Shift;

    @Column({ nullable: true })
    previous_shift_id?: string;

    @ManyToOne(() => Shift, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'previous_shift_id' })
    previousShift?: Shift;

    @Column({ type: 'date' })
    date!: Date;

    @Column({ type: 'date' })
    till!: Date;

    @Column({ type: 'text' })
    description!: string;

    @Column({ type: 'boolean', default: false })
    permanent!: boolean;

    @Column({ default: 'Requested' })
    status!: 'Requested' | 'Approved' | 'Rejected';

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}
