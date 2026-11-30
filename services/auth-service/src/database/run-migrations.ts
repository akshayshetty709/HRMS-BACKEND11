import { AppDataSource } from "./data-source";

async function runMigrations() {
  console.log("=== Initializing Platform Database Migration Runner ===");
  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
      console.log("Database connection established successfully.");
    }

    console.log("Checking and executing pending migrations...");
    const migrations = await AppDataSource.runMigrations();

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
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
      console.log("Database connection closed.");
    }
  }
}

runMigrations();
