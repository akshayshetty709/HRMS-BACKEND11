import { Optional } from "@nestjs/common";
import { IsDate, IsEnum, IsNumber, IsOptional, IsString, IsUUID } from "class-validator";
import { TicketStatusEnum } from "src/enum/ticket_status.enum";



export class TicketStatusHistoryDto {

    @IsString()
    tenant_id: string;

    @Optional()
    // @IsEnum()
    @IsString()
    old_status: string;

    @IsOptional()
    // @IsString()
    @IsEnum(TicketStatusEnum)
    new_status: TicketStatusEnum;

    @IsString()
    status_changed_by: string

    @IsDate()
    created_at: Date
}