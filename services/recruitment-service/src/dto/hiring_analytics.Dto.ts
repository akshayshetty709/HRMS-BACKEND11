import { IsInt, IsNumber, IsString, IsUUID } from 'class-validator';

export class HiringAnalyticsDTO {
  @IsString()
  tenant_id: string;

  @IsString()
  requisition_id: string;

  @IsInt()
  total_applications: number;

  @IsInt()
  offer_count: number;

  @IsInt()
  hire_count: number;

  @IsInt()
  time_to_hire_days: number;

  @IsNumber()
  cost_per_hire: number;
  
  @IsInt()
  shortlisted_count:number;
}
