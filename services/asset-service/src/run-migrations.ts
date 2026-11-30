import { DataSource } from 'typeorm';
import { CreateAssetCategoriesAndRelations1710000000001 } from './migrations/1710000000001-create_asset_categories_and_relations';
import { AssetMaster } from './entity/asset_master.entity';
import { AssetCategory } from './entity/asset_category.entity';
import { AssetLocation } from './entity/asset_location.entity';
import { AssetType } from './entity/asset_type.entity';
import { AssetAssignmentHistory } from './entity/asset_assignment_history.entity';
import { AssetMintenanceRecord } from './entity/asset_maintenance_record.enity';
import { AssetDepreciationRecord } from './entity/asset_depreciation_record.entity';
import { AssetAttachment } from './entity/asset_attachment.entity';
import { AssetBatch } from './entity/asset_batch.entity';
import { AssetRequest } from './entity/asset_request.entity';

async function runMigrationsForDb(dbName: string) {
  console.log(`\n========================================`);
  console.log(`Running Asset Service Migrations for DB: ${dbName}`);
  console.log(`========================================`);

  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.PG_HOST || 'localhost',
    port: Number(process.env.PG_PORT) || 5432,
    username: process.env.PG_USER || 'hrms_pg',
    password: process.env.PG_PASS || 'hrms_pg',
    database: dbName,
    entities: [
      AssetMaster,
      AssetCategory,
      AssetLocation,
      AssetType,
      AssetAssignmentHistory,
      AssetMintenanceRecord,
      AssetDepreciationRecord,
      AssetAttachment,
      AssetBatch,
      AssetRequest,
    ],
    migrations: [CreateAssetCategoriesAndRelations1710000000001],
    synchronize: false,
  });

  try {
    await dataSource.initialize();
    console.log(`[SUCCESS] Connected to database: ${dbName}`);

    // Execute migration
    const migration = new CreateAssetCategoriesAndRelations1710000000001();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    console.log(`Applying migration: ${migration.name}...`);
    await migration.up(queryRunner);
    await queryRunner.release();

    console.log(`[SUCCESS] Migration ${migration.name} executed successfully on ${dbName}`);

    // Verify created tables and columns
    const tables = await dataSource.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema='public' AND table_name IN ('asset_category', 'asset_master');
    `);
    console.log(`Verified Tables:`, tables.map((t: any) => t.table_name));

    const categoryCols = await dataSource.query(`
      SELECT column_name, data_type FROM information_schema.columns 
      WHERE table_name='asset_category';
    `);
    console.log(`asset_category Columns:`, categoryCols.map((c: any) => `${c.column_name} (${c.data_type})`));

    await dataSource.destroy();
  } catch (error: any) {
    console.error(`[ERROR] Failed to run migration for DB ${dbName}:`, error.message);
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

async function main() {
  const targetDbs = [
    process.env.PG_DB || 'hrms_asset_db',
    'hrms_pg_db',
    'tenant_csktech_00002',
  ];

  for (const db of targetDbs) {
    try {
      await runMigrationsForDb(db);
    } catch (e: any) {
      console.error(e);
    }
  }
  console.log('\n[COMPLETE] Asset service migrations finished.');
}

main();
