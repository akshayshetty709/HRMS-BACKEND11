import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AssetMaster } from './asset_master.entity';

@Entity('asset_depreciation_record')
export class AssetDepreciationRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  tenant_id: string;

  @Column('uuid')
  asset_id: string;

  @Column({ type: 'decimal' })
  depreciation_amount: number;

  @Column({ type: Date })
  depreciation_date: Date;

  @Column({ type: 'decimal' })
  book_value: number;

  @ManyToOne(
    () => AssetMaster,
    (depreciation) => depreciation.depreciationRecords,
  )
  @JoinColumn({ name: 'asset_id' })
  asset: AssetMaster;
}
