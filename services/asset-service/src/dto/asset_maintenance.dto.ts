import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class AssetMaintenanceDTO {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  asset_id: string;

  @IsString()
  maintenance_type: string;

  @IsString()
  vendor_name: string;

  @IsNumber()
  cost: number;

  @IsDateString()
  maintenance_date: string;

  @IsOptional()
  @IsDateString()
  next_due_date?: string;

  @IsOptional()
  @IsString()
  remarks?: string;
}
