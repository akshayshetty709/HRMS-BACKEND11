import { IsOptional, IsString } from "class-validator";

export class createBankDetailsDto {
    @IsOptional()
    @IsString()
    bank_name?: string;

    @IsOptional()
    @IsString()
    ifsc_code?: string;

    @IsOptional()
    @IsString()
    account_no?: string;
}