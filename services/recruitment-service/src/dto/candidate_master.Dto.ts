import { IsEnum, IsString, IsUUID } from "class-validator";
import { CandidateStatus } from "src/entity/candidate_master.entity";

export class CandidateMasterDTO {

  @IsUUID()
  tenant_id: string;

  @IsString()
  first_name: string;

  @IsString()
  last_name: string;

  @IsString()
  email: string;

  @IsString()
  phone: string;

  @IsString()
  source_type: string;

  @IsString()
  resume_url: string;

  @IsEnum(CandidateStatus)
  current_status: CandidateStatus;

}