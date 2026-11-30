import { IsNumber, IsString, IsUUID } from 'class-validator';

export class AssetTypeDTO {
  @IsUUID()
  tenant_id: string;

  @IsString()
  name: string;

  @IsString()
  depreciation_method: string;

  @IsNumber()
  useful_life_years: number;
}
