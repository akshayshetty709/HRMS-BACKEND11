import { IsBoolean, IsDateString, IsEnum, IsOptional, IsString } from "class-validator";

export class createEmploymentDetailsDto {
  @IsString()
  employeeId!: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  designation?: string;

  @IsOptional()
  @IsString()
  reporting_manager_id?: string;

  @IsOptional()
  @IsString()
  reporting_manager?: string;

  @IsOptional()
  @IsString()
  reporting_manager_name?: string;

  @IsOptional()
  @IsString()
  office_email?: string;

  @IsOptional()
  @IsString()
  official_email?: string;

  @IsOptional()
  @IsEnum(["full-time", "part-time", "contract"])
  employment_type?: "full-time" | "part-time" | "contract";

  @IsOptional()
  @IsEnum(["on-site", "remote", "hybrid"])
  work_mode?: "on-site" | "remote" | "hybrid";

  @IsOptional()
  @IsString()
  work_location?: string;

  @IsOptional()
  @IsDateString()
  join_date?: string;

  @IsOptional()
  @IsDateString()
  exit_date?: string;

  @IsOptional()
  @IsBoolean()
  is_reporting_manager?: boolean;
}
