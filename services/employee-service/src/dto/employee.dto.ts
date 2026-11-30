import { Type } from "class-transformer";
import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsDateString,
  ValidateNested,
  IsArray,
  IsObject,
} from "class-validator";
import { createEmploymentDetailsDto } from "./create.employee-employment.dto";
import { createAddressDto } from "./create.employee-address.dto";
import { createBankDetailsDto } from "./create.employee-bank.dto";
import { createEmployeeContactDto } from "./create.employee-contact.dto";
import { createEmployeeContractDto } from "./create.employee-contract.dto";
import { createEmployeeStatutoryDto } from "./create.employee-statutory.dto";
import { createEmployeeDocumentDto } from "./create.employee-document.dto";

export class createEmployeeDto {
  @IsString()
  first_name!: string;

  @IsOptional()
  @IsString()
  last_name?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsDateString()
  dob?: string;

  @IsOptional()
  @IsString()
  employee_code?: string;

  @IsOptional()
  @IsEnum(["Male", "Female", "Others"])
  gender?: "Male" | "Female" | "Others";

  @IsOptional()
  @IsEnum(["Married", "Single"])
  marital_status?: "Married" | "Single";

  @IsOptional()
  @IsString()
  nationality?: string;

  @IsOptional()
  is_reporting_manager?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => createEmploymentDetailsDto)
  employmentDetails?: createEmploymentDetailsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => createBankDetailsDto)
  bankDetails?: createBankDetailsDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => createAddressDto)
  addresses?: createAddressDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => createEmployeeContractDto)
  contract?: createEmployeeContractDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => createEmployeeStatutoryDto)
  statutoryDetails?: createEmployeeStatutoryDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => createEmployeeContactDto)
  contacts?: createEmployeeContactDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => createEmployeeDocumentDto)
  documents?: createEmployeeDocumentDto[];

  @IsOptional()
  @IsObject()
  metaData?: any;
}

export class UpdateEmployeeDto {
  @IsOptional()
  @IsString()
  first_name?: string;

  @IsOptional()
  @IsString()
  last_name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsDateString()
  dob?: string;

  @IsOptional()
  @IsEnum(["Male", "Female", "Others"])
  gender?: "Male" | "Female" | "Others";

  @IsOptional()
  @IsEnum(["Married", "Single"])
  marital_status?: "Married" | "Single";

  @IsOptional()
  @IsString()
  nationality?: string;

  @IsOptional()
  is_reporting_manager?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => createEmploymentDetailsDto)
  employmentDetails?: createEmploymentDetailsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => createBankDetailsDto)
  bankDetails?: createBankDetailsDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => createAddressDto)
  addresses?: createAddressDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => createEmployeeContractDto)
  contract?: createEmployeeContractDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => createEmployeeStatutoryDto)
  statutoryDetails?: createEmployeeStatutoryDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => createEmployeeContactDto)
  contacts?: createEmployeeContactDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => createEmployeeDocumentDto)
  documents?: createEmployeeDocumentDto[];

  @IsOptional()
  @IsObject()
  metaData?: any;
}
