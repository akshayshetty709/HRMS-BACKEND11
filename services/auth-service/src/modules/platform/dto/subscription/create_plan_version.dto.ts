import { IsString, IsNumber } from 'class-validator';

export class CreatePlanVersionDto {
    @IsString()
    billingCycle!: "MONTHLY" | "YEARLY";
    
    @IsNumber()
    price!: number;

    @IsNumber()
    version!: number;

    @IsString()
    effectiveFrom!: Date;
}