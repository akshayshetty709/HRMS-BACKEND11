import { AppDataSource, getTenantDataSource } from "./data-source";

async function runMigrations() {
  const targetDb = process.env.TARGET_DB || process.env.PG_DB || "hrms_leave_db";
  console.log(`=== Initializing Leave Service Migration Runner for: ${targetDb} ===`);

  const dataSource = targetDb === process.env.PG_DB ? AppDataSource : getTenantDataSource(targetDb);

  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      console.log(`Database connection established successfully to [${targetDb}].`);
    }

    console.log("Checking and executing pending migrations...");
    const migrations = await dataSource.runMigrations();

    if (migrations.length === 0) {
      console.log("No pending migrations found. Database schema is up to date.");
    } else {
      console.log(`Successfully executed ${migrations.length} migration(s):`);
      migrations.forEach((m) => console.log(`  - [DONE] ${m.name}`));
    }
  } catch (error) {
    console.error("Migration failed with error:", error);
    process.exit(1);
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
      console.log("Database connection closed.");
    }
  }
}

runMigrations();
