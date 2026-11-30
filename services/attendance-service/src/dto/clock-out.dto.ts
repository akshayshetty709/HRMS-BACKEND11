import { IsBoolean, IsNumber, IsObject, IsOptional, IsString } from "class-validator";
import { LocationPayloadDto } from "./clock-in.dto";

export class ClockOutDto {
    @IsOptional()
    @IsString()
    attendanceId?: string;

    @IsOptional()
    @IsBoolean()
    confirmEarlyClockOut?: boolean;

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
    livenessData?: any;

    @IsOptional()
    @IsString()
    deviceId?: string;

    @IsOptional()
    @IsString()
    remarks?: string;
}