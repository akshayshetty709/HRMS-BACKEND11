import { IsOptional, IsString, IsUUID } from "class-validator";



export class TicketCommentDto{

    @IsString()
    tenant_id:string;

    @IsString()
    commented_by:string

    @IsString()
    comment:string;    

}