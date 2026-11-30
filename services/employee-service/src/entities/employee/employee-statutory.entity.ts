import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn } from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employee_statutory_details')
export class EmployeeStatutoryDetails {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true }) pf_number!: string;
  @Column({ nullable: true }) esi_number!: string;
  @Column({ nullable: true }) pan_number!: string;
  @Column({ nullable: true }) uan_number!: string;
  @Column({ nullable: true }) aadhar_number!: string;

  @OneToOne(() => Employee, employee => employee.statutoryDetails, { onDelete: 'CASCADE'})
  @JoinColumn()
  employee!: Employee;
}
