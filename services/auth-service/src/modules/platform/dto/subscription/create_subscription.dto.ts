import { IsBoolean, IsString } from "class-validator";

export class CreateSubscriptionDto {
    @IsString()
    tenantId!: string;

    @IsString()
    planVersionId!: string;

    @IsBoolean()
    trial!: boolean;
}