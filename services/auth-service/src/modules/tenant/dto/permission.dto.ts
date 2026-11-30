import { IsString, IsOptional } from "class-validator";

export class createTenantPermissionDto {
    @IsString()
    module!: string;

    @IsString()
    action!: string;

    @IsString()
    name!: string;
}

export class updateTenantPermissionDto {
    @IsString()
    @IsOptional()
    module?: string;

    @IsString()
    @IsOptional()
    action?: string;

    @IsString()
    @IsOptional()
    name?: string;
}