import { Optional } from "@nestjs/common";
import { IsBoolean, IsDate, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID } from "class-validator";
import { CatageryStatusEnum, PriorityStatusEnum, TicketStatusEnum } from "src/enum/ticket_status.enum";


export class TicketDto {

    @IsString()
    tenant_id: string;

    @IsOptional()
    @IsString({ message: 'Content must be string' })
    subject?: string;

    @IsOptional()
    @IsString({ message: 'Content must be string' })
    description?: string;

    @IsString()
    requester_id: string;

    @IsOptional()
    @IsString()
    assigned_to?: string;
    
    @IsEnum(CatageryStatusEnum)
    category_module:CatageryStatusEnum

    @IsEnum(PriorityStatusEnum)
    priority: PriorityStatusEnum;

    @IsEnum(TicketStatusEnum)
    current_status: TicketStatusEnum;

    @IsString()
    due_date: string;

    @IsBoolean()
    is_escalated: boolean;

    @IsDate()
    created_at:Date

}