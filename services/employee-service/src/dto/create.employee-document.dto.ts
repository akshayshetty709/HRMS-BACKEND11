import { IsOptional, IsString } from "class-validator";

export class createEmployeeDocumentDto{
    @IsOptional()
    @IsString()
    file_name: string;

    @IsOptional()
    @IsString()
    file_type: string;

    @IsOptional()
    @IsString()
    file_url: string;
}