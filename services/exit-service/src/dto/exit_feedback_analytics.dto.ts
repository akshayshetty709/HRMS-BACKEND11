import { IsNumber, IsUUID } from 'class-validator';

export class ExitFeedbackAnalyticsDto {
  @IsUUID()
  tenant_id: string;

  @IsNumber()
  total_exits: number;

  @IsNumber()
  voluntary_exits: number;

  @IsNumber()
  involuntary_exits: number;

  @IsNumber()
  average_notice_period: number;
}
