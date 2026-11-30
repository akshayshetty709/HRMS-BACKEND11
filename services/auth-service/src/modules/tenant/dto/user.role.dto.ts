import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class AssignTenantRoleToUserDto {
  @IsString()
  @IsOptional()
  userId?: string;

  @IsString()
  @IsOptional()
  tenantId?: string;

  @IsString()
  @IsNotEmpty()
  roleId!: string;
}