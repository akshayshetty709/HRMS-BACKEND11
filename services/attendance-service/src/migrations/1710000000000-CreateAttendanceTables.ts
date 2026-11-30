import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAttendanceTables1710000000000 implements MigrationInterface {
  name = "CreateAttendanceTables1710000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. attendance table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "employee_id" character varying(255) NOT NULL,
        "date" date NOT NULL,
        "clock_in" TIMESTAMP WITH TIME ZONE NOT NULL,
        "clock_out" TIMESTAMP WITH TIME ZONE,
        "total_work_minutes" integer NOT NULL DEFAULT 0,
        "total_break_minutes" integer NOT NULL DEFAULT 0,
        "late_minutes" integer NOT NULL DEFAULT 0,
        "early_departure_minutes" integer NOT NULL DEFAULT 0,
        "overtime_minutes" integer NOT NULL DEFAULT 0,
        "status" character varying(50) NOT NULL DEFAULT 'present',
        "session_state" character varying(50) NOT NULL DEFAULT 'CLOCKED_IN',
        "verification_method" character varying(50) NOT NULL DEFAULT 'manual',
        "ip_address" character varying(100),
        "device_info" jsonb,
        "location_id" uuid,
        "notes" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_attendance_employee_date" UNIQUE ("employee_id", "date")
      )
    `);
    await queryRunner.query(`ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "tenant_id" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "attendance" ADD COLUMN IF NOT EXISTS "date" date`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_attendance_tenant_emp_date" ON "attendance" ("tenant_id", "employee_id", "date")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_attendance_date" ON "attendance" ("date")`);

    // 2. attendance_breaks table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_breaks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "attendance_id" uuid NOT NULL,
        "break_start" TIMESTAMP WITH TIME ZONE NOT NULL,
        "break_end" TIMESTAMP WITH TIME ZONE,
        "duration_minutes" integer DEFAULT 0,
        "break_type" character varying(50) NOT NULL DEFAULT 'lunch',
        "reason" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_breaks_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_attendance_breaks_attendance" FOREIGN KEY ("attendance_id") REFERENCES "attendance"("id") ON DELETE CASCADE
      )
    `);

    // 3. attendance_regularization table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_regularization" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "attendance_id" uuid,
        "employee_id" character varying(255) NOT NULL,
        "requested_clock_in" TIMESTAMP WITH TIME ZONE,
        "requested_clock_out" TIMESTAMP WITH TIME ZONE,
        "reason" text NOT NULL,
        "status" character varying(50) NOT NULL DEFAULT 'pending',
        "approver_id" character varying(255),
        "approver_notes" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_regularization_id" PRIMARY KEY ("id")
      )
    `);

    // 4. attendance_audit_logs table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "attendance_id" uuid,
        "performed_by" character varying(255) NOT NULL,
        "action" character varying(100) NOT NULL,
        "old_values" jsonb,
        "new_values" jsonb,
        "ip_address" character varying(100),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_audit_logs_id" PRIMARY KEY ("id")
      )
    `);

    // 5. attendance_location table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_location" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "name" character varying(150) NOT NULL,
        "latitude" numeric(10,8) NOT NULL,
        "longitude" numeric(11,8) NOT NULL,
        "radius_meters" integer NOT NULL DEFAULT 100,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_location_id" PRIMARY KEY ("id")
      )
    `);

    // 6. employee_location_assignment table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_location_assignment" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "employee_id" character varying(255) NOT NULL,
        "location_id" uuid NOT NULL,
        "is_primary" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_location_assignment_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_emp_location_location" FOREIGN KEY ("location_id") REFERENCES "attendance_location"("id") ON DELETE CASCADE
      )
    `);

    // 7. attendance_policy table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_policy" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "policy_name" character varying(150) NOT NULL,
        "work_hours_per_day" numeric(4,2) NOT NULL DEFAULT 8.00,
        "grace_period_minutes" integer NOT NULL DEFAULT 15,
        "half_day_threshold_minutes" integer NOT NULL DEFAULT 240,
        "max_breaks_per_day" integer NOT NULL DEFAULT 3,
        "ip_restriction_enabled" boolean NOT NULL DEFAULT false,
        "geo_fencing_enabled" boolean NOT NULL DEFAULT false,
        "face_recognition_mandatory" boolean NOT NULL DEFAULT false,
        "is_default" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_policy_id" PRIMARY KEY ("id")
      )
    `);

    // 8. employee_face_profile table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_face_profile" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "employee_id" character varying(255) UNIQUE NOT NULL,
        "face_descriptor" jsonb NOT NULL,
        "image_url" text,
        "is_verified" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_face_profile_id" PRIMARY KEY ("id")
      )
    `);

    // 9. attendance_event table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_event" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "employee_id" character varying(255) NOT NULL,
        "event_type" character varying(50) NOT NULL,
        "event_time" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "metadata" jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_event_id" PRIMARY KEY ("id")
      )
    `);

    // 10. attendance_risk_event table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_risk_event" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "employee_id" character varying(255) NOT NULL,
        "risk_type" character varying(100) NOT NULL,
        "severity" character varying(50) NOT NULL DEFAULT 'low',
        "description" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_risk_event_id" PRIMARY KEY ("id")
      )
    `);

    // 11. employee_device table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employee_device" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "employee_id" character varying(255) NOT NULL,
        "device_id" character varying(255) NOT NULL,
        "device_model" character varying(150),
        "os_version" character varying(50),
        "is_trusted" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_employee_device_id" PRIMARY KEY ("id")
      )
    `);

    // 12. attendance_correction table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_correction" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" character varying(255),
        "attendance_id" uuid,
        "employee_id" character varying(255) NOT NULL,
        "correction_type" character varying(50) NOT NULL,
        "status" character varying(50) NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attendance_correction_id" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_correction" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_device" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_risk_event" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_event" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_face_profile" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_policy" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employee_location_assignment" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_location" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_audit_logs" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_regularization" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_breaks" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance" CASCADE`);
  }
}
