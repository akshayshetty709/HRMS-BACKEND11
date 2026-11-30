import { IsBoolean, IsDate, IsString } from "class-validator";


export class PreferenceDto{


    @IsString()
    tenant_id:string;

    @IsString()
    user_id:string;

    @IsString()
    notification_type:string;

    @IsBoolean()
    email_enabled:boolean;

    @IsBoolean()
    sms_enabled:boolean;

    @IsBoolean()
    push_enabled:boolean;

    @IsBoolean()
    in_app_enabled:boolean;

    @IsDate()
    updated_at:Date;
}