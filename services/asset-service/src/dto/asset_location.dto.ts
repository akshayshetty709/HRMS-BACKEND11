import { IsString, IsUUID, IsOptional } from 'class-validator';

export class AssetLocationDTO {
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @IsOptional()
  @IsString()
  location_name?: string;

  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @IsOptional()
  @IsString()
  address?: string;
}
