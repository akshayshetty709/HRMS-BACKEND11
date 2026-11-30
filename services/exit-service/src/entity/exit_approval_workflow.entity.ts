import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ResignationRequest } from './resignation_request.entity';

export enum StatusWork {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}
@Entity('exit_approval_workflow')
export class ExitApprovalWorkflow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'uuid' })
  resignation_id: string;

  @ManyToOne(() => ResignationRequest, (req) => req.workflows)
  @JoinColumn({ name: 'resignation_id' })
  request: ResignationRequest;

  @Column({ type: 'uuid' })
  approver_id: string;

  @Column({ type: 'int' })
  approval_level: number;

  @Column({
    type: 'enum',
    enum: StatusWork,
    default: StatusWork.PENDING,
  })
  status: StatusWork;

  @Column({ type: 'text', nullable: true })
  remarks: string;

  @Column({ type: 'timestamp'})
  approved_at: Date;
}