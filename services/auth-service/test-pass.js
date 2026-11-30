const { Client } = require('pg');
const argon2 = require('argon2');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const res = await client.query("SELECT email, password FROM tenant_users WHERE email = 'admin@testorg6740.com'");
  console.log('User in DB:', res.rows[0]);

  if (res.rows[0]) {
    const isMatch = await argon2.verify(res.rows[0].password, 'Password@123');
    console.log('argon2.verify("Password@123"):', isMatch);
  }

  await client.end();
}

run().catch(console.error);
