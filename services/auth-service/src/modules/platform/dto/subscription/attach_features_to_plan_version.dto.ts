import { IsArray, IsObject, IsString } from "class-validator";

export class AttachFeaturesToPlanVersionDto {
    @IsString()
    planVersionId!: string;

    @IsArray()
    features!: [
        {
        featureId: string;
        limitValue: number;
        }
    ]
}