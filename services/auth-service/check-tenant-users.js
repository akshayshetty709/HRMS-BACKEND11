const { Client } = require('pg');
const argon2 = require('argon2');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const res = await client.query("SELECT * FROM tenant_users WHERE email = 'info@bloomtech.com'");
  console.log('User in DB:', res.rows[0]);
  if (res.rows[0]) {
    console.log('Argon2 verify:', await argon2.verify(res.rows[0].password, 'Password@123'));
  }
  await client.end();
}

run().catch(console.error);
