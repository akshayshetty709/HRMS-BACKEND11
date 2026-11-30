import { IsString, IsUUID } from 'class-validator';

export class AssetAttachemntDTO {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  asset_id: string;

  @IsString()
  file_url: string;

  @IsString()
  file_name: string;
}
