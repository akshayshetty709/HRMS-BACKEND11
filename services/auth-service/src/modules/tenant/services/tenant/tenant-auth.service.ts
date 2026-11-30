import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  OnModuleInit,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { TenantRole } from "../../entities/tenant/tenant-role.entity";
import { TenantUser } from "../../entities/tenant/tenant-user.entity";
import { TenantUserRole } from "../../entities/tenant/tenant-user-role.entity";
import { TenantPermission } from "../../entities/tenant/tenant-permission.entity";
import { TenantRolePermission } from "../../entities/tenant/tenant-role-permission.entity";
import { TenantRoleScope } from "../../entities/tenant/tenant-role-scope.entity";
import { TenantUserPermission } from "../../entities/tenant/tenant-user-permission.entity";
import { User } from "../../../platform/entities/users/user.entity";
import { UtilsService } from "../../../../utils/utils";
import { OtpService } from "./otp.service";
import { ConnectionManagerService } from "../../../../config/db_connection_manager.service";
import { RedisService } from "../../../../common/redis/redis.service";
import { createTenantUserDto } from "../../dto/create-tenant-user.dto";
import { createTenantRoleDto } from "../../dto/role.dto";
import { createTenantPermissionDto } from "../../dto/permission.dto";
import { AssignTenantRoleToUserDto } from "../../dto/user.role.dto";
import { AssignedTenantPermissionToRoleDto } from "../../dto/role.permission.dto";
import { Scope, SCOPE_HIERARCHY } from "../../../../common/types/rbac.types";

interface PermissionSeed {
  code: string;
  name: string;
  module: string;
  resource: string;
  action: string;
  description: string;
  is_sensitive?: boolean;
}

