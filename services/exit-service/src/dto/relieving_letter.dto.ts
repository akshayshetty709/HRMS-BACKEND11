import { IsDateString, IsString, IsUUID } from 'class-validator';

export class RelievingLetterDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  employee_id: string;

  @IsString()
  document_url: string;

  @IsDateString()
  issued_date: string;

  @IsString()
  resignation_request_id:string;

  
}
