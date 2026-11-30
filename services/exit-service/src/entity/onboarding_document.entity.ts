import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('onboarding_documents')
export class OnboardingDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  candidate_id: string;

  @Column({ type: 'varchar', nullable: true })
  tenant_id: string;

  @Column()
  name: string; // Document category/name (e.g., "Experience Document", "Degree Certificate", custom name)

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'text' })
  file_url: string;

  @Column()
  file_name: string;

  @Column({ type: 'int', default: 0 })
  file_size: number;

  @Column({ default: 'application/pdf' })
  mime_type: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
