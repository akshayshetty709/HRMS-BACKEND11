import { Column, Entity, Index, JoinColumn, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employee_contract')
@Index(['contract_type'])
export class EmployeeContract{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({type: 'text', enum: ['permanent', 'internship', 'contract'], nullable: true})
    contract_type!: 'permanent'| 'internship'| 'contract';

    @Column({nullable: true})
    start_date!: Date;

    @Column({nullable: true})
    end_date!: Date;

    @OneToOne(() => Employee, employee => employee.contract, { onDelete: 'CASCADE'})

    @JoinColumn({name: 'employee_id'})
    employee!: Employee;
};