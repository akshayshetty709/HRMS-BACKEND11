const { Client } = require('pg');

async function fix() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  await client.query("ALTER TABLE tenant_subscriptions ADD COLUMN IF NOT EXISTS plan VARCHAR(50) DEFAULT 'ENTERPRISE'");
  await client.query("UPDATE tenant_subscriptions SET plan = 'ENTERPRISE' WHERE plan IS NULL");
  console.log('Successfully added and populated plan column in tenant_subscriptions');

  await client.end();
}

fix().catch(console.error);
