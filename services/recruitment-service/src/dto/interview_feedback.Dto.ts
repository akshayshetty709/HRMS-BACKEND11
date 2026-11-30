import { IsDateString, IsInt, IsString, IsUUID } from "class-validator";

export class InterviewFeedbackDTO {


    @IsUUID()
    tenant_id:string;

    @IsUUID()
    interview_id:string;

    @IsInt()
    rating:number;

    @IsString()
    comments:string;

    @IsString()
    recommendation:string;

    @IsDateString()
    submitted_at:Date;


}