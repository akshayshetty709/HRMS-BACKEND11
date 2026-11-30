import { IsObject, IsOptional, IsString, IsUUID } from "class-validator";


export class TicketAttachmentDto{

    @IsString()
    attachment_url:string;

    @IsOptional()
    @IsString()
    attachment_name?:string;
}