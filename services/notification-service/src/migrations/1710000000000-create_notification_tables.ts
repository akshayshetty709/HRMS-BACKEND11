import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateNotificationTables1710000000000 implements MigrationInterface {
  name = "CreateNotificationTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. notification_master
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_master" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" varchar,
        "recipient_user_id" varchar,
        "actor_user_id" varchar,
        "notification_type" varchar,
        "category" varchar NOT NULL DEFAULT 'GENERAL',
        "module" varchar NOT NULL DEFAULT 'system',
        "event" varchar,
        "title" varchar NOT NULL DEFAULT '',
        "message_body" text NOT NULL DEFAULT '',
        "priority" varchar NOT NULL DEFAULT 'NORMAL',
        "channel" varchar NOT NULL DEFAULT 'IN_APP',
        "status" varchar NOT NULL DEFAULT 'IN_PROGRESS',
        "entity_type" varchar,
        "entity_id" varchar,
        "action_url" varchar,
        "metadata" jsonb,
        "is_read" boolean NOT NULL DEFAULT false,
        "read_at" TIMESTAMPTZ,
        "scheduled_at" TIMESTAMPTZ,
        "sent_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_notification_master_id" PRIMARY KEY ("id")
      );
    `);

    // Ensure all columns exist if notification_master was partially created
    await queryRunner.query(`
      DO $$
      BEGIN
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "tenant_id" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "recipient_user_id" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "actor_user_id" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "notification_type" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "category" varchar DEFAULT 'GENERAL';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "module" varchar DEFAULT 'system';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "event" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "title" varchar DEFAULT '';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "message_body" text DEFAULT '';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "priority" varchar DEFAULT 'NORMAL';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "channel" varchar DEFAULT 'IN_APP';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "status" varchar DEFAULT 'IN_PROGRESS';
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "entity_type" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "entity_id" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "action_url" varchar;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "metadata" jsonb;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "is_read" boolean DEFAULT false;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "read_at" TIMESTAMPTZ;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "scheduled_at" TIMESTAMPTZ;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "sent_at" TIMESTAMPTZ;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
        ALTER TABLE "notification_master" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
      END $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notification_master_tenant_recipient" ON "notification_master" ("tenant_id", "recipient_user_id");
      CREATE INDEX IF NOT EXISTS "IDX_notification_master_recipient_read" ON "notification_master" ("recipient_user_id", "is_read");
      CREATE INDEX IF NOT EXISTS "IDX_notification_master_tenant_created" ON "notification_master" ("tenant_id", "created_at");
    `);

    // 2. processed_events (Idempotent Kafka Domain Events)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "processed_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "event_id" varchar NOT NULL,
        "consumer_group" varchar NOT NULL DEFAULT 'notification-service-group',
        "event_type" varchar NOT NULL,
        "processed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_processed_events_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_processed_events_event_id" UNIQUE ("event_id")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_processed_events_consumer_event_type" ON "processed_events" ("consumer_group", "event_type");
    `);

    // 3. notification_preference
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_preference" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" varchar,
        "user_id" varchar NOT NULL,
        "category" varchar NOT NULL DEFAULT 'GENERAL',
        "in_app_enabled" boolean NOT NULL DEFAULT true,
        "email_enabled" boolean NOT NULL DEFAULT true,
        "push_enabled" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_notification_preference_id" PRIMARY KEY ("id")
      );
    `);

    // Ensure all columns exist if notification_preference was partially created
    await queryRunner.query(`
      DO $$
      BEGIN
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "tenant_id" varchar;
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "user_id" varchar;
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "category" varchar DEFAULT 'GENERAL';
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "in_app_enabled" boolean DEFAULT true;
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "email_enabled" boolean DEFAULT true;
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "push_enabled" boolean DEFAULT true;
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
        ALTER TABLE "notification_preference" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
      END $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notification_preference_user" ON "notification_preference" ("user_id", "category");
    `);

    // 4. notification_channel_configuration
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_channel_configuration" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" varchar,
        "channel_type" varchar NOT NULL,
        "configuration" jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_notification_channel_config_id" PRIMARY KEY ("id")
      );
    `);

    // 5. notification_template
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_template" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "template_code" varchar NOT NULL,
        "name" varchar NOT NULL,
        "subject_template" varchar,
        "body_template" text NOT NULL,
        "channel" varchar NOT NULL DEFAULT 'IN_APP',
        "variables" jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_notification_template_id" PRIMARY KEY ("id")
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_template"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_channel_configuration"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_preference"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "processed_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_master"`);
  }
}
