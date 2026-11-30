import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employee_documents')
export class EmployeeDocument {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true }) file_name!: string;
  @Column({ nullable: true }) file_type!: string;
  @Column({ nullable: true }) file_url!: string;

  @ManyToOne(() => Employee, employee => employee.documents, { onDelete: 'CASCADE' })
  employee!: Employee;
}
