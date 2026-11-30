import { IsString, IsNotEmpty, IsOptional, IsBoolean } from "class-validator";

export class CreatePolicyDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  purpose?: string;

  @IsString()
  @IsNotEmpty()
  body: string;

  @IsBoolean()
  @IsOptional()
  is_visible_to_all?: boolean;

  @IsString()
  @IsOptional()
  attachments?: string;
}

export class UpdatePolicyDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  purpose?: string;

  @IsString()
  @IsOptional()
  body?: string;

  @IsBoolean()
  @IsOptional()
  is_visible_to_all?: boolean;

  @IsString()
  @IsOptional()
  attachments?: string;
}
