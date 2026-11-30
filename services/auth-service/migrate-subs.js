const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function migrate() {
  await client.connect();
  console.log('Connected to DB');

  // Convert status and plan columns to VARCHAR so they accept any casing/enums without failing
  await client.query(`
    ALTER TABLE tenant_subscriptions ALTER COLUMN status TYPE VARCHAR(50);
    ALTER TABLE tenant_subscriptions ALTER COLUMN plan TYPE VARCHAR(50);
    ALTER TABLE tenant_subscriptions ALTER COLUMN plan DROP NOT NULL;
    ALTER TABLE tenant_subscriptions ALTER COLUMN auto_renew DROP NOT NULL;
    ALTER TABLE tenant_subscriptions ALTER COLUMN auto_renew SET DEFAULT false;
  `);

  console.log('tenant_subscriptions table successfully modernized');
  await client.end();
}

migrate().catch(console.error);
