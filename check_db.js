const { Client } = require('pg');

const connStr = process.env.DATABASE_URL || 'postgresql://postgres.rpobqsvvmvktjxiimzfo:Yoho%40HRMS2026@aws-0-ap-south-1.pooler.supabase.com:5432/postgres';

async function check() {
  const client = new Client({ connectionString: connStr, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const res = await client.query("SELECT id, email, domain, status, is_active FROM users WHERE email = 'superadmin@hrms.com'");
  console.log('Superadmin in Supabase:');
  console.log(res.rows);

  await client.end();
}

check().catch(console.error);
