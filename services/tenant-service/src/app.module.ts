import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantAuditLog } from './entities/tenant_audit_log.entity';
import { TenantBilling } from './entities/tenant_billing.entity';
import { TenantBranding } from './entities/tenant_branding.entity';
import { TenantDatabaseConfig } from './entities/tenant_db_config.entity';
import { TenantFeature } from './entities/tenant_feature.entity';
import { TenantPlan } from './entities/tenant_plan.entity';
import { TenantPlanLimit } from './entities/tenant_plan_limit.entity';
import { TenantSSOConfig } from './entities/tenant_sso.entity';
import { TenantSecurityConfig } from './entities/tenant_security_config.entity';
import { TenantSubscriptions } from './entities/tenant_subscriptions.entity';
import { Tenants } from './entities/tenant.entity';
import { TenantModule } from './modules/tenant.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env'
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        console.log('env', {
          port: process.env.PG_PORT
        })

        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT),
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS,
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB,
          entities: [TenantAuditLog, TenantBilling, TenantBranding, TenantDatabaseConfig, TenantFeature, TenantPlan, TenantPlanLimit, TenantSSOConfig, TenantSecurityConfig, TenantSubscriptions, Tenants],
          synchronize: true
        }
      }
    }),
    TenantModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
