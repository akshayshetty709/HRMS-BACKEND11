import {
  Column,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExitApprovalWorkflow } from './exit_approval_workflow.entity';
import { DepartmentClearance } from './department_clearance.entity';
import { RelievingLetter } from './relieving_letter.entity';

export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('resignation_request')
export class ResignationRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  tenant_id: string;

  @Column({ type: 'varchar' })
  employee_id: string;

  @Column({ type: 'date' })
  resignation_date: string;

  @Column({ type: 'date' })
  last_working_day: string;

  @Column({ type: 'text' })
  reason: string;

  @Column({
    type: 'enum',
    enum: RequestStatus,
    default: RequestStatus.PENDING,
  })
  status: RequestStatus;

  @Column({ type: 'int' })
  notice_period_days: number;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  created_at: Date;

  @OneToMany(() => ExitApprovalWorkflow, (work) => work.request)
  workflows: ExitApprovalWorkflow[];

  @OneToMany(() => DepartmentClearance, (dep) => dep.resrequest)
  department: DepartmentClearance[];

  @OneToOne(() => RelievingLetter, (letter) => letter.resignationRequest)
  relievingLetter: RelievingLetter;
}
