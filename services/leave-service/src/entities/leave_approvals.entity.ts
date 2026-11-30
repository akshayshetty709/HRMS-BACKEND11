import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LeaveRequests } from "./leave_requests.entity";

@Entity('leave_approvals')

export class LeaveApprovals {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(()=> LeaveRequests, {onDelete: 'CASCADE'})
    @JoinColumn({name: 'leave_request_id'})
    leave_request!: LeaveRequests;

    @Column('uuid')
    approver_id!: string;

    @Column({type: 'int'})
    level!: number;

    @Column({ type: 'varchar', length: 20})
    status!: string;

    @Column({type: 'timestamptz'})
    action_date!: Date;
}