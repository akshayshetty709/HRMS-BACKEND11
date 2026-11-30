import { IsString, IsOptional } from "class-validator";

export class createTenantRoleDto {
    @IsString()
    name!: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsString({ each: true })
    @IsOptional()
    permissionIds?: string[];
}

export class updateTenantRoleDto {
    @IsString()
    @IsOptional()
    name?: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsString({ each: true })
    @IsOptional()
    permissionIds?: string[];
}