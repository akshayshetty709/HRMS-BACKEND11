const path = require('path');
const { Client } = require(path.join(process.cwd(), 'node_modules/pg'));

async function checkAttendanceCols() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'hrms_pg',
    password: 'hrms_pg',
    database: 'tenant_csktech_00002',
  });

  try {
    await client.connect();
    const res = await client.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_name='attendance';"
    );
    console.log('attendance columns:', res.rows.map(r => r.column_name));
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.end();
  }
}

checkAttendanceCols();
