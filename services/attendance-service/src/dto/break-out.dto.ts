import { IsNumber, IsObject, IsOptional, IsString } from "class-validator";
import { LocationPayloadDto } from "./clock-in.dto";

export class BreakOutDto {
    @IsOptional()
    @IsString()
    attendanceId?: string;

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
    @IsString()
    remarks?: string;
}