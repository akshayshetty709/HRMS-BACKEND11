import {
  IsUUID,
  IsString,
  IsNumber,
  IsDateString,
  IsEnum,
} from 'class-validator';
import { AssessmentResultStatus } from 'src/entity/assessment.entity';

export class CreateAssessmentDto {

  @IsUUID()
  tenant_id: string;

  @IsString()
  candidate_id: string;

  @IsString()
  assessment_type: string;

  @IsNumber()
  score: number;

  @IsNumber()
  max_score: number;

  @IsEnum(AssessmentResultStatus)
  result_status: AssessmentResultStatus;

  @IsDateString()
  completed_at: Date;
}