import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('payroll_lock')
export class PayrollLock {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column()
    month: number;

    @Column()
    year: number;

    @Column({ default: false })
    locked: boolean;

    @Column({ nullable: true })
    locked_by: string;

    @Column({ nullable: true })
    locked_at: Date;
}