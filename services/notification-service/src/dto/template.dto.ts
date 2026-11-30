import { IsBoolean, IsDate, IsString } from "class-validator";
import { PrimaryGeneratedColumn } from "typeorm";


export class TemplateDto{

    @IsString()
    tenant_id:string;

    @IsString()
    template_name:string;

    @IsString()
    channel:string;

    @IsString()
    subject_template:string;

    @IsString()
    body_template:string

    @IsBoolean()
    is_active:boolean;

    @IsDate()
    created_at:Date;
}