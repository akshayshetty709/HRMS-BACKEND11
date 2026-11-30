import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('asset_batches')
export class AssetBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  tenant_id: string;

  @Column({ unique: true })
  batch_number: string;

  @Column({ type: 'int', default: 0 })
  assets_count: number;

  @Column({ type: 'text', default: 'None' })
  description: string;

  @Column({ default: 'Active' })
  status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
