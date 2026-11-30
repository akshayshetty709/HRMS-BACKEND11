import { Column, Entity, PrimaryColumn } from "typeorm";

@Entity('employee_snapshots')

export class EmployeeSnapShot {
    @PrimaryColumn('uuid')
    employee_id!: string;

    @Column()
    email!: string;

    @Column()
    phone!: string;
    
    @Column()
    first_name!: string;

    @Column()
    last_name!: string;

    @Column({type: 'uuid'})
    role!: string;

    @Column()
    department!: string;

    @Column()
    employeeId!: string;

    @Column()
    designation!: string;

    @Column({type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP'})
    created_at!: Date;

    @Column({type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP'})
    updated_at!: Date;
}