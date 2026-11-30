import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum AssetRequestStatus {
  REQUESTED = 'Requested',
  APPROVED = 'Approved',
  REJECTED = 'Rejected',
  ALLOCATED = 'Allocated',
}

@Entity('asset_requests')
export class AssetRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  tenant_id: string;

  @Column()
  request_user_name: string;

  @Column({ default: 'PEP00' })
  request_user_code: string;

  @Column({ nullable: true })
  avatar_url: string;

  @Column({ default: 'Laptops' })
  asset_category: string;

  @Column({ type: 'date', default: () => 'CURRENT_DATE' })
  requested_date: string;

  @Column({
    type: 'enum',
    enum: AssetRequestStatus,
    default: AssetRequestStatus.REQUESTED,
  })
  status: AssetRequestStatus;

  @Column({ type: 'text', nullable: true })
  reason: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
