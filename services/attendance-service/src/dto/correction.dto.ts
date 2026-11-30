import { IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";

export class CreateCorrectionDto {
    @IsNotEmpty()
    @IsString()
    attendanceId!: string;

    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsNotEmpty()
    @IsString()
    reason!: string;

    @IsNotEmpty()
    @IsObject()
    newValue!: any; // e.g. { clock_in, clock_out, status, total_work_minutes }
}

export class ReviewCorrectionDto {
    @IsOptional()
    @IsString()
    remarks?: string;
}
