const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const res = await client.query(`
    SELECT id, email, phone, employee_id, first_name, last_name, tenant_id, role_id, is_active 
    FROM tenant_users
  `);
  console.log('--- ALL VALID LOGIN EMAILS IN DB ---');
  res.rows.forEach((r, idx) => {
    console.log(`${idx+1}. Email: "${r.email}", Phone: "${r.phone}", EmployeeId: "${r.employee_id}", TenantId: "${r.tenant_id}", RoleId: "${r.role_id}", Active: ${r.is_active}`);
  });
  await client.end();
}

run().catch(console.error);
