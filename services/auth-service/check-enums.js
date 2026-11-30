const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

client.connect().then(async () => {
  const enumTypes = await client.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t 
    JOIN pg_enum e ON t.oid = e.enumtypid  
    ORDER BY t.typname, e.enumsortorder;
  `);
  console.log('Enums in DB:', enumTypes.rows);

  const colTypes = await client.query(`
    SELECT column_name, data_type, udt_name
    FROM information_schema.columns
    WHERE table_name = 'tenant_subscriptions';
  `);
  console.log('Column UDTs:', colTypes.rows);

  await client.end();
}).catch(console.error);
