import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { AssetMaster } from './asset_master.entity';

@Entity('asset_location')
export class AssetLocation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column({ type: 'varchar', length: 255 })
  location_name: string;

  @Column()
  branch_id: string;

  @Column({ type: 'text' })
  address: string;

  @OneToMany(() => AssetMaster, (asset) => asset.location)
  assets: AssetMaster[];
}
