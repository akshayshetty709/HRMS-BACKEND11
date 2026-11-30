/**
 * HRMS Dedicated Tenant Database & Template Provisioner
 * 
 * Resolves PostgreSQL Error 3D000 (template database "tenant_hrms_02" does not exist).
 * 
 * 1. Creates the golden template database "tenant_hrms_02" (or $TENANT_TEMPLATE_DB) if missing.
 * 2. Applies the complete unified HRMS migrations across all microservice schemas to the template.
 * 3. Seeds the standard 9 system roles (TENANT_OWNER, HR_MANAGER, EMPLOYEE, etc.).
 * 4. Creates or clones the dedicated tenant database "tenant_dedicated01" from the template.
 * 
 * Usage:
 *   DATABASE_URL="postgresql://postgres:<password>@18.232.100.89:5432/postgres" node scripts/setup-dedicated-tenant-db.js
 */

const { Client } = require('pg');
const { runAllMigrations } = require('./run-all-migrations');

const BASE_URL = process.env.DATABASE_URL || 
  `postgresql://${process.env.PG_USER || 'postgres'}:${process.env.PG_PASS || 'postgres'}@${process.env.PG_HOST || 'localhost'}:${process.env.PG_PORT || 5432}/${process.env.PG_DB || 'postgres'}`;

const TEMPLATE_DB = process.env.TENANT_TEMPLATE_DB || 'tenant_hrms_02';
const DEDICATED_DB = process.env.DEDICATED_DB || 'tenant_dedicated01';

function getDbUrl(dbName) {
  const parsed = new URL(BASE_URL);
  parsed.pathname = `/${dbName}`;
  return parsed.toString();
}

async function setupDedicatedDatabase() {
  console.log('========================================================================');
  console.log('        HRMS DEDICATED TENANT & TEMPLATE DATABASE PROVISIONER           ');
  console.log('========================================================================');

  const parsedUrl = new URL(BASE_URL);
  console.log(`[+] Master Host         : ${parsedUrl.hostname}:${parsedUrl.port || 5432}`);
  console.log(`[+] Template DB Target  : ${TEMPLATE_DB}`);
  console.log(`[+] Dedicated DB Target : ${DEDICATED_DB}`);
  console.log(`[+] Timestamp           : ${new Date().toISOString()}\n`);

  const masterClient = new Client({
    connectionString: BASE_URL,
    ssl: BASE_URL.includes('supabase') || process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });

  try {
    await masterClient.connect();
    console.log('✔ Connected to PostgreSQL master (postgres) successfully.\n');

    // -------------------------------------------------------------------------
    // STEP 1: ENSURE TEMPLATE DATABASE EXISTS AND IS FULLY MIGRATED
    // -------------------------------------------------------------------------
    console.log(`[1/3] Verifying template database "${TEMPLATE_DB}"...`);
    const tplRes = await masterClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [TEMPLATE_DB]);
    
    if (tplRes.rows.length === 0) {
      console.log(`  -> Template database "${TEMPLATE_DB}" not found. Creating database...`);
      await masterClient.query(`CREATE DATABASE ${TEMPLATE_DB};`);
      console.log(`  ✔ Database "${TEMPLATE_DB}" created.`);
    } else {
      console.log(`  ✔ Database "${TEMPLATE_DB}" exists.`);
    }

    // Apply schema migrations to template database
    console.log(`  -> Ensuring complete schema and system roles in "${TEMPLATE_DB}"...`);
    const tplUrl = getDbUrl(TEMPLATE_DB);
    await runAllMigrations(tplUrl, false);
    console.log(`  ✔ Template database "${TEMPLATE_DB}" schema verified.\n`);

    // -------------------------------------------------------------------------
    // STEP 2: CREATE / CLONE DEDICATED TENANT DATABASE
    // -------------------------------------------------------------------------
    console.log(`[2/3] Verifying dedicated tenant database "${DEDICATED_DB}"...`);
    const dedRes = await masterClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [DEDICATED_DB]);

    if (dedRes.rows.length === 0) {
      console.log(`  -> Cloning dedicated database "${DEDICATED_DB}" from template "${TEMPLATE_DB}"...`);
      try {
        // Terminate any active connections to template database before cloning
        await masterClient.query(`
          SELECT pg_terminate_backend(pid) 
          FROM pg_stat_activity 
          WHERE datname = $1 AND pid <> pg_backend_pid();
        `, [TEMPLATE_DB]);

        await masterClient.query(`CREATE DATABASE ${DEDICATED_DB} TEMPLATE ${TEMPLATE_DB};`);
        console.log(`  ✔ Cloned "${DEDICATED_DB}" successfully from template "${TEMPLATE_DB}".`);

        // Clean any residual user data in the cloned DB
        const dedClient = new Client({
          connectionString: getDbUrl(DEDICATED_DB),
          ssl: BASE_URL.includes('supabase') || process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
        });
        await dedClient.connect();
        await dedClient.query(`
          TRUNCATE TABLE tenant_users, tenant_user_roles, tenant_user_permissions, tenant_refresh_tokens, employees CASCADE;
        `).catch(() => {});
        await dedClient.end();
        console.log(`  ✔ Reset user records in "${DEDICATED_DB}".`);
      } catch (cloneErr) {
        console.warn(`  [!] Template clone failed (${cloneErr.message}). Falling back to direct creation & migration...`);
        await masterClient.query(`CREATE DATABASE ${DEDICATED_DB};`);
        await runAllMigrations(getDbUrl(DEDICATED_DB), false);
        console.log(`  ✔ Created and migrated "${DEDICATED_DB}" directly.`);
      }
    } else {
      console.log(`  ✔ Dedicated database "${DEDICATED_DB}" already exists.`);
    }

    // -------------------------------------------------------------------------
    // STEP 3: VERIFICATION SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n[3/3] Inspecting table status in provisioned databases...');

    for (const db of [TEMPLATE_DB, DEDICATED_DB]) {
      const vClient = new Client({
        connectionString: getDbUrl(db),
        ssl: BASE_URL.includes('supabase') || process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
      });
      await vClient.connect();
      const countRes = await vClient.query(`SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'`);
      const roleRes = await vClient.query(`SELECT count(*) FROM tenant_roles`);
      console.log(`  ✔ Database: ${db.padEnd(20)} | Tables: ${countRes.rows[0].count.padStart(2)} | System Roles: ${roleRes.rows[0].count}`);
      await vClient.end();
    }

    await masterClient.end();
    console.log('\n========================================================================');
    console.log('✔ DEDICATED TENANT & TEMPLATE DATABASES READY FOR SEEDING / OPERATIONS!');
    console.log('========================================================================\n');
    process.exit(0);
  } catch (err) {
    console.error('\n✖ FAILED TO SETUP DEDICATED DATABASE:', err.message);
    if (masterClient) await masterClient.end();
    process.exit(1);
  }
}

if (require.main === module) {
  setupDedicatedDatabase();
}

module.exports = { setupDedicatedDatabase };
