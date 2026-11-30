const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const res = await client.query("SELECT email, password FROM tenant_users WHERE email LIKE '%admin@testorg%'");
  console.log('Tenant Users in DB:', res.rows);
  await client.end();
}

run().catch(console.error);
