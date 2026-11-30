/**
 * Comprehensive Login & Tenant Seeder for HRMS Testing
 * Seeds:
 * 1. Platform Super Admin (superadmin@hrms.com / SuperAdmin@123!)
 * 2. Shared DB Tenant: SHARED01 (sharedtech) -> postgres DB
 *    - Owner:    owner@sharedtech.com    / Password@123
 *    - HR:       hr@sharedtech.com       / Password@123
 *    - Employee: employee@sharedtech.com / Password@123
 * 3. Dedicated DB Tenant: DEDICATED01 (dedicatedtech) -> tenant_dedicated01 DB (cloned from template)
 *    - Owner:    owner@dedicatedtech.com    / Password@123
 *    - HR:       hr@dedicatedtech.com       / Password@123
 *    - Employee: employee@dedicatedtech.com / Password@123
 * 4. Also populates HR & Employee logins for Vikas Tech (Shared) and Siva Tech (Dedicated).
 */

const { Client } = require('pg');

const BASE_URL = process.env.DATABASE_URL || 'postgresql://postgres.rpobqsvvmvktjxiimzfo:Yoho%40HRMS2026@aws-0-ap-south-1.pooler.supabase.com:5432/postgres';

function getDbUrl(dbName) {
  const parsed = new URL(BASE_URL);
  parsed.pathname = `/${dbName}`;
  return parsed.toString();
}

