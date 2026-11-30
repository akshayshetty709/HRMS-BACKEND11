const { Client } = require('pg');
const argon2 = require('argon2');

async function run() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  const tRes = await client.query("SELECT * FROM tenants WHERE domain IN ('onessoft', 'onesoft') OR tenant_code = 'HRMS-01'");
  const tenant = tRes.rows[0];

  if (tenant) {
    const roleRes = await client.query("SELECT id FROM tenant_roles WHERE code = 'TENANT_OWNER' LIMIT 1");
    const roleId = roleRes.rows[0]?.id;
    const hash = await argon2.hash('Password@123', { type: argon2.argon2id });

    const uCheck = await client.query("SELECT id FROM tenant_users WHERE email = 'info@onesoft.com'");
    if (uCheck.rows.length === 0) {
      await client.query(`
        INSERT INTO tenant_users (
          id, user_id, email, password, phone, first_name, last_name, employee_id, tenant_id, role_id, department, designation, is_active
        ) VALUES (
          gen_random_uuid(), gen_random_uuid(), 'info@onesoft.com', $1, '9876543210', 'OneSoft', 'Admin', 'EMP-001', $2, $3, 'Administration', 'Tenant Owner', true
        )
      `, [hash, tenant.id, roleId]);
      console.log('Created user info@onesoft.com for OneSoft');
    } else {
      await client.query(`
        UPDATE tenant_users SET password = $1, is_active = true, tenant_id = $2, role_id = $3 WHERE email = 'info@onesoft.com'
      `, [hash, tenant.id, roleId]);
      console.log('Updated user info@onesoft.com for OneSoft');
    }
  }

  await client.end();
}

run().catch(console.error);
