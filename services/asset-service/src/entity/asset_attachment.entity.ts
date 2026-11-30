import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AssetMaster } from './asset_master.entity';

@Entity('asset_attachment')
export class AssetAttachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenant_id: string;

  @Column('uuid')
  asset_id: string;

  @Column({ type: 'varchar', length: 255 })
  file_url: string;

  @Column({ type: 'varchar', length: 255 })
  file_name: string;

  @Column({ type: 'timestamp' })
  uploaded_at: Date;

  @ManyToOne(() => AssetMaster, (attachment) => attachment.attachments)
  @JoinColumn({ name: 'asset_id' })
  assetat: AssetMaster;
}
