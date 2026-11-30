import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity('shifts')

export class Shift {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({unique: true})
    name!: string;

    @Column({ type: 'time' })
    start_time!: string;

    @Column({ type: 'time' })
    end_time!: string;

    @Column({ type: 'int', default: 0 })
    grace_minutes!: number;

    @Column({ default: false })
    is_night_shift!: boolean;

    @Column({ default: 'Asia/Kolkata'})
    timezone!: string;

    @Column({ default: true })
    is_active!: boolean;

    @Column({ default: false })
    is_deleted!: boolean;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updated_at!: Date;
}