import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateExitTables1710000000000 implements MigrationInterface {
  name = "CreateExitTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. resignation_request table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "resignation_request" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" character varying(255) NOT NULL,
        "employee_name" character varying(150) NOT NULL,
        "department" character varying(100),
        "designation" character varying(100),
        "resignation_date" date NOT NULL DEFAULT CURRENT_DATE,
        "requested_last_working_day" date NOT NULL,
        "approved_last_working_day" date,
        "reason" text NOT NULL,
        "status" character varying(50) NOT NULL DEFAULT 'submitted',
        "manager_id" character varying(255),
        "manager_remarks" text,
        "hr_remarks" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_resignation_request_id" PRIMARY KEY ("id")
      )
    `);

    // 2. exit_approval_workflow table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "exit_approval_workflow" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "resignation_id" uuid NOT NULL,
        "approver_role" character varying(50) NOT NULL,
        "approver_id" character varying(255) NOT NULL,
        "status" character varying(50) NOT NULL DEFAULT 'pending',
        "comments" text,
        "action_date" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_exit_approval_workflow_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_exit_approval_resignation" FOREIGN KEY ("resignation_id") REFERENCES "resignation_request"("id") ON DELETE CASCADE
      )
    `);

    // 3. department_clearance table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "department_clearance" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "resignation_id" uuid NOT NULL,
        "department_name" character varying(100) NOT NULL,
        "cleared_by_id" character varying(255),
        "status" character varying(50) NOT NULL DEFAULT 'pending',
        "pending_dues" numeric(10,2) DEFAULT 0.00,
        "remarks" text,
        "cleared_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_department_clearance_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dept_clearance_resignation" FOREIGN KEY ("resignation_id") REFERENCES "resignation_request"("id") ON DELETE CASCADE
      )
    `);

    // 4. asset_recovery table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_recovery" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "resignation_id" uuid NOT NULL,
        "asset_id" character varying(255) NOT NULL,
        "asset_name" character varying(150) NOT NULL,
        "asset_tag" character varying(100),
        "status" character varying(50) NOT NULL DEFAULT 'pending_return',
        "condition_on_return" character varying(100),
        "received_by_id" character varying(255),
        "returned_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_asset_recovery_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_asset_recovery_resignation" FOREIGN KEY ("resignation_id") REFERENCES "resignation_request"("id") ON DELETE CASCADE
      )
    `);

    // 5. final_settlement table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "final_settlement" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "resignation_id" uuid NOT NULL,
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" character varying(255) NOT NULL,
        "unpaid_salary" numeric(12,2) NOT NULL DEFAULT 0.00,
        "leave_encashment" numeric(12,2) NOT NULL DEFAULT 0.00,
        "gratuity" numeric(12,2) NOT NULL DEFAULT 0.00,
        "bonus" numeric(12,2) NOT NULL DEFAULT 0.00,
        "deductions" numeric(12,2) NOT NULL DEFAULT 0.00,
        "net_payable" numeric(12,2) NOT NULL DEFAULT 0.00,
        "status" character varying(50) NOT NULL DEFAULT 'calculated',
        "payment_date" date,
        "payment_reference" character varying(100),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_final_settlement_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_final_settlement_resignation" FOREIGN KEY ("resignation_id") REFERENCES "resignation_request"("id") ON DELETE CASCADE
      )
    `);

    // 6. relieving_letter table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "relieving_letter" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "resignation_id" uuid NOT NULL,
        "letter_url" text NOT NULL,
        "generated_by" character varying(255),
        "issued_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_relieving_letter_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_relieving_letter_resignation" FOREIGN KEY ("resignation_id") REFERENCES "resignation_request"("id") ON DELETE CASCADE
      )
    `);

    // 7. exit_feedback_analytics table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "exit_feedback_analytics" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "resignation_id" uuid NOT NULL,
        "primary_reason_for_leaving" character varying(100) NOT NULL,
        "overall_experience_rating" integer NOT NULL DEFAULT 3,
        "management_rating" integer DEFAULT 3,
        "work_environment_rating" integer DEFAULT 3,
        "growth_opportunities_rating" integer DEFAULT 3,
        "compensation_rating" integer DEFAULT 3,
        "would_recommend" boolean NOT NULL DEFAULT true,
        "feedback_notes" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_exit_feedback_analytics_id" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "exit_feedback_analytics" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "relieving_letter" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "final_settlement" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_recovery" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "department_clearance" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "exit_approval_workflow" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "resignation_request" CASCADE`);
  }
}
