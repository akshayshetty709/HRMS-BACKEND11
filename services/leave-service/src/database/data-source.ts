import { DataSource } from "typeorm";
import * as dotenv from "dotenv";
import * as path from "path";

import { LeaveTypes } from "../entities/leave_types.entity";
import { LeaveRequests } from "../entities/leave_requests.entity";
import { LeaveBalance } from "../entities/leave_balance.entity";
import { PublicHolidays } from "../entities/public_holidays.entity";
import { RestrictedLeavePeriods } from "../entities/restricted_leave_periods.entity";
import { LeaveApprovalRules } from "../entities/leave_approval_rules.entity";
import { LeaveApprovals } from "../entities/leave_approvals.entity";
import { LeaveAuditLogs } from "../entities/leave_audit_logs.entity";
import { LeavePolicy } from "../entities/leave_policies.entity";
import { LeaveTransaction } from "../entities/leave_transactions.entity";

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
    LeaveTypes,
    LeaveRequests,
    LeaveBalance,
    PublicHolidays,
    RestrictedLeavePeriods,
    LeaveApprovalRules,
    LeaveApprovals,
    LeaveAuditLogs,
    LeavePolicy,
    LeaveTransaction,
  ],
  migrations: [path.resolve(__dirname, "./migrations/*{.ts,.js}")],
  synchronize: false,
  logging: process.env.NODE_ENV === "development",
});

export const getTenantDataSource = (dbName: string) => {
  return new DataSource({
    type: "postgres",
    host: process.env.PG_HOST || "db.rpobqsvvmvktjxiimzfo.supabase.co",
    port: Number(process.env.PG_PORT) || 5432,
    username: process.env.PG_USER || "postgres",
    password: process.env.PG_PASS,
    database: dbName,
    ssl: isSsl ? { rejectUnauthorized: false } : false,
    extra: isSsl ? { ssl: { rejectUnauthorized: false } } : {},
    entities: [
      LeaveTypes,
      LeaveRequests,
      LeaveBalance,
      PublicHolidays,
      RestrictedLeavePeriods,
      LeaveApprovalRules,
      LeaveApprovals,
      LeaveAuditLogs,
      LeavePolicy,
      LeaveTransaction,
    ],
    migrations: [path.resolve(__dirname, "./migrations/*{.ts,.js}")],
    synchronize: false,
    logging: process.env.NODE_ENV === "development",
  });
};
