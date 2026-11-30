import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LeaveRequests } from "./leave_requests.entity";

@Entity('leave_audit_logs')
export class LeaveAuditLogs {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(()=> LeaveRequests, {onDelete: 'CASCADE'})
    @JoinColumn({name: 'leave_request_id'})
    leave_request!: string;

    @Column({type: 'varchar', length: 20})
    action!: string;

    @Column('uuid')
    performed_by!: string;
    
    @Column({type: 'jsonb'})
    old_value!: string;

    @Column({type: 'jsonb'})
    new_value!: string;

    @Column({type: 'timestamptz'})
    created_at!: Date;

    @Column({type: 'timestamptz'})
    updated_at!: Date;
    
}