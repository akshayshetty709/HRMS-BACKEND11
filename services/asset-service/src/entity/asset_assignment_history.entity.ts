import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AssetMaster } from './asset_master.entity';

@Entity('asset_assignment_history')
export class AssetAssignmentHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  tenant_id: string;

  @Column({ type: 'uuid', nullable: true })
  asset_id: string;

  @Column({ nullable: true })
  asset_name: string;

  @Column({ nullable: true })
  assigned_to: string;

  @Column({ nullable: true })
  employee_name: string;

  @Column({ default: 'PEP00' })
  employee_code: string;

  @Column({ type: 'date', nullable: true })
  assigned_date: string;

  @Column({ type: 'date', nullable: true })
  returned_date: string;

  @Column({ default: 'None' })
  return_status: string;

  @Column({ type: 'text', nullable: true })
  remarks: string;

  @ManyToOne(() => AssetMaster, (asset) => asset.assignmentHistory, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'asset_id' })
  asset: AssetMaster;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
