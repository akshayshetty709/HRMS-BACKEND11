import { IsDateString, IsDecimal, IsEnum, IsString, IsUUID } from "class-validator";
import { OfferStatus } from "src/entity/offer_management.entity";

export class OfferManagementDTO {
    
    @IsUUID()
    tenant_id:string;

    @IsUUID()
    application_id:string;

    @IsDecimal()
    offered_salary:number;

    @IsEnum(OfferStatus)
    offer_status:OfferStatus;

    @IsString()
    offer_letter_url:string;

    @IsDateString()
    accepted_at:Date;

 
    @IsDateString()
    rejected_at:Date;
}