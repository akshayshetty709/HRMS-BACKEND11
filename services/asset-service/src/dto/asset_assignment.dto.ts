import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class AssignDto {
  @IsUUID()
  tenant_id: string;

  @IsOptional()
  assigned_to?: string;

  @IsDateString()
  assigned_date: string;

  @IsOptional()
  @IsDateString()
  returned_date?: string;

  @IsOptional()
  @IsString()
  remarks?: string;

  @IsString()
  asset_id: string;
}
