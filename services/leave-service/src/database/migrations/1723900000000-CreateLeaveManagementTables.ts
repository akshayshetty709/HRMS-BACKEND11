import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateLeaveManagementTables1723900000000 implements MigrationInterface {
  name = "CreateLeaveManagementTables1723900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Enable uuid-ossp extension if not exists
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    // 2. Create leave_types table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_types" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "code" varchar,
        "name" varchar NOT NULL,
        "description" text,
        "is_paid" boolean NOT NULL DEFAULT true,
        "payment_type" varchar NOT NULL DEFAULT 'PAID',
        "allow_half_day" boolean NOT NULL DEFAULT false,
        "allow_negative" boolean NOT NULL DEFAULT false,
        "max_per_year" integer NOT NULL DEFAULT 10,
        "total_days" integer NOT NULL DEFAULT 10,
        "approval_required" boolean NOT NULL DEFAULT true,
        "carry_forward" boolean NOT NULL DEFAULT false,
        "max_carry_forward_days" integer NOT NULL DEFAULT 0,
        "is_encashable" boolean NOT NULL DEFAULT false,
        "max_encashable_days" integer NOT NULL DEFAULT 0,
        "applicable_gender" varchar NOT NULL DEFAULT 'ALL',
        "applicable_employee_type" varchar NOT NULL DEFAULT 'ALL',
        "applicable_departments" jsonb DEFAULT '[]'::jsonb,
        "applicable_locations" jsonb DEFAULT '[]'::jsonb,
        "min_employment_period_months" integer NOT NULL DEFAULT 0,
        "max_consecutive_days" integer NOT NULL DEFAULT 30,
        "requires_document" boolean NOT NULL DEFAULT false,
        "requires_reason" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_leave_types_tenant_id" ON "leave_types" ("tenant_id");`);

    // 3. Create leave_requests table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_requests" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "employee_name" varchar,
        "employee_email" varchar,
        "department" varchar,
        "designation" varchar,
        "leave_type_id" uuid,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "is_half_day" boolean NOT NULL DEFAULT false,
        "total_days" numeric(5,1) NOT NULL DEFAULT 1.0,
        "reason" text,
        "attachment_url" text,
        "status" varchar(50) NOT NULL DEFAULT 'requested',
        "applied_on" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "approved_by" uuid,
        "approved_by_name" varchar,
        "approved_on" TIMESTAMP WITH TIME ZONE,
        "rejection_reason" text,
        "cancelled_by" uuid,
        "cancelled_on" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "FK_leave_requests_leave_type" FOREIGN KEY ("leave_type_id") REFERENCES "leave_types"("id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_leave_requests_tenant_id" ON "leave_requests" ("tenant_id");`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_leave_requests_emp_status" ON "leave_requests" ("employee_id", "status");`);

    // 4. Create leave_balance table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_balance" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "leave_type_id" uuid,
        "year" integer NOT NULL,
        "opening_balance" numeric(5,2) NOT NULL DEFAULT 0.00,
        "accrued" numeric(5,2) NOT NULL DEFAULT 0.00,
        "used" numeric(5,2) NOT NULL DEFAULT 0.00,
        "available" numeric(5,2) NOT NULL DEFAULT 0.00,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "FK_leave_balance_leave_type" FOREIGN KEY ("leave_type_id") REFERENCES "leave_types"("id") ON DELETE SET NULL,
        CONSTRAINT "UQ_leave_balance_emp_type_year" UNIQUE ("employee_id", "leave_type_id", "year")
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_leave_balance_tenant_id" ON "leave_balance" ("tenant_id");`);

    // 5. Create public_holidays table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "public_holidays" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "name" varchar(255) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "is_recurring" boolean NOT NULL DEFAULT false,
        "description" text,
        "applicable_location_id" uuid,
        "applicable_location_name" varchar,
        "applicable_department_id" uuid,
        "applicable_department_name" varchar,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_public_holidays_tenant_start" ON "public_holidays" ("tenant_id", "start_date");`);

    // 6. Create restricted_leave_periods table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "restricted_leave_periods" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "name" varchar(255) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "reason" text,
        "applicable_departments" jsonb DEFAULT '[]'::jsonb,
        "applicable_locations" jsonb DEFAULT '[]'::jsonb,
        "applicable_leave_types" jsonb DEFAULT '[]'::jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_restricted_leave_tenant_start" ON "restricted_leave_periods" ("tenant_id", "start_date");`);

    // 7. Create leave_approval_rules table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_approval_rules" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "name" varchar(255) NOT NULL,
        "leave_type_id" uuid,
        "leave_type_name" varchar,
        "approver_type" varchar NOT NULL DEFAULT 'ROLE',
        "levels" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "is_sequential" boolean NOT NULL DEFAULT true,
        "minimum_approvals" integer NOT NULL DEFAULT 1,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_leave_approval_rules_tenant" ON "leave_approval_rules" ("tenant_id");`);

    // 8. Create leave_approvals table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_approvals" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "leave_request_id" uuid NOT NULL,
        "approver_id" uuid NOT NULL,
        "level" integer NOT NULL,
        "status" varchar(20) NOT NULL,
        "action_date" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "FK_leave_approvals_request" FOREIGN KEY ("leave_request_id") REFERENCES "leave_requests"("id") ON DELETE CASCADE
      );
    `);

    // 9. Create leave_audit_logs table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "leave_request_id" uuid NOT NULL,
        "action" varchar(20) NOT NULL,
        "performed_by" uuid NOT NULL,
        "old_value" jsonb,
        "new_value" jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "FK_leave_audit_logs_request" FOREIGN KEY ("leave_request_id") REFERENCES "leave_requests"("id") ON DELETE CASCADE
      );
    `);

    // 10. Create leave_policy table
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "accrual_type_enum" AS ENUM ('monthly', 'yearly', 'none');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      CREATE TABLE IF NOT EXISTS "leave_policy" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "leave_type_id" uuid,
        "accrual_type" varchar(50) NOT NULL DEFAULT 'monthly',
        "accrual_value" numeric(5,2),
        "max_balance" integer,
        "max_days_per_request" integer NOT NULL DEFAULT 15,
        "carry_forward" boolean NOT NULL DEFAULT false,
        "carry_forward_limit" integer NOT NULL DEFAULT 0,
        "applies_after_days" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "FK_leave_policy_type" FOREIGN KEY ("leave_type_id") REFERENCES "leave_types"("id") ON DELETE CASCADE
      );
    `);

    // 11. Create leave_transactions table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_transactions" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenant_id" varchar NOT NULL,
        "employee_id" varchar NOT NULL,
        "leave_type_id" uuid,
        "transaction_type" varchar(50) NOT NULL,
        "source" varchar(50) NOT NULL,
        "quantity" numeric(5,2),
        "reference_id" varchar,
        "remarks" text,
        "effective_date" date NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "metadata" jsonb,
        CONSTRAINT "FK_leave_transactions_type" FOREIGN KEY ("leave_type_id") REFERENCES "leave_types"("id") ON DELETE CASCADE
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_transactions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_policy";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_audit_logs";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_approvals";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_approval_rules";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "restricted_leave_periods";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public_holidays";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_balance";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_requests";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "leave_types";`);
  }
}
