import { IsEnum, IsInt, IsString } from "class-validator";
import { PriorityStatusEnum } from "src/enum/ticket_status.enum";



export class TicketPriorityDto {


    // @IsString()
    // name: string;

    @IsEnum(PriorityStatusEnum)
    priority: PriorityStatusEnum;

    @IsInt()
    sla_hours: number;
}