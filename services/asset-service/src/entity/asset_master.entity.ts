import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { AssetCategory } from './asset_category.entity';
import { AssetType } from './asset_type.entity';
import { AssetLocation } from './asset_location.entity';
import { AssetAssignmentHistory } from './asset_assignment_history.entity';
import { AssetMintenanceRecord } from './asset_maintenance_record.enity';
import { AssetDepreciationRecord } from './asset_depreciation_record.entity';
import { AssetAttachment } from './asset_attachment.entity';

export enum AssetStatus {
  IN_USE = 'In Use',
  AVAILABLE = 'Available',
  UNAVAILABLE = 'Unavailable',
  IN_MAINTENANCE = 'Under Maintenance',
  RETIRED = 'Retired',
}

@Entity('asset_master')
export class AssetMaster {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  tenant_id: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  asset_tag: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  tracking_id: string;

  @Column({ type: 'varchar', length: 255, default: 'LPB001' })
  batch_no: string;

  @Column({ type: 'varchar', length: 255 })
  asset_name: string;

  @Column({ nullable: true })
  category_name: string;

  @Column({ nullable: true })
  asset_type_id: string;

  @Column({ nullable: true })
  category_id: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  serial_number: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  model: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  manufacturer: string;

  @Column({ type: 'date', nullable: true })
  purchase_date: Date;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  purchase_cost: number;

  @Column({ type: 'date', nullable: true })
  warranty_expiry: Date;

  @Column({
    type: 'varchar',
    length: 50,
    default: 'In Use',
  })
  status: string;

  @Column({ nullable: true })
  assigned_to: string;

  @Column({ nullable: true })
  employee_name: string;

  @Column({ nullable: true })
  employee_code: string;

  @CreateDateColumn({ type: 'timestamptz', nullable: true })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz', nullable: true })
  updated_at: Date;

  @ManyToOne(() => AssetCategory, { nullable: true })
  @JoinColumn({ name: 'category_id' })
  category: AssetCategory;

  @ManyToOne(() => AssetType, (type) => type.assets, { nullable: true })
  @JoinColumn({ name: 'asset_type_id' })
  assetType: AssetType;

  @ManyToOne(() => AssetLocation, (location) => location.assets, { nullable: true })
  @JoinColumn({ name: 'location_id' })
  location: AssetLocation;

  @OneToMany(() => AssetAssignmentHistory, (history) => history.asset)
  assignmentHistory: AssetAssignmentHistory[];

  @OneToMany(() => AssetMintenanceRecord, (record) => record.asset)
  maintenanceRecords: AssetMintenanceRecord[];

  @OneToMany(() => AssetDepreciationRecord, (record) => record.asset)
  depreciationRecords: AssetDepreciationRecord[];

  @OneToMany(() => AssetAttachment, (attachment) => attachment.assetat)
  attachments: AssetAttachment[];

  @Column({ type: 'boolean', default: false })
  is_deleted: boolean;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;
}
