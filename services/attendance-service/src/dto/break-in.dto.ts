import { IsEnum, IsNumber, IsObject, IsOptional, IsString } from "class-validator";
import { breakType, VerificationMethodBreak } from "src/entities/attendance.breaks.entity";
import { LocationPayloadDto } from "./clock-in.dto";

export class BreakInDto {
    @IsOptional()
    @IsString()
    attendanceId?: string;

    @IsOptional()
    @IsEnum(breakType)
    breakType?: breakType;

    @IsOptional()
    @IsEnum(VerificationMethodBreak)
    method?: VerificationMethodBreak;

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
    @IsString()
    remarks?: string;
}