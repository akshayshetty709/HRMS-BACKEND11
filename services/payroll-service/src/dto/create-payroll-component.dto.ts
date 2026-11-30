import { IsBoolean, IsEnum, IsNumber, IsString } from "class-validator";
import { CalculationType, ComponentType, PercentageOf } from "src/Entities/payroll_components.entity";

export class createComponentDto {
    @IsString()
    name: string;

    @IsString()
    code: string;

    @IsEnum(ComponentType)
    componentType: ComponentType;

    @IsEnum(CalculationType)
    calculationType: CalculationType;

    @IsEnum(PercentageOf)
    percentageOf: PercentageOf;

    @IsNumber()
    defaultAmount: number;

    @IsBoolean()
    taxable?: boolean;
}