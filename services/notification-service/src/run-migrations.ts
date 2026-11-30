import { DataSource } from 'typeorm';
import { CreateNotificationTables1710000000000 } from './migrations/1710000000000-create_notification_tables';
import { Notification_Master } from './entities/notification_master.entity';
import { Notification_Receiver } from './entities/notification_receive.entity';
import { Notification_Preference } from './entities/notification_preference.entity';
import { Channel_Configuration } from './entities/notification_channel_configuration.entity';
import { Notification_Template } from './entities/notification_template.entity';
import { Notification_Audit_Trail } from './entities/notification_audit_trail.entity';
import { Notification_Recipient } from './entities/notification_recipient.entity';
import { Notification_log } from './entities/notification_log.entity';
import { Notification_Retry_Queue } from './entities/notification_retry_queue.entity';
import { Processed_Events } from './entities/processed_events.entity';

async function runMigrationsForDb(dbName: string) {
  console.log(`\n========================================`);
  console.log(`Running Notification Service Migrations for DB: ${dbName}`);
  console.log(`========================================`);

  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.PG_HOST || 'localhost',
    port: Number(process.env.PG_PORT) || 5432,
    username: process.env.PG_USER || 'hrms_pg',
    password: process.env.PG_PASS || 'hrms_pg',
    database: dbName,
    entities: [
      Notification_Master,
      Notification_Receiver,
      Notification_Preference,
      Channel_Configuration,
      Notification_Template,
      Notification_Audit_Trail,
      Notification_Recipient,
      Notification_log,
      Notification_Retry_Queue,
      Processed_Events,
    ],
    migrations: [CreateNotificationTables1710000000000],
    synchronize: false,
  });

  try {
    await dataSource.initialize();
    console.log(`[SUCCESS] Connected to database: ${dbName}`);

    // Execute migration
    const migration = new CreateNotificationTables1710000000000();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    console.log(`Applying migration: ${migration.name}...`);
    await migration.up(queryRunner);
    await queryRunner.release();

    console.log(`[SUCCESS] Migration ${migration.name} executed successfully on ${dbName}`);

    // Verify created tables
    const tables = await dataSource.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema='public' AND table_name IN (
        'notification_master',
        'processed_events',
        'notification_preference',
        'notification_channel_configuration',
        'notification_template'
      );
    `);
    console.log(`Verified Notification Tables:`, tables.map((t: any) => t.table_name));

    await dataSource.destroy();
  } catch (error: any) {
    console.error(`[ERROR] Failed to run notification migration for DB ${dbName}:`, error.message);
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

async function main() {
  const targetDbs = [
    process.env.PG_DB || 'hrms_notification_db',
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
  console.log('\n[COMPLETE] Notification service migrations finished.');
}

main();
