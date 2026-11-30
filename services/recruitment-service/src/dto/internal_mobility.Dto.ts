import { IsDateString, IsString, IsUUID } from "class-validator";
import { Status } from "src/entity/internal_mobility.entity";


export class InternalMobilityDTO{

    @IsUUID()
    tenant_id:string;

    @IsUUID()
    employee_id:string;

    @IsUUID()
    requisition_id:string;

    @IsString()
  application_status: Status;

    @IsDateString()
    applied_at:Date;
}

