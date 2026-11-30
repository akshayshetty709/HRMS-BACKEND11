import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { PayrollEntries } from "./payroll_entries.entity";

@Entity('payroll_entry_components')
export class PayrollComponentsEntry {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar', nullable: true, default: 'default-tenant' })
    tenant_id: string;
    
    @ManyToOne(() => PayrollEntries)
    @JoinColumn({ name: 'payroll_entry_id' })
    payroll_entry: PayrollEntries;

    @Column()
    component_name: string;

    @Column({ type: 'numeric', precision: 10, scale: 2 })
    amount: string;
}