import { DataSource } from "typeorm";
import * as dotenv from "dotenv";
import * as path from "path";

import { PlatformRole } from "../modules/platform/entities/roles&permission/role.entity";
import { PlatformPermission } from "../modules/platform/entities/roles&permission/platform-permission.entity";
import { PlatformRolePermission } from "../modules/platform/entities/roles&permission/platform-role-permission.entity";
import { PlatformUserRole } from "../modules/platform/entities/roles&permission/user.role.entity";
import { User } from "../modules/platform/entities/users/user.entity";
import { RefreshToken } from "../modules/platform/entities/token/refresh.token.entity";
import { EmployeeSnapShot } from "../modules/platform/employee-snapshot/employee.snapshot.entity";
import { Features } from "../modules/platform/entities/subscriptions/features.entity";
import { Plans } from "../modules/platform/entities/subscriptions/plans.entity";
import { PlanVersions } from "../modules/platform/entities/subscriptions/plan_versions.entity";
import { PlanFeatures } from "../modules/platform/entities/subscriptions/plan_features.entity";
import { TenantSubscriptions } from "../modules/platform/entities/subscriptions/tenant_subscription.entity";
import { SubscriptionUsage } from "../modules/platform/entities/subscriptions/subscription_usage.entity";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const isSsl =
  process.env.PG_SSL === "true" ||
  Boolean(process.env.PG_HOST?.includes("supabase")) ||
  !process.env.PG_HOST ||
  process.env.PG_HOST === "db.rpobqsvvmvktjxiimzfo.supabase.co";

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.PG_HOST || "db.rpobqsvvmvktjxiimzfo.supabase.co",
  port: Number(process.env.PG_PORT) || 5432,
  username: process.env.PG_USER || "postgres",
  password: process.env.PG_PASS,
  database: process.env.PG_DB || "postgres",
  ssl: isSsl ? { rejectUnauthorized: false } : false,
  extra: isSsl ? { ssl: { rejectUnauthorized: false } } : {},
  entities: [
    PlatformRole,
    PlatformPermission,
    PlatformRolePermission,
    PlatformUserRole,
    User,
    RefreshToken,
    EmployeeSnapShot,
    Features,
    Plans,
    PlanVersions,
    PlanFeatures,
    TenantSubscriptions,
    SubscriptionUsage,
  ],
  migrations: [path.resolve(__dirname, "./migrations/*{.ts,.js}")],
  synchronize: false,
  logging: process.env.NODE_ENV === "development",
});
