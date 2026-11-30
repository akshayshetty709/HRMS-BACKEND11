const { Client } = require('pg');
const argon2 = require('argon2');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  console.log('Connected to DB');

  const tRes = await client.query("SELECT * FROM tenants WHERE domain = 'bloomtech'");
  const tenant = tRes.rows[0];

  if (!tenant) {
    console.log('Tenant bloomtech not found');
    await client.end();
    return;
  }

  let roleRes = await client.query("SELECT id FROM tenant_roles WHERE code = 'TENANT_OWNER' LIMIT 1");
  let roleId = roleRes.rows[0]?.id;

  const hash = await argon2.hash('Password@123', { type: argon2.argon2id });

  const userCheck = await client.query("SELECT id FROM tenant_users WHERE email = 'info@bloomtech.com'");
  if (userCheck.rows.length === 0) {
    await client.query(`
      INSERT INTO tenant_users (
        id, user_id, email, password, phone, first_name, last_name, employee_id, tenant_id, role_id, department, designation, is_active
      ) VALUES (
        gen_random_uuid(), gen_random_uuid(), 'info@bloomtech.com', $1, '8796523410', 'Bloom', 'Admin', 'EMP-001', $2, $3, 'Administration', 'Tenant Owner', true
      )
    `, [hash, tenant.id, roleId]);
    console.log('Created user info@bloomtech.com for bloomtech');
  } else {
    await client.query(`
      UPDATE tenant_users SET password = $1, is_active = true, tenant_id = $2, role_id = $3, phone = '8796523410' WHERE email = 'info@bloomtech.com'
    `, [hash, tenant.id, roleId]);
    console.log('Updated user info@bloomtech.com for bloomtech');
  }

  if (tenant.database_name !== 'postgres') {
    await client.query("UPDATE tenants SET database_name = 'postgres' WHERE domain = 'bloomtech'");
    console.log('Updated tenant database_name to postgres');
  }

  await client.end();
}

run().catch(console.error);
