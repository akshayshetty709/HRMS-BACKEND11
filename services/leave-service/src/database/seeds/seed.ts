import { AppDataSource, getTenantDataSource } from "../data-source";
import {
  DEFAULT_LEAVE_TYPES,
  DEFAULT_PUBLIC_HOLIDAYS,
  DEFAULT_APPROVAL_RULES,
  DEFAULT_RESTRICTED_PERIODS,
} from "./seed-leave-data";

import { LeaveTypes } from "../../entities/leave_types.entity";
import { PublicHolidays } from "../../entities/public_holidays.entity";
import { LeaveApprovalRules } from "../../entities/leave_approval_rules.entity";
import { RestrictedLeavePeriods } from "../../entities/restricted_leave_periods.entity";
import { LeavePolicy, AccrualType } from "../../entities/leave_policies.entity";

async function runSeed() {
  const targetDb = process.env.TARGET_DB || process.env.PG_DB || "hrms_leave_db";
  const defaultTenantId = process.env.DEFAULT_TENANT_ID || "00000000-0000-0000-0000-000000000001";

  console.log(`=== Starting Leave Service Seeder for Database: [${targetDb}] ===`);
  console.log(`Tenant Context ID: ${defaultTenantId}`);

  const dataSource = targetDb === process.env.PG_DB ? AppDataSource : getTenantDataSource(targetDb);

  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      console.log(`Database connection initialized to [${targetDb}].`);
    }

    const leaveTypeRepo = dataSource.getRepository(LeaveTypes);
    const holidayRepo = dataSource.getRepository(PublicHolidays);
    const approvalRuleRepo = dataSource.getRepository(LeaveApprovalRules);
    const restrictedRepo = dataSource.getRepository(RestrictedLeavePeriods);
    const policyRepo = dataSource.getRepository(LeavePolicy);

    // 1. Seed Leave Types
    console.log("--> Seeding Leave Types...");
    const existingTypes = await leaveTypeRepo.find();
    const existingTypeCodes = new Set(existingTypes.map((t) => t.code));

    const savedTypes: LeaveTypes[] = [];
    for (const ltData of DEFAULT_LEAVE_TYPES) {
      if (!existingTypeCodes.has(ltData.code)) {
        const leaveType = leaveTypeRepo.create({
          tenant_id: defaultTenantId,
          code: ltData.code,
          name: ltData.name,
          description: ltData.description,
          is_paid: ltData.is_paid,
          payment_type: ltData.payment_type,
          allow_half_day: ltData.allow_half_day,
          allow_negative: ltData.allow_negative,
          max_per_year: ltData.max_per_year,
          total_days: ltData.total_days,
          approval_required: ltData.approval_required,
          carry_forward: ltData.carry_forward,
          max_carry_forward_days: ltData.max_carry_forward_days,
          is_encashable: ltData.is_encashable,
          max_encashable_days: ltData.max_encashable_days,
          applicable_gender: ltData.applicable_gender,
          applicable_employee_type: ltData.applicable_employee_type,
          min_employment_period_months: ltData.min_employment_period_months,
          max_consecutive_days: ltData.max_consecutive_days,
          requires_document: ltData.requires_document,
          requires_reason: ltData.requires_reason,
          is_active: true,
        });
        const saved = await leaveTypeRepo.save(leaveType);
        savedTypes.push(saved);
        console.log(`    + Created Leave Type: [${ltData.code}] ${ltData.name}`);
      } else {
        const existing = existingTypes.find((t) => t.code === ltData.code);
        if (existing) savedTypes.push(existing);
      }
    }

    // 2. Seed Public Holidays
    console.log("--> Seeding Public Holidays...");
    const existingHolidays = await holidayRepo.find();
    const existingHolidayNames = new Set(existingHolidays.map((h) => h.name));

    for (const holData of DEFAULT_PUBLIC_HOLIDAYS) {
      if (!existingHolidayNames.has(holData.name)) {
        const holiday = holidayRepo.create({
          tenant_id: defaultTenantId,
          name: holData.name,
          start_date: new Date(holData.start_date),
          end_date: new Date(holData.end_date),
          is_recurring: holData.is_recurring,
          description: holData.description,
          is_active: true,
        });
        await holidayRepo.save(holiday);
        console.log(`    + Created Holiday: ${holData.name} (${holData.start_date})`);
      }
    }

    // 3. Seed Approval Rules
    console.log("--> Seeding Approval Rules...");
    const existingRules = await approvalRuleRepo.find();
    const existingRuleNames = new Set(existingRules.map((r) => r.name));

    for (const ruleData of DEFAULT_APPROVAL_RULES) {
      if (!existingRuleNames.has(ruleData.name)) {
        const rule = approvalRuleRepo.create({
          tenant_id: defaultTenantId,
          name: ruleData.name,
          approver_type: ruleData.approver_type,
          is_sequential: ruleData.is_sequential,
          minimum_approvals: ruleData.minimum_approvals,
          levels: ruleData.levels,
          is_active: true,
        });
        await approvalRuleRepo.save(rule);
        console.log(`    + Created Approval Rule: ${ruleData.name}`);
      }
    }

    // 4. Seed Restricted Leave Periods
    console.log("--> Seeding Restricted Leave Periods...");
    const existingRestricted = await restrictedRepo.find();
    const existingRestrictedNames = new Set(existingRestricted.map((r) => r.name));

    for (const periodData of DEFAULT_RESTRICTED_PERIODS) {
      if (!existingRestrictedNames.has(periodData.name)) {
        const period = restrictedRepo.create({
          tenant_id: defaultTenantId,
          name: periodData.name,
          start_date: new Date(periodData.start_date),
          end_date: new Date(periodData.end_date),
          reason: periodData.reason,
          applicable_departments: [],
          applicable_locations: [],
          applicable_leave_types: [],
          is_active: true,
        });
        await restrictedRepo.save(period);
        console.log(`    + Created Restricted Period: ${periodData.name}`);
      }
    }

    // 5. Seed Default Leave Policies
    console.log("--> Seeding Leave Policies...");
    for (const lType of savedTypes) {
      const existingPolicy = await policyRepo.findOne({
        where: { leave_type: { id: lType.id } },
      });

      if (!existingPolicy) {
        const policy = policyRepo.create({
          tenant_id: defaultTenantId,
          leave_type: lType,
          accrual_type: lType.is_paid ? AccrualType.MONTHLY : AccrualType.NONE,
          accrual_value: lType.is_paid ? 1.0 : 0.0,
          max_balance: lType.max_per_year,
          max_days_per_request: lType.max_consecutive_days || 15,
          carry_forward: lType.carry_forward,
          carry_forward_limit: lType.max_carry_forward_days,
          applies_after_days: lType.min_employment_period_months * 30,
          is_active: true,
        });
        await policyRepo.save(policy);
        console.log(`    + Created Policy for: ${lType.name}`);
      }
    }

    console.log("=== Leave Service Database Seeding Completed Successfully! ===");
  } catch (error) {
    console.error("Seeding failed with error:", error);
    process.exit(1);
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
      console.log("Database connection closed.");
    }
  }
}

runSeed();