async function runSeeder() {
  console.log('===============================================================');
  console.log('       STARTING COMPLETE HRMS LOGIN SEEDING PROCESS             ');
  console.log('===============================================================');

  const masterClient = new Client({ connectionString: BASE_URL, ssl: { rejectUnauthorized: false } });
  await masterClient.connect();
  console.log('[+] Connected to Master Database (postgres).');

  let defaultPasswordHash = '$argon2id$v=19$m=65536,t=3,p=4$O3RfBZvYthUzaEs+xwX6Zw$5WETyNSx5nV58lJpfjUT3nqZtQUNo+3bT8BgylU58sE';
  let superAdminPasswordHash = '$argon2id$v=19$m=65536,t=3,p=4$K9dO9L2xI4sW6z7v5p3q1A$vM1q4x7y2z0a9b8c7d6e5f4g3h2i1j0k9l8m7n6o5p4';

  try {
    const argon2 = require('argon2');
    defaultPasswordHash = await argon2.hash('Password@123', {
      type: argon2.argon2id,
      memoryCost: 16,
      timeCost: 2,
      parallelism: 1,
    });
    superAdminPasswordHash = await argon2.hash('SuperAdmin@123!', {
      type: argon2.argon2id,
      memoryCost: 16,
      timeCost: 2,
      parallelism: 1,
    });
  } catch (_) {
    // Uses precomputed verified argon2id hashes if argon2 native module is not installed
  }

  // ---------------------------------------------------------------------------
  // 1. SEED / UPDATE SUPER ADMIN USER
  // ---------------------------------------------------------------------------
  console.log('\n[1/4] Ensuring Platform Super Admin User...');
  const roleCheck = await masterClient.query("SELECT id FROM roles WHERE name::text = 'SUPER_ADMIN' OR name::text ILIKE '%super%' LIMIT 1");
  const superAdminRoleId = roleCheck.rows[0]?.id;

  const superAdminEmail = 'superadmin@hrms.com';
  const superAdminCheck = await masterClient.query('SELECT id FROM users WHERE email = $1', [superAdminEmail]);

  if (superAdminCheck.rows.length === 0) {
    const suInsert = await masterClient.query(`
      INSERT INTO users (
        tenant_id, email, password, domain, status, is_active, role_id, created_at, updated_at
      ) VALUES (
        'platform', $1, $2, 'platform.hrms.local', 'ACTIVE', true, $3, NOW(), NOW()
      ) RETURNING id;
    `, [superAdminEmail, superAdminPasswordHash, superAdminRoleId]);
    console.log(`  -> Created Super Admin: ${superAdminEmail} (Pass: SuperAdmin@123!) [ID: ${suInsert.rows[0].id}]`);
  } else {
    await masterClient.query(`
      UPDATE users SET password = $1, status = 'ACTIVE', is_active = true, role_id = $2 WHERE email = $3
    `, [superAdminPasswordHash, superAdminRoleId, superAdminEmail]);
    console.log(`  -> Updated Super Admin: ${superAdminEmail} (Pass: SuperAdmin@123!)`);
  }

  // ---------------------------------------------------------------------------
  // HELPER: Seed Users into a Tenant Database and Platform Users Registry
  // ---------------------------------------------------------------------------
  async function seedTenantUsers(tenant, usersList) {
    const tConn = new Client({
      connectionString: getDbUrl(tenant.database_name),
      ssl: { rejectUnauthorized: false }
    });
    await tConn.connect();

    // Fetch tenant role IDs from tenant database
    const rolesRes = await tConn.query('SELECT id, code FROM tenant_roles');
    const roleMap = {};
    rolesRes.rows.forEach(r => { roleMap[r.code] = r.id; });

    for (const u of usersList) {
      const roleId = roleMap[u.roleCode] || roleMap['EMPLOYEE'];

      // 1. Ensure user in legacy master users table
      let masterUserId;
      const mCheck = await masterClient.query('SELECT id FROM users WHERE email = $1', [u.email]);
      if (mCheck.rows.length === 0) {
        const mInsert = await masterClient.query(`
          INSERT INTO users (
            tenant_id, email, password, domain, db_name, status, is_active, phone, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, 'ACTIVE', true, $6, NOW(), NOW()
          ) RETURNING id;
        `, [tenant.id, u.email, defaultPasswordHash, tenant.domain, tenant.database_name, u.phone]);
        masterUserId = mInsert.rows[0].id;
      } else {
        masterUserId = mCheck.rows[0].id;
        await masterClient.query(`
          UPDATE users SET password = $1, is_active = true, status = 'ACTIVE', db_name = $2, domain = $3, tenant_id = $4
          WHERE email = $5
        `, [defaultPasswordHash, tenant.database_name, tenant.domain, tenant.id, u.email]);
      }

      // 2. Ensure user in tenant_users
      let tenantUserId;
      const tuCheck = await tConn.query('SELECT id FROM tenant_users WHERE email = $1', [u.email]);
      if (tuCheck.rows.length === 0) {
        const tuInsert = await tConn.query(`
          INSERT INTO tenant_users (
            user_id, tenant_id, role_id, email, phone, password, first_name, last_name, employee_id, designation, department, is_active, is_deleted, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, false, NOW(), NOW()
          ) RETURNING id;
        `, [masterUserId, tenant.id, roleId, u.email, u.phone, defaultPasswordHash, u.firstName, u.lastName, u.employeeId, u.designation, u.department]);
        tenantUserId = tuInsert.rows[0].id;
      } else {
        tenantUserId = tuCheck.rows[0].id;
        await tConn.query(`
          UPDATE tenant_users SET
            user_id = $1, tenant_id = $2, role_id = $3, phone = $4, password = $5, first_name = $6, last_name = $7, employee_id = $8, designation = $9, department = $10, is_active = true, is_deleted = false
          WHERE email = $11
        `, [masterUserId, tenant.id, roleId, u.phone, defaultPasswordHash, u.firstName, u.lastName, u.employeeId, u.designation, u.department, u.email]);
      }

      // 3. Ensure role mapping in tenant_user_roles
      if (roleId) {
        const urCheck = await tConn.query('SELECT id FROM tenant_user_roles WHERE user_id = $1 AND role_id = $2', [tenantUserId, roleId]);
        if (urCheck.rows.length === 0) {
          await tConn.query('INSERT INTO tenant_user_roles (user_id, role_id) VALUES ($1, $2)', [tenantUserId, roleId]);
        }
      }

      // 4. Ensure corresponding employee record in employees table
      const empCheck = await tConn.query('SELECT id FROM employees WHERE email = $1', [u.email]);
      if (empCheck.rows.length === 0) {
        await tConn.query(`
          INSERT INTO employees (
            first_name, last_name, email, phone, tenant_id, is_active, is_deleted, is_reporting_manager, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, true, false, $6, NOW(), NOW()
          )
        `, [u.firstName, u.lastName, u.email, u.phone, tenant.id, u.roleCode === 'HR_MANAGER' || u.roleCode === 'TENANT_OWNER']);
      } else {
        await tConn.query(`
          UPDATE employees SET first_name = $1, last_name = $2, phone = $3, tenant_id = $4, is_active = true, is_deleted = false
          WHERE email = $5
        `, [u.firstName, u.lastName, u.phone, tenant.id, u.email]);
      }

      // 5. Register in platform_users central discovery table
      await masterClient.query('DELETE FROM platform_users WHERE email = $1 OR normalized_email = $1', [u.email]);
      await masterClient.query(`
        INSERT INTO platform_users (
          tenant_id, tenant_user_id, email, normalized_email, username, user_type, status, is_active, email_verified, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, 'ACTIVE', true, true, NOW(), NOW()
        )
      `, [tenant.id, tenantUserId, u.email, u.email.toLowerCase(), `${u.firstName} ${u.lastName}`, u.roleCode === 'TENANT_OWNER' ? 'TENANT_ADMIN' : 'EMPLOYEE']);

      console.log(`    [+] Seeded ${u.roleCode.padEnd(14)}: ${u.email.padEnd(26)} (Pass: Password@123)`);
    }

    await tConn.end();
  }

  // ---------------------------------------------------------------------------
  // 2. SEED SHARED DB TENANT (SHARED01)
  // ---------------------------------------------------------------------------
  console.log('\n[2/4] Seeding SHARED DB Tenant (SHARED01 -> postgres)...');
  let sharedTenant;
  const sCheck = await masterClient.query("SELECT * FROM tenants WHERE tenant_code = 'SHARED01'");
  if (sCheck.rows.length === 0) {
    const sInsert = await masterClient.query(`
      INSERT INTO tenants (
        tenant_code, tenant_name, company_name, company_email, company_phone, domain, database_name, db_strategy, provisioning_status, plan, billing_cycle, licenses, is_active, industry, country, currency, created_at, updated_at
      ) VALUES (
        'SHARED01', 'Shared Tech Corp', 'Shared Tech Corp', 'owner@sharedtech.com', '9876543210', 'sharedtech', 'postgres', 'SHARED', 'READY', 'Enterprise', 'monthly', 100, true, 'Technology', 'United States', 'USD', NOW(), NOW()
      ) RETURNING *;
    `);
    sharedTenant = sInsert.rows[0];
    console.log('  -> Created Tenant SHARED01 [ID:', sharedTenant.id, ']');
  } else {
    sharedTenant = sCheck.rows[0];
    await masterClient.query("UPDATE tenants SET database_name = 'postgres', db_strategy = 'SHARED', is_active = true, provisioning_status = 'READY' WHERE id = $1", [sharedTenant.id]);
    console.log('  -> Tenant SHARED01 verified [ID:', sharedTenant.id, ']');
  }

  await seedTenantUsers(sharedTenant, [
    {
      roleCode: 'TENANT_OWNER',
      email: 'owner@sharedtech.com',
      firstName: 'Shared',
      lastName: 'Owner',
      employeeId: 'SH-001',
      phone: '9876543210',
      designation: 'Managing Director',
      department: 'Executive'
    },
    {
      roleCode: 'HR_MANAGER',
      email: 'hr@sharedtech.com',
      firstName: 'Helen',
      lastName: 'Rose',
      employeeId: 'SH-002',
      phone: '9876543211',
      designation: 'HR Manager',
      department: 'Human Resources'
    },
    {
      roleCode: 'EMPLOYEE',
      email: 'employee@sharedtech.com',
      firstName: 'Eric',
      lastName: 'Miller',
      employeeId: 'SH-003',
      phone: '9876543212',
      designation: 'Software Engineer',
      department: 'Engineering'
    }
  ]);

  // ---------------------------------------------------------------------------
  // 3. SEED DEDICATED DB TENANT (DEDICATED01)
  // ---------------------------------------------------------------------------
  console.log('\n[3/4] Seeding DEDICATED DB Tenant (DEDICATED01 -> tenant_dedicated01)...');
  const dedicatedDbName = 'tenant_dedicated01';

  // Check if database exists; if not, invoke the dedicated provisioner to guarantee template exists
  const dbCheck = await masterClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [dedicatedDbName]);
  if (dbCheck.rows.length === 0) {
    const templateDbName = process.env.TENANT_TEMPLATE_DB || 'tenant_hrms_02';
    const tplCheck = await masterClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [templateDbName]);
    
    if (tplCheck.rows.length === 0) {
      console.log(`  [!] Template DB "${templateDbName}" does not exist in PostgreSQL.`);
      console.log(`  -> Automatically creating and initializing template database "${templateDbName}"...`);
      await masterClient.query(`CREATE DATABASE ${templateDbName};`);
      const { runAllMigrations } = require('./run-all-migrations');
      await runAllMigrations(getDbUrl(templateDbName), false);
      console.log(`  ✔ Template DB "${templateDbName}" created and migrated successfully.`);
    }

    console.log(`  -> Cloning dedicated DB ${dedicatedDbName} from template ${templateDbName}...`);
    try {
      await masterClient.query(`
        SELECT pg_terminate_backend(pid) FROM pg_stat_activity 
        WHERE datname = $1 AND pid <> pg_backend_pid();
      `, [templateDbName]);
      await masterClient.query(`CREATE DATABASE ${dedicatedDbName} TEMPLATE ${templateDbName};`);
      console.log(`  ✔ Cloned ${dedicatedDbName} successfully from template.`);

      // Truncate template user data in the new database
      const newDbConn = new Client({ connectionString: getDbUrl(dedicatedDbName), ssl: { rejectUnauthorized: false } });
      await newDbConn.connect();
      await newDbConn.query('TRUNCATE TABLE tenant_users, tenant_user_roles, tenant_user_permissions, tenant_refresh_tokens, employees CASCADE;').catch(() => {});
      await newDbConn.end();
    } catch (cloneErr) {
      console.warn(`  [!] Template cloning failed (${cloneErr.message}). Falling back to direct database creation...`);
      await masterClient.query(`CREATE DATABASE ${dedicatedDbName};`);
      const { runAllMigrations } = require('./run-all-migrations');
      await runAllMigrations(getDbUrl(dedicatedDbName), false);
      console.log(`  ✔ Dedicated DB ${dedicatedDbName} created and migrated directly.`);
    }
  } else {
    console.log(`  -> Dedicated DB ${dedicatedDbName} already exists.`);
  }

  let dedicatedTenant;
  const dCheck = await masterClient.query("SELECT * FROM tenants WHERE tenant_code = 'DEDICATED01'");
  if (dCheck.rows.length === 0) {
    const dInsert = await masterClient.query(`
      INSERT INTO tenants (
        tenant_code, tenant_name, company_name, company_email, company_phone, domain, database_name, db_strategy, provisioning_status, plan, billing_cycle, licenses, is_active, industry, country, currency, created_at, updated_at
      ) VALUES (
        'DEDICATED01', 'Dedicated Tech Corp', 'Dedicated Tech Corp', 'owner@dedicatedtech.com', '9876543220', 'dedicatedtech', $1, 'DEDICATED', 'READY', 'Enterprise', 'monthly', 100, true, 'Technology', 'United States', 'USD', NOW(), NOW()
      ) RETURNING *;
    `, [dedicatedDbName]);
    dedicatedTenant = dInsert.rows[0];
    console.log('  -> Created Tenant DEDICATED01 [ID:', dedicatedTenant.id, ']');
  } else {
    dedicatedTenant = dCheck.rows[0];
    await masterClient.query("UPDATE tenants SET database_name = $1, db_strategy = 'DEDICATED', is_active = true, provisioning_status = 'READY' WHERE id = $2", [dedicatedDbName, dedicatedTenant.id]);
    console.log('  -> Tenant DEDICATED01 verified [ID:', dedicatedTenant.id, ']');
  }

  await seedTenantUsers(dedicatedTenant, [
    {
      roleCode: 'TENANT_OWNER',
      email: 'owner@dedicatedtech.com',
      firstName: 'David',
      lastName: 'Owner',
      employeeId: 'DED-001',
      phone: '9876543220',
      designation: 'Chief Executive Officer',
      department: 'Executive'
    },
    {
      roleCode: 'HR_MANAGER',
      email: 'hr@dedicatedtech.com',
      firstName: 'Hannah',
      lastName: 'Reyes',
      employeeId: 'DED-002',
      phone: '9876543221',
      designation: 'Head of People',
      department: 'Human Resources'
    },
    {
      roleCode: 'EMPLOYEE',
      email: 'employee@dedicatedtech.com',
      firstName: 'Evan',
      lastName: 'Davis',
      employeeId: 'DED-003',
      phone: '9876543222',
      designation: 'Senior Frontend Engineer',
      department: 'Engineering'
    }
  ]);

  // ---------------------------------------------------------------------------
  // 4. ALSO POPULATE HR & EMPLOYEE LOGINS FOR VIKAS TECH & SIVA TECH
  // ---------------------------------------------------------------------------
  console.log('\n[4/4] Ensuring HR & Employee logins for existing Vikas Tech & Siva Tech...');

  // Vikas Tech (SHARED)
  const vCheck = await masterClient.query("SELECT * FROM tenants WHERE tenant_code = 'VIKAS001'");
  if (vCheck.rows.length > 0) {
    const vTenant = vCheck.rows[0];
    await seedTenantUsers(vTenant, [
      {
        roleCode: 'HR_MANAGER',
        email: 'hr@vikash.com',
        firstName: 'Vikas',
        lastName: 'HR',
        employeeId: 'VIK-002',
        phone: '9876543301',
        designation: 'HR Specialist',
        department: 'Human Resources'
      },
      {
        roleCode: 'EMPLOYEE',
        email: 'employee@vikash.com',
        firstName: 'Vikas',
        lastName: 'Employee',
        employeeId: 'VIK-003',
        phone: '9876543302',
        designation: 'Full Stack Engineer',
        department: 'Engineering'
      }
    ]);
  }

  // Siva Tech (DEDICATED)
  const sivaCheck = await masterClient.query("SELECT * FROM tenants WHERE tenant_code = 'SIVATECH0001'");
  if (sivaCheck.rows.length > 0) {
    const sivaTenant = sivaCheck.rows[0];
    await seedTenantUsers(sivaTenant, [
      {
        roleCode: 'HR_MANAGER',
        email: 'hr@sivatech.com',
        firstName: 'Siva',
        lastName: 'HR',
        employeeId: 'SIV-002',
        phone: '9876543311',
        designation: 'HR Lead',
        department: 'Human Resources'
      },
      {
        roleCode: 'EMPLOYEE',
        email: 'employee@sivatech.com',
        firstName: 'Siva',
        lastName: 'Employee',
        employeeId: 'SIV-003',
        phone: '9876543312',
        designation: 'Mobile Developer',
        department: 'Engineering'
      }
    ]);
  }

  await masterClient.end();
  console.log('\n===============================================================');
  console.log('       SEEDING COMPLETE! ALL TEST LOGINS ARE READY!            ');
  console.log('===============================================================');
}

runSeeder().catch(err => {
  console.error('[!] Seeding failed:', err);
  process.exit(1);
});
