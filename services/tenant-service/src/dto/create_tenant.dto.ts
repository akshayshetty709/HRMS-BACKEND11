import { IsString, IsOptional, IsEnum, IsNumber, IsArray } from "class-validator";
import { TenantDatabaseStrategy } from "../entities/tenant.entity";

export class CreateTenantDto {
  @IsOptional()
  @IsString()
  tenantName?: string;

  @IsString()
  tenantCode!: string;

  @IsString()
  domain!: string;

  @IsString()
  password!: string;

  @IsString()
  companyName!: string;

  @IsString()
  companyEmail!: string;

  @IsOptional()
  @IsString()
  industry?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  companyPhone?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsEnum(TenantDatabaseStrategy)
  dbStrategy?: TenantDatabaseStrategy;

  @IsOptional()
  @IsString()
  plan?: string;

  @IsOptional()
  @IsString()
  billingCycle?: string;

  @IsOptional()
  @IsNumber()
  licenses?: number;

  @IsOptional()
  @IsArray()
  enabledModules?: string[];
}

export class UpdateTenantDto {
  @IsOptional()
  @IsString()
  tenantName?: string;

  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  companyPhone?: string;

  @IsOptional()
  @IsString()
  industry?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  plan?: string;

  @IsOptional()
  @IsString()
  billingCycle?: string;

  @IsOptional()
  @IsNumber()
  licenses?: number;

  @IsOptional()
  @IsArray()
  enabledModules?: string[];

  @IsOptional()
  isActive?: boolean;
}