import { DataSource } from 'typeorm';
import { CreateAttendanceTables1710000000000 } from './migrations/1710000000000-CreateAttendanceTables';

export async function runAttendanceMigrations(databaseName: string): Promise<void> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
    port: Number(process.env.PG_PORT) || 5432,
    username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
    password: process.env.PG_PASS || 'hrms_pg',
    ssl:
      process.env.PG_SSL === 'true' ||
      Boolean(process.env.PG_HOST?.includes('supabase')) ||
      !process.env.PG_HOST ||
      process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com'
        ? { rejectUnauthorized: false }
        : false,
    database: databaseName,
    migrations: [CreateAttendanceTables1710000000000],
    migrationsTableName: 'attendance_migrations',
  });

  try {
    await dataSource.initialize();
    await dataSource.runMigrations();
    console.log(`Successfully ran attendance migrations on DB: ${databaseName}`);
  } catch (error: any) {
    console.error(`Failed to run attendance migrations on DB ${databaseName}:`, error.message);
    throw error;
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}
