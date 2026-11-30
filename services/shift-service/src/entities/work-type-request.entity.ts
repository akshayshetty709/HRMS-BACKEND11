import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity('work_type_requests')
export class WorkTypeRequest {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column()
    employee_id!: string;

    @Column()
    requested_work_type!: string; // e.g. 'Work From Home', 'Work From Office'

    @Column({ default: 'None' })
    previous_work_type!: string;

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
