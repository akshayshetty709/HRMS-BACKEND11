const { DataSource } = require('typeorm');

async function test() {
  console.log('Testing TypeORM DataSource connection to postgres...');

  const ds = new DataSource({
    type: 'postgres',
    host: 'aws-0-ap-south-1.pooler.supabase.com',
    port: 5432,
    username: 'postgres.rpobqsvvmvktjxiimzfo',
    password: process.env.PG_PASS || 'Yoho@HRMS2026',
    ssl: { rejectUnauthorized: false },
    database: 'postgres',
    entities: [],
    synchronize: false,
  });

  try {
    await ds.initialize();
    console.log('[+] DataSource initialized successfully!');
    const res = await ds.query('SELECT 1 AS test');
    console.log('[+] Query result:', res);
    await ds.destroy();
  } catch (err) {
    console.error('[-] DataSource initialization failed:', err);
  }
}

test();
