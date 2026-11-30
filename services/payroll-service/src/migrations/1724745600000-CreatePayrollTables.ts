import { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePayrollTables1724745600000 implements MigrationInterface {
    name = 'CreatePayrollTables1724745600000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. employee_payroll_details
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "employee_payroll_details" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "employee_id" character varying(255) NOT NULL,
                "employee_name" character varying(255) NOT NULL,
                "employee_code" character varying(100),
                "department" character varying(255),
                "designation" character varying(255),
                "employment_type" character varying(100),
                "joining_date" date,
                "payroll_status" character varying(50) NOT NULL DEFAULT 'active',
                "salary_structure_id" character varying(255),
                "salary_structure_name" character varying(255),
                "basic_salary" numeric(15,2) NOT NULL DEFAULT '0',
                "gross_salary" numeric(15,2) NOT NULL DEFAULT '0',
                "net_salary" numeric(15,2) NOT NULL DEFAULT '0',
                "currency" character varying(10) NOT NULL DEFAULT 'USD',
                "earnings_components" jsonb DEFAULT '[]',
                "deductions_components" jsonb DEFAULT '[]',
                "overtime_eligible" boolean NOT NULL DEFAULT true,
                "overtime_rate_type" character varying(50) NOT NULL DEFAULT 'multiplier',
                "overtime_rate" numeric(8,2) NOT NULL DEFAULT '1.5',
                "shift_id" character varying(255),
                "payment_mode" character varying(50) NOT NULL DEFAULT 'Bank Transfer',
                "bank_name" character varying(255),
                "account_number" character varying(100),
                "ifsc_code" character varying(100),
                "pan_number" character varying(100),
                "pf_number" character varying(100),
                "uan_number" character varying(100),
                "esi_number" character varying(100),
                "effective_from" date,
                "effective_to" date,
                "is_active" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_employee_payroll_details_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_emp_payroll_tenant_emp" ON "employee_payroll_details" ("tenant_id", "employee_id")`);

        // 2. payroll_runs
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_runs" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "batch_name" character varying(255) NOT NULL,
                "month" integer NOT NULL,
                "year" integer NOT NULL,
                "start_date" date NOT NULL,
                "end_date" date NOT NULL,
                "status" character varying(50) NOT NULL DEFAULT 'draft',
                "total_gross" numeric(15,2) NOT NULL DEFAULT '0',
                "total_deductions" numeric(15,2) NOT NULL DEFAULT '0',
                "total_net" numeric(15,2) NOT NULL DEFAULT '0',
                "total_overtime_pay" numeric(15,2) NOT NULL DEFAULT '0',
                "total_lop_deductions" numeric(15,2) NOT NULL DEFAULT '0',
                "employees_count" integer NOT NULL DEFAULT 0,
                "notes" text,
                "processed_by" character varying(255),
                "processed_at" TIMESTAMP WITH TIME ZONE,
                "confirmed_by" character varying(255),
                "confirmed_at" TIMESTAMP WITH TIME ZONE,
                "approved_by" character varying(255),
                "approved_at" TIMESTAMP WITH TIME ZONE,
                "locked_by" character varying(255),
                "locked_at" TIMESTAMP WITH TIME ZONE,
                "paid_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_runs_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_payroll_runs_tenant_period" ON "payroll_runs" ("tenant_id", "year", "month")`);

        // 3. payroll_entries
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_entries" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "payroll_run_id" character varying(255),
                "employee_id" character varying(255) NOT NULL,
                "employee_name" character varying(255) NOT NULL,
                "employee_code" character varying(100),
                "department" character varying(255),
                "designation" character varying(255),
                "payslip_number" character varying(100),
                "batch_name" character varying(255),
                "start_date" date NOT NULL,
                "end_date" date NOT NULL,
                "basic_salary" numeric(15,2) NOT NULL DEFAULT '0',
                "hra" numeric(15,2) NOT NULL DEFAULT '0',
                "allowances" numeric(15,2) NOT NULL DEFAULT '0',
                "bonuses" numeric(15,2) NOT NULL DEFAULT '0',
                "overtime" numeric(15,2) NOT NULL DEFAULT '0',
                "overtime_hours" numeric(8,2) NOT NULL DEFAULT '0',
                "gross_salary" numeric(15,2) NOT NULL DEFAULT '0',
                "total_earnings" numeric(15,2) NOT NULL DEFAULT '0',
                "income_tax" numeric(15,2) NOT NULL DEFAULT '0',
                "provident_fund" numeric(15,2) NOT NULL DEFAULT '0',
                "insurance" numeric(15,2) NOT NULL DEFAULT '0',
                "loan_deduction" numeric(15,2) NOT NULL DEFAULT '0',
                "lop_deduction" numeric(15,2) NOT NULL DEFAULT '0',
                "total_deductions" numeric(15,2) NOT NULL DEFAULT '0',
                "net_salary" numeric(15,2) NOT NULL DEFAULT '0',
                "status" character varying(50) NOT NULL DEFAULT 'Draft',
                "payment_method" character varying(50) NOT NULL DEFAULT 'Bank Transfer',
                "bank_name" character varying(255),
                "account_number" character varying(100),
                "attendance_days" numeric(8,2) NOT NULL DEFAULT '0',
                "working_days" integer NOT NULL DEFAULT 0,
                "lop_days" numeric(8,2) NOT NULL DEFAULT '0',
                "breakdown_json" jsonb DEFAULT '{}',
                "is_active" boolean NOT NULL DEFAULT true,
                "generated_at" TIMESTAMP WITH TIME ZONE DEFAULT now(),
                "paid_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_entries_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_payroll_entries_tenant_emp" ON "payroll_entries" ("tenant_id", "employee_id")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_payroll_entries_run" ON "payroll_entries" ("payroll_run_id")`);

        // 4. payroll_attendance_snapshots
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_attendance_snapshots" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "payroll_entry_id" character varying(255) NOT NULL,
                "employee_id" character varying(255) NOT NULL,
                "period_start" date NOT NULL,
                "period_end" date NOT NULL,
                "calendar_days" integer NOT NULL DEFAULT 0,
                "working_days" integer NOT NULL DEFAULT 0,
                "present_days" numeric(8,2) NOT NULL DEFAULT '0',
                "absent_days" numeric(8,2) NOT NULL DEFAULT '0',
                "half_days" numeric(8,2) NOT NULL DEFAULT '0',
                "late_days" integer NOT NULL DEFAULT 0,
                "paid_leave_days" numeric(8,2) NOT NULL DEFAULT '0',
                "unpaid_leave_days" numeric(8,2) NOT NULL DEFAULT '0',
                "total_worked_hours" numeric(10,2) NOT NULL DEFAULT '0',
                "expected_hours" numeric(10,2) NOT NULL DEFAULT '0',
                "overtime_hours" numeric(10,2) NOT NULL DEFAULT '0',
                "hourly_rate" numeric(15,2) NOT NULL DEFAULT '0',
                "overtime_amount" numeric(15,2) NOT NULL DEFAULT '0',
                "lop_deduction_amount" numeric(15,2) NOT NULL DEFAULT '0',
                "raw_attendance_logs" jsonb DEFAULT '[]',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_attendance_snapshots_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_payroll_att_snap_entry" ON "payroll_attendance_snapshots" ("payroll_entry_id")`);

        // 5. payroll_loans & repayments
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_loans" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "employee_id" character varying(255) NOT NULL,
                "employee_name" character varying(255) NOT NULL,
                "employee_code" character varying(100),
                "department" character varying(255),
                "loan_type" character varying(100) NOT NULL,
                "principal_amount" numeric(15,2) NOT NULL,
                "interest_rate" numeric(5,2) NOT NULL DEFAULT '0',
                "total_amount" numeric(15,2) NOT NULL,
                "monthly_deduction" numeric(15,2) NOT NULL,
                "repayment_months" integer NOT NULL,
                "remaining_amount" numeric(15,2) NOT NULL,
                "start_date" date NOT NULL,
                "end_date" date,
                "status" character varying(50) NOT NULL DEFAULT 'Requested',
                "reason" text,
                "approved_by" character varying(255),
                "approved_at" TIMESTAMP WITH TIME ZONE,
                "rejection_reason" text,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_loans_id" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_loan_repayments" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "loan_id" character varying(255) NOT NULL,
                "payroll_entry_id" character varying(255),
                "amount" numeric(15,2) NOT NULL,
                "principal_component" numeric(15,2) NOT NULL DEFAULT '0',
                "interest_component" numeric(15,2) NOT NULL DEFAULT '0',
                "repayment_date" date NOT NULL,
                "status" character varying(50) NOT NULL DEFAULT 'Completed',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_loan_repayments_id" PRIMARY KEY ("id")
            )
        `);

        // 6. payroll_reimbursements
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_reimbursements" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "employee_id" character varying(255) NOT NULL,
                "employee_name" character varying(255) NOT NULL,
                "employee_code" character varying(100),
                "department" character varying(255),
                "category" character varying(100) NOT NULL,
                "type" character varying(50) NOT NULL DEFAULT 'Reimbursement',
                "amount" numeric(15,2) NOT NULL,
                "expense_date" date NOT NULL,
                "description" text,
                "attachment_url" text,
                "status" character varying(50) NOT NULL DEFAULT 'Pending',
                "approved_by" character varying(255),
                "approved_at" TIMESTAMP WITH TIME ZONE,
                "rejection_reason" text,
                "paid_in_payroll_run_id" character varying(255),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_reimbursements_id" PRIMARY KEY ("id")
            )
        `);

        // 7. payroll_contracts
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_contracts" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "employee_id" character varying(255) NOT NULL,
                "employee_name" character varying(255) NOT NULL,
                "employee_code" character varying(100),
                "department" character varying(255),
                "designation" character varying(255),
                "contract_type" character varying(100) NOT NULL,
                "start_date" date NOT NULL,
                "end_date" date NOT NULL,
                "monthly_rate" numeric(15,2) NOT NULL,
                "terms" text,
                "status" character varying(50) NOT NULL DEFAULT 'Active',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_contracts_id" PRIMARY KEY ("id")
            )
        `);

        // 8. payroll_income_tax
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_income_tax" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "employee_id" character varying(255) NOT NULL,
                "employee_name" character varying(255) NOT NULL,
                "financial_year" character varying(50) NOT NULL,
                "regime" character varying(50) NOT NULL DEFAULT 'New',
                "declared_amount" numeric(15,2) NOT NULL DEFAULT '0',
                "verified_amount" numeric(15,2) NOT NULL DEFAULT '0',
                "tax_deducted_so_far" numeric(15,2) NOT NULL DEFAULT '0',
                "monthly_tds_estimate" numeric(15,2) NOT NULL DEFAULT '0',
                "status" character varying(50) NOT NULL DEFAULT 'Pending',
                "rejection_reason" text,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_income_tax_id" PRIMARY KEY ("id")
            )
        `);

        // 9. payroll_configuration & components
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_components" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "name" character varying(255) NOT NULL,
                "code" character varying(100) NOT NULL,
                "type" character varying(50) NOT NULL,
                "calculation_type" character varying(50) NOT NULL,
                "default_value" numeric(15,2) NOT NULL DEFAULT '0',
                "is_taxable" boolean NOT NULL DEFAULT true,
                "is_statutory" boolean NOT NULL DEFAULT false,
                "is_active" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_components_id" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "payroll_configuration" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "tenant_id" character varying(255) NOT NULL,
                "pay_cycle" character varying(50) NOT NULL DEFAULT 'Monthly',
                "pay_day" integer NOT NULL DEFAULT 30,
                "currency" character varying(10) NOT NULL DEFAULT 'USD',
                "overtime_rate" numeric(5,2) NOT NULL DEFAULT '1.5',
                "enable_auto_lop" boolean NOT NULL DEFAULT true,
                "enable_auto_overtime" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_payroll_configuration_id" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_attendance_snapshots"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_entries"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_runs"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "employee_payroll_details"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_loan_repayments"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_loans"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_reimbursements"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_contracts"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_income_tax"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_components"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "payroll_configuration"`);
    }
}
