import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, Index } from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employee_addresses')
@Index(['country'])
@Index(['state'])
export class EmployeeAddress {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'enum', enum: ['current', 'permanent'] })
  type!: 'current' | 'permanent';

  @Column({ nullable: true }) city!: string;
  @Column({ nullable: true }) door_no!: string;
  @Column({ nullable: true }) street!: string;
  @Column({ nullable: true }) village!: string;
  @Column({ nullable: true }) district!: string;
  @Column({ nullable: true }) state!: string;
  @Column({ nullable: true }) country!: string;
  @Column({ nullable: true }) pin_code!: string;

  @ManyToOne(() => Employee, employee => employee.addresses, { onDelete: 'CASCADE' })
  employee!: Employee;
}
