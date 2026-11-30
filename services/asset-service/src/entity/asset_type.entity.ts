import {
  Column,
  Entity,
  Int32,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AssetMaster } from './asset_master.entity';

@Entity('asset_type')
export class AssetType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  depreciation_method: string;

  @Column({ type: 'int' })
  useful_life_years: number;

  @OneToMany(() => AssetMaster, (asset) => asset.assetType)
  assets: AssetMaster[];
}
