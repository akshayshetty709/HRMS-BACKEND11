const { Client } = require('pg');
const Redis = require('ioredis');

async function fix() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  const updateRes = await client.query("UPDATE tenants SET database_name = 'postgres'");
  console.log('Updated tenants count:', updateRes.rowCount);

  const tRes = await client.query("SELECT id, tenant_code, company_name, domain, database_name FROM tenants");
  console.log('Tenants:', tRes.rows);

  await client.end();

  const redis = new Redis(process.env.REDIS_URL || 'redis://hrms_redis:6379');
  await redis.flushall();
  console.log('Flushed Redis cache completely');
  redis.disconnect();
}

fix().catch(console.error);
