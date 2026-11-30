import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { SalaryStructures } from "./salary_structures.entity";

@Entity('employee_salary')
export class EmployeeSalary {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @ManyToOne(() => SalaryStructures)
    @JoinColumn({ name: 'salary_structure_id' })
    salary_structure: SalaryStructures;

    @Column({ type: 'date', nullable: true })
    effective_from: Date;

    @Column({ type: 'date', nullable: true })
    effective_to: Date;

    @Column({ default: true })
    is_active: boolean;
}