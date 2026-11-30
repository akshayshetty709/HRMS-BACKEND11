import { IsString } from "class-validator";

export class CreateFeatureDto {
    @IsString()
    code!: string;

    @IsString()
    type!: 'BOOLEAN' | 'LIMIT';

    @IsString()
    description!: string;
}