import { IsEnum, IsNumber, IsObject, IsOptional, IsString } from "class-validator";
import { VerificationMethod } from "src/entities/attendance.entity";

export class LocationPayloadDto {
    @IsOptional()
    @IsNumber()
    latitude?: number;

    @IsOptional()
    @IsNumber()
    longitude?: number;

    @IsOptional()
    @IsNumber()
    accuracy?: number;
}

export class ClockInDTO {
    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsOptional()
    @IsEnum(VerificationMethod)
    method?: VerificationMethod;

    @IsOptional()
    @IsString()
    shiftId?: string;

    @IsOptional()
    @IsObject()
    location?: LocationPayloadDto;

    @IsOptional()
    @IsNumber()
    latitude?: number;

    @IsOptional()
    @IsNumber()
    longitude?: number;

    @IsOptional()
    @IsNumber()
    accuracy?: number;

    @IsOptional()
    faceTemplate?: any;

    @IsOptional()
    faceLandmarks?: any;

    @IsOptional()
    livenessData?: any;

    @IsOptional()
    @IsString()
    deviceId?: string;

    @IsOptional()
    @IsString()
    deviceName?: string;

    @IsOptional()
    @IsString()
    platform?: string;

    @IsOptional()
    @IsString()
    remarks?: string;
}