import { IsDate, IsNumber, IsString } from "class-validator";


export class LogDto{

    @IsString()
    tenant_id:string;

    @IsString()
    notification_id:string;

    @IsString()
    channel:string;

    @IsString()
    provider_responce:string;

    @IsString()
    status_code:string;

    @IsString()
    error_message:string;

    @IsNumber()
    attempt_count: number;

    @IsDate()
    logged_at:Date;
}