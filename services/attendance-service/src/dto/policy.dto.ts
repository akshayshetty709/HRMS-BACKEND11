import { IsBoolean, IsNumber, IsOptional, Min } from "class-validator";

export class UpdatePolicyDto {
    @IsOptional()
    @IsBoolean()
    clock_in_enabled?: boolean;

    @IsOptional()
    @IsBoolean()
    geofence_enabled?: boolean;

    @IsOptional()
    @IsBoolean()
    face_verification_enabled?: boolean;

    @IsOptional()
    @IsBoolean()
    clock_in_face_required?: boolean;

    @IsOptional()
    @IsBoolean()
    clock_out_face_required?: boolean;

    @IsOptional()
    @IsBoolean()
    break_in_face_required?: boolean;

    @IsOptional()
    @IsBoolean()
    break_out_face_required?: boolean;

    @IsOptional()
    @IsBoolean()
    liveness_enabled?: boolean;

    @IsOptional()
    @IsNumber()
    @Min(10)
    gps_accuracy_limit?: number;

    @IsOptional()
    @IsNumber()
    @Min(0)
    late_grace_minutes?: number;

    @IsOptional()
    @IsBoolean()
    early_leave_enabled?: boolean;

    @IsOptional()
    @IsNumber()
    @Min(0)
    early_leave_grace_minutes?: number;

    @IsOptional()
    @IsBoolean()
    break_tracking_enabled?: boolean;

    @IsOptional()
    @IsBoolean()
    break_location_required?: boolean;

    @IsOptional()
    @IsBoolean()
    break_face_required?: boolean;

    @IsOptional()
    @IsBoolean()
    remote_clock_in_allowed?: boolean;

    @IsOptional()
    @IsBoolean()
    device_binding_enabled?: boolean;

    @IsOptional()
    @IsBoolean()
    overtime_enabled?: boolean;
}
