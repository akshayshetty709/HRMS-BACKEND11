import { IsArray, IsBoolean, IsDateString, IsEnum, IsNumber, IsOptional, IsString } from "class-validator";
import { OvertimeRateType, PayrollStatus } from "../Entities/employee_payroll_details.entity";

export class CreateEmployeePayrollDetailsDto {
    @IsOptional()
    @IsString()
    tenant_id?: string;

    @IsString()
    employee_id: string;

    @IsOptional()
    @IsString()
    employee_name?: string;

    @IsOptional()
    @IsString()
    employee_code?: string;

    @IsOptional()
    @IsString()
    department?: string;

    @IsOptional()
    @IsString()
    designation?: string;

    @IsOptional()
    @IsString()
    employment_type?: string;

    @IsOptional()
    @IsDateString()
    joining_date?: string;

    @IsOptional()
    @IsEnum(PayrollStatus)
    payroll_status?: PayrollStatus;

    @IsOptional()
    @IsString()
    salary_structure_id?: string;

    @IsOptional()
    @IsString()
    salary_structure_name?: string;

    @IsNumber()
    basic_salary: number;

    @IsOptional()
    @IsNumber()
    gross_salary?: number;

    @IsOptional()
    @IsNumber()
    net_salary?: number;

    @IsOptional()
    @IsString()
    currency?: string;

    @IsOptional()
    @IsArray()
    earnings_components?: Array<{
        component_id?: string;
        name: string;
        calculation_type: 'fixed' | 'percentage' | 'formula';
        amount?: number;
        percentage?: number;
        percentage_of?: 'basic' | 'gross';
        is_taxable?: boolean;
    }>;

    @IsOptional()
    @IsArray()
    deductions_components?: Array<{
        component_id?: string;
        name: string;
        calculation_type: 'fixed' | 'percentage' | 'formula';
        amount?: number;
        percentage?: number;
        percentage_of?: 'basic' | 'gross';
        is_statutory?: boolean;
    }>;

    @IsOptional()
    @IsBoolean()
    overtime_eligible?: boolean;

    @IsOptional()
    @IsEnum(OvertimeRateType)
    overtime_rate_type?: OvertimeRateType;

    @IsOptional()
    @IsNumber()
    overtime_rate?: number;

    @IsOptional()
    @IsString()
    shift_id?: string;

    @IsOptional()
    @IsString()
    payment_mode?: string;

    @IsOptional()
    @IsString()
    bank_name?: string;

    @IsOptional()
    @IsString()
    account_number?: string;

    @IsOptional()
    @IsString()
    ifsc_code?: string;

    @IsOptional()
    @IsString()
    pan_number?: string;

    @IsOptional()
    @IsString()
    pf_number?: string;

    @IsOptional()
    @IsString()
    uan_number?: string;

    @IsOptional()
    @IsString()
    esi_number?: string;

    @IsOptional()
    @IsDateString()
    effective_from?: string;

    @IsOptional()
    @IsDateString()
    effective_to?: string;
}

export class UpdateEmployeePayrollDetailsDto {
    @IsOptional()
    @IsString()
    employee_name?: string;

    @IsOptional()
    @IsString()
    employee_code?: string;

    @IsOptional()
    @IsString()
    department?: string;

    @IsOptional()
    @IsString()
    designation?: string;

    @IsOptional()
    @IsString()
    employment_type?: string;

    @IsOptional()
    @IsDateString()
    joining_date?: string;

    @IsOptional()
    @IsEnum(PayrollStatus)
    payroll_status?: PayrollStatus;

    @IsOptional()
    @IsString()
    salary_structure_id?: string;

    @IsOptional()
    @IsString()
    salary_structure_name?: string;

    @IsOptional()
    @IsNumber()
    basic_salary?: number;

    @IsOptional()
    @IsNumber()
    gross_salary?: number;

    @IsOptional()
    @IsNumber()
    net_salary?: number;

    @IsOptional()
    @IsString()
    currency?: string;

    @IsOptional()
    @IsArray()
    earnings_components?: Array<{
        component_id?: string;
        name: string;
        calculation_type: 'fixed' | 'percentage' | 'formula';
        amount?: number;
        percentage?: number;
        percentage_of?: 'basic' | 'gross';
        is_taxable?: boolean;
    }>;

    @IsOptional()
    @IsArray()
    deductions_components?: Array<{
        component_id?: string;
        name: string;
        calculation_type: 'fixed' | 'percentage' | 'formula';
        amount?: number;
        percentage?: number;
        percentage_of?: 'basic' | 'gross';
        is_statutory?: boolean;
    }>;

    @IsOptional()
    @IsBoolean()
    overtime_eligible?: boolean;

    @IsOptional()
    @IsEnum(OvertimeRateType)
    overtime_rate_type?: OvertimeRateType;

    @IsOptional()
    @IsNumber()
    overtime_rate?: number;

    @IsOptional()
    @IsString()
    shift_id?: string;

    @IsOptional()
    @IsString()
    payment_mode?: string;

    @IsOptional()
    @IsString()
    bank_name?: string;

    @IsOptional()
    @IsString()
    account_number?: string;

    @IsOptional()
    @IsString()
    ifsc_code?: string;

    @IsOptional()
    @IsString()
    pan_number?: string;

    @IsOptional()
    @IsString()
    pf_number?: string;

    @IsOptional()
    @IsString()
    uan_number?: string;

    @IsOptional()
    @IsString()
    esi_number?: string;

    @IsOptional()
    @IsDateString()
    effective_from?: string;

    @IsOptional()
    @IsDateString()
    effective_to?: string;

    @IsOptional()
    @IsBoolean()
    is_active?: boolean;
}

export class QueryEmployeePayrollDetailsDto {
    @IsOptional()
    search?: string;

    @IsOptional()
    department?: string;

    @IsOptional()
    designation?: string;

    @IsOptional()
    employment_type?: string;

    @IsOptional()
    payroll_status?: string;

    @IsOptional()
    status?: string;

    @IsOptional()
    employee_id?: string;

    @IsOptional()
    min_salary?: number;

    @IsOptional()
    max_salary?: number;

    @IsOptional()
    page?: number;

    @IsOptional()
    limit?: number;

    @IsOptional()
    sort_by?: string;

    @IsOptional()
    sort_order?: 'ASC' | 'DESC';
}
