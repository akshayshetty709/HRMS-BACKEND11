import { IsDateString, IsEnum, IsOptional } from "class-validator";

export class createEmployeeContractDto {
  @IsOptional()
  @IsEnum(["permanent", "internship", "contract"])
  contract_type?: "permanent" | "internship" | "contract";

  @IsOptional()
  @IsDateString()
  start_date?: string;

  @IsOptional()
  @IsDateString()
  end_date?: string;
}