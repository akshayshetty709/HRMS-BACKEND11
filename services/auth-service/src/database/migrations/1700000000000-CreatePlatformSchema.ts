import { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePlatformSchema1700000000000 implements MigrationInterface {
  name = "CreatePlatformSchema1700000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Enable UUID Extension
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    // 2. Create Enums if they do not exist
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "roles_name_enum" AS ENUM (
          'SUPER_ADMIN',
          'TENANT_OWNER',
          'PLATFORM_ADMIN',
          'PLATFORM_SUPPORT',
          'BILLING_ADMIN'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Add potential new enum values if type already existed
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TYPE "roles_name_enum" ADD VALUE IF NOT EXISTS 'PLATFORM_ADMIN';
      EXCEPTION WHEN others THEN null; END $$;
      DO $$ BEGIN
        ALTER TYPE "roles_name_enum" ADD VALUE IF NOT EXISTS 'PLATFORM_SUPPORT';
      EXCEPTION WHEN others THEN null; END $$;
      DO $$ BEGIN
        ALTER TYPE "roles_name_enum" ADD VALUE IF NOT EXISTS 'BILLING_ADMIN';
      EXCEPTION WHEN others THEN null; END $$;
    `);

    // 3. Create / Upgrade Roles Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "roles" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "name" "roles_name_enum" NOT NULL DEFAULT 'SUPER_ADMIN',
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_roles_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_roles_name" UNIQUE ("name")
      );
      ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "description" text;
      ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
      ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);

    // 4. Create Platform Permissions Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "platform_permissions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "code" VARCHAR NOT NULL,
        "name" VARCHAR NOT NULL,
        "module" VARCHAR,
        "action" VARCHAR,
        "description" text,
        "is_system_permission" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_platform_permissions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_platform_permissions_code" UNIQUE ("code")
      );
      ALTER TABLE "platform_permissions" ADD COLUMN IF NOT EXISTS "module" VARCHAR;
      ALTER TABLE "platform_permissions" ADD COLUMN IF NOT EXISTS "action" VARCHAR;
      ALTER TABLE "platform_permissions" ADD COLUMN IF NOT EXISTS "description" text;
      ALTER TABLE "platform_permissions" ADD COLUMN IF NOT EXISTS "is_system_permission" boolean NOT NULL DEFAULT true;
    `);

    // 5. Create Platform Role Permissions Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "platform_role_permissions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "role_id" UUID NOT NULL,
        "permission_id" UUID NOT NULL,
        CONSTRAINT "PK_platform_role_permissions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_platform_role_permissions_role_perm" UNIQUE ("role_id", "permission_id"),
        CONSTRAINT "FK_platform_role_permissions_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_platform_role_permissions_perm" FOREIGN KEY ("permission_id") REFERENCES "platform_permissions"("id") ON DELETE CASCADE
      );
    `);

    // 6. Create / Upgrade Users Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" VARCHAR NOT NULL,
        "email" VARCHAR NOT NULL,
        "phone" VARCHAR,
        "password" VARCHAR NOT NULL,
        "domain" VARCHAR,
        "db_name" VARCHAR,
        "status" VARCHAR,
        "role_id" UUID,
        "is_active" boolean NOT NULL DEFAULT true,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "UQ_users_phone" UNIQUE ("phone"),
        CONSTRAINT "FK_users_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE SET NULL
      );
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role_id" UUID;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "domain" VARCHAR;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "db_name" VARCHAR;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "status" VARCHAR;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_deleted" boolean NOT NULL DEFAULT false;
    `);

    // 7. Create User Roles Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_roles" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" UUID,
        "role_id" UUID NOT NULL,
        CONSTRAINT "PK_user_roles_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_roles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_user_roles_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE
      );
    `);

    // 8. Create Refresh Tokens Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "userId" UUID,
        "tokenHash" VARCHAR NOT NULL,
        "scope" VARCHAR NOT NULL,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "revoked" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_refresh_tokens_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      );
    `);

    // 9. Create Employee Snapshots Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_snapshots" (
        "employee_id" UUID NOT NULL,
        "email" VARCHAR NOT NULL,
        "phone" VARCHAR NOT NULL,
        "first_name" VARCHAR NOT NULL,
        "last_name" VARCHAR NOT NULL,
        "role" UUID NOT NULL,
        "department" VARCHAR NOT NULL,
        "employeeId" VARCHAR NOT NULL,
        "designation" VARCHAR NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_employee_snapshots_id" PRIMARY KEY ("employee_id")
      );
    `);

    // 10. Create / Upgrade Features Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "features" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "code" VARCHAR NOT NULL,
        "name" VARCHAR,
        "category" VARCHAR,
        "type" VARCHAR NOT NULL DEFAULT 'BOOLEAN',
        "description" text,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_features_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_features_code" UNIQUE ("code")
      );
      ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "name" VARCHAR;
      ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "category" VARCHAR;
      ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);

    // 11. Create / Upgrade Subscription Plans Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscription_plans" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "code" VARCHAR NOT NULL,
        "name" VARCHAR,
        "description" text,
        "price" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
        "currency" VARCHAR NOT NULL DEFAULT 'USD',
        "is_active" boolean NOT NULL DEFAULT true,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_subscription_plans_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_subscription_plans_code" UNIQUE ("code")
      );
      ALTER TABLE "subscription_plans" ADD COLUMN IF NOT EXISTS "name" VARCHAR;
      ALTER TABLE "subscription_plans" ADD COLUMN IF NOT EXISTS "description" text;
      ALTER TABLE "subscription_plans" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE "subscription_plans" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);

    // 12. Create / Upgrade Plan Versions Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "plan_versions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "planId" UUID NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "price" NUMERIC(12, 2) NOT NULL,
        "billing_cycle" VARCHAR NOT NULL DEFAULT 'MONTHLY',
        "effective_from" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "effective_to" TIMESTAMPTZ,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_plan_versions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_plan_versions_plan" FOREIGN KEY ("planId") REFERENCES "subscription_plans"("id") ON DELETE CASCADE
      );
      ALTER TABLE "plan_versions" DROP CONSTRAINT IF EXISTS "UQ_e21e058fc62081e8b479aed0369";
      DO $$ BEGIN
        ALTER TABLE "plan_versions" ADD CONSTRAINT "UQ_plan_versions_plan_ver_cycle" UNIQUE ("planId", "version", "billing_cycle");
      EXCEPTION WHEN others THEN null; END $$;
      ALTER TABLE "plan_versions" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
      ALTER TABLE "plan_versions" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE "plan_versions" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);

    // 13. Create / Upgrade Plan Features Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "plan_features" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "planVersionId" UUID NOT NULL,
        "featureId" UUID NOT NULL,
        "limit_value" integer,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_plan_features_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_plan_features_version" FOREIGN KEY ("planVersionId") REFERENCES "plan_versions"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_plan_features_feature" FOREIGN KEY ("featureId") REFERENCES "features"("id") ON DELETE CASCADE
      );
      ALTER TABLE "plan_features" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE "plan_features" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
    `);

    // 14. Create Tenant Subscriptions Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_subscriptions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" VARCHAR NOT NULL,
        "planVersionId" UUID NOT NULL,
        "start_date" TIMESTAMPTZ NOT NULL,
        "end_date" TIMESTAMPTZ NOT NULL,
        "status" VARCHAR NOT NULL DEFAULT 'ACTIVE',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_tenant_subscriptions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_subscriptions_version" FOREIGN KEY ("planVersionId") REFERENCES "plan_versions"("id")
      );
    `);

    // 15. Create Subscription Usage Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscription_usage" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" VARCHAR NOT NULL,
        "feature_code" VARCHAR NOT NULL,
        "used_value" integer NOT NULL DEFAULT 0,
        "reset_at" TIMESTAMPTZ,
        CONSTRAINT "PK_subscription_usage_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_subscription_usage_tenant_feat" UNIQUE ("tenant_id", "feature_code")
      );
    `);

    // 16. Create Platform Modules Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "platform_modules" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "name" VARCHAR NOT NULL,
        "code" VARCHAR NOT NULL,
        "description" text,
        "icon" VARCHAR NOT NULL DEFAULT 'LayoutDashboard',
        "display_order" integer NOT NULL DEFAULT 0,
        "dependencies" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_platform_modules_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_platform_modules_name" UNIQUE ("name"),
        CONSTRAINT "UQ_platform_modules_code" UNIQUE ("code")
      );
    `);

    // 17. Create Indexes
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_tenant_id" ON "users" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_tenant_subscriptions_tenant_id" ON "tenant_subscriptions" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_tenant_subscriptions_status" ON "tenant_subscriptions" ("status");
      CREATE INDEX IF NOT EXISTS "IDX_subscription_usage_tenant_id" ON "subscription_usage" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_features_category" ON "features" ("category");
      CREATE INDEX IF NOT EXISTS "IDX_platform_permissions_module" ON "platform_permissions" ("module");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "platform_modules";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subscription_usage";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_subscriptions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "plan_features";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "plan_versions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subscription_plans";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "features";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_snapshots";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "refresh_tokens";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_roles";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "platform_role_permissions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "platform_permissions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "roles";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "roles_name_enum";`);
  }
}
