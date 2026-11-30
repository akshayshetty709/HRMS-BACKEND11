import { IsEnum, IsString } from "class-validator";
import { Sending_Status } from "src/enum/notification.enum";


export class ConsumerDto{

    @IsString()
    tenant_id:string;

    @IsString()
    number_id:string;

    @IsString()
    title:string;

    @IsString()
    user:string;

    @IsEnum(Sending_Status)
    status:Sending_Status;
}