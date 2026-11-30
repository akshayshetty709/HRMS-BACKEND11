import { IsBoolean, IsDate, IsString } from "class-validator";


export class ConfigurationDto{

    @IsString()
    tenant_id:string;

    @IsString()
    channel_type:string;

    @IsString()
    provider_name:string;

    @IsString()
    api_key_encrypted:string;

    @IsString()
    sender_identity:string;

    @IsBoolean()
    is_enabled:boolean;

    @IsDate()
    created_at:Date;
}