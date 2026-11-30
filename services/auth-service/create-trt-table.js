const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  console.log('Connected to DB');

  await client.query(`
    CREATE TABLE IF NOT EXISTS tenant_refresh_tokens (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID,
      "tokenHash" VARCHAR(255) NOT NULL,
      scope VARCHAR(50) DEFAULT 'TENANT',
      "expiresAt" TIMESTAMPTZ NOT NULL,
      revoked BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('tenant_refresh_tokens table created successfully');

  await client.end();
}

run().catch(console.error);
