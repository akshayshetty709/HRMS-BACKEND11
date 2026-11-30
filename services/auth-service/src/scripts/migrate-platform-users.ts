import { Client } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config();

const PG_HOST = process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com';
const PG_PORT = Number(process.env.PG_PORT) || 5432;
const PG_USER = process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo';
const PG_PASS = process.env.PG_PASS || '';
const PG_SSL = (process.env.PG_SSL === 'true' || Boolean(PG_HOST.includes('supabase'))) ? { rejectUnauthorized: false } : false;

export async function migratePlatformUsers() {
  const controlClient = new Client({
    host: PG_HOST,
    port: PG_PORT,
    user: PG_USER,
    password: PG_PASS,
    database: 'postgres',
    ssl: PG_SSL,
  });
  await controlClient.connect();

  console.log('Connected to Platform DB (postgres)...');

  // Ensure table and indexes exist
  await controlClient.query(`
    CREATE TABLE IF NOT EXISTS platform_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id VARCHAR(64) NOT NULL,
      tenant_user_id UUID NOT NULL,
      email VARCHAR(255) NOT NULL,
      normalized_email VARCHAR(255) NOT NULL,
      username VARCHAR(255),
      user_type VARCHAR(50) DEFAULT 'EMPLOYEE',
      status VARCHAR(50) DEFAULT 'ACTIVE',
      is_active BOOLEAN DEFAULT TRUE,
      email_verified BOOLEAN DEFAULT FALSE,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT uq_platform_users_tenant_normalized_email UNIQUE (tenant_id, normalized_email)
    );
    CREATE INDEX IF NOT EXISTS idx_platform_users_normalized_email ON platform_users(normalized_email);
    CREATE INDEX IF NOT EXISTS idx_platform_users_tenant_id ON platform_users(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_platform_users_status ON platform_users(status);
    CREATE INDEX IF NOT EXISTS idx_platform_users_is_active ON platform_users(is_active);
    CREATE INDEX IF NOT EXISTS idx_platform_users_tenant_user_id ON platform_users(tenant_user_id);
  `);

  const tenantsRes = await controlClient.query(`
    SELECT id, tenant_code, tenant_name, company_name, domain, database_name, COALESCE(db_strategy, 'SHARED') AS database_mode, is_active 
    FROM tenants 
    ORDER BY created_at ASC
  `);
  const tenants = tenantsRes.rows;
  console.log(`Discovered ${tenants.length} tenants in Platform DB`);

  let totalScanned = 0;
  let totalInserted = 0;
  let totalUpdated = 0;
  const userTenantMap = new Map<string, string[]>();

  for (const t of tenants) {
    const dbName = t.database_name || 'postgres';
    const isShared = (t.database_mode === 'SHARED');
    let tenantClient: Client;
    let shouldClose = false;

    if (isShared) {
      tenantClient = controlClient;
    } else {
      tenantClient = new Client({
        host: PG_HOST,
        port: PG_PORT,
        user: PG_USER,
        password: PG_PASS,
        database: dbName,
        ssl: PG_SSL,
      });
      try {
        await tenantClient.connect();
        shouldClose = true;
      } catch (err: any) {
        console.error(`Failed to connect to dedicated DB ${dbName}: ${err.message}`);
        continue;
      }
    }

    let users: any[] = [];
    try {
      if (isShared) {
        const res = await tenantClient.query(`
          SELECT id, user_id, email, first_name, last_name, designation, department, is_active, is_deleted, created_at
          FROM tenant_users
          WHERE tenant_id = $1 OR tenant_id = $2
        `, [t.id, t.tenant_code]);
        users = res.rows;
      } else {
        const res = await tenantClient.query(`
          SELECT id, user_id, email, first_name, last_name, designation, department, is_active, is_deleted, created_at
          FROM tenant_users
        `);
        users = res.rows;
      }
    } catch (err: any) {
      console.error(`Error querying tenant_users in DB ${dbName}: ${err.message}`);
      if (shouldClose) await tenantClient.end();
      continue;
    }

    if (shouldClose) {
      await tenantClient.end();
    }

    for (const u of users) {
      totalScanned++;
      const normalizedEmail = (u.email || '').trim().toLowerCase();
      if (!normalizedEmail) continue;

      const userType = (u.designation === 'Tenant Owner' || u.designation === 'Admin' || u.designation === 'HR Manager') ? 'TENANT_ADMIN' : 'EMPLOYEE';
      const isActive = Boolean(u.is_active && !u.is_deleted);
      const status = isActive ? 'ACTIVE' : 'INACTIVE';
      const username = `${u.first_name || ''} ${u.last_name || ''}`.trim() || null;

      const upsertRes = await controlClient.query(`
        INSERT INTO platform_users (
          tenant_id, tenant_user_id, email, normalized_email, username, user_type, status, is_active, email_verified, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, NOW()), NOW())
        ON CONFLICT (tenant_id, normalized_email)
        DO UPDATE SET
          tenant_user_id = EXCLUDED.tenant_user_id,
          email = EXCLUDED.email,
          username = EXCLUDED.username,
          user_type = EXCLUDED.user_type,
          status = EXCLUDED.status,
          is_active = EXCLUDED.is_active,
          updated_at = NOW()
        RETURNING id, (xmax = 0) AS inserted;
      `, [
        t.id,
        u.id,
        u.email,
        normalizedEmail,
        username,
        userType,
        status,
        isActive,
        true,
        u.created_at || new Date()
      ]);

      if (upsertRes.rows[0].inserted) {
        totalInserted++;
      } else {
        totalUpdated++;
      }

      if (!userTenantMap.has(normalizedEmail)) {
        userTenantMap.set(normalizedEmail, []);
      }
      userTenantMap.get(normalizedEmail)!.push(t.tenant_name);
    }
  }

  console.log(`Migration Complete: Scanned ${totalScanned}, Inserted ${totalInserted}, Updated ${totalUpdated}`);
  await controlClient.end();
}

if (require.main === module) {
  migratePlatformUsers().catch(console.error);
}
