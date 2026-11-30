import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum AssetRecoveryStatus {
  PENDING = 'PENDING',
  RETURNED = 'RETURNED',
  DAMAGED = 'DAMAGED',
  LOST = 'LOST',
}

@Entity('asset_recovery')
export class AssetRecovery {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column({ type: 'uuid' })
  employee_id: string;

  @Column({ type: 'uuid' })
  asset_id: string;

  @Column({
    type: 'enum',
    enum: AssetRecoveryStatus,
  })
  status: AssetRecoveryStatus;

  @Column({ type: 'date',nullable:true})
  returned_date: Date;

  @Column({ type: 'text'})
  remarks: string;
}