export const ALL_PERMISSIONS: PermissionSeed[] = [
  // Dashboards
  { code: "dashboard.employee.read", name: "Read Employee Dashboard", module: "dashboard", resource: "dashboard", action: "read_employee", description: "View personal employee dashboard" },
  { code: "dashboard.hr.read", name: "Read HR Dashboard", module: "dashboard", resource: "dashboard", action: "read_hr", description: "View HR operations dashboard" },
  { code: "dashboard.manager.read", name: "Read Manager Dashboard", module: "dashboard", resource: "dashboard", action: "read_manager", description: "View Team/Department management dashboard" },
  { code: "dashboard.payroll.read", name: "Read Payroll Dashboard", module: "dashboard", resource: "dashboard", action: "read_payroll", description: "View payroll analysis dashboard" },
  { code: "dashboard.recruitment.read", name: "Read Recruitment Dashboard", module: "dashboard", resource: "dashboard", action: "read_recruitment", description: "View talent & ATS dashboard" },
  { code: "dashboard.organization.read", name: "Read Organization Dashboard", module: "dashboard", resource: "dashboard", action: "read_organization", description: "View executive organization overview" },
  { code: "dashboard.general.read", name: "Read General Dashboard", module: "dashboard", resource: "dashboard", action: "read_general", description: "View company general dashboard" },

  // Organization & Settings
  { code: "organization.read", name: "Read Organization", module: "organization", resource: "organization", action: "read", description: "Read organization profile" },
  { code: "organization.update", name: "Update Organization", module: "organization", resource: "organization", action: "update", description: "Update organization details" },
  { code: "settings.read", name: "Read Settings", module: "settings", resource: "settings", action: "read", description: "Read tenant settings" },
  { code: "settings.update", name: "Update Settings", module: "settings", resource: "settings", action: "update", description: "Modify tenant settings", is_sensitive: true },
  { code: "settings.about.read", name: "Read System Info", module: "settings", resource: "settings", action: "read", description: "View application version and system metadata" },
  { code: "settings.privacy_policy.read", name: "Read Privacy Policy", module: "settings", resource: "settings", action: "read", description: "View organization privacy statement" },

  // Billing & Payments
  { code: "payment.create", name: "Create Payments", module: "billing", resource: "payment", action: "create", description: "Initiate subscription renewals and plan upgrades" },
  { code: "payment.read", name: "Read Billing & Invoices", module: "billing", resource: "payment", action: "read", description: "View transactions, subscriptions, and receipts" },
  { code: "payment.update", name: "Update Subscription", module: "billing", resource: "payment", action: "update", description: "Modify billing cycles and payment methods" },
  { code: "payment.delete", name: "Cancel Subscription", module: "billing", resource: "payment", action: "delete", description: "Cancel recurring enterprise subscription", is_sensitive: true },
  { code: "payment.refund", name: "Process Refunds", module: "billing", resource: "payment", action: "refund", description: "Process customer payment refund", is_sensitive: true },
  { code: "subscription.read", name: "Read Subscriptions", module: "billing", resource: "subscription", action: "read", description: "View tenant subscription entitlement" },

  // Roles & Permissions Management
  { code: "role.create", name: "Create Roles", module: "roles", resource: "role", action: "create", description: "Create custom roles", is_sensitive: true },
  { code: "role.read", name: "Read Roles", module: "roles", resource: "role", action: "read", description: "Read roles and assigned permissions" },
  { code: "role.update", name: "Update Roles", module: "roles", resource: "role", action: "update", description: "Modify custom roles and scopes", is_sensitive: true },
  { code: "role.delete", name: "Delete Roles", module: "roles", resource: "role", action: "delete", description: "Delete custom roles", is_sensitive: true },
  { code: "role.clone", name: "Clone Roles", module: "roles", resource: "role", action: "clone", description: "Duplicate an existing role template", is_sensitive: true },
  { code: "role.assign", name: "Assign Roles", module: "roles", resource: "role", action: "assign", description: "Assign roles to users", is_sensitive: true },
  { code: "role.manage", name: "Manage Roles & Permissions", module: "roles", resource: "role", action: "manage", description: "Full role administration", is_sensitive: true },
  { code: "permission.read", name: "Read Permissions", module: "permissions", resource: "permission", action: "read", description: "Read system permissions catalog" },
  { code: "permission.manage", name: "Manage Permission Overrides", module: "permissions", resource: "permission", action: "manage", description: "Create user permission overrides", is_sensitive: true },

  // Employees
  { code: "employee.create", name: "Create Employees", module: "employee", resource: "employee", action: "create", description: "Add new employee records" },
  { code: "employee.read", name: "Read Employees", module: "employee", resource: "employee", action: "read", description: "View employee records" },
  { code: "employee.update", name: "Update Employees", module: "employee", resource: "employee", action: "update", description: "Modify employee records" },
  { code: "employee.delete", name: "Delete Employees", module: "employee", resource: "employee", action: "delete", description: "Permanently delete employees", is_sensitive: true },
  { code: "employee.archive", name: "Archive Employees", module: "employee", resource: "employee", action: "archive", description: "Archive offboarded employees", is_sensitive: true },
  { code: "employee.restore", name: "Restore Employees", module: "employee", resource: "employee", action: "restore", description: "Restore archived employees" },
  { code: "employee.export", name: "Export Employees", module: "employee", resource: "employee", action: "export", description: "Export employee data" },

  // Sensitive Employee Fields
  { code: "employee.view_salary", name: "View Employee Salary", module: "employee", resource: "salary", action: "view_salary", description: "View employee compensation and wages", is_sensitive: true },
  { code: "employee.view_bank_details", name: "View Bank Details", module: "employee", resource: "bank", action: "view_bank_details", description: "View employee banking and tax IDs", is_sensitive: true },
  { code: "employee.view_personal", name: "View Personal Info", module: "employee", resource: "personal", action: "view_personal", description: "View personal phone, address, emergency contacts" },
  { code: "employee.view_documents", name: "View Employee Documents", module: "employee", resource: "documents", action: "view_documents", description: "View confidential uploaded documents" },

  // Organization Structure: Departments, Designations, Locations, Teams
  { code: "department.create", name: "Create Department", module: "organization", resource: "department", action: "create", description: "Create departments" },
  { code: "department.read", name: "Read Departments", module: "organization", resource: "department", action: "read", description: "View departments list" },
  { code: "department.update", name: "Update Department", module: "organization", resource: "department", action: "update", description: "Update departments" },
  { code: "department.delete", name: "Delete Department", module: "organization", resource: "department", action: "delete", description: "Delete departments" },

  { code: "designation.create", name: "Create Designation", module: "organization", resource: "designation", action: "create", description: "Create job designations" },
  { code: "designation.read", name: "Read Designations", module: "organization", resource: "designation", action: "read", description: "View designations" },
  { code: "designation.update", name: "Update Designation", module: "organization", resource: "designation", action: "update", description: "Update designations" },
  { code: "designation.delete", name: "Delete Designation", module: "organization", resource: "designation", action: "delete", description: "Delete designations" },

  { code: "location.create", name: "Create Location", module: "organization", resource: "location", action: "create", description: "Create office locations" },
  { code: "location.read", name: "Read Locations", module: "organization", resource: "location", action: "read", description: "View office locations" },
  { code: "location.update", name: "Update Location", module: "organization", resource: "location", action: "update", description: "Update office locations" },
  { code: "location.delete", name: "Delete Location", module: "organization", resource: "location", action: "delete", description: "Delete office locations" },

  { code: "team.create", name: "Create Team", module: "organization", resource: "team", action: "create", description: "Create teams" },
  { code: "team.read", name: "Read Teams", module: "organization", resource: "team", action: "read", description: "View teams" },
  { code: "team.update", name: "Update Team", module: "organization", resource: "team", action: "update", description: "Update team details" },
  { code: "team.delete", name: "Delete Team", module: "organization", resource: "team", action: "delete", description: "Delete teams" },

  // Attendance
  { code: "attendance.read", name: "Read Attendance", module: "attendance", resource: "attendance", action: "read", description: "View personal or team attendance records" },
  { code: "attendance.create", name: "Clock In/Out", module: "attendance", resource: "attendance", action: "create", description: "Log daily punch attendance" },
  { code: "attendance.update", name: "Update Attendance", module: "attendance", resource: "attendance", action: "update", description: "Modify attendance records" },
  { code: "attendance.delete", name: "Delete Attendance", module: "attendance", resource: "attendance", action: "delete", description: "Delete attendance records" },
  { code: "attendance.export", name: "Export Attendance", module: "attendance", resource: "attendance", action: "export", description: "Export attendance logs" },
  { code: "attendance.break.in", name: "Break In", module: "attendance", resource: "attendance", action: "break_in", description: "Start attendance break" },
  { code: "attendance.break.out", name: "Break Out", module: "attendance", resource: "attendance", action: "break_out", description: "End attendance break" },

  { code: "attendance_request.read", name: "Read Attendance Requests", module: "attendance", resource: "attendance_request", action: "read", description: "View attendance correction and missed punch requests" },
  { code: "attendance_request.create", name: "Create Attendance Request", module: "attendance", resource: "attendance_request", action: "create", description: "Submit attendance request (missed punch, WFH, etc.)" },
  { code: "attendance_request.update", name: "Update Attendance Request", module: "attendance", resource: "attendance_request", action: "update", description: "Edit pending attendance request" },
  { code: "attendance_request.delete", name: "Delete Attendance Request", module: "attendance", resource: "attendance_request", action: "delete", description: "Delete or cancel attendance request" },
  { code: "attendance_request.approve", name: "Approve Attendance Request", module: "attendance", resource: "attendance_request", action: "approve", description: "Approve employee attendance requests" },
  { code: "attendance_request.reject", name: "Reject Attendance Request", module: "attendance", resource: "attendance_request", action: "reject", description: "Reject employee attendance requests" },

  { code: "attendance_log.read", name: "Read Attendance Logs", module: "attendance", resource: "attendance_log", action: "read", description: "View detailed administrative attendance logs" },
  { code: "attendance_log.export", name: "Export Attendance Logs", module: "attendance", resource: "attendance_log", action: "export", description: "Export administrative attendance logs" },

  { code: "attendance_regularization.read", name: "Read Attendance Regularizations", module: "attendance", resource: "attendance_regularization", action: "read", description: "View attendance regularization records" },
  { code: "attendance_regularization.create", name: "Create Attendance Regularization", module: "attendance", resource: "attendance_regularization", action: "create", description: "Submit attendance regularization request" },
  { code: "attendance_regularization.update", name: "Update Attendance Regularization", module: "attendance", resource: "attendance_regularization", action: "update", description: "Update pending regularization request" },
  { code: "attendance_regularization.delete", name: "Delete Attendance Regularization", module: "attendance", resource: "attendance_regularization", action: "delete", description: "Cancel pending regularization request" },
  { code: "attendance_regularization.approve", name: "Approve Attendance Regularization", module: "attendance", resource: "attendance_regularization", action: "approve", description: "Approve attendance regularization request" },
  { code: "attendance_regularization.reject", name: "Reject Attendance Regularization", module: "attendance", resource: "attendance_regularization", action: "reject", description: "Reject attendance regularization request" },

  { code: "attendance_config.read", name: "Read Attendance Configuration", module: "attendance", resource: "attendance_config", action: "read", description: "View attendance rules and device policies" },
  { code: "attendance_config.create", name: "Create Attendance Configuration", module: "attendance", resource: "attendance_config", action: "create", description: "Configure attendance rules and punch policies" },
  { code: "attendance_config.update", name: "Update Attendance Configuration", module: "attendance", resource: "attendance_config", action: "update", description: "Modify attendance settings and thresholds" },
  { code: "attendance_config.delete", name: "Delete Attendance Configuration", module: "attendance", resource: "attendance_config", action: "delete", description: "Delete attendance rule sets" },

  { code: "attendance_dashboard.read", name: "Read Attendance Dashboard", module: "attendance", resource: "attendance_dashboard", action: "read", description: "View operational and analytics attendance dashboards" },

  // Shifts & Rosters
  { code: "shift.read", name: "Read Shifts", module: "shifts", resource: "shift", action: "read", description: "View shift patterns and dashboards" },
  { code: "shift.create", name: "Create Shift", module: "shifts", resource: "shift", action: "create", description: "Create shift definitions" },
  { code: "shift.update", name: "Update Shift", module: "shifts", resource: "shift", action: "update", description: "Modify shift definitions" },
  { code: "shift.delete", name: "Delete Shift", module: "shifts", resource: "shift", action: "delete", description: "Delete or deactivate shift definitions" },
  { code: "shift.assign", name: "Assign Shift", module: "shifts", resource: "shift", action: "assign", description: "Assign shift patterns to employees" },
  { code: "shift.export", name: "Export Shifts", module: "shifts", resource: "shift", action: "export", description: "Export shift definitions" },

  { code: "shift_request.read", name: "Read Shift Requests", module: "shifts", resource: "shift_request", action: "read", description: "View shift change requests" },
  { code: "shift_request.create", name: "Create Shift Request", module: "shifts", resource: "shift_request", action: "create", description: "Submit shift change request" },
  { code: "shift_request.update", name: "Update Shift Request", module: "shifts", resource: "shift_request", action: "update", description: "Modify pending shift change request" },
  { code: "shift_request.delete", name: "Delete Shift Request", module: "shifts", resource: "shift_request", action: "delete", description: "Delete shift change request" },
  { code: "shift_request.approve", name: "Approve Shift Request", module: "shifts", resource: "shift_request", action: "approve", description: "Approve shift change requests" },
  { code: "shift_request.reject", name: "Reject Shift Request", module: "shifts", resource: "shift_request", action: "reject", description: "Reject shift change requests" },

  { code: "shift_roster.read", name: "Read Shift Roster", module: "shifts", resource: "shift_roster", action: "read", description: "View shift scheduling roster" },
  { code: "shift_roster.create", name: "Create Shift Roster", module: "shifts", resource: "shift_roster", action: "create", description: "Build shift schedule rosters" },
  { code: "shift_roster.update", name: "Update Shift Roster", module: "shifts", resource: "shift_roster", action: "update", description: "Modify schedule rosters" },
  { code: "shift_roster.delete", name: "Delete Shift Roster", module: "shifts", resource: "shift_roster", action: "delete", description: "Clear roster schedules" },
  { code: "shift_roster.export", name: "Export Shift Roster", module: "shifts", resource: "shift_roster", action: "export", description: "Export roster schedules" },

  { code: "shift_assignment.read", name: "Read Shift Assignments", module: "shifts", resource: "shift_assignment", action: "read", description: "View employee shift assignments" },
  { code: "shift_assignment.create", name: "Assign Shift", module: "shifts", resource: "shift_assignment", action: "create", description: "Assign shifts to employees" },
  { code: "shift_assignment.update", name: "Update Shift Assignment", module: "shifts", resource: "shift_assignment", action: "update", description: "Modify assigned employee shifts" },
  { code: "shift_assignment.delete", name: "Unassign Shift", module: "shifts", resource: "shift_assignment", action: "delete", description: "Remove employee shift assignments" },

  { code: "shift_swap.read", name: "Read Shift Swaps", module: "shifts", resource: "shift_swap", action: "read", description: "View shift swap requests" },
  { code: "shift_swap.create", name: "Request Shift Swap", module: "shifts", resource: "shift_swap", action: "create", description: "Submit shift swap request" },
  { code: "shift_swap.update", name: "Update Shift Swap", module: "shifts", resource: "shift_swap", action: "update", description: "Modify shift swap request" },
  { code: "shift_swap.approve", name: "Approve Shift Swap", module: "shifts", resource: "shift_swap", action: "approve", description: "Approve shift swap requests" },
  { code: "shift_swap.reject", name: "Reject Shift Swap", module: "shifts", resource: "shift_swap", action: "reject", description: "Reject shift swap requests" },

  { code: "shift_config.read", name: "Read Shift Configuration", module: "shifts", resource: "shift_config", action: "read", description: "View shift patterns and rules" },
  { code: "shift_config.create", name: "Create Shift Configuration", module: "shifts", resource: "shift_config", action: "create", description: "Create shift patterns and break rules" },
  { code: "shift_config.update", name: "Update Shift Configuration", module: "shifts", resource: "shift_config", action: "update", description: "Modify shift rules and working hours" },
  { code: "shift_config.delete", name: "Delete Shift Configuration", module: "shifts", resource: "shift_config", action: "delete", description: "Delete shift configuration" },

  { code: "shift_compliance.read", name: "Read Shift Compliance", module: "shifts", resource: "shift_compliance", action: "read", description: "View working hour compliance and violations" },
  { code: "shift_compliance.export", name: "Export Shift Compliance", module: "shifts", resource: "shift_compliance", action: "export", description: "Export shift compliance data" },

  { code: "overtime.read", name: "Read Overtime", module: "overtime", resource: "overtime", action: "read", description: "View overtime tracking and records" },
  { code: "overtime.create", name: "Create Overtime Request", module: "overtime", resource: "overtime", action: "create", description: "Submit overtime request" },
  { code: "overtime.update", name: "Update Overtime", module: "overtime", resource: "overtime", action: "update", description: "Modify overtime hours" },
  { code: "overtime.approve", name: "Approve Overtime", module: "overtime", resource: "overtime", action: "approve", description: "Approve overtime claims" },
  { code: "overtime.export", name: "Export Overtime", module: "overtime", resource: "overtime", action: "export", description: "Export overtime summaries" },

  // Leave Management
  { code: "leave.create", name: "Apply Leave", module: "leave", resource: "leave", action: "create", description: "Submit leave applications" },
  { code: "leave.read", name: "Read Leaves", module: "leave", resource: "leave", action: "read", description: "View leave records" },
  { code: "leave.update", name: "Update Leave", module: "leave", resource: "leave", action: "update", description: "Modify leave application" },
  { code: "leave.cancel", name: "Cancel Leave", module: "leave", resource: "leave", action: "cancel", description: "Cancel leave application" },
  { code: "leave.delete", name: "Delete Leave", module: "leave", resource: "leave", action: "delete", description: "Delete leave records" },
  { code: "leave.approve", name: "Approve Leaves", module: "leave", resource: "leave", action: "approve", description: "Approve employee leaves" },
  { code: "leave.reject", name: "Reject Leaves", module: "leave", resource: "leave", action: "reject", description: "Reject employee leaves" },
  { code: "leave.export", name: "Export Leaves", module: "leave", resource: "leave", action: "export", description: "Export leave summaries" },
  { code: "leave_balance.read", name: "Read Leave Balances", module: "leave", resource: "leave_balance", action: "read", description: "View leave quota balances" },
  { code: "leave_balance.create", name: "Create Leave Balance", module: "leave", resource: "leave_balance", action: "create", description: "Allocate leave quota" },
  { code: "leave_balance.update", name: "Update Leave Balance", module: "leave", resource: "leave_balance", action: "update", description: "Adjust leave quota balance" },
  { code: "leave_balance.delete", name: "Delete Leave Balance", module: "leave", resource: "leave_balance", action: "delete", description: "Remove leave balance record" },
  { code: "leave.policy.manage", name: "Manage Leave Policies", module: "leave", resource: "leave_policy", action: "manage", description: "Configure leave types and quotas" },
  { code: "holiday.read", name: "Read Public Holidays", module: "leave", resource: "holiday", action: "read", description: "View public holidays calendar" },
  { code: "holiday.create", name: "Create Public Holiday", module: "leave", resource: "holiday", action: "create", description: "Add new public holiday" },
  { code: "holiday.update", name: "Update Public Holiday", module: "leave", resource: "holiday", action: "update", description: "Modify public holiday" },
  { code: "holiday.delete", name: "Delete Public Holiday", module: "leave", resource: "holiday", action: "delete", description: "Remove public holiday" },
  { code: "restricted_leave.read", name: "Read Restricted Leave Periods", module: "leave", resource: "restricted_leave", action: "read", description: "View restricted leave windows" },
  { code: "restricted_leave.create", name: "Create Restricted Leave Period", module: "leave", resource: "restricted_leave", action: "create", description: "Configure blackout leave period" },
  { code: "restricted_leave.update", name: "Update Restricted Leave Period", module: "leave", resource: "restricted_leave", action: "update", description: "Modify blackout leave period" },
  { code: "restricted_leave.delete", name: "Delete Restricted Leave Period", module: "leave", resource: "restricted_leave", action: "delete", description: "Remove blackout leave period" },
  { code: "leave_type.read", name: "Read Leave Types", module: "leave", resource: "leave_type", action: "read", description: "View leave type definitions" },
  { code: "leave_type.create", name: "Create Leave Type", module: "leave", resource: "leave_type", action: "create", description: "Create leave type" },
  { code: "leave_type.update", name: "Update Leave Type", module: "leave", resource: "leave_type", action: "update", description: "Modify leave type rules" },
  { code: "leave_type.delete", name: "Delete Leave Type", module: "leave", resource: "leave_type", action: "delete", description: "Delete leave type" },
  { code: "leave_approval_rule.read", name: "Read Leave Approval Rules", module: "leave", resource: "leave_approval_rule", action: "read", description: "View approval hierarchies" },
  { code: "leave_approval_rule.create", name: "Create Leave Approval Rule", module: "leave", resource: "leave_approval_rule", action: "create", description: "Create leave approval hierarchy" },
  { code: "leave_approval_rule.update", name: "Update Leave Approval Rule", module: "leave", resource: "leave_approval_rule", action: "update", description: "Modify leave approval hierarchy" },
  { code: "leave_approval_rule.delete", name: "Delete Leave Approval Rule", module: "leave", resource: "leave_approval_rule", action: "delete", description: "Delete leave approval hierarchy" },

  // Payroll & Compensation
  { code: "payroll.read", name: "Read Payroll", module: "payroll", resource: "payroll", action: "read", description: "View payroll summaries" },
  { code: "payroll.create", name: "Create Payroll", module: "payroll", resource: "payroll", action: "create", description: "Create payroll cycle" },
  { code: "payroll.update", name: "Update Payroll", module: "payroll", resource: "payroll", action: "update", description: "Modify payroll inputs" },
  { code: "payroll.delete", name: "Delete Payroll", module: "payroll", resource: "payroll", action: "delete", description: "Delete payroll cycle" },
  { code: "payroll.process", name: "Process Payroll", module: "payroll", resource: "payroll", action: "process", description: "Run payroll calculations", is_sensitive: true },
  { code: "payroll.approve", name: "Approve Payroll", module: "payroll", resource: "payroll", action: "approve", description: "Approve payroll run", is_sensitive: true },
  { code: "payroll.lock", name: "Lock Payroll", module: "payroll", resource: "payroll", action: "lock", description: "Lock finalized payroll", is_sensitive: true },
  { code: "payroll.unlock", name: "Unlock Payroll", module: "payroll", resource: "payroll", action: "unlock", description: "Unlock payroll for edits", is_sensitive: true },
  { code: "payroll.export", name: "Export Payroll", module: "payroll", resource: "payroll", action: "export", description: "Export payroll disbursement sheets" },
  { code: "payslip.read", name: "Read Payslips", module: "payroll", resource: "payslip", action: "read", description: "View payslips" },
  { code: "payslip.create", name: "Create Payslip", module: "payroll", resource: "payslip", action: "create", description: "Create individual payslip" },
  { code: "payslip.update", name: "Update Payslip", module: "payroll", resource: "payslip", action: "update", description: "Modify payslip line items" },
  { code: "payslip.delete", name: "Delete Payslip", module: "payroll", resource: "payslip", action: "delete", description: "Delete payslip" },
  { code: "payslip.generate", name: "Generate Payslips", module: "payroll", resource: "payslip", action: "generate", description: "Generate PDF payslips" },
  { code: "payslip.download", name: "Download Payslips", module: "payroll", resource: "payslip", action: "download", description: "Download payslip documents" },
  { code: "payslip.send", name: "Send Payslips Email", module: "payroll", resource: "payslip", action: "send", description: "Email payslips to employees" },
  { code: "loan.read", name: "Read Loans", module: "payroll", resource: "loan", action: "read", description: "View employee loans and advances" },
  { code: "loan.create", name: "Apply Loan", module: "payroll", resource: "loan", action: "create", description: "Submit loan or salary advance application" },
  { code: "loan.update", name: "Update Loan", module: "payroll", resource: "loan", action: "update", description: "Modify loan repayment terms" },
  { code: "loan.delete", name: "Delete Loan", module: "payroll", resource: "loan", action: "delete", description: "Cancel or remove loan record" },
  { code: "loan.approve", name: "Approve Loan", module: "payroll", resource: "loan", action: "approve", description: "Approve employee loan request" },
  { code: "loan.reject", name: "Reject Loan", module: "payroll", resource: "loan", action: "reject", description: "Reject employee loan request" },
  { code: "contract.read", name: "Read Contracts", module: "payroll", resource: "contract", action: "read", description: "View employee contracts" },
  { code: "contract.create", name: "Create Contract", module: "payroll", resource: "contract", action: "create", description: "Draft employment contract" },
  { code: "contract.update", name: "Update Contract", module: "payroll", resource: "contract", action: "update", description: "Update contract terms" },
  { code: "contract.delete", name: "Delete Contract", module: "payroll", resource: "contract", action: "delete", description: "Delete contract" },
  { code: "contract.renew", name: "Renew Contract", module: "payroll", resource: "contract", action: "renew", description: "Extend and renew contract" },
  { code: "income_tax.read", name: "Read Income Tax", module: "payroll", resource: "income_tax", action: "read", description: "View tax declarations and calculations" },
  { code: "income_tax.create", name: "Submit Income Tax", module: "payroll", resource: "income_tax", action: "create", description: "Submit income tax declaration" },
  { code: "income_tax.update", name: "Update Income Tax", module: "payroll", resource: "income_tax", action: "update", description: "Modify tax regime and deductions" },
  { code: "income_tax.approve", name: "Approve Income Tax", module: "payroll", resource: "income_tax", action: "approve", description: "Approve tax investment declarations" },
  { code: "income_tax.reject", name: "Reject Income Tax", module: "payroll", resource: "income_tax", action: "reject", description: "Reject tax declarations" },
  { code: "payroll_config.read", name: "Read Payroll Configuration", module: "payroll", resource: "payroll_config", action: "read", description: "View salary components and payroll settings" },
  { code: "payroll_config.create", name: "Create Payroll Configuration", module: "payroll", resource: "payroll_config", action: "create", description: "Create salary allowances and deductions" },
  { code: "payroll_config.update", name: "Update Payroll Configuration", module: "payroll", resource: "payroll_config", action: "update", description: "Modify payroll components and formulas" },
  { code: "payroll_config.delete", name: "Delete Payroll Configuration", module: "payroll", resource: "payroll_config", action: "delete", description: "Remove payroll components" },

  // Recruitment & ATS
  { code: "recruitment.read", name: "Read Recruitment", module: "recruitment", resource: "recruitment", action: "read", description: "View ATS pipeline" },
  { code: "recruitment.create", name: "Create Job Postings", module: "recruitment", resource: "recruitment", action: "create", description: "Create new job requisitions" },
  { code: "recruitment.update", name: "Update Job Postings", module: "recruitment", resource: "recruitment", action: "update", description: "Modify job requisitions" },
  { code: "recruitment.delete", name: "Delete Job Postings", module: "recruitment", resource: "recruitment", action: "delete", description: "Delete job requisitions" },
  { code: "candidate.read", name: "Read Candidates", module: "recruitment", resource: "candidate", action: "read", description: "View candidate profiles" },
  { code: "candidate.create", name: "Create Candidate", module: "recruitment", resource: "candidate", action: "create", description: "Add candidate to pipeline" },
  { code: "candidate.update", name: "Update Candidate", module: "recruitment", resource: "candidate", action: "update", description: "Update candidate status" },
  { code: "candidate.delete", name: "Delete Candidate", module: "recruitment", resource: "candidate", action: "delete", description: "Remove candidate record" },
  { code: "interview.read", name: "Read Interviews", module: "recruitment", resource: "interview", action: "read", description: "View interview schedules" },
  { code: "interview.create", name: "Create Interview", module: "recruitment", resource: "interview", action: "create", description: "Create interview evaluation" },
  { code: "interview.update", name: "Update Interview", module: "recruitment", resource: "interview", action: "update", description: "Update interview feedback" },
  { code: "interview.schedule", name: "Schedule Interview", module: "recruitment", resource: "interview", action: "schedule", description: "Schedule candidate interview" },
  { code: "interview.feedback", name: "Submit Interview Feedback", module: "recruitment", resource: "interview", action: "feedback", description: "Submit candidate evaluation feedback" },
  { code: "onboarding.read", name: "Read Onboarding", module: "recruitment", resource: "onboarding", action: "read", description: "View employee onboarding progress" },
  { code: "onboarding.create", name: "Create Onboarding", module: "recruitment", resource: "onboarding", action: "create", description: "Register new hire into onboarding pipeline" },
  { code: "onboarding.update", name: "Update Onboarding", module: "recruitment", resource: "onboarding", action: "update", description: "Update onboarding candidate records" },
  { code: "onboarding.delete", name: "Delete Onboarding", module: "recruitment", resource: "onboarding", action: "delete", description: "Delete candidate from onboarding" },
  { code: "onboarding.manage", name: "Manage Onboarding", module: "recruitment", resource: "onboarding", action: "manage", description: "Process new hire portal invites and offer letters" },

  // Documents
  { code: "document.read", name: "Read Documents", module: "documents", resource: "document", action: "read", description: "View document repository" },
  { code: "document.create", name: "Upload Document", module: "documents", resource: "document", action: "create", description: "Upload documents" },
  { code: "document.update", name: "Update Document", module: "documents", resource: "document", action: "update", description: "Update document details" },
  { code: "document.delete", name: "Delete Document", module: "documents", resource: "document", action: "delete", description: "Delete document" },
  { code: "document.download", name: "Download Document", module: "documents", resource: "document", action: "download", description: "Download documents" },
  { code: "employee_document.read", name: "Read Employee Documents", module: "documents", resource: "employee_document", action: "read", description: "View employee records docs" },
  { code: "employee_document.create", name: "Upload Employee Documents", module: "documents", resource: "employee_document", action: "create", description: "Upload employee files" },
  { code: "employee_document.delete", name: "Delete Employee Documents", module: "documents", resource: "employee_document", action: "delete", description: "Delete employee files" },

  // Performance & Appraisals
  { code: "performance.read", name: "Read Appraisals", module: "performance", resource: "performance", action: "read", description: "View performance appraisals" },
  { code: "performance.create", name: "Create Appraisals", module: "performance", resource: "performance", action: "create", description: "Initiate appraisal cycle" },
  { code: "performance.update", name: "Update Appraisals", module: "performance", resource: "performance", action: "update", description: "Modify appraisal scores" },
  { code: "performance.approve", name: "Approve Appraisals", module: "performance", resource: "performance", action: "approve", description: "Sign off on appraisals" },

  // Tasks
  { code: "task.read", name: "Read Tasks", module: "tasks", resource: "task", action: "read", description: "View project tasks" },
  { code: "task.create", name: "Create Task", module: "tasks", resource: "task", action: "create", description: "Create tasks" },
  { code: "task.update", name: "Update Task", module: "tasks", resource: "task", action: "update", description: "Update tasks" },
  { code: "task.delete", name: "Delete Task", module: "tasks", resource: "task", action: "delete", description: "Delete tasks" },

  // Assets
  { code: "asset.read", name: "Read Assets", module: "assets", resource: "asset", action: "read", description: "View company hardware and asset inventory" },
  { code: "asset.create", name: "Create Asset", module: "assets", resource: "asset", action: "create", description: "Add new asset to registry" },
  { code: "asset.update", name: "Update Asset", module: "assets", resource: "asset", action: "update", description: "Modify asset status" },
  { code: "asset.delete", name: "Delete Asset", module: "assets", resource: "asset", action: "delete", description: "Delete asset record" },
  { code: "asset.assign", name: "Assign Asset", module: "assets", resource: "asset", action: "assign", description: "Allocate asset to employee" },
  { code: "asset.return", name: "Return Asset", module: "assets", resource: "asset", action: "return", description: "Process returned asset" },
  { code: "asset_request.create", name: "Request Asset", module: "assets", resource: "asset_request", action: "create", description: "Submit asset requisition request" },
  { code: "asset_request.read", name: "Read Asset Requests", module: "assets", resource: "asset_request", action: "read", description: "View asset requests" },
  { code: "asset_category.read", name: "Read Asset Categories", module: "assets", resource: "asset_category", action: "read", description: "View asset categories" },
  { code: "asset_category.create", name: "Create Asset Category", module: "assets", resource: "asset_category", action: "create", description: "Create asset category" },
  { code: "asset_category.update", name: "Update Asset Category", module: "assets", resource: "asset_category", action: "update", description: "Modify asset category" },
  { code: "asset_category.delete", name: "Delete Asset Category", module: "assets", resource: "asset_category", action: "delete", description: "Delete asset category" },

  // Reimbursements
  { code: "reimbursement.read", name: "Read Reimbursements", module: "reimbursements", resource: "reimbursement", action: "read", description: "View expense claims" },
  { code: "reimbursement.create", name: "Submit Claim", module: "reimbursements", resource: "reimbursement", action: "create", description: "Submit expense claim" },
  { code: "reimbursement.update", name: "Update Claim", module: "reimbursements", resource: "reimbursement", action: "update", description: "Modify pending expense claim" },
  { code: "reimbursement.delete", name: "Delete Claim", module: "reimbursements", resource: "reimbursement", action: "delete", description: "Cancel or remove expense claim" },
  { code: "reimbursement.approve", name: "Approve Claim", module: "reimbursements", resource: "reimbursement", action: "approve", description: "Approve expense claim" },
  { code: "reimbursement.reject", name: "Reject Claim", module: "reimbursements", resource: "reimbursement", action: "reject", description: "Reject expense claim" },

  // Helpdesk, Policies, Exit, Referrals, Engagement, Notifications, Audit
  { code: "helpdesk.read", name: "Read Tickets", module: "helpdesk", resource: "ticket", action: "read", description: "View support tickets and FAQs" },
  { code: "helpdesk.create", name: "Create Ticket", module: "helpdesk", resource: "ticket", action: "create", description: "Submit support ticket" },
  { code: "helpdesk.update", name: "Update Ticket", module: "helpdesk", resource: "ticket", action: "update", description: "Modify support ticket" },
  { code: "helpdesk.delete", name: "Delete Ticket", module: "helpdesk", resource: "ticket", action: "delete", description: "Delete support ticket" },
  { code: "helpdesk.resolve", name: "Resolve Ticket", module: "helpdesk", resource: "ticket", action: "resolve", description: "Resolve support ticket" },
  { code: "helpdesk.assign", name: "Assign Ticket", module: "helpdesk", resource: "ticket", action: "assign", description: "Assign ticket to support agent" },
  { code: "helpdesk.comment", name: "Comment on Ticket", module: "helpdesk", resource: "ticket", action: "comment", description: "Post message or internal note on ticket" },

  { code: "policy.read", name: "Read Policies", module: "policies", resource: "policy", action: "read", description: "View company handbooks and policies" },
  { code: "policy.create", name: "Create Policy", module: "policies", resource: "policy", action: "create", description: "Create company policy" },
  { code: "policy.update", name: "Update Policy", module: "policies", resource: "policy", action: "update", description: "Modify company policy" },
  { code: "policy.delete", name: "Delete Policy", module: "policies", resource: "policy", action: "delete", description: "Delete company policy" },
  { code: "policy.manage", name: "Manage Policies", module: "policies", resource: "policy", action: "manage", description: "Publish and administer policies" },

  { code: "exit.read", name: "Read Exits", module: "exit", resource: "exit", action: "read", description: "View resignation & exit workflows" },
  { code: "exit.create", name: "Initiate Exit", module: "exit", resource: "exit", action: "create", description: "Submit resignation or initiate offboarding" },
  { code: "exit.update", name: "Update Exit", module: "exit", resource: "exit", action: "update", description: "Modify offboarding pipeline record" },
  { code: "exit.delete", name: "Delete Exit", module: "exit", resource: "exit", action: "delete", description: "Cancel or remove offboarding record" },
  { code: "exit.manage", name: "Manage Exits", module: "exit", resource: "exit", action: "manage", description: "Process departmental clearance handover" },

  { code: "referral.read", name: "Read Referrals", module: "referrals", resource: "referral", action: "read", description: "View candidate referrals" },
  { code: "referral.create", name: "Submit Referral", module: "referrals", resource: "referral", action: "create", description: "Refer candidate" },
  { code: "referral.update", name: "Update Referral", module: "referrals", resource: "referral", action: "update", description: "Update referral status and bonus" },
  { code: "referral.delete", name: "Delete Referral", module: "referrals", resource: "referral", action: "delete", description: "Delete referral record" },

  { code: "engagement.read", name: "Read Engagement", module: "engagement", resource: "engagement", action: "read", description: "View engagement surveys" },
  { code: "engagement.create", name: "Create Engagement Survey", module: "engagement", resource: "engagement", action: "create", description: "Create employee survey" },

  { code: "audit_log.read", name: "Read Audit Logs", module: "audit", resource: "audit_log", action: "read", description: "View system security audit trail", is_sensitive: true },
  { code: "audit_log.export", name: "Export Audit Logs", module: "audit", resource: "audit_log", action: "export", description: "Export security audit logs", is_sensitive: true },

  { code: "notification.read", name: "Read Notifications", module: "notifications", resource: "notification", action: "read", description: "View user notifications" },
  { code: "notification.create", name: "Create Notification", module: "notifications", resource: "notification", action: "create", description: "Create system notification" },
  { code: "notification.update", name: "Update Notification", module: "notifications", resource: "notification", action: "update", description: "Mark notifications as read" },
  { code: "notification.delete", name: "Delete Notification", module: "notifications", resource: "notification", action: "delete", description: "Dismiss or remove notifications" },
  { code: "notification.send", name: "Send Notification", module: "notifications", resource: "notification", action: "send", description: "Broadcast notification to users" },
];

