import { IsDateString, IsEnum, IsString, IsUUID } from 'class-validator';
import { ClearanceStatus } from 'src/entity/department_clearance.entity';

export class DepartmanetCearanceDto {
  @IsUUID()
  tenant_id: string;

  @IsString()
  resignation_id: string;

  @IsString()
  department_id: string;

  @IsEnum(ClearanceStatus)
  clearance_status: ClearanceStatus;

  @IsString()
  approved_by: string;

  @IsDateString()
  approved_at: Date;
}
