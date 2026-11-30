import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employee_contacts')
export class EmployeeContact {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  @Column({ nullable: true }) name!: string;
  @Column({ nullable: true }) dob!: string;
  @Column({ nullable: true }) phone!: string;
  @Column({ nullable: true }) relation!: string;
  @Column({ nullable: true }) address!: string;
  @Column({ type: Boolean, nullable: true, default: false }) dependent!: boolean;

  @ManyToOne(() => Employee, employee => employee.contacts, { onDelete: 'CASCADE' })
  employee!: Employee;
}
