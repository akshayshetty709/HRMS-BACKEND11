import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';

declare const process: {
  env: Record<string, string | undefined>;
};

@Injectable()
export class TenantConnectionManager implements OnModuleDestroy {
  private readonly dataSources: Map<string, DataSource> = new Map();

  async getTenantDataSource(tenantId: string): Promise<DataSource> {
    if (this.dataSources.has(tenantId)) {
      const existingDs = this.dataSources.get(tenantId);
      if (existingDs && existingDs.isInitialized) {
        return existingDs;
      }
      this.dataSources.delete(tenantId);
    }

    const isSsl =
      process.env.TENANT_DB_SSL === 'true' ||
      process.env.PG_SSL === 'true' ||
      (process.env.TENANT_DB_HOST && process.env.TENANT_DB_HOST.includes('supabase')) ||
      (process.env.PG_HOST && process.env.PG_HOST.includes('supabase')) ||
      !process.env.TENANT_DB_HOST;

    const dbCredentials = {
      host: process.env.TENANT_DB_HOST || process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
      port: Number(process.env.TENANT_DB_PORT || process.env.PG_PORT) || 5432,
      username: process.env.TENANT_DB_USERNAME || process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
      password: process.env.TENANT_DB_PASSWORD || process.env.PG_PASS || 'postgres',
      database: `hrms_tenant_${tenantId}`,
    };

    const dataSource = new DataSource({
      type: 'postgres',
      host: dbCredentials.host,
      port: dbCredentials.port,
      username: dbCredentials.username,
      password: dbCredentials.password,
      database: dbCredentials.database,
      ssl: isSsl ? { rejectUnauthorized: false } : false,
      entities: [__dirname + '/../../**/*.entity{.ts,.js}'],
      synchronize: false,
      migrationsRun: false,
      poolSize: 10,
      extra: {
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 30000,
        ...(isSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      },
    });

    await dataSource.initialize();
    this.dataSources.set(tenantId, dataSource);
    return dataSource;
  }

  async onModuleDestroy() {
    for (const dataSource of this.dataSources.values()) {
      if (dataSource.isInitialized) {
        await dataSource.destroy();
      }
    }
  }
}
