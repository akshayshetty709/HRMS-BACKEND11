import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { SalaryStructures } from "./salary_structures.entity";
import { PayrollComponents } from "./payroll_components.entity";

@Entity('salary_structure_components')
export class SalaryStructureComponents {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;

    @ManyToOne(() => SalaryStructures)
    @JoinColumn({ name: 'salary_structure_id' })
    salary_structure: SalaryStructures;

    @ManyToOne(() => PayrollComponents)
    @JoinColumn({ name: 'component_id' })
    component: PayrollComponents;

    @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 })
    amount: string;

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
    percentage: string;

    @Column({ default: true })
    is_active: boolean;
}