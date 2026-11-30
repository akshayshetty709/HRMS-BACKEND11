import { IsEnum, IsString } from "class-validator";
import { Delivery_Enum } from "src/enum/notification.enum";


export class RecipientDto{
    @IsString()
    tenant_id:string;

    @IsString()
    notification_id:string;

    @IsString()
    recipient_id:string;

    @IsString()
    recipient_type:string;

    @IsEnum(Delivery_Enum)
    delivery_status:Delivery_Enum;
    
}