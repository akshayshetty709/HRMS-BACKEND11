import { DataSource } from "typeorm";
import { Client } from "pg";
import { CreatePayrollTables1724745600000 } from "../src/migrations/1724745600000-CreatePayrollTables";

async function runAllPayrollMigrations() {
  const host = process.env.PG_HOST || 'localhost';
  const port = Number(process.env.PG_PORT) || 5432;
  const username = process.env.PG_USER || 'hrms_pg';
  const password = process.env.PG_PASS || 'hrms_pg';

  console.log('=== RUNNING PAYROLL SERVICE DATABASE MIGRATIONS ===');

  // 1. Discover all databases (master DBs and tenant DBs)
  const masterClient = new Client({
    host,
    port,
    user: username,
    password,
    database: 'postgres',
  });

  let targetDatabases: string[] = ['hrms_pg_db'];

  try {
    await masterClient.connect();
    const res = await masterClient.query(
      `SELECT datname FROM pg_database WHERE datistemplate = false AND (datname LIKE 'tenant_%' OR datname = 'hrms_pg_db' OR datname = 'hrms_payroll_db');`
    );
    targetDatabases = res.rows.map(r => r.datname);
    console.log(`Discovered ${targetDatabases.length} target databases:`, targetDatabases);
  } catch (err: any) {
    console.warn('Could not list databases from postgres, falling back to defaults:', err.message);
  } finally {
    await masterClient.end();
  }

  // 2. Run migrations on each database
  for (const dbName of targetDatabases) {
    console.log(`\n--- Running migrations on: ${dbName} ---`);
    try {
      const dataSource = new DataSource({
        type: 'postgres',
        host,
        port,
        username,
        password,
        database: dbName,
        migrations: [CreatePayrollTables1724745600000],
        migrationsRun: false,
        synchronize: false,
      });

      await dataSource.initialize();
      const migrations = await dataSource.runMigrations();
      console.log(`✔ Successfully executed ${migrations.length} migration(s) on ${dbName}:`, migrations.map(m => m.name));
      await dataSource.destroy();
    } catch (err: any) {
      console.error(`✖ Error migrating ${dbName}:`, err.message);
    }
  }

  console.log('\n=== ALL PAYROLL DATABASE MIGRATIONS COMPLETED ===');
}

runAllPayrollMigrations();
