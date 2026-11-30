import { IsBoolean, IsEnum, IsOptional, IsString } from "class-validator";
import { Status } from "src/entities/attendance.regularization.entity";

export class ApproveRegularizationDto {
    @IsString()
    regularizationId: string;

    @IsOptional()
    @IsEnum(Status)
    status?: Status;
    
    @IsOptional()
    @IsString()
    remarks?: string;

    @IsOptional()
    @IsBoolean()
    approve?: boolean;
}