import { IsDate, IsNumber, IsString } from "class-validator";

export class CreateRegularizationRequest {
    @IsString()
    attendanceId?: string;

    @IsDate()
    requestedClockIn?: Date;

    @IsDate()
    requestedClockOut?: Date;

    @IsNumber()
    requestedBreakMinutes?: number;

    @IsString()
    reason: string;
}