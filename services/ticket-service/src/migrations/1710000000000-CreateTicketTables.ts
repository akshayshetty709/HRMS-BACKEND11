import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateTicketTables1710000000000 implements MigrationInterface {
  name = "CreateTicketTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. ticket_category table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_category" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(100) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_ticket_category_id" PRIMARY KEY ("id")
      )
    `);

    // 2. ticket_priority table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_priority" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(50) NOT NULL,
        "sla_hours" integer NOT NULL DEFAULT 24,
        "color" character varying(50) DEFAULT '#3B82F6',
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "PK_ticket_priority_id" PRIMARY KEY ("id")
      )
    `);

    // 3. ticket table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "ticket_code" character varying(100) UNIQUE,
        "subject" character varying(255) NOT NULL,
        "description" text,
        "requester_id" character varying(255),
        "requester_name" character varying(255) NOT NULL DEFAULT 'User',
        "requester_email" character varying(255) NOT NULL DEFAULT 'user@company.com',
        "requester_code" character varying(50) DEFAULT 'EMP00',
        "department" character varying(100) DEFAULT 'Engineering',
        "category" character varying(100) DEFAULT 'General Support',
        "subcategory" character varying(100),
        "status" character varying(50) NOT NULL DEFAULT 'NEW',
        "priority" character varying(50) NOT NULL DEFAULT 'MEDIUM',
        "assigned_to" character varying(255),
        "assigned_agent_name" character varying(255),
        "is_escalated" boolean NOT NULL DEFAULT false,
        "due_date" TIMESTAMP WITH TIME ZONE,
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        "closed_at" TIMESTAMP WITH TIME ZONE,
        "meta_data" jsonb DEFAULT '{}',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`ALTER TABLE "ticket" ADD COLUMN IF NOT EXISTS "tenant_id" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "ticket" ADD COLUMN IF NOT EXISTS "status" character varying(50) DEFAULT 'NEW'`);
    await queryRunner.query(`ALTER TABLE "ticket" ADD COLUMN IF NOT EXISTS "priority" character varying(50) DEFAULT 'MEDIUM'`);
    await queryRunner.query(`ALTER TABLE "ticket" ADD COLUMN IF NOT EXISTS "requester_id" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "ticket" ADD COLUMN IF NOT EXISTS "assigned_to" character varying(255)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_ticket_tenant" ON "ticket" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_ticket_status" ON "ticket" ("status")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_ticket_priority" ON "ticket" ("priority")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_ticket_requester" ON "ticket" ("requester_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_ticket_assigned_to" ON "ticket" ("assigned_to")`);

    // 4. ticket_comment table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_comment" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "ticket_id" uuid NOT NULL,
        "author_id" character varying(255) NOT NULL,
        "author_name" character varying(255) NOT NULL,
        "author_role" character varying(100) DEFAULT 'user',
        "is_internal" boolean NOT NULL DEFAULT false,
        "message" text NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_comment_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ticket_comment_ticket" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE
      )
    `);

    // 5. ticket_status_history table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_status_history" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "ticket_id" uuid NOT NULL,
        "from_status" character varying(50),
        "to_status" character varying(50) NOT NULL,
        "changed_by_id" character varying(255) NOT NULL,
        "changed_by_name" character varying(255) NOT NULL,
        "comment" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_status_history_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ticket_status_history_ticket" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE
      )
    `);

    // 6. ticket_attachment table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_attachment" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "ticket_id" uuid NOT NULL,
        "comment_id" uuid,
        "file_name" character varying(255) NOT NULL,
        "file_url" text NOT NULL,
        "file_type" character varying(100),
        "file_size" integer,
        "uploaded_by_id" character varying(255),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_attachment_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ticket_attachment_ticket" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE
      )
    `);

    // 7. ticket_faq table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_faq" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "question" text NOT NULL,
        "answer" text NOT NULL,
        "category" character varying(100) DEFAULT 'General',
        "is_published" boolean NOT NULL DEFAULT true,
        "view_count" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_faq_id" PRIMARY KEY ("id")
      )
    `);

    // 8. ticket_config table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ticket_config" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "default_sla_hours" integer NOT NULL DEFAULT 24,
        "auto_assignment_enabled" boolean NOT NULL DEFAULT false,
        "email_notifications_enabled" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_config_id" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_config" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_faq" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_attachment" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_status_history" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_comment" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_priority" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_category" CASCADE`);
  }
}
