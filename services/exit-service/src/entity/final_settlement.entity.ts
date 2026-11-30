import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum SettlementStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

@Entity('final_settlement')

export class FinalSettlement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  tenant_id: string;

  @Column()
  employee_id: string;

  @Column({ type: 'decimal' })
  gross_pay: number;

  @Column({ type: 'decimal' })
  deductions: number;

  @Column({ type: 'decimal' })
  net_pay: number;

  @Column({ type: 'enum', enum: SettlementStatus })
  settlement_status: SettlementStatus;

  @Column({ type: 'timestamp' })
  processed_at: Date;
}
