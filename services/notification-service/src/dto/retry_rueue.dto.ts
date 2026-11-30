import { IsDate, IsEnum, IsNumber, IsString } from "class-validator";
import { Retry_Status_Enum } from "src/enum/notification.enum";


export class RetryQueueDto{

    @IsString()
    tenant_id:string;

    @IsString()
    notification_id:string;

    @IsDate()
    next_retry_at:Date;

    @IsNumber()
    retry_count:number;

    @IsNumber()
    max_retries:number;

    @IsEnum(Retry_Status_Enum)
    status:Retry_Status_Enum;
}