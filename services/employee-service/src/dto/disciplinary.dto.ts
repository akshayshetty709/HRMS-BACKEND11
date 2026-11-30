import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsArray, IsDateString } from "class-validator";

export class CreateDisciplinaryActionTypeDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  type: string;

  @IsBoolean()
  @IsOptional()
  enable_login_block?: boolean;
}

export class UpdateDisciplinaryActionTypeDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  type?: string;

  @IsBoolean()
  @IsOptional()
  enable_login_block?: boolean;
}

export class CreateDisciplinaryActionDto {
  @IsArray()
  @IsNotEmpty()
  employee_ids: string[];

  @IsString()
  @IsNotEmpty()
  action_type_id: string;

  @IsDateString()
  @IsNotEmpty()
  action_date: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsString()
  @IsOptional()
  attachments?: string;
}

export class UpdateDisciplinaryActionDto {
  @IsArray()
  @IsOptional()
  employee_ids?: string[];

  @IsString()
  @IsOptional()
  action_type_id?: string;

  @IsDateString()
  @IsOptional()
  action_date?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  attachments?: string;
}
