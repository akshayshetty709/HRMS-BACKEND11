const { Client } = require('./node_modules/pg');

async function testResolution() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'hrms_pg',
    password: 'hrms_pg',
    database: 'hrms_tenant_db',
  });

  try {
    await client.connect();
    const res = await client.query(
      `SELECT id, tenant_code, database_name, domain FROM tenants WHERE id::text = $1 OR tenant_code = $1 OR domain = $1 OR database_name = $1 LIMIT 1`,
      ['76a779d4-139f-4e1e-b52a-f30872f69d67']
    );
    console.log('Query result for 76a779d4-139f-4e1e-b52a-f30872f69d67:', res.rows);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

testResolution();
