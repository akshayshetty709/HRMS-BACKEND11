import { IsDateString, IsEnum, IsString, IsUUID } from "class-validator";
import { PipelineStage, StageStatus } from "src/entity/application_pipeline.entity";




export class ApplicationPipelineDTO {

    @IsUUID()
    tenant_id:string;

    @IsUUID()
    candidate_id:string;

    @IsUUID()
    requisition_id:string;

    @IsEnum(PipelineStage)
    current_stage:PipelineStage;

    @IsEnum(StageStatus)
    stage_status:StageStatus;

    @IsDateString()
    applied_at:Date;

    

}