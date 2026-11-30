import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PlatformUserRole } from "./modules/platform/entities/roles&permission/user.role.entity";
import { RefreshToken } from "./modules/platform/entities/token/refresh.token.entity";
import { User } from "./modules/platform/entities/users/user.entity";
import { EmployeeSnapShot } from "./modules/platform/employee-snapshot/employee.snapshot.entity";
import { Plans } from "./modules/platform/entities/subscriptions/plans.entity";
import { PlanFeatures } from "./modules/platform/entities/subscriptions/plan_features.entity";
import { PlanVersions } from "./modules/platform/entities/subscriptions/plan_versions.entity";
import { Features } from "./modules/platform/entities/subscriptions/features.entity";
import { TenantSubscriptions } from "./modules/platform/entities/subscriptions/tenant_subscription.entity";
import { SubscriptionUsage } from "./modules/platform/entities/subscriptions/subscription_usage.entity";
import { PlatformRole } from "./modules/platform/entities/roles&permission/role.entity";
import { PlatformPermission } from "./modules/platform/entities/roles&permission/platform-permission.entity";
import { PlatformRolePermission } from "./modules/platform/entities/roles&permission/platform-role-permission.entity";
import { PlatformModule } from "./modules/platform/entities/modules/platform-module.entity";
import { PlatformUser } from "./modules/platform/entities/users/platform-user.entity";
import { CommonModule } from "./common/common.module";
import { AuthModule } from "./modules/auth.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: "postgres",
        host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com' || 'aws-0-ap-south-1.pooler.supabase.com',
        port: Number(process.env.PG_PORT) || 5432,
        username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo' || 'postgres',
        password: process.env.PG_PASS || "hrms_pg",
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
        database: process.env.PG_DB || "hrms_auth_db",
        entities: [
          PlatformUserRole,
          RefreshToken,
          User,
          EmployeeSnapShot,
          Plans,
          PlanFeatures,
          PlanVersions,
          Features,
          TenantSubscriptions,
          SubscriptionUsage,
          PlatformRole,
          PlatformPermission,
          PlatformRolePermission,
          PlatformModule,
          PlatformUser,
        ],
        synchronize: false,
        extra: {
          max: 20,
          min: 2,
          idleTimeoutMillis: 30000,
        },
      }),
    }),
    CommonModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
