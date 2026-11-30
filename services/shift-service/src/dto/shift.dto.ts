import { IsBoolean, IsDateString, IsNumber, IsOptional, IsString } from "class-validator";

export class createShiftDto {
    @IsOptional()
    @IsString()
    code?: string;

    @IsString()
    name!: string;

    @IsString()
    start_time!: string;

    @IsString()
    end_time!: string;
    
    @IsOptional()
    @IsNumber()
    grace_minutes?: number;

    @IsOptional()
    @IsBoolean()
    is_night_shift?: boolean;

    @IsOptional()
    @IsString()
    timezone?: string;

    @IsOptional()
    weekly_offs?: Array<{ dayOfWeek: number; isFullDay?: boolean }>;
}

export class updateShiftDto {
    @IsOptional()
    @IsString()
    code?: string;

    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsString()
    start_time?: string;

    @IsOptional()
    @IsString()
    end_time?: string;
    
    @IsOptional()
    @IsNumber()
    grace_minutes?: number;

    @IsOptional()
    @IsBoolean()
    is_night_shift?: boolean;

    @IsOptional()
    @IsString()
    timezone?: string;

    @IsOptional()
    @IsBoolean()
    is_active?: boolean;

    @IsOptional()
    weekly_offs?: Array<{ dayOfWeek: number; isFullDay?: boolean }>;
}

export class employeeShiftAssignDto {
    @IsString()
    employeeId!: string;

    @IsString()
    shiftId!: string;

    @IsDateString()
    effectiveFrom!: Date;

    @IsDateString()
    effectiveTo!: Date;

    @IsOptional()
    @IsString()
    shiftRange?: string;
}

export class unassignShiftDto {
    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsOptional()
    @IsString()
    shiftId?: string;

    @IsOptional()
    @IsString()
    assignmentId?: string;
}

export class shiftWeeklyOffDto {
    @IsString()
    shiftId!: string;

    @IsNumber()
    dayOfWeek!: number;

    @IsOptional()
    @IsBoolean()
    isFullDay?: boolean;
}