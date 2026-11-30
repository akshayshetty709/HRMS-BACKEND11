import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LeaveTypes } from "./leave_types.entity";

export enum LeaveTransactionType {
  CREDIT = 'credit',
  DEBIT = 'debit',
  REVERSAL = 'reversal',
  ADJUSTMENT = 'adjustment'
}

export enum LeaveSource {
  ACCRUAL = 'accrual',
  REQUEST = 'request',
  PAYROLL = 'payroll',
  ADMIN = 'admin'
}


@Entity('leave_transactions')
export class LeaveTransaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  tenant_id!: string;

  @Column()
  employee_id!: string;

  @ManyToOne(() =>LeaveTypes)
  @JoinColumn({name: 'leave_type_id'})
  leave_type!: LeaveTypes;

  @Column({
    type: 'enum',
    enum: LeaveTransactionType,
  })
  transaction_type!: LeaveTransactionType;

  @Column({
    type: 'enum',
    enum: LeaveSource,
  })
  source!: LeaveSource;

  @Column('decimal', { precision: 5, scale: 2 })
  quantity?: number;

  @Column({ nullable: true })
  reference_id!: string;

  @Column({ nullable: true })
  remarks?: string;

  @Column({ type: 'date' })
  effective_date!: Date;

  @CreateDateColumn({type: 'timestamptz'})
  created_at!: Date;

  @Column({type: 'jsonb', nullable: true})
  metadata!: Record<string, any>
}
