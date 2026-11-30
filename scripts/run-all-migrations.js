/**
 * HRMS Unified Database Migration Runner
 * 
 * Executes full schema migrations across all HRMS microservices:
 * 1. Auth Service (Platform Roles, Users, Permissions, Subscriptions)
 * 2. Tenant Service (Tenants, DB Configs, Plans, Branding, Audits)
 * 3. Tenant Auth & RBAC (tenant_users, tenant_roles, tenant_permissions, platform_users)
 * 4. Employee Service (employees, employment_details, departments, designations)
 * 5. Attendance Service (attendance_logs, shifts, biometrics)
 * 6. Leave Service (leave_types, leave_requests, balances, holidays)
 * 7. Payroll Service (salary_structures, payroll_runs, payslips)
 * 8. Shift Service (shifts, rosters, swaps)
 * 9. Asset Service (assets, categories, allocations)
 * 10. Ticket Service (tickets, messages, categories)
 * 11. Recruitment Service (jobs, candidates, applications)
 * 12. Exit Management Service (resignations, clearances)
 * 13. Notification Service (notifications, templates, preferences)
 * 
 * Usage:
 *   DATABASE_URL="postgresql://user:pass@host:5432/postgres" node scripts/run-all-migrations.js
 */

const { Client } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL || 
  `postgresql://${process.env.PG_USER || 'postgres'}:${process.env.PG_PASS || 'postgres'}@${process.env.PG_HOST || 'localhost'}:${process.env.PG_PORT || 5432}/${process.env.PG_DB || 'postgres'}`;

