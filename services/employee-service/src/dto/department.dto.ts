import { IsBoolean, IsOptional, IsString } from "class-validator";

export class CreateDepartmentDto {
  @IsString()
  name!: string;

  @IsString()
  code!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  head_employee_id?: string;

  @IsOptional()
  @IsString()
  head_name?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateDepartmentDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  head_employee_id?: string;

  @IsOptional()
  @IsString()
  head_name?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
