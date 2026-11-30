import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";
import { LocationStatus } from "src/entities/attendance.location.entity";

export class CreateLocationDto {
    @IsNotEmpty()
    @IsString()
    name!: string;

    @IsNotEmpty()
    @IsString()
    code!: string;

    @IsNotEmpty()
    @IsNumber()
    latitude!: number;

    @IsNotEmpty()
    @IsNumber()
    longitude!: number;

    @IsOptional()
    @IsNumber()
    @Min(10)
    radius_meters?: number;

    @IsOptional()
    @IsNumber()
    @Min(10)
    max_accuracy_meters?: number;

    @IsOptional()
    @IsEnum(LocationStatus)
    status?: LocationStatus;

    @IsOptional()
    @IsString()
    address?: string;
}

export class UpdateLocationDto {
    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsString()
    code?: string;

    @IsOptional()
    @IsNumber()
    latitude?: number;

    @IsOptional()
    @IsNumber()
    longitude?: number;

    @IsOptional()
    @IsNumber()
    @Min(10)
    radius_meters?: number;

    @IsOptional()
    @IsNumber()
    @Min(10)
    max_accuracy_meters?: number;

    @IsOptional()
    @IsEnum(LocationStatus)
    status?: LocationStatus;

    @IsOptional()
    @IsString()
    address?: string;
}

export class AssignEmployeeLocationDto {
    @IsNotEmpty()
    @IsString()
    employeeId!: string;

    @IsNotEmpty()
    @IsString()
    locationId!: string;

    @IsOptional()
    @IsString()
    effectiveFrom?: string;

    @IsOptional()
    @IsString()
    effectiveTo?: string;

    @IsOptional()
    isPrimary?: boolean;
}
