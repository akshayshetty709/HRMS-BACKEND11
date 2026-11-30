import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { DisciplinaryActionType } from "./disciplinary-action-type.entity";

@Entity('disciplinary_actions')
export class DisciplinaryAction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'jsonb' })
  employee_ids!: string[]; // Array of employee UUIDs

  @Column()
  action_type_id!: string;

  @ManyToOne(() => DisciplinaryActionType, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'action_type_id' })
  actionType!: DisciplinaryActionType;

  @Column({ type: 'date' })
  action_date!: Date;

  @Column({ type: 'text' })
  description!: string;

  @Column({ nullable: true })
  attachments?: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
