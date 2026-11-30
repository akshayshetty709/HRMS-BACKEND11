import { IsBoolean, IsDateString, IsString, IsUUID } from 'class-validator';

export class JobPostingDto {
  @IsString()
  tenant_id: string;

  @IsString()
  requisition_id: string;

  @IsString()
  posting_title: string;

  @IsString()
  description: string;

  @IsString()
  posting_channel: string;

  @IsBoolean()
  is_internal: boolean;

  @IsBoolean()
  is_external: boolean;

  @IsDateString()
  expiry_date: Date;

  @IsString()
  status:string;

  @IsDateString()
   published_at:Date;
}
