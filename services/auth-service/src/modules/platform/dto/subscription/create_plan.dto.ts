import { IsNumber, IsString } from "class-validator";

export class CreatePlanDto {
    @IsString()
    code!: string;

    @IsNumber()
    price!: number;

    @IsString()
    currency!: string;
}