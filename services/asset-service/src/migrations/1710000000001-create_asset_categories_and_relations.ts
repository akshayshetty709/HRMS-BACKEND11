import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAssetCategoriesAndRelations1710000000001
  implements MigrationInterface
{
  name = 'CreateAssetCategoriesAndRelations1710000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create asset_category table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "asset_category" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" varchar(100) NOT NULL DEFAULT 'default',
        "name" varchar(255) NOT NULL,
        "code" varchar(50) NOT NULL,
        "description" text,
        "status" varchar(50) NOT NULL DEFAULT 'Active',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_by" varchar(100),
        "updated_by" varchar(100),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_asset_category_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_asset_category_tenant_code" UNIQUE ("tenant_id", "code"),
        CONSTRAINT "UQ_asset_category_tenant_name" UNIQUE ("tenant_id", "name")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_asset_category_tenant_code" ON "asset_category" ("tenant_id", "code");
      CREATE INDEX IF NOT EXISTS "IDX_asset_category_tenant_name" ON "asset_category" ("tenant_id", "name");
      CREATE INDEX IF NOT EXISTS "IDX_asset_category_tenant_active" ON "asset_category" ("tenant_id", "is_active");
    `);

    // 2. Ensure category_id column exists on asset_master if asset_master exists
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_name='asset_master'
        ) THEN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name='asset_master' AND column_name='category_id'
          ) THEN
            ALTER TABLE "asset_master" ADD COLUMN "category_id" uuid;
          END IF;
        END IF;
      END $$;
    `);

    // 3. Safe Existing Data Migration: Sync existing string categories to AssetCategory records if asset_master exists
    await queryRunner.query(`
      DO $$
      DECLARE
        rec RECORD;
        new_cat_id uuid;
        clean_code varchar(50);
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_name='asset_master'
        ) THEN
          FOR rec IN
            SELECT DISTINCT
              COALESCE(tenant_id, 'default') AS tenant_id,
              category_name
            FROM "asset_master"
            WHERE category_name IS NOT NULL AND TRIM(category_name) != '' AND category_id IS NULL
          LOOP
            clean_code := UPPER(SUBSTRING(REGEXP_REPLACE(rec.category_name, '[^a-zA-Z0-9]', '', 'g'), 1, 4));
            IF clean_code IS NULL OR clean_code = '' THEN
              clean_code := 'GEN';
            END IF;

            -- Insert category if not exists
            INSERT INTO "asset_category" ("tenant_id", "name", "code", "description", "status", "is_active")
            VALUES (rec.tenant_id, rec.category_name, clean_code, 'Migrated legacy category', 'Active', true)
            ON CONFLICT ("tenant_id", "code") DO UPDATE SET "updated_at" = CURRENT_TIMESTAMP
            RETURNING "id" INTO new_cat_id;

            -- Link existing asset_master rows
            IF new_cat_id IS NOT NULL THEN
              UPDATE "asset_master"
              SET "category_id" = new_cat_id
              WHERE COALESCE(tenant_id, 'default') = rec.tenant_id
                AND category_name = rec.category_name
                AND category_id IS NULL;
            END IF;
          END LOOP;
        END IF;
      END $$;
    `);

    // 4. Foreign key constraint
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_name='asset_master'
        ) THEN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_name = 'FK_asset_master_category_id'
          ) THEN
            ALTER TABLE "asset_master"
            ADD CONSTRAINT "FK_asset_master_category_id"
            FOREIGN KEY ("category_id") REFERENCES "asset_category"("id") ON DELETE SET NULL;
          END IF;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_name='asset_master'
        ) THEN
          ALTER TABLE "asset_master" DROP CONSTRAINT IF EXISTS "FK_asset_master_category_id";
        END IF;
      END $$;
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "asset_category";`);
  }
}
