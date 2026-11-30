import {
    Column,
    Entity,
    PrimaryGeneratedColumn,
    OneToOne,
    JoinColumn,
    Index
} from "typeorm";
import { Employee } from "./employee.entity";

@Entity('employment_details')
@Index(['employment_type'])
@Index(['work_mode'])
@Index(['join_date'])
@Index(['exit_date'])
@Index(['work_location'])
export class EmploymentDetails {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({unique: true})
    employeeId!: string;

    @Column({ nullable: true })
    department?: string;

    @Column({ nullable: true })
    designation?: string;

    @Column({ nullable: true, unique: true })
    office_email?: string;

    @Column({ nullable: true })
    reporting_manager_id?: string;

    @Column({ nullable: true })
    reporting_manager?: string;

    @Column({ nullable: true })
    reporting_manager_name?: string;

    @Column({
        type: 'enum',
        enum: ['full-time', 'part-time', 'contract'],
        nullable: true
    })
    employment_type?: 'full-time' | 'part-time' | 'contract';

    @Column({
        type: 'enum',
        enum: ['on-site', 'remote', 'hybrid'],
        nullable: true
    })
    work_mode?: 'on-site' | 'remote' | 'hybrid';

    @Column({ nullable: true })
    work_location?: string;

    @Column({ type: 'date', nullable: true })
    join_date?: Date;

    @Column({ type: 'date', nullable: true })
    exit_date?: Date;

    @Column({ type: 'boolean', default: false, nullable: true })
    is_reporting_manager?: boolean;

    // RELATION with Employee
    @OneToOne(() => Employee, employee => employee.employmentDetails, {
        onDelete: 'CASCADE'
    })
    @JoinColumn({ name: 'employee_id' })
    employee!: Employee;
}
