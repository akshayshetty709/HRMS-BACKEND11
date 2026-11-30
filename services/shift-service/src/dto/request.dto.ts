import { IsBoolean, IsDateString, IsIn, IsOptional, IsString } from "class-validator";

export class CreateShiftRequestDto {
    @IsOptional()
    @IsString()
    employee_id?: string;

    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsOptional()
    @IsString()
    requested_shift_id?: string;

    @IsOptional()
    @IsString()
    requestedShiftId?: string;

    @IsOptional()
    @IsString()
    requestedShiftName?: string;

    @IsOptional()
    @IsString()
    previous_shift_id?: string;

    @IsOptional()
    @IsString()
    previousShiftId?: string;

    @IsOptional()
    @IsString()
    currentShift?: string;

    @IsOptional()
    date?: any;

    @IsOptional()
    effectiveDate?: any;

    @IsOptional()
    startDate?: any;

    @IsOptional()
    till?: any;

    @IsOptional()
    endDate?: any;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    reason?: string;

    @IsOptional()
    permanent?: boolean;

    @IsOptional()
    hasAttachment?: boolean;
}

export class UpdateShiftRequestDto {
    @IsOptional()
    @IsString()
    requested_shift_id?: string;

    @IsOptional()
    @IsString()
    requestedShiftId?: string;

    @IsOptional()
    @IsString()
    requestedShiftName?: string;

    @IsOptional()
    date?: any;

    @IsOptional()
    effectiveDate?: any;

    @IsOptional()
    till?: any;

    @IsOptional()
    endDate?: any;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    reason?: string;

    @IsOptional()
    permanent?: boolean;
}

export class UpdateShiftRequestStatusDto {
    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsString()
    reason?: string;
}

export class CreateWorkTypeRequestDto {
    @IsOptional()
    @IsString()
    employee_id?: string;

    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsOptional()
    @IsString()
    requested_work_type?: string;

    @IsOptional()
    @IsString()
    requestedWorkType?: string;

    @IsOptional()
    @IsString()
    previous_work_type?: string;

    @IsOptional()
    @IsString()
    previousWorkType?: string;

    @IsOptional()
    date?: any;

    @IsOptional()
    effectiveDate?: any;

    @IsOptional()
    till?: any;

    @IsOptional()
    endDate?: any;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    reason?: string;

    @IsOptional()
    permanent?: boolean;
}

export class UpdateWorkTypeRequestStatusDto {
    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsString()
    reason?: string;
}
