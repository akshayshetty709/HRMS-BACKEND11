import { IsDecimal, IsNotEmpty, IsNumber, IsString, IsUUID } from 'class-validator';

export class JobRequisitionDTO {
  
  @IsUUID()
  tenant_id: string;

  @IsString()
  @IsNotEmpty()
  requisition_code: string;

  @IsString()
  department_id: string;

  @IsString()
  position_title: string;

  @IsString()
  employment_type: string;

  @IsUUID()
  location_id: string;

  @IsNumber()
  vacancy_count: number;

  @IsDecimal()
  budgeted_salary_min: number;

  @IsDecimal()
  budgeted_salary_max:number;

  @IsString()
  approval_status:string;

  @IsUUID()
  requested_by:string;

  @IsUUID()
  approved_by:string;

  
}
