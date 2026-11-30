import {
  IsUUID,
  IsInt,
  Min,
  IsEnum,
  IsString,
  IsOptional,
} from 'class-validator';
import { StatusWork } from 'src/entity/exit_approval_workflow.entity';

export class CreateExitApprovalWorkflowDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  resignation_id: string;

  @IsUUID()
  approver_id: string;

  @IsInt()
  @Min(1)
  approval_level: number;

   @IsEnum(StatusWork)
  status: StatusWork;

  @IsString()
  @IsOptional()
  remarks?: string;
}