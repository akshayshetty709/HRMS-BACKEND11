import { IsDateString, IsEnum, IsString, IsUUID } from "class-validator";
import { VendorStatus } from "src/entity/vendor_hiring.entity";



export class VendorHiringDTO {

  @IsUUID()
  tenant_id: string;

  @IsString()
  vendor_name: string;

  @IsString()
  contact_person: string;

  @IsString()
  contact_email: string;

  @IsDateString()
  contract_start_date: Date;

  @IsDateString()
  contract_end_date: Date;

  @IsEnum(VendorStatus)
  status: VendorStatus;
}