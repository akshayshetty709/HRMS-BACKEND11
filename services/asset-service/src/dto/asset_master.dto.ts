import {
  IsDateString,
  IsEnum,
  IsNumber,
  isString,
  IsString,
  IsUUID,
} from 'class-validator';
import { AssetStatus } from 'src/entity/asset_master.entity';

export class AssetMasterDTO {
  @IsUUID()
  tenant_id: string;

  @IsString()
  asset_tag: string;

  @IsString()
  asset_name: string;

  @IsUUID()
  asset_type_id: string;

  @IsUUID()
  category_id: string;

  @IsString()
  serial_number: string;

  @IsString()
  model: string;

  @IsString()
  manufacturer: string;

  @IsDateString()
  purchase_date: Date;

  @IsNumber()
  purchase_cost: number;

  @IsDateString()
  warranty_expiry: Date;

  @IsEnum(AssetStatus)
  status: AssetStatus;

  @IsUUID()
  location_id: string;

  @IsUUID()
  assigned_to: string;
  location: any;
}
