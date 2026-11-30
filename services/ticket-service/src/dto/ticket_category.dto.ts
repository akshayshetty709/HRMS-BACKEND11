import { IsEnum, IsString, IsUUID } from "class-validator";
import { CatageryStatusEnum } from "src/enum/ticket_status.enum";



export class TicketCategoryDto{

    @IsUUID()
    tenant_id:string;

    // @IsString()
    // name:string;

    @IsEnum(CatageryStatusEnum)
    category_module:CatageryStatusEnum;
}