async function runAllMigrations(targetUrl = null, exitOnComplete = true) {
  const effectiveUrl = targetUrl || DATABASE_URL;
  console.log('========================================================================');
  console.log('            HRMS UNIFIED DATABASE MIGRATION ENGINE                      ');
  console.log('========================================================================');

  const parsedUrl = new URL(effectiveUrl);
  console.log(`[+] Target Host     : ${parsedUrl.hostname}:${parsedUrl.port || 5432}`);
  console.log(`[+] Target Database : ${parsedUrl.pathname.replace('/', '')}`);
  console.log(`[+] User            : ${parsedUrl.username}`);
  console.log(`[+] Time            : ${new Date().toISOString()}\n`);

  const client = new Client({
    connectionString: effectiveUrl,
    ssl: effectiveUrl.includes('supabase') || process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });

  try {
    await client.connect();
    console.log('✔ Connected to database successfully.\n');

    // -------------------------------------------------------------------------
    // 1. EXTENSIONS & ENUMS
    // -------------------------------------------------------------------------
    console.log('[1/10] Enabling extensions and base types...');
    await client.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);
    await client.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);

    await client.query(`
      DO $$ BEGIN
        CREATE TYPE "roles_name_enum" AS ENUM (
          'SUPER_ADMIN', 'TENANT_OWNER', 'PLATFORM_ADMIN', 'PLATFORM_SUPPORT', 'BILLING_ADMIN'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // -------------------------------------------------------------------------
    // 2. PLATFORM ROLES, PERMISSIONS, USERS & SUBSCRIPTIONS (auth-service)
    // -------------------------------------------------------------------------
    console.log('[2/10] Migrating Platform Auth & Subscription schema...');
    await client.query(`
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

      CREATE TABLE IF NOT EXISTS "platform_role_permissions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "role_id" UUID NOT NULL,
        "permission_id" UUID NOT NULL,
        CONSTRAINT "PK_platform_role_permissions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_platform_role_permissions_role_perm" UNIQUE ("role_id", "permission_id"),
        CONSTRAINT "FK_platform_role_permissions_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_platform_role_permissions_perm" FOREIGN KEY ("permission_id") REFERENCES "platform_permissions"("id") ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "users" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" VARCHAR NOT NULL,
        "email" VARCHAR NOT NULL,
        "phone" VARCHAR,
        "password" VARCHAR NOT NULL,
        "domain" VARCHAR,
        "db_name" VARCHAR,
        "status" VARCHAR,
        "is_active" boolean NOT NULL DEFAULT true,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "role_id" UUID,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "FK_users_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "token" text NOT NULL,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "user_id" UUID NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_refresh_tokens_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "plans" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "name" VARCHAR NOT NULL,
        "code" VARCHAR NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_plans_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_plans_code" UNIQUE ("code")
      );

      CREATE TABLE IF NOT EXISTS "features" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "code" VARCHAR NOT NULL,
        "name" VARCHAR NOT NULL,
        "module" VARCHAR,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_features_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_features_code" UNIQUE ("code")
      );

      CREATE TABLE IF NOT EXISTS "plan_versions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "planId" UUID NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "billing_cycle" VARCHAR NOT NULL DEFAULT 'monthly',
        "price" numeric(10,2) NOT NULL DEFAULT 0.00,
        "currency" VARCHAR NOT NULL DEFAULT 'USD',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_plan_versions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_plan_versions_plan" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "plan_features" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "planVersionId" UUID NOT NULL,
        "featureId" UUID NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_plan_features_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_plan_features_version" FOREIGN KEY ("planVersionId") REFERENCES "plan_versions"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_plan_features_feature" FOREIGN KEY ("featureId") REFERENCES "features"("id") ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "user_roles" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role_id" UUID NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
        "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "UQ_user_roles_user_role" UNIQUE ("user_id", "role_id")
      );

      CREATE TABLE IF NOT EXISTS "platform_modules" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" VARCHAR(255) NOT NULL UNIQUE,
        "code" VARCHAR(100) NOT NULL UNIQUE,
        "description" TEXT,
        "icon" VARCHAR(100) DEFAULT 'LayoutDashboard',
        "display_order" INT DEFAULT 0,
        "dependencies" TEXT,
        "is_active" BOOLEAN DEFAULT true,
        "is_deleted" BOOLEAN DEFAULT false,
        "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS "subscription_usage" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" VARCHAR(255) NOT NULL,
        "feature_code" VARCHAR(100) NOT NULL,
        "used_value" INT DEFAULT 0,
        "reset_at" TIMESTAMPTZ,
        CONSTRAINT "UQ_subscription_usage_tenant_feature" UNIQUE ("tenant_id", "feature_code")
      );
      CREATE INDEX IF NOT EXISTS "idx_subscription_usage_tenant" ON "subscription_usage"("tenant_id");

      CREATE TABLE IF NOT EXISTS "employee_snapshots" (
        "employee_id" UUID PRIMARY KEY,
        "email" VARCHAR(255) NOT NULL,
        "phone" VARCHAR(50),
        "first_name" VARCHAR(100) NOT NULL,
        "last_name" VARCHAR(100),
        "role" UUID,
        "department" VARCHAR(100),
        "employeeId" VARCHAR(100),
        "designation" VARCHAR(100),
        "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS "tenant_subscriptions" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" VARCHAR NOT NULL,
        "planVersionId" UUID,
        "status" VARCHAR NOT NULL DEFAULT 'ACTIVE',
        "start_date" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "end_date" TIMESTAMPTZ,
        "auto_renew" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_tenant_subscriptions_id" PRIMARY KEY ("id")
      );
    `);

    // -------------------------------------------------------------------------
    // 3. TENANT REGISTRY & CONFIGURATION (tenant-service)
    // -------------------------------------------------------------------------
          // Seed Default Platform Modules
      await client.query(`
        INSERT INTO "platform_modules" ("name", "code", "description", "icon", "display_order", "dependencies")
        VALUES
          ('Core HR', 'CORE_HR', 'Employee directory, departments, designations & org chart', 'Users', 1, ''),
          ('Attendance', 'ATTENDANCE', 'Time tracking, biometric/selfie punch, breaks & regularization', 'Clock', 2, 'CORE_HR'),
          ('Shift Management', 'SHIFT', 'Rosters, shift assignments, swaps & overtime tracking', 'Calendar', 3, 'CORE_HR'),
          ('Leave Management', 'LEAVE', 'Leave policies, balance tracking, approvals & holidays', 'CalendarOff', 4, 'CORE_HR'),
          ('Payroll', 'PAYROLL', 'Salary structures, statutory tax (EPF/ESI/TDS), loans & payslips', 'DollarSign', 5, 'CORE_HR,ATTENDANCE,LEAVE'),
          ('Asset Management', 'ASSET', 'Hardware inventory, asset allocations & return tracking', 'Laptop', 6, 'CORE_HR'),
          ('HelpDesk', 'HELPDESK', 'Support ticket queue, priority resolution & real-time chat', 'LifeBuoy', 7, 'CORE_HR'),
          ('Recruitment (ATS)', 'RECRUITMENT', 'Job requisitions, candidate pipeline & interview schedules', 'Briefcase', 8, 'CORE_HR'),
          ('Exit Management', 'EXIT', 'Resignation workflows, departmental clearance & offboarding', 'UserMinus', 9, 'CORE_HR'),
          ('Performance', 'PERFORMANCE', 'Appraisal cycles, goal settings & reviews', 'TrendingUp', 10, 'CORE_HR'),
          ('Analytics & Reports', 'ANALYTICS', 'Platform-wide workforce and compliance analytics', 'BarChart3', 11, 'CORE_HR')
        ON CONFLICT ("code") DO NOTHING;
      `);

    console.log('[3/10] Migrating Tenant Platform schema...');
    await client.query(`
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
        "database_name" character varying(100) NOT NULL DEFAULT 'postgres',
        "db_strategy" character varying(50) NOT NULL DEFAULT 'SHARED',
        "provisioning_status" character varying(50) NOT NULL DEFAULT 'READY',
        "plan" character varying(100) DEFAULT 'Enterprise',
        "billing_cycle" character varying(50) DEFAULT 'monthly',
        "licenses" integer DEFAULT 50,
        "enabled_modules" jsonb DEFAULT '["Core HR", "Attendance", "Leave Management", "Payroll", "Asset Management", "HelpDesk"]'::jsonb,
        "preferences" jsonb DEFAULT '{}'::jsonb,
        "error_message" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenants_id" PRIMARY KEY ("id")
      );
      CREATE INDEX IF NOT EXISTS "IDX_tenants_code" ON "tenants" ("tenant_code");
      CREATE INDEX IF NOT EXISTS "IDX_tenants_domain" ON "tenants" ("domain");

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
      );

      CREATE TABLE IF NOT EXISTS "tenant_branding" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "logo_url" character varying(500),
        "primary_color" character varying(20) DEFAULT '#111827',
        "secondary_color" character varying(20) DEFAULT '#3B82F6',
        "favicon_url" character varying(500),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tenant_branding_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tenant_branding_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
      );
    `);

    // -------------------------------------------------------------------------
    // 4. CENTRAL DISCOVERY REGISTRY & TENANT RBAC (Auth & Multi-Tenancy)
    // -------------------------------------------------------------------------
    console.log('[4/10] Migrating Central Discovery (platform_users) & Tenant RBAC schema...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "platform_users" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" VARCHAR(64) NOT NULL,
        "tenant_user_id" UUID NOT NULL,
        "email" VARCHAR(255) NOT NULL,
        "normalized_email" VARCHAR(255) NOT NULL,
        "username" VARCHAR(255),
        "user_type" VARCHAR(50) DEFAULT 'EMPLOYEE',
        "status" VARCHAR(50) DEFAULT 'ACTIVE',
        "is_active" BOOLEAN DEFAULT TRUE,
        "email_verified" BOOLEAN DEFAULT FALSE,
        "last_login_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT "UQ_platform_users_tenant_normalized_email" UNIQUE ("tenant_id", "normalized_email")
      );
      CREATE INDEX IF NOT EXISTS "idx_platform_users_normalized_email" ON "platform_users"("normalized_email");
      CREATE INDEX IF NOT EXISTS "idx_platform_users_tenant_id" ON "platform_users"("tenant_id");
      CREATE INDEX IF NOT EXISTS "idx_platform_users_status" ON "platform_users"("status");
      CREATE INDEX IF NOT EXISTS "idx_platform_users_is_active" ON "platform_users"("is_active");
      CREATE INDEX IF NOT EXISTS "idx_platform_users_tenant_user_id" ON "platform_users"("tenant_user_id");

      CREATE TABLE IF NOT EXISTS "tenant_roles" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenant_id" VARCHAR(64),
        "code" VARCHAR(100) NOT NULL,
        "name" VARCHAR(150) NOT NULL,
        "description" text,
        "is_system_role" BOOLEAN DEFAULT true,
        "is_active" BOOLEAN DEFAULT true,
        "created_at" TIMESTAMPTZ DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT "UQ_tenant_roles_tenant_code" UNIQUE ("tenant_id", "code")
      );

      CREATE TABLE IF NOT EXISTS "tenant_permissions" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "code" VARCHAR(150) NOT NULL UNIQUE,
        "name" VARCHAR(150) NOT NULL,
        "module" VARCHAR(100),
        "resource" VARCHAR(100),
        "action" VARCHAR(100),
        "description" text,
        "is_system_permission" BOOLEAN DEFAULT true,
        "is_sensitive" BOOLEAN DEFAULT false,
        "created_at" TIMESTAMPTZ DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS "tenant_role_permissions" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "role_id" UUID NOT NULL REFERENCES "tenant_roles"("id") ON DELETE CASCADE,
        "permission_id" UUID NOT NULL REFERENCES "tenant_permissions"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_tenant_role_permissions" UNIQUE ("role_id", "permission_id")
      );

      CREATE TABLE IF NOT EXISTS "tenant_users" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID,
        "tenant_id" VARCHAR(64) NOT NULL,
        "role_id" UUID REFERENCES "tenant_roles"("id") ON DELETE SET NULL,
        "email" VARCHAR(255) NOT NULL,
        "phone" VARCHAR(50),
        "password" VARCHAR(255) NOT NULL,
        "first_name" VARCHAR(100) NOT NULL,
        "last_name" VARCHAR(100),
        "employee_id" VARCHAR(100),
        "designation" VARCHAR(100),
        "department" VARCHAR(100),
        "status" VARCHAR(50) DEFAULT 'ACTIVE',
        "is_active" BOOLEAN DEFAULT true,
        "is_deleted" BOOLEAN DEFAULT false,
        "created_at" TIMESTAMPTZ DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT "UQ_tenant_users_tenant_email" UNIQUE ("tenant_id", "email")
      );
      CREATE INDEX IF NOT EXISTS "idx_tenant_users_email" ON "tenant_users"("email");
      CREATE INDEX IF NOT EXISTS "idx_tenant_users_tenant" ON "tenant_users"("tenant_id");

      CREATE TABLE IF NOT EXISTS "tenant_user_roles" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL REFERENCES "tenant_users"("id") ON DELETE CASCADE,
        "role_id" UUID NOT NULL REFERENCES "tenant_roles"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_tenant_user_roles" UNIQUE ("user_id", "role_id")
      );

      CREATE TABLE IF NOT EXISTS "tenant_refresh_tokens" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL REFERENCES "tenant_users"("id") ON DELETE CASCADE,
        "token" text NOT NULL,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "created_at" TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS "otp_challenges" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "challenge_id" VARCHAR(100) NOT NULL UNIQUE,
        "user_id" UUID NOT NULL,
        "otp" VARCHAR(10) NOT NULL,
        "is_verified" BOOLEAN DEFAULT false,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "created_at" TIMESTAMPTZ DEFAULT NOW()
      );

      -- Ensure standard system tenant roles exist
      DO $$ 
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'TENANT_OWNER' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('TENANT_OWNER', 'Tenant Owner', 'Full tenant-level access', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'HR_ADMIN' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('HR_ADMIN', 'HR Admin', 'Full HR administrative access', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'HR_MANAGER' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('HR_MANAGER', 'HR Manager', 'HR operational management and approvals', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'PAYROLL_ADMIN' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('PAYROLL_ADMIN', 'Payroll Admin', 'Full payroll management access', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'PAYROLL_MANAGER' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('PAYROLL_MANAGER', 'Payroll Manager', 'Payroll review and verification', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'RECRUITER' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('RECRUITER', 'Recruiter', 'Talent acquisition and hiring access', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'DEPARTMENT_MANAGER' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('DEPARTMENT_MANAGER', 'Department Manager', 'Department management and approvals', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'TEAM_LEAD' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('TEAM_LEAD', 'Team Lead', 'Team leadership access', true, true);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tenant_roles WHERE code = 'EMPLOYEE' AND tenant_id IS NULL) THEN
          INSERT INTO tenant_roles (code, name, description, is_system_role, is_active)
          VALUES ('EMPLOYEE', 'Employee', 'Self-service employee access', true, true);
        END IF;
      END $$;
    `);

    // -------------------------------------------------------------------------
    // 5. EMPLOYEE & ORGANIZATION STRUCTURE (employee-service)
    // -------------------------------------------------------------------------
    console.log('[5/10] Migrating Employee & Organizational Structure schema...');
    await client.query(`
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
        "is_deleted" boolean NOT NULL DEFAULT false,
        "is_reporting_manager" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employees_id" PRIMARY KEY ("id")
      );
      CREATE INDEX IF NOT EXISTS "IDX_employees_tenant" ON "employees" ("tenant_id");
      CREATE INDEX IF NOT EXISTS "IDX_employees_email" ON "employees" ("email");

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
      );

      CREATE TABLE IF NOT EXISTS "employee_addresses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "type" character varying(50) NOT NULL,
        "city" character varying(100),
        "door_no" character varying(50),
        "street" character varying(150),
        "state" character varying(100),
        "country" character varying(100),
        "pin_code" character varying(20),
        "employeeId" uuid NOT NULL,
        CONSTRAINT "PK_employee_addresses_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_addresses_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "employee_bank_details" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employeeId" uuid UNIQUE NOT NULL,
        "account_holder_name" character varying(150),
        "account_number" character varying(50),
        "bank_name" character varying(100),
        "ifsc_code" character varying(50),
        "branch_name" character varying(100),
        "pan_number" character varying(50),
        "uan_number" character varying(50),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_bank_details_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_employee_bank_details_employee" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "departments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "name" character varying(100) NOT NULL,
        "code" character varying(50),
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_departments_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_departments_tenant_name" UNIQUE ("tenant_id", "name")
      );

      CREATE TABLE IF NOT EXISTS "designations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "name" character varying(100) NOT NULL,
        "code" character varying(50),
        "department_id" uuid,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_designations_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_designations_tenant_name" UNIQUE ("tenant_id", "name")
      );
    `);

    // -------------------------------------------------------------------------
    // 6. ATTENDANCE & SHIFT SERVICES
    // -------------------------------------------------------------------------
    console.log('[6/10] Migrating Attendance & Shift schema...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "attendance_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" uuid NOT NULL,
        "date" date NOT NULL,
        "punch_in" TIMESTAMP WITH TIME ZONE,
        "punch_out" TIMESTAMP WITH TIME ZONE,
        "total_hours" numeric(5,2) DEFAULT 0.00,
        "status" character varying(50) DEFAULT 'PRESENT',
        "source" character varying(50) DEFAULT 'WEB',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_logs_id" PRIMARY KEY ("id")
      );
      CREATE INDEX IF NOT EXISTS "idx_attendance_tenant_emp_date" ON "attendance_logs"("tenant_id", "employee_id", "date");

      CREATE TABLE IF NOT EXISTS "shifts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "name" character varying(100) NOT NULL,
        "start_time" time NOT NULL,
        "end_time" time NOT NULL,
        "grace_period_mins" integer DEFAULT 15,
        "is_active" boolean DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_shifts_id" PRIMARY KEY ("id")
      );
    `);

    // -------------------------------------------------------------------------
    // 7. LEAVE MANAGEMENT SERVICE
    // -------------------------------------------------------------------------
    console.log('[7/10] Migrating Leave Management schema...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "leave_types" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "name" character varying(100) NOT NULL,
        "code" character varying(50) NOT NULL,
        "total_days" numeric(5,2) NOT NULL DEFAULT 12.00,
        "is_paid" boolean DEFAULT true,
        "is_carry_forward" boolean DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_leave_types_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_leave_types_tenant_code" UNIQUE ("tenant_id", "code")
      );

      CREATE TABLE IF NOT EXISTS "leave_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" uuid NOT NULL,
        "leave_type_id" uuid NOT NULL REFERENCES "leave_types"("id"),
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "days_count" numeric(5,2) NOT NULL,
        "reason" text,
        "status" character varying(50) DEFAULT 'PENDING',
        "approved_by" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_leave_requests_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "leave_balances" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" uuid NOT NULL,
        "leave_type_id" uuid NOT NULL REFERENCES "leave_types"("id"),
        "year" integer NOT NULL,
        "total_allotted" numeric(5,2) DEFAULT 0.00,
        "used_days" numeric(5,2) DEFAULT 0.00,
        "remaining_days" numeric(5,2) DEFAULT 0.00,
        CONSTRAINT "PK_leave_balances_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_leave_balance_emp_year" UNIQUE ("tenant_id", "employee_id", "leave_type_id", "year")
      );
    `);

    // -------------------------------------------------------------------------
    // 8. PAYROLL MANAGEMENT SERVICE
    // -------------------------------------------------------------------------
    console.log('[8/10] Migrating Payroll schema...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "salary_structures" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "name" character varying(100) NOT NULL,
        "ctc" numeric(12,2) NOT NULL DEFAULT 0.00,
        "basic" numeric(12,2) NOT NULL DEFAULT 0.00,
        "hra" numeric(12,2) NOT NULL DEFAULT 0.00,
        "special_allowance" numeric(12,2) DEFAULT 0.00,
        "pf_deduction" numeric(12,2) DEFAULT 0.00,
        "is_active" boolean DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_salary_structures_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "payroll_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "month" integer NOT NULL,
        "year" integer NOT NULL,
        "total_employees" integer DEFAULT 0,
        "total_gross" numeric(14,2) DEFAULT 0.00,
        "total_net" numeric(14,2) DEFAULT 0.00,
        "status" character varying(50) DEFAULT 'DRAFT',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payroll_runs_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "payslips" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "payroll_run_id" uuid REFERENCES "payroll_runs"("id") ON DELETE CASCADE,
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" uuid NOT NULL,
        "month" integer NOT NULL,
        "year" integer NOT NULL,
        "gross_salary" numeric(12,2) NOT NULL DEFAULT 0.00,
        "total_deductions" numeric(12,2) NOT NULL DEFAULT 0.00,
        "net_salary" numeric(12,2) NOT NULL DEFAULT 0.00,
        "payslip_pdf_url" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payslips_id" PRIMARY KEY ("id")
      );
    `);

    // -------------------------------------------------------------------------
    // 9. ASSET & TICKET SERVICES
    // -------------------------------------------------------------------------
    console.log('[9/10] Migrating Asset & Ticket/HelpDesk schema...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "asset_categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "name" character varying(100) NOT NULL,
        "code" character varying(50),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_asset_categories_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "assets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "category_id" uuid REFERENCES "asset_categories"("id"),
        "name" character varying(150) NOT NULL,
        "asset_code" character varying(100) UNIQUE,
        "serial_number" character varying(100),
        "status" character varying(50) DEFAULT 'AVAILABLE',
        "assigned_to" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_assets_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "tickets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "ticket_number" character varying(50) UNIQUE NOT NULL,
        "employee_id" uuid NOT NULL,
        "category" character varying(100) NOT NULL,
        "subject" character varying(255) NOT NULL,
        "description" text NOT NULL,
        "priority" character varying(50) DEFAULT 'MEDIUM',
        "status" character varying(50) DEFAULT 'OPEN',
        "assigned_to" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tickets_id" PRIMARY KEY ("id")
      );
    `);

    // -------------------------------------------------------------------------
    // 10. RECRUITMENT, EXIT & NOTIFICATION SERVICES
    // -------------------------------------------------------------------------
    console.log('[10/10] Migrating Recruitment, Exit & Notification schemas...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS "job_postings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "title" character varying(150) NOT NULL,
        "department" character varying(100),
        "positions" integer DEFAULT 1,
        "status" character varying(50) DEFAULT 'OPEN',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_job_postings_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "exit_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "employee_id" uuid NOT NULL,
        "resignation_date" date NOT NULL,
        "last_working_day" date NOT NULL,
        "reason" text,
        "status" character varying(50) DEFAULT 'PENDING',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_exit_requests_id" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255) NOT NULL,
        "recipient_id" character varying(100) NOT NULL,
        "title" character varying(255) NOT NULL,
        "message" text NOT NULL,
        "is_read" boolean DEFAULT false,
        "type" character varying(50) DEFAULT 'SYSTEM',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id")
      );
    `);

    // -------------------------------------------------------------------------
    // SUMMARY OF VERIFIED TABLES
    // -------------------------------------------------------------------------
    const tableRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name ASC;
    `);
    
    console.log('\n========================================================================');
    console.log(`✔ ALL MIGRATIONS EXECUTED SUCCESSFULLY!`);
    console.log(`✔ Total Verified Tables in Public Schema: ${tableRes.rows.length}`);
    console.log('========================================================================');
    console.log('Tables present:\n' + tableRes.rows.map(r => `  - ${r.table_name}`).join('\n'));

    await client.end();
    if (exitOnComplete) {
      process.exit(0);
    }
    return { success: true, tableCount: tableRes.rows.length };
  } catch (error) {
    console.error('\n✖ MIGRATION FAILED:', error.message);
    if (client) await client.end();
    if (exitOnComplete) {
      process.exit(1);
    }
    throw error;
  }
}

module.exports = { runAllMigrations };

if (require.main === module) {
  runAllMigrations(DATABASE_URL, true);
}
