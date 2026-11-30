const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  console.log('--- ALL TENANT USERS IN DB ---');
  const res = await client.query(`
    SELECT tu.id, tu.email, tu.phone, tu.first_name, tu.last_name, tu.employee_id, tu.tenant_id, tu.is_active, tu.is_deleted, t.domain as tenant_domain, r.code as role_code
    FROM tenant_users tu
    LEFT JOIN tenants t ON tu.tenant_id = t.id
    LEFT JOIN tenant_roles r ON tu.role_id = r.id
  `);
  console.table(res.rows);
  await client.end();
}

run().catch(console.error);
