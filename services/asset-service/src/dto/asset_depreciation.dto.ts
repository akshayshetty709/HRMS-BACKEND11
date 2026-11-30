import { IsDateString, IsNumber, IsUUID } from 'class-validator';

export class AssetDepreciationDTO {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  asset_id: string;

  @IsNumber()
  depreciation_amount: number;

  @IsDateString()
  depreciation_date: string;

  @IsNumber()
  book_value: number;
}
