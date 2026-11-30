import { IsEnum, IsOptional, IsString } from "class-validator";

export class createAddressDto {
  @IsEnum(["current", "permanent"])
  type!: "current" | "permanent";

  @IsOptional()
  @IsString()
  door_no?: string;

  @IsOptional()
  @IsString()
  street?: string;

  @IsOptional()
  @IsString()
  village?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  pin_code?: string;
}