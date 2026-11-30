const { Client } = require('pg');
const argon2 = require('argon2');

async function test() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  const cleanIdentifier = 'info@bloomtech.com';
  const query = `
    SELECT u.*, r.code as role_code 
    FROM tenant_users u 
    LEFT JOIN tenant_roles r ON u.role_id = r.id 
    WHERE LOWER(u.email) = $1
  `;
  const res = await client.query(query, [cleanIdentifier]);
  console.log('Query result:', res.rows[0]);

  if (res.rows[0]) {
    const isPasswordValid = await argon2.verify(res.rows[0].password, 'Password@123');
    console.log('Password valid:', isPasswordValid);
  }

  await client.end();
}

test().catch(console.error);
