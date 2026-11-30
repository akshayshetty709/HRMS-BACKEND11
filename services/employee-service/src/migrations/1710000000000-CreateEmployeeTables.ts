import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateEmployeeTables1710000000000 implements MigrationInterface {
  name = "CreateEmployeeTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. employees table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employees" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "first_name" character varying(100) NOT NULL,
        "last_name" character varying(100),
        "email" character varying(255) UNIQUE,
        "phone" character varying(50),
        "dob" date,
        "gender" character varying(20),
        "marital_status" character varying(20),
        "nationality" character varying(100),
        "metaData" jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employees_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "tenant_id" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "metaData" jsonb`);
    await queryRunner.query(`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true`);
    await queryRunner.query(`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "is_reporting_manager" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "is_deleted" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employees_phone" ON "employees" ("phone")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employees_created_at" ON "employees" ("created_at")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employees_tenant" ON "employees" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employees_is_reporting_manager" ON "employees" ("is_reporting_manager")`);

    // 2. employment_details table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employment_details" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employeeId" uuid UNIQUE NOT NULL,
        "department" character varying(100),
        "designation" character varying(100),
        "office_email" character varying(255) UNIQUE,
        "reporting_manager_id" character varying(100),
        "reporting_manager" character varying(150),
        "reporting_manager_name" character varying(150),
        "employment_type" character varying(50),
        "work_mode" character varying(50),
        "work_location" character varying(150),
        "is_reporting_manager" boolean DEFAULT false,
        "join_date" date,
        "exit_date" date,
        CONSTRAINT "PK_employment_details_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employment_details_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "department" character varying(100)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "designation" character varying(100)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "office_email" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "reporting_manager_id" character varying(100)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "reporting_manager" character varying(150)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "reporting_manager_name" character varying(150)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "employment_type" character varying(50)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "work_mode" character varying(50)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "work_location" character varying(150)`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "is_reporting_manager" boolean DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "join_date" date`);
    await queryRunner.query(`ALTER TABLE "employment_details" ADD COLUMN IF NOT EXISTS "exit_date" date`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employment_type" ON "employment_details" ("employment_type")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employment_work_mode" ON "employment_details" ("work_mode")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employment_join_date" ON "employment_details" ("join_date")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employment_exit_date" ON "employment_details" ("exit_date")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employment_work_location" ON "employment_details" ("work_location")`);

    // 3. employee_addresses table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_addresses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "type" character varying(50) NOT NULL,
        "city" character varying(100),
        "door_no" character varying(50),
        "street" character varying(150),
        "village" character varying(100),
        "district" character varying(100),
        "state" character varying(100),
        "country" character varying(100),
        "pin_code" character varying(20),
        "employeeId" uuid NOT NULL,
        CONSTRAINT "PK_employee_addresses_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_addresses_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employee_addresses_state" ON "employee_addresses" ("state")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employee_addresses_country" ON "employee_addresses" ("country")`);

    // 4. employee_bank_details table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_bank_details" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "bank_name" character varying(150),
        "account_no" character varying(100),
        "ifsc_code" character varying(50),
        "employeeId" uuid UNIQUE,
        CONSTRAINT "PK_employee_bank_details_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_bank_details_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);

    // 5. employee_contacts table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_contacts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(150),
        "dob" character varying(50),
        "phone" character varying(50),
        "relation" character varying(100),
        "address" text,
        "dependent" boolean DEFAULT false,
        "employeeId" uuid NOT NULL,
        CONSTRAINT "PK_employee_contacts_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_contacts_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);

    // 6. employee_contract table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_contract" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "contract_type" character varying(50),
        "start_date" date,
        "end_date" date,
        "employee_id" uuid UNIQUE,
        CONSTRAINT "PK_employee_contract_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_contract_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_employee_contract_type" ON "employee_contract" ("contract_type")`);

    // 7. employee_documents table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_documents" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "file_name" character varying(255),
        "file_type" character varying(100),
        "file_url" text,
        "employeeId" uuid NOT NULL,
        CONSTRAINT "PK_employee_documents_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_documents_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);

    // 8. employee_statutory_details table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_statutory_details" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "pf_number" character varying(100),
        "esi_number" character varying(100),
        "pan_number" character varying(100),
        "uan_number" character varying(100),
        "aadhar_number" character varying(100),
        "employeeId" uuid UNIQUE,
        CONSTRAINT "PK_employee_statutory_details_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_statutory_details_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      )
    `);

    // 9. employee_referrals table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_referrals" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "referrer_id" character varying(100),
        "referrer_name" character varying(150),
        "candidate_name" character varying(150) NOT NULL,
        "candidate_email" character varying(150) NOT NULL,
        "candidate_phone" character varying(50),
        "job_title" character varying(150) NOT NULL,
        "department" character varying(100),
        "experience" character varying(50),
        "resume_url" text,
        "status" character varying(50) NOT NULL DEFAULT 'Pending',
        "bonus_amount" character varying(50) DEFAULT '$0',
        "notes" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_referrals_id" PRIMARY KEY ("id")
      )
    `);

    // 10. departments table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "departments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(100) NOT NULL,
        "code" character varying(50) UNIQUE NOT NULL,
        "description" text,
        "head_employee_id" character varying(100),
        "head_name" character varying(150),
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_departments_id" PRIMARY KEY ("id")
      )
    `);

    // 11. designations table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "designations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(100) NOT NULL,
        "code" character varying(50) UNIQUE NOT NULL,
        "description" text,
        "department_id" character varying(100),
        "department_name" character varying(150),
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_designations_id" PRIMARY KEY ("id")
      )
    `);

    // 12. disciplinary_action_types table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "disciplinary_action_types" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "title" character varying(150) NOT NULL,
        "type" character varying(100) NOT NULL,
        "enable_login_block" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_disciplinary_action_types_id" PRIMARY KEY ("id")
      )
    `);

    // 13. disciplinary_actions table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "disciplinary_actions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employee_ids" jsonb NOT NULL DEFAULT '[]',
        "action_type_id" uuid NOT NULL,
        "action_date" date NOT NULL,
        "description" text NOT NULL,
        "attachments" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_disciplinary_actions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_disciplinary_actions_action_type" FOREIGN KEY ("action_type_id") REFERENCES "disciplinary_action_types"("id") ON DELETE CASCADE
      )
    `);

    // 14. policies table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "policies" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "title" character varying(255) NOT NULL,
        "purpose" text,
        "body" text NOT NULL,
        "is_visible_to_all" boolean NOT NULL DEFAULT true,
        "attachments" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_policies_id" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "policies" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "disciplinary_actions" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "disciplinary_action_types" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "designations" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "departments" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_referrals" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_statutory_details" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_documents" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_contract" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_contacts" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_bank_details" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_addresses" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employment_details" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employees" CASCADE`);
  }
}
