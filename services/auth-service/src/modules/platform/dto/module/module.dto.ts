import { IsArray, IsBoolean, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateModuleDto {
  @IsString()
  name!: string;

  @IsString()
  code!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsNumber()
  display_order?: number;

  @IsOptional()
  @IsArray()
  dependencies?: string[];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateModuleDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsNumber()
  display_order?: number;

  @IsOptional()
  @IsArray()
  dependencies?: string[];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
