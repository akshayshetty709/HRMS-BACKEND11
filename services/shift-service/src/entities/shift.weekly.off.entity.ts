import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Shift } from "./shift.entity";

@Entity('shift_weekly_offs')

export class ShiftWeeklyOff {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => Shift)
    @JoinColumn({ name: 'shift_id'})
    shift!: Shift;

    @Column()
    day_of_week!: number;

    @Column({ default: true })
    is_full_day!: boolean;
}