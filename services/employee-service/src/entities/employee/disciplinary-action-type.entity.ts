import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

@Entity('disciplinary_action_types')
export class DisciplinaryActionType {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  title!: string; // e.g. "Dismissal", "First Warning"

  @Column()
  type!: string; // e.g. "Dismissal", "Suspension", "Warning"

  @Column({ type: 'boolean', default: false })
  enable_login_block!: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
