import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Shift } from "./shift.entity";

@Entity('employee_shifts')

export class EmployeeShift {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column()
    employee_id!: string;

    @ManyToOne(() => Shift)
    @JoinColumn({ name: 'shift_id' })
    shift!: Shift;

    @Column({ type: 'tstzrange' })
    shift_range!: string;

    @Column({default: true})
    is_active!: boolean

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}