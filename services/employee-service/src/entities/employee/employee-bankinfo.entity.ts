import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn } from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employee_bank_details')
export class EmployeeBankDetails {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true }) bank_name!: string;
  @Column({ nullable: true }) account_no!: string;
  @Column({ nullable: true }) ifsc_code!: string;

  @OneToOne(() => Employee, employee => employee.bankDetails, { onDelete: 'CASCADE' })
  @JoinColumn()
  employee!: Employee;
}
