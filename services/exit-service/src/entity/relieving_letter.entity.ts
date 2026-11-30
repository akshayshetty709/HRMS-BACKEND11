import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ResignationRequest } from './resignation_request.entity';

@Entity('relieving_letter')
export class RelievingLetter {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'uuid' })
  employee_id: string;

  @Column({ type: 'varchar' })
  document_url: string;

  @Column({ type: 'date' })
  issued_date: string;

  @OneToOne(() => ResignationRequest)
  @JoinColumn({ name: 'resignation_request_id' })
  resignationRequest: ResignationRequest;
}