export interface RoleSeedConfig {
  code: string;
  name: string;
  description: string;
  defaultScope: Scope;
  permissions: Array<{ code: string; scope?: Scope }>;
}

export const DEFAULT_NINE_ROLES: RoleSeedConfig[] = [
  // 1. Tenant Owner
  {
    code: "TENANT_OWNER",
    name: "Tenant Owner",
    description: "Full tenant-level access to all business modules, administration, settings, users, roles, and audit logs",
    defaultScope: Scope.TENANT,
    permissions: ALL_PERMISSIONS.map((p) => ({ code: p.code, scope: Scope.TENANT })),
  },

  // 2. HR Admin
  {
    code: "HR_ADMIN",
    name: "HR Admin",
    description: "Full HR operational access across the tenant: Employees, Organization, Attendance, Shift, Leave, Recruitment, Documents, Performance, Assets, Exit, and Audit Logs",
    defaultScope: Scope.TENANT,
    permissions: [
      { code: "dashboard.hr.read", scope: Scope.TENANT },
      { code: "dashboard.organization.read", scope: Scope.TENANT },
      { code: "dashboard.employee.read", scope: Scope.TENANT },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "organization.read", scope: Scope.TENANT },
      { code: "organization.update", scope: Scope.TENANT },
      { code: "settings.read", scope: Scope.TENANT },
      { code: "settings.update", scope: Scope.TENANT },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
      { code: "payment.create", scope: Scope.TENANT },
      { code: "payment.read", scope: Scope.TENANT },
      { code: "payment.update", scope: Scope.TENANT },
      { code: "payment.delete", scope: Scope.TENANT },
      { code: "subscription.read", scope: Scope.TENANT },
      { code: "role.read", scope: Scope.TENANT },
      { code: "role.create", scope: Scope.TENANT },
      { code: "role.update", scope: Scope.TENANT },
      { code: "role.clone", scope: Scope.TENANT },
      { code: "role.assign", scope: Scope.TENANT },
      { code: "permission.read", scope: Scope.TENANT },
      { code: "permission.manage", scope: Scope.TENANT },
      { code: "employee.create", scope: Scope.TENANT },
      { code: "employee.read", scope: Scope.TENANT },
      { code: "employee.update", scope: Scope.TENANT },
      { code: "employee.delete", scope: Scope.TENANT },
      { code: "employee.archive", scope: Scope.TENANT },
      { code: "employee.restore", scope: Scope.TENANT },
      { code: "employee.export", scope: Scope.TENANT },
      { code: "employee.view_personal", scope: Scope.TENANT },
      { code: "employee.view_documents", scope: Scope.TENANT },
      { code: "department.create", scope: Scope.TENANT },
      { code: "department.read", scope: Scope.TENANT },
      { code: "department.update", scope: Scope.TENANT },
      { code: "department.delete", scope: Scope.TENANT },
      { code: "designation.create", scope: Scope.TENANT },
      { code: "designation.read", scope: Scope.TENANT },
      { code: "designation.update", scope: Scope.TENANT },
      { code: "designation.delete", scope: Scope.TENANT },
      { code: "location.create", scope: Scope.TENANT },
      { code: "location.read", scope: Scope.TENANT },
      { code: "location.update", scope: Scope.TENANT },
      { code: "location.delete", scope: Scope.TENANT },
      { code: "team.create", scope: Scope.TENANT },
      { code: "team.read", scope: Scope.TENANT },
      { code: "team.update", scope: Scope.TENANT },
      { code: "team.delete", scope: Scope.TENANT },
      // Attendance
      { code: "attendance.read", scope: Scope.TENANT },
      { code: "attendance.create", scope: Scope.TENANT },
      { code: "attendance.update", scope: Scope.TENANT },
      { code: "attendance.delete", scope: Scope.TENANT },
      { code: "attendance.export", scope: Scope.TENANT },
      { code: "attendance.break.in", scope: Scope.TENANT },
      { code: "attendance.break.out", scope: Scope.TENANT },
      { code: "attendance_request.read", scope: Scope.TENANT },
      { code: "attendance_request.create", scope: Scope.TENANT },
      { code: "attendance_request.update", scope: Scope.TENANT },
      { code: "attendance_request.delete", scope: Scope.TENANT },
      { code: "attendance_request.approve", scope: Scope.TENANT },
      { code: "attendance_request.reject", scope: Scope.TENANT },
      { code: "attendance_log.read", scope: Scope.TENANT },
      { code: "attendance_log.export", scope: Scope.TENANT },
      { code: "attendance_regularization.read", scope: Scope.TENANT },
      { code: "attendance_regularization.create", scope: Scope.TENANT },
      { code: "attendance_regularization.update", scope: Scope.TENANT },
      { code: "attendance_regularization.delete", scope: Scope.TENANT },
      { code: "attendance_regularization.approve", scope: Scope.TENANT },
      { code: "attendance_regularization.reject", scope: Scope.TENANT },
      { code: "attendance_config.read", scope: Scope.TENANT },
      { code: "attendance_config.create", scope: Scope.TENANT },
      { code: "attendance_config.update", scope: Scope.TENANT },
      { code: "attendance_config.delete", scope: Scope.TENANT },
      { code: "attendance_dashboard.read", scope: Scope.TENANT },
      // Shift
      { code: "shift.read", scope: Scope.TENANT },
      { code: "shift.create", scope: Scope.TENANT },
      { code: "shift.update", scope: Scope.TENANT },
      { code: "shift.delete", scope: Scope.TENANT },
      { code: "shift.assign", scope: Scope.TENANT },
      { code: "shift.export", scope: Scope.TENANT },
      { code: "shift_request.read", scope: Scope.TENANT },
      { code: "shift_request.create", scope: Scope.TENANT },
      { code: "shift_request.update", scope: Scope.TENANT },
      { code: "shift_request.delete", scope: Scope.TENANT },
      { code: "shift_request.approve", scope: Scope.TENANT },
      { code: "shift_request.reject", scope: Scope.TENANT },
      { code: "shift_roster.read", scope: Scope.TENANT },
      { code: "shift_roster.create", scope: Scope.TENANT },
      { code: "shift_roster.update", scope: Scope.TENANT },
      { code: "shift_roster.delete", scope: Scope.TENANT },
      { code: "shift_roster.export", scope: Scope.TENANT },
      { code: "shift_assignment.read", scope: Scope.TENANT },
      { code: "shift_assignment.create", scope: Scope.TENANT },
      { code: "shift_assignment.update", scope: Scope.TENANT },
      { code: "shift_assignment.delete", scope: Scope.TENANT },
      { code: "shift_swap.read", scope: Scope.TENANT },
      { code: "shift_swap.create", scope: Scope.TENANT },
      { code: "shift_swap.update", scope: Scope.TENANT },
      { code: "shift_swap.approve", scope: Scope.TENANT },
      { code: "shift_swap.reject", scope: Scope.TENANT },
      { code: "shift_config.read", scope: Scope.TENANT },
      { code: "shift_config.create", scope: Scope.TENANT },
      { code: "shift_config.update", scope: Scope.TENANT },
      { code: "shift_config.delete", scope: Scope.TENANT },
      { code: "shift_compliance.read", scope: Scope.TENANT },
      { code: "shift_compliance.export", scope: Scope.TENANT },
      { code: "overtime.read", scope: Scope.TENANT },
      { code: "overtime.create", scope: Scope.TENANT },
      { code: "overtime.update", scope: Scope.TENANT },
      { code: "overtime.approve", scope: Scope.TENANT },
      { code: "overtime.export", scope: Scope.TENANT },
      // Leave
      { code: "leave.create", scope: Scope.SELF },
      { code: "leave.read", scope: Scope.TENANT },
      { code: "leave.update", scope: Scope.TENANT },
      { code: "leave.cancel", scope: Scope.SELF },
      { code: "leave.delete", scope: Scope.TENANT },
      { code: "leave.approve", scope: Scope.TENANT },
      { code: "leave.reject", scope: Scope.TENANT },
      { code: "leave.export", scope: Scope.TENANT },
      { code: "leave_balance.read", scope: Scope.TENANT },
      { code: "leave_balance.create", scope: Scope.TENANT },
      { code: "leave_balance.update", scope: Scope.TENANT },
      { code: "leave_balance.delete", scope: Scope.TENANT },
      { code: "leave.policy.manage", scope: Scope.TENANT },
      { code: "holiday.read", scope: Scope.TENANT },
      { code: "holiday.create", scope: Scope.TENANT },
      { code: "holiday.update", scope: Scope.TENANT },
      { code: "holiday.delete", scope: Scope.TENANT },
      { code: "restricted_leave.read", scope: Scope.TENANT },
      { code: "restricted_leave.create", scope: Scope.TENANT },
      { code: "restricted_leave.update", scope: Scope.TENANT },
      { code: "restricted_leave.delete", scope: Scope.TENANT },
      { code: "leave_type.read", scope: Scope.TENANT },
      { code: "leave_type.create", scope: Scope.TENANT },
      { code: "leave_type.update", scope: Scope.TENANT },
      { code: "leave_type.delete", scope: Scope.TENANT },
      { code: "leave_approval_rule.read", scope: Scope.TENANT },
      { code: "leave_approval_rule.create", scope: Scope.TENANT },
      { code: "leave_approval_rule.update", scope: Scope.TENANT },
      { code: "leave_approval_rule.delete", scope: Scope.TENANT },
      // Recruitment & ATS
      { code: "recruitment.read", scope: Scope.TENANT },
      { code: "recruitment.create", scope: Scope.TENANT },
      { code: "recruitment.update", scope: Scope.TENANT },
      { code: "recruitment.delete", scope: Scope.TENANT },
      { code: "candidate.read", scope: Scope.TENANT },
      { code: "candidate.create", scope: Scope.TENANT },
      { code: "candidate.update", scope: Scope.TENANT },
      { code: "candidate.delete", scope: Scope.TENANT },
      { code: "interview.read", scope: Scope.TENANT },
      { code: "interview.create", scope: Scope.TENANT },
      { code: "interview.update", scope: Scope.TENANT },
      { code: "interview.schedule", scope: Scope.TENANT },
      { code: "interview.feedback", scope: Scope.TENANT },
      { code: "onboarding.read", scope: Scope.TENANT },
      { code: "onboarding.create", scope: Scope.TENANT },
      { code: "onboarding.update", scope: Scope.TENANT },
      { code: "onboarding.delete", scope: Scope.TENANT },
      { code: "onboarding.manage", scope: Scope.TENANT },
      // Documents
      { code: "document.read", scope: Scope.TENANT },
      { code: "document.create", scope: Scope.TENANT },
      { code: "document.update", scope: Scope.TENANT },
      { code: "document.delete", scope: Scope.TENANT },
      { code: "document.download", scope: Scope.TENANT },
      { code: "employee_document.read", scope: Scope.TENANT },
      { code: "employee_document.create", scope: Scope.TENANT },
      { code: "employee_document.delete", scope: Scope.TENANT },
      // Performance & Tasks & Assets
      { code: "performance.read", scope: Scope.TENANT },
      { code: "performance.create", scope: Scope.TENANT },
      { code: "performance.update", scope: Scope.TENANT },
      { code: "performance.approve", scope: Scope.TENANT },
      { code: "task.read", scope: Scope.TENANT },
      { code: "task.create", scope: Scope.TENANT },
      { code: "task.update", scope: Scope.TENANT },
      { code: "task.delete", scope: Scope.TENANT },
      { code: "asset.read", scope: Scope.TENANT },
      { code: "asset.create", scope: Scope.TENANT },
      { code: "asset.update", scope: Scope.TENANT },
      { code: "asset.delete", scope: Scope.TENANT },
      { code: "asset.assign", scope: Scope.TENANT },
      { code: "asset.return", scope: Scope.TENANT },
      { code: "asset_category.read", scope: Scope.TENANT },
      { code: "asset_category.create", scope: Scope.TENANT },
      { code: "asset_category.update", scope: Scope.TENANT },
      { code: "asset_category.delete", scope: Scope.TENANT },
      { code: "asset_request.read", scope: Scope.TENANT },
      { code: "asset_request.create", scope: Scope.TENANT },
      { code: "asset_request.approve", scope: Scope.TENANT },
      // Full Payroll & Compensation
      { code: "dashboard.payroll.read", scope: Scope.TENANT },
      { code: "payroll.read", scope: Scope.TENANT },
      { code: "payroll.create", scope: Scope.TENANT },
      { code: "payroll.update", scope: Scope.TENANT },
      { code: "payroll.delete", scope: Scope.TENANT },
      { code: "payroll.process", scope: Scope.TENANT },
      { code: "payroll.approve", scope: Scope.TENANT },
      { code: "payroll.lock", scope: Scope.TENANT },
      { code: "payroll.unlock", scope: Scope.TENANT },
      { code: "payroll.export", scope: Scope.TENANT },
      { code: "payroll.details.read", scope: Scope.TENANT },
      { code: "payroll.details.create", scope: Scope.TENANT },
      { code: "payroll.details.update", scope: Scope.TENANT },
      { code: "payroll.details.delete", scope: Scope.TENANT },
      { code: "payroll.details.manage", scope: Scope.TENANT },
      { code: "payroll.salary.read", scope: Scope.TENANT },
      { code: "payroll.salary.manage", scope: Scope.TENANT },
      { code: "payroll.run.create", scope: Scope.TENANT },
      { code: "payroll.run.approve", scope: Scope.TENANT },
      { code: "payroll.run.process", scope: Scope.TENANT },
      { code: "payslip.read", scope: Scope.TENANT },
      { code: "payslip.create", scope: Scope.TENANT },
      { code: "payslip.update", scope: Scope.TENANT },
      { code: "payslip.delete", scope: Scope.TENANT },
      { code: "payslip.generate", scope: Scope.TENANT },
      { code: "payslip.download", scope: Scope.TENANT },
      { code: "payslip.send", scope: Scope.TENANT },
      { code: "loan.read", scope: Scope.TENANT },
      { code: "loan.create", scope: Scope.TENANT },
      { code: "loan.update", scope: Scope.TENANT },
      { code: "loan.delete", scope: Scope.TENANT },
      { code: "loan.approve", scope: Scope.TENANT },
      { code: "loan.reject", scope: Scope.TENANT },
      { code: "contract.read", scope: Scope.TENANT },
      { code: "contract.create", scope: Scope.TENANT },
      { code: "contract.update", scope: Scope.TENANT },
      { code: "contract.renew", scope: Scope.TENANT },
      { code: "contract.delete", scope: Scope.TENANT },
      { code: "income_tax.read", scope: Scope.TENANT },
      { code: "income_tax.create", scope: Scope.TENANT },
      { code: "income_tax.update", scope: Scope.TENANT },
      { code: "income_tax.approve", scope: Scope.TENANT },
      { code: "income_tax.reject", scope: Scope.TENANT },
      { code: "payroll_config.read", scope: Scope.TENANT },
      { code: "payroll_config.create", scope: Scope.TENANT },
      { code: "payroll_config.update", scope: Scope.TENANT },
      { code: "payroll_config.delete", scope: Scope.TENANT },
      // Reimbursements & Helpdesk & Exit & Policies
      { code: "reimbursement.read", scope: Scope.TENANT },
      { code: "reimbursement.create", scope: Scope.TENANT },
      { code: "reimbursement.update", scope: Scope.TENANT },
      { code: "reimbursement.delete", scope: Scope.TENANT },
      { code: "reimbursement.approve", scope: Scope.TENANT },
      { code: "reimbursement.reject", scope: Scope.TENANT },
      { code: "helpdesk.read", scope: Scope.TENANT },
      { code: "helpdesk.create", scope: Scope.TENANT },
      { code: "helpdesk.update", scope: Scope.TENANT },
      { code: "helpdesk.delete", scope: Scope.TENANT },
      { code: "helpdesk.resolve", scope: Scope.TENANT },
      { code: "helpdesk.assign", scope: Scope.TENANT },
      { code: "helpdesk.comment", scope: Scope.TENANT },
      { code: "policy.read", scope: Scope.TENANT },
      { code: "policy.create", scope: Scope.TENANT },
      { code: "policy.update", scope: Scope.TENANT },
      { code: "policy.delete", scope: Scope.TENANT },
      { code: "policy.manage", scope: Scope.TENANT },
      { code: "exit.read", scope: Scope.TENANT },
      { code: "exit.create", scope: Scope.TENANT },
      { code: "exit.update", scope: Scope.TENANT },
      { code: "exit.delete", scope: Scope.TENANT },
      { code: "exit.manage", scope: Scope.TENANT },
      { code: "referral.read", scope: Scope.TENANT },
      { code: "referral.create", scope: Scope.TENANT },
      { code: "referral.update", scope: Scope.TENANT },
      { code: "referral.delete", scope: Scope.TENANT },
      { code: "engagement.read", scope: Scope.TENANT },
      { code: "engagement.create", scope: Scope.TENANT },
      { code: "audit_log.read", scope: Scope.TENANT },
      { code: "audit_log.export", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.TENANT },
      { code: "notification.create", scope: Scope.TENANT },
      { code: "notification.update", scope: Scope.TENANT },
      { code: "notification.delete", scope: Scope.TENANT },
      { code: "notification.send", scope: Scope.TENANT },
    ],
  },

  // 3. HR Manager
  {
    code: "HR_MANAGER",
    name: "HR Manager",
    description: "HR operational management with team leadership and approval authority, excluding tenant administration",
    defaultScope: Scope.TENANT,
    permissions: [
      { code: "dashboard.hr.read", scope: Scope.TENANT },
      { code: "dashboard.manager.read", scope: Scope.TENANT },
      { code: "dashboard.employee.read", scope: Scope.TENANT },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "employee.create", scope: Scope.TENANT },
      { code: "employee.read", scope: Scope.TENANT },
      { code: "employee.update", scope: Scope.TENANT },
      { code: "employee.export", scope: Scope.TENANT },
      { code: "employee.view_personal", scope: Scope.TENANT },
      { code: "employee.view_documents", scope: Scope.TENANT },
      { code: "department.read", scope: Scope.TENANT },
      { code: "designation.read", scope: Scope.TENANT },
      { code: "location.read", scope: Scope.TENANT },
      { code: "team.read", scope: Scope.TENANT },
      // Attendance (Manage/Approve)
      { code: "attendance.read", scope: Scope.TENANT },
      { code: "attendance.create", scope: Scope.SELF },
      { code: "attendance.break.in", scope: Scope.SELF },
      { code: "attendance.break.out", scope: Scope.SELF },
      { code: "attendance_request.read", scope: Scope.TENANT },
      { code: "attendance_request.create", scope: Scope.SELF },
      { code: "attendance_request.approve", scope: Scope.TENANT },
      { code: "attendance_request.reject", scope: Scope.TENANT },
      { code: "attendance_log.read", scope: Scope.TENANT },
      { code: "attendance_regularization.read", scope: Scope.TENANT },
      { code: "attendance_regularization.create", scope: Scope.SELF },
      { code: "attendance_regularization.approve", scope: Scope.TENANT },
      { code: "attendance_regularization.reject", scope: Scope.TENANT },
      { code: "attendance_config.read", scope: Scope.TENANT },
      { code: "attendance_dashboard.read", scope: Scope.TENANT },
      // Shift (Manage/Approve)
      { code: "shift.read", scope: Scope.TENANT },
      { code: "shift_request.read", scope: Scope.TENANT },
      { code: "shift_request.create", scope: Scope.SELF },
      { code: "shift_request.update", scope: Scope.TENANT },
      { code: "shift_request.approve", scope: Scope.TENANT },
      { code: "shift_request.reject", scope: Scope.TENANT },
      { code: "shift_roster.read", scope: Scope.TENANT },
      { code: "shift_roster.update", scope: Scope.TENANT },
      { code: "shift_assignment.read", scope: Scope.TENANT },
      { code: "shift_assignment.create", scope: Scope.TENANT },
      { code: "shift_assignment.update", scope: Scope.TENANT },
      { code: "shift_swap.read", scope: Scope.TENANT },
      { code: "shift_swap.approve", scope: Scope.TENANT },
      { code: "shift_swap.reject", scope: Scope.TENANT },
      { code: "shift_config.read", scope: Scope.TENANT },
      { code: "shift_compliance.read", scope: Scope.TENANT },
      { code: "overtime.read", scope: Scope.TENANT },
      { code: "overtime.approve", scope: Scope.TENANT },
      // Leave
      { code: "leave.create", scope: Scope.SELF },
      { code: "leave.read", scope: Scope.TENANT },
      { code: "leave.approve", scope: Scope.TENANT },
      { code: "leave.reject", scope: Scope.TENANT },
      { code: "leave_balance.read", scope: Scope.TENANT },
      { code: "holiday.read", scope: Scope.TENANT },
      { code: "restricted_leave.read", scope: Scope.TENANT },
      { code: "leave_type.read", scope: Scope.TENANT },
      // Recruitment & ATS
      { code: "recruitment.read", scope: Scope.TENANT },
      { code: "candidate.read", scope: Scope.TENANT },
      { code: "interview.read", scope: Scope.TENANT },
      { code: "interview.schedule", scope: Scope.TENANT },
      { code: "interview.feedback", scope: Scope.TENANT },
      { code: "onboarding.read", scope: Scope.TENANT },
      { code: "document.read", scope: Scope.TENANT },
      { code: "employee_document.read", scope: Scope.TENANT },
      { code: "performance.read", scope: Scope.TENANT },
      { code: "performance.approve", scope: Scope.TENANT },
      { code: "task.read", scope: Scope.TENANT },
      { code: "task.create", scope: Scope.TENANT },
      { code: "task.update", scope: Scope.TENANT },
      { code: "asset.read", scope: Scope.TENANT },
      { code: "asset_category.read", scope: Scope.TENANT },
      { code: "asset_category.create", scope: Scope.TENANT },
      { code: "asset_category.update", scope: Scope.TENANT },
      { code: "asset_request.read", scope: Scope.TENANT },
      { code: "asset_request.create", scope: Scope.TENANT },
      // Payroll & Loans Overview
      { code: "dashboard.payroll.read", scope: Scope.TENANT },
      { code: "payroll.read", scope: Scope.TENANT },
      { code: "payroll.details.read", scope: Scope.TENANT },
      { code: "payslip.read", scope: Scope.TENANT },
      { code: "payslip.download", scope: Scope.TENANT },
      { code: "loan.read", scope: Scope.TENANT },
      { code: "loan.approve", scope: Scope.TENANT },
      { code: "loan.reject", scope: Scope.TENANT },
      { code: "contract.read", scope: Scope.TENANT },
      { code: "income_tax.read", scope: Scope.TENANT },
      { code: "payroll_config.read", scope: Scope.TENANT },
      { code: "reimbursement.read", scope: Scope.TENANT },
      { code: "reimbursement.create", scope: Scope.SELF },
      { code: "reimbursement.approve", scope: Scope.TENANT },
      { code: "reimbursement.reject", scope: Scope.TENANT },
      { code: "helpdesk.read", scope: Scope.TENANT },
      { code: "helpdesk.create", scope: Scope.SELF },
      { code: "helpdesk.update", scope: Scope.TENANT },
      { code: "helpdesk.resolve", scope: Scope.TENANT },
      { code: "helpdesk.assign", scope: Scope.TENANT },
      { code: "helpdesk.comment", scope: Scope.TENANT },
      { code: "policy.read", scope: Scope.TENANT },
      { code: "exit.read", scope: Scope.TENANT },
      { code: "referral.read", scope: Scope.TENANT },
      { code: "referral.create", scope: Scope.SELF },
      { code: "engagement.read", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },

  // 4. Payroll Admin
  {
    code: "PAYROLL_ADMIN",
    name: "Payroll Admin",
    description: "Full payroll management: cycles, calculation, approval, locking, payslips, tax, deductions, and financial exports",
    defaultScope: Scope.TENANT,
    permissions: [
      { code: "dashboard.payroll.read", scope: Scope.TENANT },
      { code: "dashboard.employee.read", scope: Scope.TENANT },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "employee.read", scope: Scope.TENANT },
      { code: "employee.view_salary", scope: Scope.TENANT },
      { code: "employee.view_bank_details", scope: Scope.TENANT },
      // Read-only Attendance & Shift for payroll calculation
      { code: "attendance.read", scope: Scope.TENANT },
      { code: "attendance.export", scope: Scope.TENANT },
      { code: "attendance_log.read", scope: Scope.TENANT },
      { code: "attendance_regularization.read", scope: Scope.TENANT },
      { code: "attendance_dashboard.read", scope: Scope.TENANT },
      { code: "shift.read", scope: Scope.TENANT },
      { code: "shift_roster.read", scope: Scope.TENANT },
      { code: "shift_compliance.read", scope: Scope.TENANT },
      { code: "overtime.read", scope: Scope.TENANT },
      { code: "overtime.export", scope: Scope.TENANT },
      { code: "leave.read", scope: Scope.TENANT },
      { code: "leave_balance.read", scope: Scope.TENANT },
      { code: "holiday.read", scope: Scope.TENANT },
      // Full Payroll & Compensation
      { code: "payroll.read", scope: Scope.TENANT },
      { code: "payroll.create", scope: Scope.TENANT },
      { code: "payroll.update", scope: Scope.TENANT },
      { code: "payroll.delete", scope: Scope.TENANT },
      { code: "payroll.process", scope: Scope.TENANT },
      { code: "payroll.approve", scope: Scope.TENANT },
      { code: "payroll.lock", scope: Scope.TENANT },
      { code: "payroll.unlock", scope: Scope.TENANT },
      { code: "payroll.export", scope: Scope.TENANT },
      { code: "payslip.read", scope: Scope.TENANT },
      { code: "payslip.create", scope: Scope.TENANT },
      { code: "payslip.update", scope: Scope.TENANT },
      { code: "payslip.delete", scope: Scope.TENANT },
      { code: "payslip.generate", scope: Scope.TENANT },
      { code: "payslip.download", scope: Scope.TENANT },
      { code: "payslip.send", scope: Scope.TENANT },
      { code: "loan.read", scope: Scope.TENANT },
      { code: "loan.create", scope: Scope.TENANT },
      { code: "loan.update", scope: Scope.TENANT },
      { code: "loan.delete", scope: Scope.TENANT },
      { code: "loan.approve", scope: Scope.TENANT },
      { code: "loan.reject", scope: Scope.TENANT },
      { code: "contract.read", scope: Scope.TENANT },
      { code: "contract.create", scope: Scope.TENANT },
      { code: "contract.update", scope: Scope.TENANT },
      { code: "contract.delete", scope: Scope.TENANT },
      { code: "contract.renew", scope: Scope.TENANT },
      { code: "income_tax.read", scope: Scope.TENANT },
      { code: "income_tax.create", scope: Scope.TENANT },
      { code: "income_tax.update", scope: Scope.TENANT },
      { code: "income_tax.approve", scope: Scope.TENANT },
      { code: "income_tax.reject", scope: Scope.TENANT },
      { code: "payroll_config.read", scope: Scope.TENANT },
      { code: "payroll_config.create", scope: Scope.TENANT },
      { code: "payroll_config.update", scope: Scope.TENANT },
      { code: "payroll_config.delete", scope: Scope.TENANT },
      { code: "reimbursement.read", scope: Scope.TENANT },
      { code: "reimbursement.approve", scope: Scope.TENANT },
      { code: "reimbursement.reject", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },

  // 5. Payroll Manager
  {
    code: "PAYROLL_MANAGER",
    name: "Payroll Manager",
    description: "Payroll read, calculate, and verification capabilities without full system locking or tenant administration",
    defaultScope: Scope.TENANT,
    permissions: [
      { code: "dashboard.payroll.read", scope: Scope.TENANT },
      { code: "dashboard.employee.read", scope: Scope.TENANT },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "employee.read", scope: Scope.TENANT },
      { code: "employee.view_salary", scope: Scope.TENANT },
      { code: "employee.view_bank_details", scope: Scope.TENANT },
      { code: "attendance.read", scope: Scope.TENANT },
      { code: "attendance.export", scope: Scope.TENANT },
      { code: "attendance_log.read", scope: Scope.TENANT },
      { code: "attendance_dashboard.read", scope: Scope.TENANT },
      { code: "shift.read", scope: Scope.TENANT },
      { code: "shift_roster.read", scope: Scope.TENANT },
      { code: "overtime.read", scope: Scope.TENANT },
      { code: "overtime.export", scope: Scope.TENANT },
      { code: "leave.read", scope: Scope.TENANT },
      { code: "leave_balance.read", scope: Scope.TENANT },
      { code: "holiday.read", scope: Scope.TENANT },
      { code: "payroll.read", scope: Scope.TENANT },
      { code: "payroll.process", scope: Scope.TENANT },
      { code: "payroll.export", scope: Scope.TENANT },
      { code: "payslip.read", scope: Scope.TENANT },
      { code: "payslip.download", scope: Scope.TENANT },
      { code: "loan.read", scope: Scope.TENANT },
      { code: "loan.approve", scope: Scope.TENANT },
      { code: "loan.reject", scope: Scope.TENANT },
      { code: "reimbursement.read", scope: Scope.TENANT },
      { code: "reimbursement.approve", scope: Scope.TENANT },
      { code: "reimbursement.reject", scope: Scope.TENANT },
      { code: "contract.read", scope: Scope.TENANT },
      { code: "income_tax.read", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },

  // 6. Recruiter
  {
    code: "RECRUITER",
    name: "Recruiter",
    description: "Talent acquisition access: Job requisitions, Postings, Candidates, Interviews, and Onboarding initiation",
    defaultScope: Scope.TENANT,
    permissions: [
      { code: "dashboard.recruitment.read", scope: Scope.TENANT },
      { code: "dashboard.employee.read", scope: Scope.TENANT },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "recruitment.read", scope: Scope.TENANT },
      { code: "recruitment.create", scope: Scope.TENANT },
      { code: "recruitment.update", scope: Scope.TENANT },
      { code: "recruitment.delete", scope: Scope.TENANT },
      { code: "candidate.read", scope: Scope.TENANT },
      { code: "candidate.create", scope: Scope.TENANT },
      { code: "candidate.update", scope: Scope.TENANT },
      { code: "candidate.delete", scope: Scope.TENANT },
      { code: "interview.read", scope: Scope.TENANT },
      { code: "interview.create", scope: Scope.TENANT },
      { code: "interview.update", scope: Scope.TENANT },
      { code: "interview.schedule", scope: Scope.TENANT },
      { code: "interview.feedback", scope: Scope.TENANT },
      { code: "onboarding.read", scope: Scope.TENANT },
      { code: "onboarding.create", scope: Scope.TENANT },
      { code: "onboarding.update", scope: Scope.TENANT },
      { code: "onboarding.manage", scope: Scope.TENANT },
      { code: "department.read", scope: Scope.TENANT },
      { code: "designation.read", scope: Scope.TENANT },
      { code: "referral.read", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },

  // 7. Department Manager
  {
    code: "DEPARTMENT_MANAGER",
    name: "Department Manager",
    description: "Department-scoped oversight: Department employees, attendance regularization, leave approvals, reviews, and tasks",
    defaultScope: Scope.DEPARTMENT,
    permissions: [
      { code: "dashboard.manager.read", scope: Scope.DEPARTMENT },
      { code: "dashboard.employee.read", scope: Scope.SELF },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "employee.read", scope: Scope.DEPARTMENT },
      { code: "department.read", scope: Scope.DEPARTMENT },
      { code: "designation.read", scope: Scope.TENANT },
      { code: "team.read", scope: Scope.DEPARTMENT },
      // Department Attendance
      { code: "attendance.read", scope: Scope.DEPARTMENT },
      { code: "attendance.create", scope: Scope.SELF },
      { code: "attendance.break.in", scope: Scope.SELF },
      { code: "attendance.break.out", scope: Scope.SELF },
      { code: "attendance_request.read", scope: Scope.DEPARTMENT },
      { code: "attendance_request.create", scope: Scope.SELF },
      { code: "attendance_request.approve", scope: Scope.DEPARTMENT },
      { code: "attendance_request.reject", scope: Scope.DEPARTMENT },
      { code: "attendance_log.read", scope: Scope.DEPARTMENT },
      { code: "attendance_regularization.read", scope: Scope.DEPARTMENT },
      { code: "attendance_regularization.create", scope: Scope.SELF },
      { code: "attendance_regularization.approve", scope: Scope.DEPARTMENT },
      { code: "attendance_regularization.reject", scope: Scope.DEPARTMENT },
      { code: "attendance_dashboard.read", scope: Scope.DEPARTMENT },
      // Department Shift
      { code: "shift.read", scope: Scope.DEPARTMENT },
      { code: "shift_request.read", scope: Scope.DEPARTMENT },
      { code: "shift_request.create", scope: Scope.SELF },
      { code: "shift_request.approve", scope: Scope.DEPARTMENT },
      { code: "shift_request.reject", scope: Scope.DEPARTMENT },
      { code: "shift_roster.read", scope: Scope.DEPARTMENT },
      { code: "shift_assignment.read", scope: Scope.DEPARTMENT },
      { code: "shift_assignment.create", scope: Scope.DEPARTMENT },
      { code: "shift_assignment.update", scope: Scope.DEPARTMENT },
      { code: "shift_swap.read", scope: Scope.DEPARTMENT },
      { code: "shift_swap.approve", scope: Scope.DEPARTMENT },
      { code: "shift_swap.reject", scope: Scope.DEPARTMENT },
      { code: "shift_compliance.read", scope: Scope.DEPARTMENT },
      { code: "overtime.read", scope: Scope.DEPARTMENT },
      // Leave
      { code: "leave.create", scope: Scope.SELF },
      { code: "leave.read", scope: Scope.DEPARTMENT },
      { code: "leave.approve", scope: Scope.DEPARTMENT },
      { code: "leave.reject", scope: Scope.DEPARTMENT },
      { code: "leave_balance.read", scope: Scope.DEPARTMENT },
      { code: "holiday.read", scope: Scope.TENANT },
      { code: "performance.read", scope: Scope.DEPARTMENT },
      { code: "performance.approve", scope: Scope.DEPARTMENT },
      { code: "task.read", scope: Scope.DEPARTMENT },
      { code: "task.create", scope: Scope.DEPARTMENT },
      { code: "task.update", scope: Scope.DEPARTMENT },
      { code: "reimbursement.read", scope: Scope.DEPARTMENT },
      { code: "reimbursement.create", scope: Scope.SELF },
      { code: "reimbursement.approve", scope: Scope.DEPARTMENT },
      { code: "reimbursement.reject", scope: Scope.DEPARTMENT },
      { code: "asset.read", scope: Scope.DEPARTMENT },
      { code: "asset_request.read", scope: Scope.DEPARTMENT },
      { code: "asset_request.create", scope: Scope.SELF },
      { code: "payslip.read", scope: Scope.SELF },
      { code: "payslip.download", scope: Scope.SELF },
      { code: "helpdesk.create", scope: Scope.SELF },
      { code: "helpdesk.read", scope: Scope.DEPARTMENT },
      { code: "helpdesk.update", scope: Scope.DEPARTMENT },
      { code: "helpdesk.resolve", scope: Scope.DEPARTMENT },
      { code: "helpdesk.comment", scope: Scope.DEPARTMENT },
      { code: "policy.read", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },

  // 8. Team Lead
  {
    code: "TEAM_LEAD",
    name: "Team Lead",
    description: "Team and direct-report scoped access: team attendance, timesheets, leave recommendations, reviews, and tasks",
    defaultScope: Scope.TEAM,
    permissions: [
      { code: "dashboard.manager.read", scope: Scope.TEAM },
      { code: "dashboard.employee.read", scope: Scope.SELF },
      { code: "dashboard.general.read", scope: Scope.TENANT },
      { code: "employee.read", scope: Scope.TEAM },
      // Team Attendance
      { code: "attendance.read", scope: Scope.TEAM },
      { code: "attendance.create", scope: Scope.SELF },
      { code: "attendance.break.in", scope: Scope.SELF },
      { code: "attendance.break.out", scope: Scope.SELF },
      { code: "attendance_request.read", scope: Scope.TEAM },
      { code: "attendance_request.create", scope: Scope.SELF },
      { code: "attendance_request.approve", scope: Scope.TEAM },
      { code: "attendance_request.reject", scope: Scope.TEAM },
      { code: "attendance_log.read", scope: Scope.TEAM },
      { code: "attendance_regularization.read", scope: Scope.TEAM },
      { code: "attendance_regularization.create", scope: Scope.SELF },
      { code: "attendance_regularization.approve", scope: Scope.TEAM },
      { code: "attendance_regularization.reject", scope: Scope.TEAM },
      { code: "attendance_dashboard.read", scope: Scope.TEAM },
      // Team Shift
      { code: "shift.read", scope: Scope.TEAM },
      { code: "shift_request.read", scope: Scope.TEAM },
      { code: "shift_request.create", scope: Scope.SELF },
      { code: "shift_request.approve", scope: Scope.TEAM },
      { code: "shift_request.reject", scope: Scope.TEAM },
      { code: "shift_roster.read", scope: Scope.TEAM },
      { code: "shift_assignment.read", scope: Scope.TEAM },
      { code: "shift_assignment.create", scope: Scope.TEAM },
      { code: "shift_assignment.update", scope: Scope.TEAM },
      { code: "shift_swap.read", scope: Scope.TEAM },
      { code: "shift_swap.approve", scope: Scope.TEAM },
      { code: "shift_swap.reject", scope: Scope.TEAM },
      { code: "shift_compliance.read", scope: Scope.TEAM },
      { code: "overtime.read", scope: Scope.TEAM },
      // Leave
      { code: "leave.create", scope: Scope.SELF },
      { code: "leave.read", scope: Scope.TEAM },
      { code: "leave.approve", scope: Scope.TEAM },
      { code: "leave_balance.read", scope: Scope.TEAM },
      { code: "holiday.read", scope: Scope.TENANT },
      { code: "performance.read", scope: Scope.TEAM },
      { code: "task.read", scope: Scope.TEAM },
      { code: "task.create", scope: Scope.TEAM },
      { code: "task.update", scope: Scope.TEAM },
      { code: "reimbursement.create", scope: Scope.SELF },
      { code: "reimbursement.read", scope: Scope.TEAM },
      { code: "helpdesk.create", scope: Scope.SELF },
      { code: "helpdesk.read", scope: Scope.TEAM },
      { code: "helpdesk.comment", scope: Scope.TEAM },
      { code: "policy.read", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },

  // 9. Employee (STRICT Self-Service ONLY)
  {
    code: "EMPLOYEE",
    name: "Employee",
    description: "Self-service access to own dashboard, attendance, timesheet, leaves, payslips, assets, requests, and company policies",
    defaultScope: Scope.SELF,
    permissions: [
      { code: "dashboard.employee.read", scope: Scope.SELF },
      { code: "employee.read", scope: Scope.SELF },
      { code: "employee.view_personal", scope: Scope.SELF },
      { code: "employee.view_documents", scope: Scope.SELF },
      // Self Attendance
      { code: "attendance.read", scope: Scope.SELF },
      { code: "attendance.create", scope: Scope.SELF },
      { code: "attendance.break.in", scope: Scope.SELF },
      { code: "attendance.break.out", scope: Scope.SELF },
      { code: "attendance_request.create", scope: Scope.SELF },
      { code: "attendance_request.read", scope: Scope.SELF },
      { code: "attendance_regularization.create", scope: Scope.SELF },
      { code: "attendance_regularization.read", scope: Scope.SELF },
      // Self Shift
      { code: "shift.read", scope: Scope.SELF },
      { code: "shift_request.create", scope: Scope.SELF },
      { code: "shift_request.read", scope: Scope.SELF },
      { code: "shift_roster.read", scope: Scope.SELF },
      { code: "shift_swap.create", scope: Scope.SELF },
      { code: "shift_swap.read", scope: Scope.SELF },
      { code: "overtime.read", scope: Scope.SELF },
      // Leave
      { code: "leave.create", scope: Scope.SELF },
      { code: "leave.read", scope: Scope.SELF },
      { code: "leave.cancel", scope: Scope.SELF },
      { code: "leave_balance.read", scope: Scope.SELF },
      { code: "holiday.read", scope: Scope.TENANT },
      // Payroll Self-Service
      { code: "payslip.read", scope: Scope.SELF },
      { code: "payslip.download", scope: Scope.SELF },
      { code: "loan.read", scope: Scope.SELF },
      { code: "loan.create", scope: Scope.SELF },
      { code: "reimbursement.create", scope: Scope.SELF },
      { code: "reimbursement.read", scope: Scope.SELF },
      // Self Helpdesk & Documents & Tasks
      { code: "document.read", scope: Scope.SELF },
      { code: "employee_document.read", scope: Scope.SELF },
      { code: "performance.read", scope: Scope.SELF },
      { code: "task.read", scope: Scope.SELF },
      { code: "task.update", scope: Scope.SELF },
      { code: "asset.read", scope: Scope.SELF },
      { code: "asset_request.create", scope: Scope.SELF },
      { code: "asset_request.read", scope: Scope.SELF },
      { code: "helpdesk.create", scope: Scope.SELF },
      { code: "helpdesk.read", scope: Scope.SELF },
      { code: "helpdesk.comment", scope: Scope.SELF },
      { code: "policy.read", scope: Scope.TENANT },
      { code: "referral.create", scope: Scope.SELF },
      { code: "referral.read", scope: Scope.SELF },
      { code: "engagement.read", scope: Scope.TENANT },
      { code: "notification.read", scope: Scope.SELF },
      { code: "notification.update", scope: Scope.SELF },
      { code: "settings.about.read", scope: Scope.TENANT },
      { code: "settings.privacy_policy.read", scope: Scope.TENANT },
    ],
  },
];

@Injectable()
export class TenantAuthService implements OnModuleInit {
  private readonly logger = new Logger(TenantAuthService.name);

  constructor(
    @InjectRepository(User)
    private platformRepo: Repository<User>,
    public connectionManager: ConnectionManagerService,
    private utils: UtilsService,
    public redisService: RedisService,
    private otpService: OtpService
  ) {}

  async onModuleInit() {
    this.logger.log("TenantAuthService RBAC engine initialized");
  }

  async seedTenantPermissionsAndRoles(dbName: string, tenantId?: string) {
    return this.seedPermissionsAndRoles(dbName, tenantId);
  }

  /**
   * Seeds all permissions and the 9 default system roles into the tenant database
   */
  async seedPermissionsAndRoles(dbName: string, tenantId?: string) {
    if (!dbName) throw new BadRequestException("Database name is required for seeding");

    try {
      const connection = await this.connectionManager.getConnection(dbName);
      const permRepo = connection.getRepository(TenantPermission);
      const roleRepo = connection.getRepository(TenantRole);
      const rpRepo = connection.getRepository(TenantRolePermission);

      // 1. Seed or Update Permissions Catalog
      const existingPerms = await permRepo.find();
      const existingPermMap = new Map<string, TenantPermission>();
      existingPerms.forEach((p) => { if (p.code) existingPermMap.set(p.code, p); });

      const permsToSave: TenantPermission[] = [];
      for (const pSeed of ALL_PERMISSIONS) {
        if (!existingPermMap.has(pSeed.code)) {
          const perm = permRepo.create({
            code: pSeed.code,
            name: pSeed.name,
            module: pSeed.module,
            resource: pSeed.resource,
            action: pSeed.action,
            description: pSeed.description,
            is_system_permission: true,
            is_sensitive: pSeed.is_sensitive || false,
          });
          permsToSave.push(perm);
        } else {
          // Update details if changed
          const existing = existingPermMap.get(pSeed.code)!;
          existing.name = pSeed.name;
          existing.module = pSeed.module;
          existing.resource = pSeed.resource;
          existing.action = pSeed.action;
          existing.description = pSeed.description;
          existing.is_sensitive = pSeed.is_sensitive || false;
          permsToSave.push(existing);
        }
      }

      if (permsToSave.length > 0) {
        await permRepo.save(permsToSave);
      }

      // Re-fetch all permissions map
      const allDbPerms = await permRepo.find();
      const permMap = new Map<string, TenantPermission>();
      allDbPerms.forEach((p) => { if (p.code) permMap.set(p.code, p); });

      // 2. Seed Default Nine Roles
      for (const rSeed of DEFAULT_NINE_ROLES) {
        let role = await roleRepo.findOne({ where: { code: rSeed.code } });
        if (!role) {
          role = roleRepo.create({
            code: rSeed.code,
            name: rSeed.name,
            description: rSeed.description,
            is_system_role: true,
          });
          role = await roleRepo.save(role);
        } else {
          role.name = rSeed.name;
          role.description = rSeed.description;
          await roleRepo.save(role);
        }

        // Fetch current role permissions
        const currentRPs = await rpRepo.find({
          where: { role: { id: role.id } },
          relations: ["permission"],
        });
        const currentRPMap = new Map<string, TenantRolePermission>();
        const targetPermCodes = new Set(rSeed.permissions.map((p) => p.code));

        // Delete any role permissions not in current seed definition for this system role
        const rpsToDelete: TenantRolePermission[] = [];
        currentRPs.forEach((rp) => {
          if (rp.permission?.code) {
            if (!targetPermCodes.has(rp.permission.code)) {
              rpsToDelete.push(rp);
            } else {
              currentRPMap.set(rp.permission.code, rp);
            }
          }
        });

        if (rpsToDelete.length > 0) {
          await rpRepo.remove(rpsToDelete);
        }

        const rpsToSave: TenantRolePermission[] = [];
        for (const pConfig of rSeed.permissions) {
          const permEntity = permMap.get(pConfig.code);
          if (!permEntity) continue;

          const scopeVal = pConfig.scope || rSeed.defaultScope || Scope.TENANT;
          const existingRp = currentRPMap.get(pConfig.code);

          if (!existingRp) {
            const rp = rpRepo.create({
              role: { id: role.id } as TenantRole,
              permission: permEntity,
              scope: scopeVal,
            });
            rpsToSave.push(rp);
          } else if (existingRp.scope !== scopeVal) {
            existingRp.scope = scopeVal;
            rpsToSave.push(existingRp);
          }
        }

        if (rpsToSave.length > 0) {
          await rpRepo.save(rpsToSave);
        }
      }

      // Invalidate all caches for this tenant
      await this.redisService.invalidateTenantAuth(dbName);

      return {
        success: true,
        message: "Enterprise RBAC catalog and 9 default roles seeded successfully",
        totalPermissions: allDbPerms.length,
        totalRoles: DEFAULT_NINE_ROLES.length,
      };
    } catch (e: any) {
      this.logger.error(`Failed to seed RBAC for DB ${dbName}: ${e.message}`);
      throw e;
    }
  }

  async createTenantUser(dto: createTenantUserDto & { dbName?: string }) {
    try {
      let dbName = dto.dbName;

      if (!dbName && dto.tenantId) {
        const tenantDetail = await this.platformRepo.findOne({
          where: [{ tenant_id: dto.tenantId }, { id: dto.tenantId }],
        });
        if (tenantDetail && tenantDetail.db_name) {
          dbName = tenantDetail.db_name;
        }
      }

      if (!dbName && dto.tenantId) {
        try {
          const defaultConn = await this.connectionManager.getConnection(
            process.env.PG_DB || "postgres"
          );
          const tenantRows = await defaultConn.query(
            `SELECT database_name FROM tenants WHERE id::text = $1 OR tenant_code ILIKE $1 OR domain ILIKE $1 LIMIT 1`,
            [dto.tenantId]
          );
          if (tenantRows && tenantRows.length > 0 && tenantRows[0].database_name) {
            dbName = tenantRows[0].database_name;
          }
        } catch (tErr: any) {
          this.logger.warn(`Could not resolve database_name from tenants table: ${tErr.message}`);
        }
      }

      if (!dbName) {
        throw new BadRequestException("Tenant not found or has no database configured");
      }

      const connection = await this.connectionManager.getConnection(dbName);
      const tenantUserRepo = connection.getRepository(TenantUser);
      const roleRepo = connection.getRepository(TenantRole);

      const existingTenantUser = await tenantUserRepo.findOne({
        where: { email: dto.email },
      });

      if (existingTenantUser) {
        throw new BadRequestException("Tenant user already exists with this email");
      }

      // Resolve role entity safely
      let roleEntity: TenantRole | null = null;
      if (dto.role) {
        const isUuid =
          /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
            dto.role
          );
        if (isUuid) {
          roleEntity = await roleRepo.findOne({ where: { id: dto.role } });
        }
        if (!roleEntity) {
          const normalizedCode = dto.role.toUpperCase().replace(/\s+/g, "_");
          roleEntity = await roleRepo.findOne({
            where: [
              { code: normalizedCode },
              { code: dto.role },
              { name: dto.role },
            ],
          });
        }
      }
      if (!roleEntity) {
        roleEntity = await roleRepo.findOne({ where: { code: "EMPLOYEE" } });
      }

      const rawPassword = dto.password || this.utils.generateTempPassword();
      const hashedPassword = await this.utils.hashPassword(rawPassword);

      const user = tenantUserRepo.create({
        user_id: dto.userId || dto.employeeId,
        email: dto.email,
        password: hashedPassword,
        role: roleEntity || undefined,
        phone: dto.phone,
        first_name: dto.firstName,
        last_name: dto.lastName,
        designation: dto.designation,
        department: dto.department,
        employee_id: dto.employeeId,
        tenant_id: dto.tenantId,
        is_active: true,
      });

      const savedUser = await tenantUserRepo.save(user);

      if (roleEntity && roleEntity.id) {
        await this.assignRole({ userId: savedUser.id, roleId: roleEntity.id }, dbName);
      }

      // Synchronize with Central Platform User Registry
      try {
        const controlConn = await this.connectionManager.getConnection("postgres");
        const normalizedEmail = (savedUser.email || "").trim().toLowerCase();
        const userType =
          savedUser.designation === "Tenant Owner" ||
          savedUser.designation === "Admin" ||
          savedUser.designation === "HR Manager"
            ? "TENANT_ADMIN"
            : "EMPLOYEE";
        const username = `${savedUser.first_name || ""} ${savedUser.last_name || ""}`.trim() || null;

        await controlConn.query(
          `INSERT INTO platform_users (
             tenant_id, tenant_user_id, email, normalized_email, username, user_type, status, is_active, email_verified, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', true, true, NOW(), NOW())
           ON CONFLICT (tenant_id, normalized_email)
           DO UPDATE SET
             tenant_user_id = EXCLUDED.tenant_user_id,
             email = EXCLUDED.email,
             username = EXCLUDED.username,
             user_type = EXCLUDED.user_type,
             status = 'ACTIVE',
             is_active = true,
             updated_at = NOW()`,
          [savedUser.tenant_id, savedUser.id, savedUser.email, normalizedEmail, username, userType]
        );
      } catch (syncErr: any) {
        this.logger.warn(`Failed to sync newly created tenant user to platform_users: ${syncErr.message}`);
      }

      return {
        success: true,
        message: "Tenant user created successfully",
        userId: savedUser.id,
      };
    } catch (error: any) {
      this.logger.error(`Create Tenant User Error: ${error.message}`);
      throw new BadRequestException(error.message || "Error creating tenant user");
    }
  }

  async tenantUserLogin(dbName: string, identifier: string, plain: string, targetTenantId?: string) {
    if (!dbName) throw new UnauthorizedException("Database context missing");

    const connection = await this.connectionManager.getConnection(dbName);
    const tenantUserRepo = connection.getRepository(TenantUser);

    const cleanIdentifier = String(identifier || "").trim().toLowerCase();
    const cleanPhone = cleanIdentifier.replace(/\D/g, "");

    const query = tenantUserRepo
      .createQueryBuilder("user")
      .leftJoinAndSelect("user.role", "role")
      .leftJoinAndSelect("role.permissions", "rolePermissions")
      .leftJoinAndSelect("rolePermissions.permission", "permission");

    if (targetTenantId) {
      query.andWhere("user.tenant_id = :targetTenantId", { targetTenantId });
    }

    if (cleanIdentifier.includes("@")) {
      query.andWhere("LOWER(user.email) = :identifier", { identifier: cleanIdentifier });
    } else if (cleanPhone && cleanPhone.length >= 7) {
      query.andWhere("(user.phone = :identifier OR user.phone = :cleanPhone OR user.employee_id = :identifier)", {
        identifier: cleanIdentifier,
        cleanPhone,
      });
    } else {
      query.andWhere("(LOWER(user.email) = :identifier OR user.employee_id = :identifier OR user.phone = :identifier)", {
        identifier: cleanIdentifier,
      });
    }

    const tenantUser = await query.getOne();

    if (!tenantUser) throw new UnauthorizedException("Invalid email or password");

    const isPasswordValid = await this.utils.verifyPassword(tenantUser.password, plain);
    if (!isPasswordValid) throw new UnauthorizedException("Invalid email or password");

    if (!tenantUser.is_active || tenantUser.is_deleted) {
      throw new UnauthorizedException("Account is inactive or suspended");
    }

    const authDetails = await this.getUserAuthorizationDetails(tenantUser.id, dbName);
    const effectivePermissionCodes = authDetails.permissions.map((p: any) =>
      typeof p === "string" ? p : p.key || p.code
    );

    const payload = this.utils.buildTenantUserPayload(tenantUser, effectivePermissionCodes);
    const tokens = await this.utils.generateTokens(tenantUser.id, payload, dbName);

    let tenantInfo: any = undefined;
    try {
      const controlConn = await this.connectionManager.getConnection("postgres");
      const queryTenantId = tenantUser.tenant_id || targetTenantId;
      const tenantRows = queryTenantId
        ? await controlConn.query(
            `SELECT id, tenant_code, tenant_name, company_name, domain, COALESCE(db_strategy, 'SHARED') AS database_mode FROM tenants WHERE id::text = $1 LIMIT 1`,
            [queryTenantId]
          )
        : await controlConn.query(
            `SELECT id, tenant_code, tenant_name, company_name, domain, COALESCE(db_strategy, 'SHARED') AS database_mode FROM tenants WHERE LOWER(tenant_code) = $1 OR LOWER(domain) = $1 LIMIT 1`,
            [String(dbName).toLowerCase()]
          );
      if (tenantRows.length > 0) {
        const t = tenantRows[0];
        tenantInfo = {
          id: t.id,
          code: t.tenant_code || t.domain,
          name: t.company_name || t.tenant_name,
          domain: t.domain,
          database_mode: t.database_mode || "SHARED",
        };
      }
    } catch (_) {}

    return {
      success: true,
      message: "Signed in successfully",
      data: tokens,
      user: authDetails.user,
      tenant: tenantInfo,
      roles: authDetails.roles,
      permissions: authDetails.permissions,
      scopes: authDetails.scopes,
      dashboards: authDetails.dashboards,
    };
  }

  async getUserProfile(userId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const tenantUserRepo = connection.getRepository(TenantUser);
    const user = await tenantUserRepo.findOne({
      where: [{ id: userId }, { user_id: userId }, { email: userId }],
      relations: ["role"],
    });
    if (!user) throw new NotFoundException("User profile not found");
    const { password, ...safeUser } = user as any;
    return safeUser;
  }


  async verifySessionOtp(challengeId: string, otp: string, dbName: string) {
    const { challenge, user } = await this.otpService.verifyChallenge({
      challengeId,
      otp,
      dbName,
    });

    const payload = this.utils.buildTenantUserPayload(user);
    const tokens = await this.utils.generateTokens(user.id, payload, dbName);

    const authDetails = await this.getUserAuthorizationDetails(user.id, dbName);

    return {
      success: true,
      message: "Session successfully restored",
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
      user: {
        id: user.id,
        userId: user.user_id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        employeeId: user.employee_id,
        tenantId: user.tenant_id,
        department: user.department,
        designation: user.designation,
      },
      roles: authDetails.roles,
      permissions: authDetails.permissions,
      scopes: authDetails.scopes,
      dashboards: authDetails.dashboards,
    };
  }

  async resendSessionOtp(challengeId: string, dbName: string) {
    const recovery = await this.otpService.resendOtp({
      challengeId,
      dbName,
    });
    return {
      success: true,
      message: recovery.message,
      recovery,
    };
  }

  async resolveTenant(identifier: string) {
    if (!identifier || typeof identifier !== "string") {
      throw new BadRequestException("Tenant identifier or company code is required");
    }

    const cleanId = identifier.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");

    try {
      const res = await fetch(`http://hrms_tenant_service:3010/api/tenant/resolve?identifier=${encodeURIComponent(cleanId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.tenant) {
          return {
            success: true,
            tenant: {
              id: data.tenant.id,
              domain: data.tenant.domain || cleanId,
              companyName: data.tenant.company_name || data.tenant.name || cleanId.toUpperCase(),
              logo: data.tenant.logo || data.tenant.branding?.logo || null,
              isActive: data.tenant.is_active !== false,
            },
          };
        }
      }
    } catch (err: any) {
      console.warn("[TenantAuthService] Tenant resolver via tenant-service fallback:", err.message);
    }

    // Default tenant metadata fallback
    return {
      success: true,
      tenant: {
        id: cleanId,
        domain: cleanId,
        companyName: cleanId.charAt(0).toUpperCase() + cleanId.slice(1) + " Technologies",
        logo: null,
        isActive: true,
      },
    };
  }

  async refreshTenantToken(refreshToken: string, dbName: string) {
    const tokens = await this.utils.refreshTokenTenant(refreshToken, dbName);
    return {
      success: true,
      message: "Token refreshed successfully",
      data: tokens,
    };
  }

  async logout(userId: string, jti: string, dbName: string) {
    if (jti) await this.redisService.blacklistToken(jti, 86400);
    if (dbName && userId) await this.redisService.invalidateTenantAuth(dbName, userId);
    return { success: true, message: "Logged out successfully" };
  }

  // --- ROLE MANAGEMENT ---

  async findAllRoles(dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const roleRepo = connection.getRepository(TenantRole);
    return roleRepo.find({
      relations: ["permissions", "permissions.permission"],
      order: { created_at: "ASC" },
    });
  }

  async findById(id: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const roleRepo = connection.getRepository(TenantRole);
    return roleRepo.findOne({
      where: { id },
      relations: ["permissions", "permissions.permission"],
    });
  }

  async createRole(req: any, dto: createTenantRoleDto) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const roleRepo = connection.getRepository(TenantRole);

    const code = dto.name.toUpperCase().replace(/\s+/g, "_");
    const role = roleRepo.create({
      code,
      name: dto.name,
      description: dto.description || "",
      is_system_role: false,
    });

    await roleRepo.save(role);

    if (dto.permissionIds && dto.permissionIds.length > 0) {
      const rpRepo = connection.getRepository(TenantRolePermission);
      const rps = dto.permissionIds.map((pid) =>
        rpRepo.create({
          role: { id: role.id } as TenantRole,
          permission: { id: pid } as TenantPermission,
          scope: Scope.TENANT,
        })
      );
      await rpRepo.save(rps);
    }

    await this.redisService.invalidateTenantAuth(dbName);
    return this.findById(role.id, dbName);
  }

  async updateRole(id: string, dto: { name?: string; description?: string; is_active?: boolean }, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const roleRepo = connection.getRepository(TenantRole);

    const role = await roleRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException("Role not found");

    if (dto.name) {
      role.name = dto.name;
      if (!role.is_system_role) {
        role.code = dto.name.toUpperCase().replace(/\s+/g, "_");
      }
    }
    if (dto.description !== undefined) role.description = dto.description;
    if (dto.is_active !== undefined) role.is_active = dto.is_active;

    await roleRepo.save(role);
    await this.redisService.invalidateTenantAuth(dbName);

    return { success: true, message: "Role updated successfully", role };
  }

  async cloneRole(roleId: string, newRoleName: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const roleRepo = connection.getRepository(TenantRole);
    const rpRepo = connection.getRepository(TenantRolePermission);

    const sourceRole = await roleRepo.findOne({
      where: { id: roleId },
      relations: ["permissions", "permissions.permission"],
    });

    if (!sourceRole) throw new NotFoundException("Source role not found");

    const code = newRoleName.toUpperCase().replace(/\s+/g, "_") + "_COPY";
    const newRole = roleRepo.create({
      code,
      name: newRoleName,
      description: `Cloned from ${sourceRole.name}`,
      is_system_role: false,
      is_active: true,
    });

    const savedRole = await roleRepo.save(newRole);

    if (sourceRole.permissions && sourceRole.permissions.length > 0) {
      const clonedRps = sourceRole.permissions.map((rp) =>
        rpRepo.create({
          role: savedRole,
          permission: rp.permission,
          scope: rp.scope || Scope.TENANT,
        })
      );
      await rpRepo.save(clonedRps);
    }

    await this.redisService.invalidateTenantAuth(dbName);
    return this.findById(savedRole.id, dbName);
  }

  async deleteRole(roleId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const roleRepo = connection.getRepository(TenantRole);
    const rolePermissionRepo = connection.getRepository(TenantRolePermission);
    const userRoleRepo = connection.getRepository(TenantUserRole);

    const role = await roleRepo.findOne({ where: { id: roleId } });
    if (!role) throw new NotFoundException("Role not found");

    if (role.is_system_role || role.code === "TENANT_OWNER" || role.code === "EMPLOYEE") {
      throw new BadRequestException("Core system roles cannot be deleted");
    }

    await rolePermissionRepo.delete({ role: { id: roleId } });
    await userRoleRepo.delete({ role: { id: roleId } });
    await roleRepo.delete({ id: roleId });

    await this.redisService.invalidateTenantAuth(dbName);
    return { success: true, message: "Role deleted successfully" };
  }

  async getRoleUsers(roleId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userRoleRepo = connection.getRepository(TenantUserRole);
    return userRoleRepo.find({
      where: { role: { id: roleId } },
      relations: ["user"],
    });
  }

  async updateRolePermissionsWithScopes(
    roleId: string,
    permissionsList: Array<{ permissionId: string; scope?: string }>,
    dbName: string
  ) {
    const connection = await this.connectionManager.getConnection(dbName);
    const rpRepo = connection.getRepository(TenantRolePermission);

    await rpRepo.delete({ role: { id: roleId } });

    if (permissionsList && permissionsList.length > 0) {
      const rpsToSave: any[] = [];
      for (const item of permissionsList) {
        const rp = rpRepo.create({
          role: { id: roleId } as any,
          permission: { id: item.permissionId } as any,
          scope: (item.scope || Scope.TENANT) as any,
        } as any);
        rpsToSave.push(rp);
      }
      await rpRepo.save(rpsToSave);
    }

    await this.redisService.invalidateTenantAuth(dbName);
    return { success: true, message: "Role permissions and scopes updated successfully" };
  }

  // --- USER PERMISSION OVERRIDES ---

  async setUserOverride(
    dto: {
      userId: string;
      permissionId: string;
      effect: "ALLOW" | "DENY";
      scope?: string;
      reason?: string;
    },
    dbName: string
  ) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userPermRepo = connection.getRepository(TenantUserPermission);
    const userRepo = connection.getRepository(TenantUser);
    const permRepo = connection.getRepository(TenantPermission);

    const user = await userRepo.findOne({
      where: [{ id: dto.userId }, { user_id: dto.userId }],
    });
    if (!user) throw new NotFoundException("Tenant user not found");

    const permission = await permRepo.findOne({ where: { id: dto.permissionId } });
    if (!permission) throw new NotFoundException("Permission not found");

    // Remove existing override for this user + permission
    await userPermRepo.delete({
      user: { id: user.id },
      permission: { id: permission.id },
    });

    const override = userPermRepo.create({
      user: { id: user.id } as any,
      permission: { id: permission.id } as any,
      effect: dto.effect || "ALLOW",
      scope: dto.scope || undefined,
      reason: dto.reason || "",
    } as any);

    await userPermRepo.save(override);

    await this.redisService.invalidateTenantAuth(dbName, user.id);
    await this.redisService.invalidateTenantAuth(dbName, user.user_id);

    return { success: true, message: "User permission override saved successfully", override };
  }

  async deleteUserOverride(userId: string, permissionId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userPermRepo = connection.getRepository(TenantUserPermission);
    const userRepo = connection.getRepository(TenantUser);

    const user = await userRepo.findOne({
      where: [{ id: userId }, { user_id: userId }],
    });

    if (user) {
      await userPermRepo.delete({
        user: { id: user.id },
        permission: { id: permissionId },
      });
      await this.redisService.invalidateTenantAuth(dbName, user.id);
      await this.redisService.invalidateTenantAuth(dbName, user.user_id);
    }

    return { success: true, message: "User override removed successfully" };
  }

  async getUserOverrides(userId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userPermRepo = connection.getRepository(TenantUserPermission);
    const userRepo = connection.getRepository(TenantUser);

    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(userId);
    const whereConditions: any[] = [{ email: userId }, { employee_id: userId }];
    if (isUuid) {
      whereConditions.unshift({ id: userId }, { user_id: userId });
    }

    const user = await userRepo.findOne({
      where: whereConditions,
    });

    if (!user) return [];

    return userPermRepo.find({
      where: { user: { id: user.id } },
      relations: ["permission"],
    });
  }

  // --- USER PERMISSIONS (INHERITED + DIRECT OVERRIDES) ---

  async getUserPermissions(userId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const tenantUserRepo = connection.getRepository(TenantUser);

    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(userId);
    const whereConditions: any[] = [{ email: userId }, { employee_id: userId }];
    if (isUuid) {
      whereConditions.unshift({ id: userId }, { user_id: userId });
    }

    const user = await tenantUserRepo.findOne({
      where: whereConditions,
      relations: ["role", "role.permissions", "role.permissions.permission"],
    });

    if (!user) {
      return {
        success: true,
        userId,
        inherited: [],
        direct: [],
        denied: [],
        effective: [],
        roles: [],
      };
    }

    // 1. Inherited permissions from assigned roles
    const userRoles = await this.getUserRoles(user.id, dbName);
    const inheritedCodes = new Set<string>();

    if (user.role?.permissions) {
      user.role.permissions.forEach((rp) => {
        if (rp.permission?.code) inheritedCodes.add(rp.permission.code);
      });
    }

    userRoles.forEach((ur: any) => {
      ur.role?.permissions?.forEach((rp: any) => {
        if (rp.permission?.code) inheritedCodes.add(rp.permission.code);
      });
    });

    // 2. Direct overrides (ALLOW / DENY)
    const overrides = await this.getUserOverrides(user.id, dbName);
    const directCodes: string[] = [];
    const deniedCodes: string[] = [];

    overrides.forEach((o) => {
      if (o.permission?.code) {
        if (o.effect === "ALLOW") {
          directCodes.push(o.permission.code);
        } else if (o.effect === "DENY") {
          deniedCodes.push(o.permission.code);
        }
      }
    });

    // 3. Effective permissions
    const effective = new Set<string>([...inheritedCodes, ...directCodes]);
    deniedCodes.forEach((d) => effective.delete(d));

    return {
      success: true,
      userId: user.id,
      inherited: Array.from(inheritedCodes),
      direct: directCodes,
      denied: deniedCodes,
      effective: Array.from(effective),
      roles: userRoles.map((ur: any) => ur.role).filter(Boolean),
    };
  }

  async updateUserPermissions(userId: string, permissions: string[], dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const tenantUserRepo = connection.getRepository(TenantUser);
    const userPermRepo = connection.getRepository(TenantUserPermission);
    const permRepo = connection.getRepository(TenantPermission);

    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(userId);
    const whereConditions: any[] = [{ email: userId }, { employee_id: userId }];
    if (isUuid) {
      whereConditions.unshift({ id: userId }, { user_id: userId });
    }

    const user = await tenantUserRepo.findOne({ where: whereConditions });
    if (!user) throw new NotFoundException("Tenant user not found");

    // Remove existing ALLOW overrides for this user
    const currentOverrides = await userPermRepo.find({
      where: { user: { id: user.id } },
      relations: ["permission"],
    });

    for (const ov of currentOverrides) {
      if (ov.effect === "ALLOW") {
        await userPermRepo.delete({ id: ov.id });
      }
    }

    // Lookup permissions by code or id
    const allDbPerms = await permRepo.find();
    const permMap = new Map<string, TenantPermission>();
    allDbPerms.forEach((p) => {
      if (p.code) permMap.set(p.code, p);
      if (p.id) permMap.set(p.id, p);
    });

    // Save new ALLOW overrides
    const newOverrides: TenantUserPermission[] = [];
    for (const permKey of permissions) {
      const perm = permMap.get(permKey);
      if (perm) {
        newOverrides.push(
          userPermRepo.create({
            user,
            permission: perm,
            effect: "ALLOW",
            scope: Scope.TENANT,
          })
        );
      }
    }

    if (newOverrides.length > 0) {
      await userPermRepo.save(newOverrides);
    }

    await this.redisService.invalidateTenantAuth(dbName, user.id);
    await this.redisService.invalidateTenantAuth(dbName, user.user_id);

    return {
      success: true,
      message: "User permissions updated successfully",
      direct: permissions,
    };
  }

  // --- USER ROLE ASSIGNMENT ---

  async assignRole(dto: AssignTenantRoleToUserDto, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userRoleRepo = connection.getRepository(TenantUserRole);
    const roleRepo = connection.getRepository(TenantRole);
    const userRepo = connection.getRepository(TenantUser);

    let roleId = dto.roleId;
    const isRoleUuid =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
        roleId
      );
    if (!isRoleUuid) {
      const normalizedCode = roleId.toUpperCase().replace(/\s+/g, "_");
      const foundRole = await roleRepo.findOne({
        where: [{ code: normalizedCode }, { code: roleId }, { name: roleId }],
      });
      if (foundRole) roleId = foundRole.id;
    }

    if (!dto.userId) {
      throw new BadRequestException("User ID is required to assign role");
    }

    const userId = dto.userId;
    const isUserUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(userId);
    const userConditions: any[] = [{ email: userId }, { employee_id: userId }];
    if (isUserUuid) {
      userConditions.unshift({ id: userId }, { user_id: userId });
    }

    const user = await userRepo.findOne({ where: userConditions });
    if (!user) throw new NotFoundException("Tenant user not found");

    const existing = await userRoleRepo.findOne({
      where: {
        user: { id: user.id },
        role: { id: roleId },
      },
    });

    if (!existing) {
      const userRole = userRoleRepo.create({
        user: { id: user.id } as TenantUser,
        role: { id: roleId } as TenantRole,
      });
      await userRoleRepo.save(userRole);
    }

    await this.redisService.invalidateTenantAuth(dbName, user.id);
    await this.redisService.invalidateTenantAuth(dbName, user.user_id);

    return { success: true, message: "Role assigned successfully" };
  }

  async unassignRole(userId: string, roleId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userRoleRepo = connection.getRepository(TenantUserRole);
    const userRepo = connection.getRepository(TenantUser);
    const roleRepo = connection.getRepository(TenantRole);

    const isUserUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(userId);
    const userConditions: any[] = [{ email: userId }, { employee_id: userId }];
    if (isUserUuid) {
      userConditions.unshift({ id: userId }, { user_id: userId });
    }

    const user = await userRepo.findOne({ where: userConditions });
    if (!user) throw new NotFoundException("Tenant user not found");

    let actualRoleId = roleId;
    const isRoleUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(roleId);
    if (!isRoleUuid) {
      const foundRole = await roleRepo.findOne({
        where: [{ code: roleId.toUpperCase().replace(/\s+/g, "_") }, { code: roleId }, { name: roleId }],
      });
      if (foundRole) actualRoleId = foundRole.id;
    }

    await userRoleRepo.delete({
      user: { id: user.id },
      role: { id: actualRoleId },
    });

    await this.redisService.invalidateTenantAuth(dbName, user.id);
    await this.redisService.invalidateTenantAuth(dbName, user.user_id);
    return { success: true, message: "Role unassigned successfully" };
  }

  async updateRolePermissions(req: any, dto: AssignedTenantPermissionToRoleDto) {
    const dbName = req.dbName || req.tenant?.database_name;
    const permissionsWithScopes = (dto.permissionIds || []).map((pid) => ({
      permissionId: pid,
      scope: Scope.TENANT,
    }));
    return this.updateRolePermissionsWithScopes(dto.roleId, permissionsWithScopes, dbName);
  }

  async getUserRoles(userId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const userRoleRepo = connection.getRepository(TenantUserRole);
    const userRepo = connection.getRepository(TenantUser);

    const isUserUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(userId);
    const userConditions: any[] = [{ email: userId }, { employee_id: userId }];
    if (isUserUuid) {
      userConditions.unshift({ id: userId }, { user_id: userId });
    }

    const user = await userRepo.findOne({ where: userConditions });
    const targetUserId = user ? user.id : userId;

    let roles = await userRoleRepo.find({
      where: { user: { id: targetUserId } },
      relations: ["role", "role.permissions", "role.permissions.permission"],
    });

    if (!roles.length && user?.user_id) {
      roles = await userRoleRepo.find({
        where: { user: { user_id: user.user_id } },
        relations: ["role", "role.permissions", "role.permissions.permission"],
      });
    }
    return roles;
  }

  async findAllPermissions(dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const permissionRepo = connection.getRepository(TenantPermission);
    return permissionRepo.find({
      order: { module: "ASC", code: "ASC" },
    });
  }

  // --- COMPREHENSIVE AUTHORIZATION DETAILS ---

  async getUserAuthorizationDetails(tenantUserId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const tenantUserRepo = connection.getRepository(TenantUser);

    const user = await tenantUserRepo.findOne({
      where: [{ id: tenantUserId }, { user_id: tenantUserId }, { email: tenantUserId }],
      relations: ["role", "role.permissions", "role.permissions.permission"],
    });

    if (!user) throw new NotFoundException("Tenant user not found");

    // 1. Fetch user roles
    const userRoles = await this.getUserRoles(user.id, dbName);
    const activeRoles: Array<{ code: string; name: string }> = [];

    userRoles.forEach((ur) => {
      if (ur.role && ur.role.code && !activeRoles.some((r) => r.code === ur.role.code)) {
        activeRoles.push({ code: ur.role.code, name: ur.role.name || ur.role.code });
      }
    });

    if (user.role && user.role.code && !activeRoles.some((r) => r.code === user.role.code)) {
      activeRoles.push({ code: user.role.code, name: user.role.name || user.role.code });
    }

    // 2. Aggregate role permissions with scope
    const rolePermissionScopeMap: Record<string, string> = {};

    const allRoles = [...userRoles.map((ur) => ur.role).filter(Boolean)];
    if (user.role && !allRoles.some((r) => r.id === user.role.id)) {
      allRoles.push(user.role);
    }

    allRoles.forEach((role) => {
      role.permissions?.forEach((rp) => {
        if (rp.permission?.code) {
          const code = rp.permission.code;
          const scope = rp.scope || "TENANT";
          const currentScope = rolePermissionScopeMap[code];
          if (!currentScope || (SCOPE_HIERARCHY[scope] || 0) > (SCOPE_HIERARCHY[currentScope] || 0)) {
            rolePermissionScopeMap[code] = scope;
          }
        }
      });
    });

    // Check if user is Tenant Owner / Super Admin
    const isTenantOwner =
      activeRoles.some(
        (r) =>
          r.code === "TENANT_OWNER" ||
          r.code === "SUPER_ADMIN" ||
          r.code === "PLATFORM_SUPER_ADMIN" ||
          r.name?.toLowerCase().replace(/[\s_-]+/g, "") === "tenantowner"
      ) ||
      user.role?.code === "TENANT_OWNER" ||
      user.role?.name?.toLowerCase().replace(/[\s_-]+/g, "") === "tenantowner";

    if (isTenantOwner) {
      const allPerms = await this.findAllPermissions(dbName);
      allPerms.forEach((p) => {
        if (p.code) {
          rolePermissionScopeMap[p.code] = "TENANT";
        }
      });
      ALL_PERMISSIONS.forEach((p) => {
        rolePermissionScopeMap[p.code] = "TENANT";
      });
    }

    // 3. User Permission Overrides (Only non-tenant-owners can have DENY overrides)
    const overrides = await this.getUserOverrides(user.id, dbName);
    const overridesList = overrides.map((o) => ({
      code: o.permission?.code,
      effect: o.effect,
      scope: o.scope,
      reason: o.reason,
    }));

    if (!isTenantOwner) {
      overrides.forEach((o) => {
        if (o.permission?.code) {
          if (o.effect === "DENY") {
            delete rolePermissionScopeMap[o.permission.code];
          } else if (o.effect === "ALLOW") {
            rolePermissionScopeMap[o.permission.code] = o.scope || "TENANT";
          }
        }
      });
    }

    // 4. Build output permissions structure
    const evaluatedPermissions: Array<{ key: string; scope: string }> = Object.entries(
      rolePermissionScopeMap
    ).map(([key, scope]) => ({ key, scope }));

    const permissionKeys = Object.keys(rolePermissionScopeMap);

    // 5. Determine accessible dashboards
    const dashboards = isTenantOwner
      ? [
          "dashboard.organization.read",
          "dashboard.hr.read",
          "dashboard.manager.read",
          "dashboard.payroll.read",
          "dashboard.recruitment.read",
          "dashboard.employee.read",
        ]
      : [
          "dashboard.organization.read",
          "dashboard.hr.read",
          "dashboard.manager.read",
          "dashboard.payroll.read",
          "dashboard.recruitment.read",
          "dashboard.employee.read",
        ].filter((d) => permissionKeys.includes(d));

    return {
      user: {
        id: user.id,
        userId: user.user_id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        employeeId: user.employee_id,
        tenantId: user.tenant_id,
        department: user.department,
        designation: user.designation,
      },
      roles: activeRoles.map((r) => r.code),
      rolesDetail: activeRoles,
      permissions: evaluatedPermissions,
      permissionKeys,
      effectivePermissionsMap: rolePermissionScopeMap,
      overrides: overridesList,
      dashboards,
      scopes: evaluatedPermissions.map((p) => ({
        permissionCode: p.key,
        scopeType: p.scope,
      })),
    };
  }

  // --- PRODUCT TOUR PROGRESS METHODS ---

  private async ensureProductTourTable(connection: any) {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS tenant_product_tour_progress (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL,
        user_id UUID NOT NULL,
        tour_id VARCHAR(100) NOT NULL,
        tour_version VARCHAR(30) DEFAULT 'v1.0.0',
        status VARCHAR(30) DEFAULT 'NOT_STARTED',
        current_step INT DEFAULT 0,
        completed_at TIMESTAMPTZ NULL,
        skipped_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_tenant_user_tour UNIQUE (tenant_id, user_id, tour_id)
      );
    `);
  }

  async getAllProductToursProgress(userId: string, tenantId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const rows = await connection.query(
      `SELECT * FROM tenant_product_tour_progress WHERE user_id = $1 AND tenant_id = $2 ORDER BY updated_at DESC`,
      [userId, tenantId]
    );
    return rows;
  }

  async getProductTourProgress(userId: string, tenantId: string, tourId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const rows = await connection.query(
      `SELECT * FROM tenant_product_tour_progress WHERE user_id = $1 AND tenant_id = $2 AND tour_id = $3`,
      [userId, tenantId, tourId]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async startProductTour(userId: string, tenantId: string, tourId: string, tourVersion: string = "v1.0.0", dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const result = await connection.query(
      `
      INSERT INTO tenant_product_tour_progress (tenant_id, user_id, tour_id, tour_version, status, current_step, updated_at)
      VALUES ($1, $2, $3, $4, 'IN_PROGRESS', 0, CURRENT_TIMESTAMP)
      ON CONFLICT (tenant_id, user_id, tour_id)
      DO UPDATE SET status = 'IN_PROGRESS', tour_version = $4, updated_at = CURRENT_TIMESTAMP
      RETURNING *;
      `,
      [tenantId, userId, tourId, tourVersion]
    );
    return result[0];
  }

  async updateProductTourStep(userId: string, tenantId: string, tourId: string, step: number, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const result = await connection.query(
      `
      INSERT INTO tenant_product_tour_progress (tenant_id, user_id, tour_id, status, current_step, updated_at)
      VALUES ($1, $2, $3, 'IN_PROGRESS', $4, CURRENT_TIMESTAMP)
      ON CONFLICT (tenant_id, user_id, tour_id)
      DO UPDATE SET current_step = $4, status = 'IN_PROGRESS', updated_at = CURRENT_TIMESTAMP
      RETURNING *;
      `,
      [tenantId, userId, tourId, step]
    );
    return result[0];
  }

  async completeProductTour(userId: string, tenantId: string, tourId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const result = await connection.query(
      `
      INSERT INTO tenant_product_tour_progress (tenant_id, user_id, tour_id, status, completed_at, updated_at)
      VALUES ($1, $2, $3, 'COMPLETED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (tenant_id, user_id, tour_id)
      DO UPDATE SET status = 'COMPLETED', completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      RETURNING *;
      `,
      [tenantId, userId, tourId]
    );
    return result[0];
  }

  async skipProductTour(userId: string, tenantId: string, tourId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const result = await connection.query(
      `
      INSERT INTO tenant_product_tour_progress (tenant_id, user_id, tour_id, status, skipped_at, updated_at)
      VALUES ($1, $2, $3, 'SKIPPED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (tenant_id, user_id, tour_id)
      DO UPDATE SET status = 'SKIPPED', skipped_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      RETURNING *;
      `,
      [tenantId, userId, tourId]
    );
    return result[0];
  }

  async restartProductTour(userId: string, tenantId: string, tourId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    const result = await connection.query(
      `
      INSERT INTO tenant_product_tour_progress (tenant_id, user_id, tour_id, status, current_step, completed_at, skipped_at, updated_at)
      VALUES ($1, $2, $3, 'IN_PROGRESS', 0, NULL, NULL, CURRENT_TIMESTAMP)
      ON CONFLICT (tenant_id, user_id, tour_id)
      DO UPDATE SET status = 'IN_PROGRESS', current_step = 0, completed_at = NULL, skipped_at = NULL, updated_at = CURRENT_TIMESTAMP
      RETURNING *;
      `,
      [tenantId, userId, tourId]
    );
    return result[0];
  }


  // =========================================================================
  // CENTRAL TENANT IDENTITY DISCOVERY & MULTI-TENANT SELECTION
  // =========================================================================

  async loginWithDiscovery(identifier: string, plain: string, requestedTenantCode?: string) {
    const cleanIdentifier = String(identifier || "").trim().toLowerCase();
    if (!cleanIdentifier || !plain) {
      throw new BadRequestException("Identifier and password are required");
    }

    const controlConn = await this.connectionManager.getConnection("postgres");

    // 1. Search platform_users central registry
    let platformUsersQuery = `
      SELECT pu.id, pu.tenant_id, pu.tenant_user_id, pu.email, pu.normalized_email, pu.user_type, pu.status, pu.is_active,
             t.id AS t_id, t.tenant_code, t.tenant_name, t.company_name, t.domain, t.database_name, 
             COALESCE(t.db_strategy, 'SHARED') AS database_mode, t.is_active AS tenant_is_active
      FROM platform_users pu
      JOIN tenants t ON t.id::text = pu.tenant_id
      WHERE (pu.normalized_email = $1 OR LOWER(pu.username) = $1 OR pu.email = $1)
    `;
    const queryParams: any[] = [cleanIdentifier];

    if (requestedTenantCode) {
      const normalizedTenant = requestedTenantCode.trim().toLowerCase();
      platformUsersQuery += ` AND (LOWER(t.tenant_code) = $2 OR LOWER(t.domain) = $2 OR t.id::text = $2)`;
      queryParams.push(normalizedTenant);
    }

    const platformUsers: any[] = await controlConn.query(platformUsersQuery, queryParams);

    if (!platformUsers || platformUsers.length === 0) {
      throw new UnauthorizedException("Invalid email or password");
    }

    // Check if matched tenant is active
    const activeTenantMatches = platformUsers.filter((pu) => pu.tenant_is_active);
    if (activeTenantMatches.length === 0) {
      throw new UnauthorizedException("Organization account is inactive. Please contact your administrator.");
    }

    // Check if platform user is active
    const activeUserMatches = activeTenantMatches.filter((pu) => pu.is_active && pu.status === "ACTIVE");
    if (activeUserMatches.length === 0) {
      throw new UnauthorizedException("User account is inactive. Please contact your administrator.");
    }

    // Verify credentials against tenant DB
    const authenticatedTenants: Array<{
      platformUserId: string;
      tenantId: string;
      tenantCode: string;
      tenantName: string;
      domain: string;
      dbName: string;
      databaseMode: string;
      user: any;
    }> = [];

    for (const candidate of activeUserMatches) {
      const dbName = candidate.database_name || "postgres";
      try {
        const tConn = await this.connectionManager.getConnection(dbName);
        const tenantUsers: any[] = await tConn.query(
          `SELECT id, user_id, email, password, tenant_id, first_name, last_name, employee_id, designation, department, is_active, is_deleted 
           FROM tenant_users 
           WHERE id = $1 AND is_active = true AND is_deleted = false`,
          [candidate.tenant_user_id]
        );

        if (tenantUsers.length > 0) {
          const u = tenantUsers[0];
          const isValid = await this.utils.verifyPassword(u.password, plain);
          if (isValid) {
            authenticatedTenants.push({
              platformUserId: candidate.id,
              tenantId: candidate.tenant_id,
              tenantCode: candidate.tenant_code || candidate.domain,
              tenantName: candidate.company_name || candidate.tenant_name,
              domain: candidate.domain,
              dbName,
              databaseMode: candidate.database_mode,
              user: u,
            });
          }
        }
      } catch (err: any) {
        this.logger.warn(`Error verifying candidate in DB ${dbName}: ${err.message}`);
      }
    }

    if (authenticatedTenants.length === 0) {
      throw new UnauthorizedException("Invalid email or password");
    }

    // Update last_login_at in platform_users
    for (const authTenant of authenticatedTenants) {
      try {
        await controlConn.query(
          `UPDATE platform_users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [authTenant.platformUserId]
        );
      } catch (e: any) {
        this.logger.warn(`Failed to update last_login_at on platform_users: ${e.message}`);
      }
    }

    // 2. Exactly one organization: Direct Auto-Login
    if (authenticatedTenants.length === 1) {
      const target = authenticatedTenants[0];
      const res = await this.tenantUserLogin(target.dbName, cleanIdentifier, plain, target.tenantId);
      const accessToken = (res as any).accessToken || res.data?.accessToken;
      const refreshToken = (res as any).refreshToken || res.data?.refreshToken;
      return {
        ...res,
        accessToken,
        refreshToken,
        data: {
          accessToken,
          refreshToken,
        },
        tenant: {
          id: target.tenantId,
          code: target.tenantCode,
          name: target.tenantName,
          domain: target.domain,
          database_mode: target.databaseMode,
        },
      };
    }

    // 3. Multiple organizations: Issue organization selection token
    const selectionToken = this.utils.createSelectionToken({
      identifier: cleanIdentifier,
      tenantIds: authenticatedTenants.map((t) => t.tenantId),
    });

    return {
      success: true,
      requiresTenantSelection: true,
      selectionToken,
      organizations: authenticatedTenants.map((t) => ({
        id: t.tenantId,
        code: t.tenantCode,
        name: t.tenantName,
        domain: t.domain,
        database_mode: t.databaseMode,
      })),
    };
  }

  async selectTenant(selectionToken: string, tenantId: string) {
    if (!selectionToken || !tenantId) {
      throw new BadRequestException("Selection token and tenant ID are required");
    }

    const payload = this.utils.verifySelectionToken(selectionToken);
    if (!payload || !payload.tenantIds || !payload.tenantIds.includes(tenantId)) {
      throw new UnauthorizedException("Invalid or expired organization selection token");
    }

    const controlConn = await this.connectionManager.getConnection("postgres");
    const tenantRows = await controlConn.query(
      `SELECT id, tenant_code, tenant_name, company_name, domain, database_name, COALESCE(db_strategy, 'SHARED') AS database_mode, is_active FROM tenants WHERE (id::text = $1 OR tenant_code = $1 OR domain = $1) AND is_active = true LIMIT 1`,
      [tenantId]
    );

    if (tenantRows.length === 0) {
      throw new NotFoundException("Selected organization not found or inactive");
    }

    const tenant = tenantRows[0];
    const dbName = tenant.database_name || "postgres";
    const tConn = await this.connectionManager.getConnection(dbName);
    const tenantUserRepo = tConn.getRepository(TenantUser);

    const cleanEmail = (payload.identifier || "").trim().toLowerCase();

    const userQuery = tenantUserRepo
      .createQueryBuilder("user")
      .leftJoinAndSelect("user.role", "role")
      .where("user.tenant_id = :tenantId", { tenantId: tenant.id })
      .andWhere("(LOWER(user.email) = :email OR user.employee_id = :email OR user.phone = :email)", {
        email: cleanEmail,
      });

    const user = await userQuery.getOne();

    if (!user || !user.is_active || user.is_deleted) {
      throw new UnauthorizedException("User account is inactive or deleted in selected organization");
    }

    const authDetails = await this.getUserAuthorizationDetails(user.id, dbName);
    const effectivePermissionCodes = authDetails.permissions.map((p: any) =>
      typeof p === "string" ? p : p.key || p.code
    );

    const jwtPayload = this.utils.buildTenantUserPayload(user, effectivePermissionCodes);
    (jwtPayload as any).tenantCode = tenant.tenant_code || tenant.domain;
    (jwtPayload as any).tenantName = tenant.company_name || tenant.tenant_name;

    const tokens = await this.utils.generateTokens(user.id, jwtPayload, dbName);

    // Update last_login_at in platform_users
    try {
      await controlConn.query(
        `UPDATE platform_users SET last_login_at = NOW(), updated_at = NOW() WHERE tenant_id = $1 AND normalized_email = $2`,
        [tenant.id, cleanEmail]
      );
    } catch (e: any) {
      this.logger.warn(`Failed to update last_login_at on platform_users in selectTenant: ${e.message}`);
    }

    return {
      success: true,
      message: "Organization selected successfully",
      data: tokens,
      user: authDetails.user,
      tenant: {
        id: tenant.id,
        code: tenant.tenant_code || tenant.domain,
        name: tenant.company_name || tenant.tenant_name,
        domain: tenant.domain,
        database_mode: tenant.database_mode || "SHARED",
      },
      roles: authDetails.roles,
      permissions: authDetails.permissions,
      scopes: authDetails.scopes,
      dashboards: authDetails.dashboards,
    };
  }

  async switchTenant(userId: string, targetTenantId: string, currentDbName?: string) {
    if (!userId || !targetTenantId) {
      throw new BadRequestException("User ID and target tenant ID are required");
    }

    const controlConn = await this.connectionManager.getConnection("postgres");
    const tenantRows = await controlConn.query(
      `SELECT id, tenant_code, tenant_name, company_name, domain, database_name, is_active FROM tenants WHERE id = $1 AND is_active = true LIMIT 1`,
      [targetTenantId]
    );

    if (tenantRows.length === 0) {
      throw new NotFoundException("Target organization not found or inactive");
    }

    const tenant = tenantRows[0];

    // Find current user email
    let userEmail: string | undefined;
    if (currentDbName) {
      const currentConn = await this.connectionManager.getConnection(currentDbName);
      const currentUser = await currentConn.getRepository(TenantUser).findOne({ where: { id: userId } });
      userEmail = currentUser?.email;
    }

    const targetConn = await this.connectionManager.getConnection(tenant.database_name);
    const targetUser = await targetConn.getRepository(TenantUser).findOne({
      where: userEmail ? [{ email: userEmail }, { user_id: userId }] : { user_id: userId },
      relations: ["role"],
    });

    if (!targetUser || !targetUser.is_active || targetUser.is_deleted) {
      throw new UnauthorizedException("You do not have active membership in this organization");
    }

    const authDetails = await this.getUserAuthorizationDetails(targetUser.id, tenant.database_name);
    const effectivePermissionCodes = authDetails.permissions.map((p: any) =>
      typeof p === "string" ? p : p.key || p.code
    );

    const jwtPayload = this.utils.buildTenantUserPayload(targetUser, effectivePermissionCodes);
    (jwtPayload as any).tenantCode = tenant.tenant_code || tenant.domain;
    (jwtPayload as any).tenantName = tenant.company_name || tenant.tenant_name;

    const tokens = await this.utils.generateTokens(targetUser.id, jwtPayload, tenant.database_name);

    return {
      success: true,
      message: `Switched to ${tenant.company_name || tenant.tenant_name}`,
      data: tokens,
      user: authDetails.user,
      tenant: {
        id: tenant.id,
        code: tenant.tenant_code || tenant.domain,
        name: tenant.company_name || tenant.tenant_name,
        domain: tenant.domain,
      },
      roles: authDetails.roles,
      permissions: authDetails.permissions,
      scopes: authDetails.scopes,
      dashboards: authDetails.dashboards,
    };
  }

  async getUserOrganizations(userIdentifier: string) {
    return this.getUserTenants(userIdentifier);
  }

  async getUserTenants(identifier: string) {
    const clean = String(identifier || "").trim().toLowerCase();
    if (!clean) return [];

    try {
      const controlConn = await this.connectionManager.getConnection("postgres");
      const rows = await controlConn.query(
        `SELECT t.id, t.tenant_code, t.tenant_name, t.company_name, t.domain, pu.user_type
         FROM platform_users pu
         JOIN tenants t ON t.id::text = pu.tenant_id
         WHERE (pu.normalized_email = $1 OR LOWER(pu.username) = $1 OR pu.email = $1)
           AND pu.is_active = true
           AND t.is_active = true
         ORDER BY t.tenant_name ASC`,
        [clean]
      );

      return rows.map((r: any) => ({
        id: r.id,
        code: r.tenant_code || r.domain,
        name: r.company_name || r.tenant_name,
        domain: r.domain,
        role: r.user_type || "Employee",
      }));
    } catch (err: any) {
      this.logger.warn(`Error in getUserTenants: ${err.message}`);
      return [];
    }
  }

  async deactivateTenantUserSync(tenantId: string, emailOrUserId: string, status: string = "INACTIVE") {
    try {
      const controlConn = await this.connectionManager.getConnection("postgres");
      const clean = emailOrUserId.trim().toLowerCase();

      const tenantRows = await controlConn.query(
        `SELECT id, database_name FROM tenants WHERE id::text = $1 OR tenant_code = $1 OR domain = $1 LIMIT 1`,
        [tenantId]
      );
      const dbName = tenantRows.length > 0 ? (tenantRows[0].database_name || "postgres") : "postgres";
      const resolvedTenantId = tenantRows.length > 0 ? tenantRows[0].id : tenantId;

      await controlConn.query(
        `UPDATE platform_users 
         SET is_active = false, status = $1, updated_at = NOW() 
         WHERE (tenant_id = $2 OR tenant_id::text = $2) 
           AND (normalized_email = $3 OR tenant_user_id::text = $3)`,
        [status, resolvedTenantId, clean]
      );

      await this.redisService.invalidateTenantAuth(dbName);
      this.logger.log(`Deactivated platform_user sync for tenant ${resolvedTenantId}, target: ${clean}, status: ${status}`);
    } catch (err: any) {
      this.logger.error(`Error in deactivateTenantUserSync: ${err.message}`);
    }
  }

  async updateTenantUserSync(
    tenantId: string,
    oldEmailOrUserId: string,
    updates: { email?: string; username?: string; status?: string; is_active?: boolean }
  ) {
    try {
      const controlConn = await this.connectionManager.getConnection("postgres");
      const clean = oldEmailOrUserId.trim().toLowerCase();

      const tenantRows = await controlConn.query(
        `SELECT id, database_name FROM tenants WHERE id::text = $1 OR tenant_code = $1 OR domain = $1 LIMIT 1`,
        [tenantId]
      );
      const dbName = tenantRows.length > 0 ? (tenantRows[0].database_name || "postgres") : "postgres";
      const resolvedTenantId = tenantRows.length > 0 ? tenantRows[0].id : tenantId;

      const setClauses: string[] = ["updated_at = NOW()"];
      const params: any[] = [resolvedTenantId, clean];

      if (updates.email) {
        params.push(updates.email);
        setClauses.push(`email = $${params.length}`);
        params.push(updates.email.trim().toLowerCase());
        setClauses.push(`normalized_email = $${params.length}`);
      }
      if (updates.username) {
        params.push(updates.username);
        setClauses.push(`username = $${params.length}`);
      }
      if (updates.status) {
        params.push(updates.status);
        setClauses.push(`status = $${params.length}`);
      }
      if (typeof updates.is_active === "boolean") {
        params.push(updates.is_active);
        setClauses.push(`is_active = $${params.length}`);
      }

      await controlConn.query(
        `UPDATE platform_users 
         SET ${setClauses.join(", ")} 
         WHERE (tenant_id = $1 OR tenant_id::text = $1) 
           AND (normalized_email = $2 OR tenant_user_id::text = $2)`,
        params
      );

      await this.redisService.invalidateTenantAuth(dbName);
      this.logger.log(`Updated platform_user sync for tenant ${resolvedTenantId}, target: ${clean}`);
    } catch (err: any) {
      this.logger.error(`Error in updateTenantUserSync: ${err.message}`);
    }
  }

  async resetAllProductTours(userId: string, tenantId: string, dbName: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    await this.ensureProductTourTable(connection);
    await connection.query(
      `DELETE FROM tenant_product_tour_progress WHERE user_id = $1 AND tenant_id = $2`,
      [userId, tenantId]
    );
    return { success: true, message: "All product tours reset successfully" };
  }
}
