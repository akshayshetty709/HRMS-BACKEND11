import { IsBoolean, IsNumber, IsString } from "class-validator";

export class LeaveTypeDto {
    @IsString()
    tenantId!: string;

    @IsString()
    code!: string;

    @IsString()
    name!: string;

    @IsBoolean()
    isPaid!: boolean;

    @IsBoolean()
    allowHalfDay!: boolean;

    @IsBoolean()
    allowNegative!: boolean;

    @IsNumber()
    maxPerYear!: number;
}