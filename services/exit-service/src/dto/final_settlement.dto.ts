import { IsDateString, IsEnum, IsNumber, IsString, IsUUID } from 'class-validator';
import { SettlementStatus } from 'src/entity/final_settlement.entity';
import { Entity } from 'typeorm';

export class FinalSettlementDto {
  @IsUUID()
  tenant_id: string;

  @IsString()
  employee_id: string;

  @IsNumber()
  gross_pay: number;

  @IsNumber()
  deductions: number;

  @IsNumber()
  net_pay: number;

  @IsEnum(SettlementStatus)
  settlement_status: SettlementStatus;

  @IsDateString()
  processed_at: Date;
}
