import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateRecruitmentTables1710000000000 implements MigrationInterface {
  name = "CreateRecruitmentTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. job_requisitions table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "job_requisitions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "title" character varying(150) NOT NULL,
        "department" character varying(100),
        "openings" integer NOT NULL DEFAULT 1,
        "job_type" character varying(50) DEFAULT 'full-time',
        "experience_level" character varying(50),
        "min_salary" numeric(12,2),
        "max_salary" numeric(12,2),
        "currency" character varying(10) DEFAULT 'USD',
        "description" text,
        "status" character varying(50) NOT NULL DEFAULT 'draft',
        "hiring_manager_id" character varying(255),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_job_requisitions_id" PRIMARY KEY ("id")
      )
    `);

    // 2. job_postings table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "job_postings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "requisition_id" uuid,
        "title" character varying(150) NOT NULL,
        "location" character varying(150),
        "employment_type" character varying(50) DEFAULT 'Full-time',
        "is_published" boolean NOT NULL DEFAULT true,
        "posted_date" date DEFAULT CURRENT_DATE,
        "closing_date" date,
        "description" text,
        "requirements" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_job_postings_id" PRIMARY KEY ("id")
      )
    `);

    // 3. candidate_master table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "candidate_master" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "first_name" character varying(100) NOT NULL,
        "last_name" character varying(100),
        "email" character varying(150) NOT NULL,
        "phone" character varying(50),
        "current_company" character varying(150),
        "current_designation" character varying(150),
        "experience_years" numeric(4,1) DEFAULT 0.0,
        "resume_url" text,
        "portfolio_url" text,
        "source" character varying(100) DEFAULT 'Direct',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_candidate_master_id" PRIMARY KEY ("id")
      )
    `);

    // 4. application_pipeline table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "application_pipeline" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "candidate_id" uuid NOT NULL,
        "job_posting_id" uuid,
        "stage" character varying(50) NOT NULL DEFAULT 'Applied',
        "status" character varying(50) NOT NULL DEFAULT 'Active',
        "score" numeric(4,2) DEFAULT 0.00,
        "notes" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_application_pipeline_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_app_pipeline_candidate" FOREIGN KEY ("candidate_id") REFERENCES "candidate_master"("id") ON DELETE CASCADE
      )
    `);

    // 5. interview_schedule table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "interview_schedule" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "application_id" uuid NOT NULL,
        "round_name" character varying(100) NOT NULL DEFAULT 'Technical Round 1',
        "interview_type" character varying(50) DEFAULT 'video',
        "scheduled_time" TIMESTAMP WITH TIME ZONE NOT NULL,
        "interviewer_id" character varying(255),
        "interviewer_name" character varying(150),
        "meeting_link" text,
        "status" character varying(50) NOT NULL DEFAULT 'scheduled',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_interview_schedule_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_interview_schedule_application" FOREIGN KEY ("application_id") REFERENCES "application_pipeline"("id") ON DELETE CASCADE
      )
    `);

    // 6. interview_feedback table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "interview_feedback" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "interview_id" uuid NOT NULL,
        "rating" integer NOT NULL DEFAULT 3,
        "technical_skills_rating" integer DEFAULT 3,
        "communication_rating" integer DEFAULT 3,
        "cultural_fit_rating" integer DEFAULT 3,
        "recommendation" character varying(50) NOT NULL DEFAULT 'hold',
        "comments" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_interview_feedback_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_interview_feedback_interview" FOREIGN KEY ("interview_id") REFERENCES "interview_schedule"("id") ON DELETE CASCADE
      )
    `);

    // 7. offer_management table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "offer_management" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "application_id" uuid NOT NULL,
        "offered_ctc" numeric(15,2) NOT NULL,
        "joining_date" date NOT NULL,
        "designation" character varying(150) NOT NULL,
        "department" character varying(100),
        "status" character varying(50) NOT NULL DEFAULT 'draft',
        "offer_letter_url" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_offer_management_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_offer_management_application" FOREIGN KEY ("application_id") REFERENCES "application_pipeline"("id") ON DELETE CASCADE
      )
    `);

    // 8. assessments table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "assessments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "candidate_id" uuid NOT NULL,
        "test_name" character varying(150) NOT NULL,
        "score_obtained" numeric(5,2),
        "max_score" numeric(5,2) DEFAULT 100.00,
        "result" character varying(50) DEFAULT 'pass',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_assessments_id" PRIMARY KEY ("id")
      )
    `);

    // 9. onboarding_handover table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "onboarding_handover" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "candidate_id" uuid NOT NULL,
        "offer_id" uuid,
        "status" character varying(50) NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_onboarding_handover_id" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "onboarding_handover" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "assessments" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "offer_management" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "interview_feedback" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "interview_schedule" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "application_pipeline" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "candidate_master" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "job_postings" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "job_requisitions" CASCADE`);
  }
}
