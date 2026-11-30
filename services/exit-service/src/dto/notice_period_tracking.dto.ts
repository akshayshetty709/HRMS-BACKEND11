import { IsDateString, IsNumber, IsUUID } from 'class-validator';

export class NoticePeriodTrackingDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  employee_id: string;

  @IsDateString()
  start_date: string;

  @IsDateString()
  end_date: string;

  @IsNumber()
  remaining_days: number;
}
