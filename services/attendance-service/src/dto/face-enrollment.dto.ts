import { IsBoolean, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class EnrollFaceDto {
    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsNotEmpty()
    template!: any; // Vector embedding array or landmark object

    @IsOptional()
    @IsString()
    modelName?: string;

    @IsOptional()
    @IsString()
    modelVersion?: string;

    @IsOptional()
    @IsBoolean()
    consent?: boolean;
}
