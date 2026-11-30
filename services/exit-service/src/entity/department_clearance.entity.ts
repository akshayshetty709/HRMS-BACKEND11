import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ResignationRequest } from './resignation_request.entity';

export enum ClearanceStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('clearance')
export class DepartmentClearance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id:string;

  @Column()
   resignation_id: string;

  @ManyToOne(()=> ResignationRequest,(resreq)=> resreq.department)
  @JoinColumn({name:'resignation_id'})
  resrequest:ResignationRequest;

  @Column()
  department_id: string;

  @Column({
    type: 'enum',
    enum: ClearanceStatus,
    default: ClearanceStatus.PENDING,
  })
  clearance_status: ClearanceStatus;

  @Column()
  approved_by: string;

  @Column({ type: 'timestamp', nullable: true })
  approved_at: Date;
}
