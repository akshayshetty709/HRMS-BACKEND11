import { IsOptional, IsString } from "class-validator";

export class createEmployeeStatutoryDto {
  @IsOptional()
  @IsString()
  pf_number?: string;

  @IsOptional()
  @IsString()
  esi_number?: string;

  @IsOptional()
  @IsString()
  uan_number?: string;

  @IsOptional()
  @IsString()
  aadhar_number?: string;

  @IsOptional()
  @IsString()
  pan_number?: string;
}