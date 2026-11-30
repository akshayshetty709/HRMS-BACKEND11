
import {
  IsUUID,
  IsString,
  IsDateString,
  IsEnum,
  IsInt,
  Min,
} from 'class-validator';
import { RequestStatus } from '../entity/resignation_request.entity';

export class ResignationRequestDto {
  @IsString()
  tenant_id: string;

  @IsString()
  employee_id: string;

  @IsDateString()
  resignation_date: string;

  @IsDateString()
  last_working_day: string;

  @IsString()
  reason: string;

  @IsEnum(RequestStatus)
  status: RequestStatus;

  @IsInt()
  @Min(0)
  notice_period_days: number;
}