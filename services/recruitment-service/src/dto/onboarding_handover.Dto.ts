import { IsDateString, IsEnum, IsString, IsUUID } from "class-validator";
import { HandoverStatus } from "src/entity/onboarding_handover.entity";


export class OnboardingHandoverDTO{


    @IsUUID()
    tenant_id:string;

    @IsUUID()
    candidate_id:string;

    @IsUUID()
    employee_id:string;

    @IsEnum(HandoverStatus)
    handover_status:HandoverStatus;

    @IsDateString()
    handover_date:Date;

    

}