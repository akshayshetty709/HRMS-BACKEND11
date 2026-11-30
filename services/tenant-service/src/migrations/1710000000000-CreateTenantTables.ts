import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateTenantTables1710000000000 implements MigrationInterface {
  name = "CreateTenantTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. tenants table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenants" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_name" character varying(150) NOT NULL,
        "tenant_code" character varying(50) UNIQUE NOT NULL,
        "company_email" character varying(150) UNIQUE NOT NULL,
        "company_name" character varying(150) NOT NULL,
        "company_phone" character varying(50) NOT NULL DEFAULT '+1-555-0000',
        "currency" character varying(10) NOT NULL DEFAULT 'USD',
        "country" character varying(100) NOT NULL DEFAULT 'United States',
        "industry" character varying(100) NOT NULL DEFAULT 'Technology',
        "domain" character varying(255),
        "is_active" boolean NOT NULL DEFAULT true,
        "timezone" character varying(50) NOT NULL DEFAULT 'UTC',
        "password" character varying(255) NOT NULL,
        "database_name" character varying(100) NOT NULL DEFAULT 'hrms_pg_db',
        "db_strategy" character varying(50) NOT NULL DEFAULT 'shared',
        "provisioning_status" character varying(50) NOT NULL DEFAULT 'ready',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenants_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_tenants_code" ON "tenants" ("tenant_code")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_tenants_domain" ON "tenants" ("domain")`);

    // 2. tenant_db_config table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_db_config" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "host" character varying(255) NOT NULL,
        "port" integer NOT NULL DEFAULT 5432,
        "database_name" character varying(100) NOT NULL,
        "username" character varying(100) NOT NULL,
        "password" character varying(255) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_db_config_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_db_config_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 3. tenant_plans table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_plans" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(100) NOT NULL,
        "code" character varying(50) UNIQUE NOT NULL,
        "description" text,
        "price" numeric(10,2) NOT NULL DEFAULT 0.00,
        "currency" character varying(10) NOT NULL DEFAULT 'USD',
        "billing_cycle" character varying(50) NOT NULL DEFAULT 'monthly',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_plans_id" PRIMARY KEY ("id")
      )
    `);

    // 4. tenant_plan_limits table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_plan_limits" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "plan_id" uuid NOT NULL,
        "max_employees" integer NOT NULL DEFAULT 50,
        "max_storage_gb" integer NOT NULL DEFAULT 10,
        "max_admins" integer NOT NULL DEFAULT 3,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_plan_limits_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_plan_limits_plan" FOREIGN KEY ("plan_id") REFERENCES "tenant_plans"("id") ON DELETE CASCADE
      )
    `);

    // 5. tenant_subscriptions table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_subscriptions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "plan_id" uuid,
        "status" character varying(50) NOT NULL DEFAULT 'active',
        "start_date" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "end_date" TIMESTAMP WITH TIME ZONE,
        "auto_renew" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_subscriptions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_subscriptions_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 6. tenant_billing table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_billing" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "invoice_number" character varying(100) UNIQUE NOT NULL,
        "amount" numeric(10,2) NOT NULL DEFAULT 0.00,
        "currency" character varying(10) NOT NULL DEFAULT 'USD',
        "status" character varying(50) NOT NULL DEFAULT 'paid',
        "payment_method" character varying(50) DEFAULT 'credit_card',
        "payment_date" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_billing_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_billing_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 7. tenant_features table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_features" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "feature_key" character varying(100) NOT NULL,
        "is_enabled" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_features_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_features_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 8. tenant_security_configs table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_security_configs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "mfa_required" boolean NOT NULL DEFAULT false,
        "password_expiry_days" integer DEFAULT 90,
        "session_timeout_minutes" integer DEFAULT 60,
        "ip_whitelist" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_security_configs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_security_configs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 9. tenant_branding table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_branding" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "logo_url" text,
        "primary_color" character varying(50) DEFAULT '#2563EB',
        "secondary_color" character varying(50) DEFAULT '#1E40AF',
        "favicon_url" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_branding_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_branding_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 10. tenant_sso table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_sso" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "sso_provider" character varying(50) NOT NULL DEFAULT 'saml',
        "client_id" character varying(255),
        "client_secret" character varying(255),
        "discovery_url" text,
        "is_active" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_sso_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_sso_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    // 11. tenant_audit_logs table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenant_audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "action" character varying(100) NOT NULL,
        "performed_by" character varying(255) NOT NULL,
        "details" jsonb,
        "ip_address" character varying(100),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_audit_logs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_audit_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_audit_logs" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_sso" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_branding" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_security_configs" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_features" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_billing" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_subscriptions" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_plan_limits" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_plans" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenant_db_config" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenants" CASCADE`);
  }
}
