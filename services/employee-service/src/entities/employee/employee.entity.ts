import {
  Entity, PrimaryGeneratedColumn, Column, OneToMany,
  OneToOne, CreateDateColumn, UpdateDateColumn,
  Index
} from "typeorm";
import { EmployeeAddress } from "./employee-address.entity";
import { EmployeeContact } from "./employee-contact.entity";
import { EmployeeBankDetails } from "./employee-bankinfo.entity";
import { EmployeeDocument } from "./employee-document.entity";
import { EmployeeStatutoryDetails } from "./employee-statutory.entity";
import { EmploymentDetails } from "./employee-employement.entity";
import { EmployeeContract } from "./employee-contract.entity";

@Entity('employees')
@Index(['phone'])
@Index(['created_at'])
export class Employee {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  tenant_id!: string;

  @Column()
  first_name!: string;

  @Column({ nullable: true })
  last_name?: string;

  @Column({ nullable: true, unique: true })
  email?: string;

  @Column({ nullable: true })
  phone?: string;

  @Column({ type: 'date', nullable: true })
  dob?: Date | null;

  @Column({ nullable: true, type: 'text', enum: ['Male', 'Female', 'Others']})
  gender?: 'Male' | 'Female' | 'Others';

  @Column({ nullable: true, type: 'text', enum: ['Married', 'Single'] })
  marital_status?: 'Married' | 'Single';

  @Column({ nullable: true })
  nationality?: string;

  @OneToMany(() => EmployeeAddress, (address) => address.employee, { cascade: true, eager: true })
  addresses!: EmployeeAddress[];

  @OneToOne(() => EmploymentDetails, (employment) => employment.employee, { cascade: true })
  employmentDetails!: EmploymentDetails;

  @OneToOne(() => EmployeeContract, (contract) => contract.employee, { cascade: true })
  contract!: EmployeeContract;

  @OneToMany(() => EmployeeContact, (contact) => contact.employee, { cascade: true, eager: true })
  contacts!: EmployeeContact[];

  @OneToOne(() => EmployeeBankDetails, (bank) => bank.employee, { cascade: true })
  bankDetails!: EmployeeBankDetails;

  @OneToOne(() => EmployeeStatutoryDetails, (statutory) => statutory.employee, { cascade: true })
  statutoryDetails!: EmployeeStatutoryDetails;

  @OneToMany(() => EmployeeDocument, (doc) => doc.employee, { cascade: true, eager: true })
  documents!: EmployeeDocument[];

  @Column({ type: 'jsonb', nullable: true })
  metaData?: any;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ default: false })
  is_reporting_manager!: boolean;

  @Column({ default: false })
  is_deleted!: boolean;
}
