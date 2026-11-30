import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from "class-validator";
import { AssetRecoveryStatus } from "src/entity/asset_recovery.entity";

export class AssetRecoveryDto {

  @IsUUID()
  tenant_id: string;

  @IsUUID()
  employee_id: string;

  @IsUUID()
  asset_id: string;

  @IsEnum(AssetRecoveryStatus)
  @IsOptional() 
  status?: AssetRecoveryStatus;

  @IsDateString()
  @IsOptional()
  returned_date?: string;

  @IsString()
  @IsOptional()
  remarks?: string;
}