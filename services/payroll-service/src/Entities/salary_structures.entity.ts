import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('salary_structures')
export class SalaryStructures {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @Column()
    name: string;

    @Column({ type: 'numeric', precision: 10, scale: 2 })
    gross_salary: string;

    @CreateDateColumn({ type: 'timestamptz' })
    created_at: Date;
    
    @Column({ default: true })
    is_active: boolean;
}