const { Client } = require('pg');

async function test(user, password) {
  const client = new Client({
    host: '18.232.100.89',
    port: 5432,
    user,
    password,
    database: 'postgres',
    ssl: false,
    connectionTimeoutMillis: 4000,
  });
  try {
    await client.connect();
    console.log(`CONNECTED: user=${user}`);
    await client.end();
  } catch (err) {
    console.log(`FAIL user=${user} pass=${password}: ${err.message}`);
  }
}

async function run() {
  await test('postgres', 'postgres');
  await test('postgres', 'hrms_pg');
  await test('postgres.rpobqsvvmvktjxiimzfo', 'Yoho@HRMS2026');
  await test('postgres.rpobqsvvmvktjxiimzfo', 'hrms_pg');
}

run();
