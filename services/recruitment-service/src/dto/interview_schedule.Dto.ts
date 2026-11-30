import { IsDateString, IsEnum, IsString, IsUUID } from "class-validator";
import { InterviewStatus } from "src/entity/interview _schedule.entity";

export class InterviewScheduleDTO {

    @IsUUID()
    tenant_id:string;

    @IsUUID()
    application_id:string;

    @IsString()
    interview_type:string;

    @IsDateString()
    scheduled_at:Date;

    @IsUUID()
    interviewer_id:string;

    @IsString()
    meeting_link:string;

    @IsEnum(InterviewStatus)
    status:InterviewStatus;

}