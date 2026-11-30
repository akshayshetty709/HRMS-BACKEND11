import { RolesEnum } from "../../modules/platform/entities/roles&permission/role.entity";

export interface PermissionSeed {
  code: string;
  name: string;
  module: string;
  action: string;
  description: string;
}

export interface RoleSeed {
  name: RolesEnum;
  description: string;
  permissions: string[]; // array of permission codes
}

export interface FeatureSeed {
  code: string;
  name: string;
  category: string;
  type: "BOOLEAN" | "LIMIT";
  description: string;
}

export interface PlanFeatureLimit {
  featureCode: string;
  limitValue: number | null; // null for boolean or unlimited, number for limit
}

export interface PlanSeed {
  code: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  versions: {
    version: number;
    billing_cycle: "MONTHLY" | "YEARLY";
    price: number;
    features: PlanFeatureLimit[];
  }[];
}

// ================= PLATFORM PERMISSIONS =================
export const PLATFORM_PERMISSIONS: PermissionSeed[] = [
  // Tenant Management
  {
    code: "tenant.create",
    name: "Create Tenant",
    module: "tenant_management",
    action: "create",
    description: "Provision and initialize a new tenant organization",
  },
  {
    code: "tenant.read",
    name: "View Tenants",
    module: "tenant_management",
    action: "read",
    description: "View tenant details and lists",
  },
  {
    code: "tenant.update",
    name: "Update Tenant",
    module: "tenant_management",
    action: "update",
    description: "Update tenant configurations and status",
  },
  {
    code: "tenant.delete",
    name: "Delete/Suspend Tenant",
    module: "tenant_management",
    action: "delete",
    description: "Suspend or archive tenant accounts",
  },
  {
    code: "tenant.provision",
    name: "Provision Tenant Database",
    module: "tenant_management",
    action: "provision",
    description: "Run migrations and seed tenant databases",
  },

  // Subscription Management
  {
    code: "subscription.create",
    name: "Create Subscription",
    module: "subscription_management",
    action: "create",
    description: "Assign a new subscription tier to a tenant",
  },
  {
    code: "subscription.read",
    name: "View Subscriptions",
    module: "subscription_management",
    action: "read",
    description: "View active and historical tenant subscriptions",
  },
  {
    code: "subscription.update",
    name: "Update/Upgrade Subscription",
    module: "subscription_management",
    action: "update",
    description: "Upgrade, downgrade, or extend tenant subscriptions",
  },
  {
    code: "subscription.cancel",
    name: "Cancel Subscription",
    module: "subscription_management",
    action: "cancel",
    description: "Cancel tenant subscriptions",
  },
  {
    code: "subscription.usage",
    name: "Manage Usage Limits",
    module: "subscription_management",
    action: "manage",
    description: "Track and modify feature usage counters and quotas",
  },

  // Plan Management
  {
    code: "plan.create",
    name: "Create Plan",
    module: "plan_management",
    action: "create",
    description: "Create new subscription plans",
  },
  {
    code: "plan.read",
    name: "View Plans",
    module: "plan_management",
    action: "read",
    description: "View available subscription plans and versions",
  },
  {
    code: "plan.update",
    name: "Update Plan",
    module: "plan_management",
    action: "update",
    description: "Update pricing, terms, and versions of plans",
  },
  {
    code: "plan.delete",
    name: "Delete Plan",
    module: "plan_management",
    action: "delete",
    description: "Deactivate or remove subscription plans",
  },
  {
    code: "plan_version.create",
    name: "Create Plan Version",
    module: "plan_management",
    action: "create",
    description: "Create new version for an existing plan",
  },
  {
    code: "plan_version.attach_feature",
    name: "Attach Features to Plan Version",
    module: "plan_management",
    action: "manage",
    description: "Attach or detach features to/from plan versions",
  },

  // Feature Management
  {
    code: "feature.create",
    name: "Create Feature",
    module: "feature_management",
    action: "create",
    description: "Register new platform capabilities and feature gates",
  },
  {
    code: "feature.read",
    name: "View Features",
    module: "feature_management",
    action: "read",
    description: "Browse platform feature catalog",
  },
  {
    code: "feature.update",
    name: "Update Feature",
    module: "feature_management",
    action: "update",
    description: "Modify feature definitions and types",
  },
  {
    code: "feature.delete",
    name: "Delete Feature",
    module: "feature_management",
    action: "delete",
    description: "Remove features from the catalog",
  },

  // Platform User Management
  {
    code: "platform_user.create",
    name: "Create Platform User",
    module: "platform_user_management",
    action: "create",
    description: "Add new platform operators and administrators",
  },
  {
    code: "platform_user.read",
    name: "View Platform Users",
    module: "platform_user_management",
    action: "read",
    description: "View platform administrator profiles",
  },
  {
    code: "platform_user.update",
    name: "Update Platform User",
    module: "platform_user_management",
    action: "update",
    description: "Update platform user details and status",
  },
  {
    code: "platform_user.delete",
    name: "Deactivate Platform User",
    module: "platform_user_management",
    action: "delete",
    description: "Deactivate or delete platform users",
  },

  // Platform Role & Permission Management
  {
    code: "platform_role.create",
    name: "Create Platform Role",
    module: "platform_rbac",
    action: "create",
    description: "Define new platform roles",
  },
  {
    code: "platform_role.read",
    name: "View Platform Roles",
    module: "platform_rbac",
    action: "read",
    description: "View platform role definitions and permissions",
  },
  {
    code: "platform_role.update",
    name: "Update Platform Role",
    module: "platform_rbac",
    action: "update",
    description: "Modify platform role metadata and permissions",
  },
  {
    code: "platform_role.delete",
    name: "Delete Platform Role",
    module: "platform_rbac",
    action: "delete",
    description: "Remove custom platform roles",
  },
  {
    code: "platform_role.assign",
    name: "Assign Platform Role",
    module: "platform_rbac",
    action: "assign",
    description: "Assign platform roles to platform users",
  },
  {
    code: "platform_permission.read",
    name: "View Platform Permissions",
    module: "platform_rbac",
    action: "read",
    description: "View platform permission inventory",
  },

  // Platform Analytics & Audit
  {
    code: "platform_metrics.read",
    name: "View Platform Metrics",
    module: "analytics",
    action: "read",
    description: "Access platform-wide operational KPIs and revenue analytics",
  },
  {
    code: "platform_audit.read",
    name: "View Audit Logs",
    module: "audit",
    action: "read",
    description: "Review platform security audit trail",
  },
];

// ================= PLATFORM ROLES & MAPPINGS =================
export const PLATFORM_ROLES: RoleSeed[] = [
  {
    name: RolesEnum.SUPER_ADMIN,
    description: "Full platform root administrator with unrestricted access",
    permissions: PLATFORM_PERMISSIONS.map((p) => p.code),
  },
  {
    name: RolesEnum.TENANT_OWNER,
    description: "Organization / Tenant owner registered on the platform",
    permissions: [
      "tenant.read",
      "tenant.update",
      "subscription.read",
      "subscription.update",
      "subscription.usage",
      "plan.read",
      "feature.read",
    ],
  },
  {
    name: RolesEnum.PLATFORM_ADMIN,
    description: "Platform operations administrator for tenant management and billing",
    permissions: [
      "tenant.create",
      "tenant.read",
      "tenant.update",
      "tenant.provision",
      "subscription.create",
      "subscription.read",
      "subscription.update",
      "subscription.cancel",
      "subscription.usage",
      "plan.create",
      "plan.read",
      "plan.update",
      "plan_version.create",
      "plan_version.attach_feature",
      "feature.create",
      "feature.read",
      "feature.update",
      "platform_user.read",
      "platform_role.read",
      "platform_permission.read",
      "platform_metrics.read",
      "platform_audit.read",
    ],
  },
  {
    name: RolesEnum.PLATFORM_SUPPORT,
    description: "Customer support specialist with read and diagnostic access",
    permissions: [
      "tenant.read",
      "subscription.read",
      "subscription.usage",
      "plan.read",
      "feature.read",
      "platform_user.read",
      "platform_metrics.read",
      "platform_audit.read",
    ],
  },
  {
    name: RolesEnum.BILLING_ADMIN,
    description: "Finance and billing administrator for subscription management",
    permissions: [
      "tenant.read",
      "subscription.create",
      "subscription.read",
      "subscription.update",
      "subscription.cancel",
      "subscription.usage",
      "plan.create",
      "plan.read",
      "plan.update",
      "plan_version.create",
      "plan_version.attach_feature",
      "feature.read",
      "platform_metrics.read",
    ],
  },
];

// ================= SUBSCRIPTION FEATURES CATALOG =================
export const SUBSCRIPTION_FEATURES: FeatureSeed[] = [
  // Core HR
  {
    code: "EMPLOYEE_MANAGEMENT",
    name: "Employee Management",
    category: "Core HR",
    type: "BOOLEAN",
    description: "Employee records, profile details, and document management",
  },
  {
    code: "DEPARTMENT_MANAGEMENT",
    name: "Department Management",
    category: "Core HR",
    type: "BOOLEAN",
    description: "Organization hierarchy, departments, and designations",
  },
  {
    code: "CUSTOM_ROLES",
    name: "Custom Tenant Roles",
    category: "Security",
    type: "BOOLEAN",
    description: "Custom role creation and granular permission configuration",
  },

  // Time & Attendance
  {
    code: "ATTENDANCE_TRACKING",
    name: "Attendance Tracking",
    category: "Time & Attendance",
    type: "BOOLEAN",
    description: "Real-time clock in/out, breaks, and regularization workflows",
  },
  {
    code: "TIMESHEET_MANAGEMENT",
    name: "Timesheet Management",
    category: "Time & Attendance",
    type: "BOOLEAN",
    description: "Project time tracking, billable hours, and approval workflows",
  },
  {
    code: "SHIFT_MANAGEMENT",
    name: "Shift & Roster Management",
    category: "Time & Attendance",
    type: "BOOLEAN",
    description: "Shift scheduling, rotating rosters, and shift swap requests",
  },

  // Leave & Absence
  {
    code: "LEAVE_MANAGEMENT",
    name: "Leave Management",
    category: "Leave",
    type: "BOOLEAN",
    description: "Leave policy management, balance tracking, and approval flows",
  },

  // Payroll
  {
    code: "PAYROLL_MANAGEMENT",
    name: "Payroll Processing",
    category: "Payroll",
    type: "BOOLEAN",
    description: "Salary structures, statutory deductions, and automated payroll runs",
  },

  // Talent & Performance
  {
    code: "RECRUITMENT_MANAGEMENT",
    name: "Recruitment & ATS",
    category: "Talent",
    type: "BOOLEAN",
    description: "Job postings, applicant tracking, and interview pipelines",
  },
  {
    code: "PERFORMANCE_MANAGEMENT",
    name: "Performance & Appraisals",
    category: "Talent",
    type: "BOOLEAN",
    description: "Goal tracking, performance appraisals, KPIs, and 360 reviews",
  },
  {
    code: "TRAINING_MANAGEMENT",
    name: "Training & Development",
    category: "Talent",
    type: "BOOLEAN",
    description: "Course catalogs, employee training tracking, and certifications",
  },

  // Employee Relations & Governance
  {
    code: "GRIEVANCE_MANAGEMENT",
    name: "Grievance Redressal",
    category: "Governance",
    type: "BOOLEAN",
    description: "Confidential incident ticketing, investigation, and escalation",
  },
  {
    code: "EXIT_MANAGEMENT",
    name: "Exit & Offboarding",
    category: "Governance",
    type: "BOOLEAN",
    description: "Resignation workflow, clearance handover, exit interviews, and FnF",
  },
  {
    code: "TICKET_HELPDESK",
    name: "IT & HR Helpdesk",
    category: "Governance",
    type: "BOOLEAN",
    description: "Internal support ticketing and service requests",
  },
  {
    code: "ASSET_MANAGEMENT",
    name: "Asset Tracking",
    category: "Operations",
    type: "BOOLEAN",
    description: "Hardware allocation, inventory tracking, and return workflows",
  },

  // Platform & Integrations
  {
    code: "ANALYTICS_REPORTS",
    name: "Analytics & Reports",
    category: "Platform",
    type: "BOOLEAN",
    description: "Executive dashboards, trend reports, and export tools",
  },
  {
    code: "AUDIT_LOGS",
    name: "Audit Logs",
    category: "Platform",
    type: "BOOLEAN",
    description: "Detailed compliance audit trail and activity history",
  },
  {
    code: "API_ACCESS",
    name: "REST API & Webhooks",
    category: "Integration",
    type: "BOOLEAN",
    description: "Developer API keys, webhooks, and third-party integrations",
  },
  {
    code: "SSO_INTEGRATION",
    name: "Enterprise Single Sign-On",
    category: "Security",
    type: "BOOLEAN",
    description: "SAML 2.0, Okta, Microsoft Azure AD, and Google Workspace SSO",
  },

  // Quotas & Limits
  {
    code: "MAX_EMPLOYEES",
    name: "Maximum Employees",
    category: "Quotas",
    type: "LIMIT",
    description: "Maximum number of active employee profiles permitted",
  },
  {
    code: "STORAGE_LIMIT_GB",
    name: "Cloud Storage Quota (GB)",
    category: "Quotas",
    type: "LIMIT",
    description: "Document and file storage limit in Gigabytes",
  },
  {
    code: "MAX_DEPARTMENTS",
    name: "Maximum Departments",
    category: "Quotas",
    type: "LIMIT",
    description: "Maximum number of organizational departments configurable",
  },
  {
    code: "MAX_CUSTOM_ROLES",
    name: "Maximum Custom Roles",
    category: "Quotas",
    type: "LIMIT",
    description: "Maximum custom tenant roles allowed to be created",
  },
];

// ================= SUBSCRIPTION PLANS & VERSION MATRIX =================
export const SUBSCRIPTION_PLANS: PlanSeed[] = [
  // 1. Free Trial Plan
  {
    code: "FREE_TRIAL",
    name: "14-Day Free Evaluation",
    description: "Free trial plan for small teams to evaluate core HR and attendance features",
    price: 0.0,
    currency: "USD",
    versions: [
      {
        version: 1,
        billing_cycle: "MONTHLY",
        price: 0.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: 10 },
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 2 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: 3 },
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: 0 },
        ],
      },
    ],
  },

  // 2. Starter Plan
  {
    code: "STARTER",
    name: "Starter Tier",
    description: "Essential HR, time, attendance, shifts, and asset tracking for growing teams",
    price: 29.0,
    currency: "USD",
    versions: [
      {
        version: 1,
        billing_cycle: "MONTHLY",
        price: 29.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "TIMESHEET_MANAGEMENT", limitValue: 1 },
          { featureCode: "SHIFT_MANAGEMENT", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "TICKET_HELPDESK", limitValue: 1 },
          { featureCode: "ASSET_MANAGEMENT", limitValue: 1 },
          { featureCode: "CUSTOM_ROLES", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: 25 },
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 10 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: 10 },
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: 3 },
        ],
      },
      {
        version: 1,
        billing_cycle: "YEARLY",
        price: 290.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "TIMESHEET_MANAGEMENT", limitValue: 1 },
          { featureCode: "SHIFT_MANAGEMENT", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "TICKET_HELPDESK", limitValue: 1 },
          { featureCode: "ASSET_MANAGEMENT", limitValue: 1 },
          { featureCode: "CUSTOM_ROLES", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: 25 },
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 10 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: 10 },
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: 3 },
        ],
      },
    ],
  },

  // 3. Professional Plan
  {
    code: "PROFESSIONAL",
    name: "Professional Tier",
    description: "Complete HRMS suite with Payroll, Performance Appraisals, Training, and Analytics",
    price: 99.0,
    currency: "USD",
    versions: [
      {
        version: 1,
        billing_cycle: "MONTHLY",
        price: 99.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "TIMESHEET_MANAGEMENT", limitValue: 1 },
          { featureCode: "SHIFT_MANAGEMENT", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "PAYROLL_MANAGEMENT", limitValue: 1 },
          { featureCode: "PERFORMANCE_MANAGEMENT", limitValue: 1 },
          { featureCode: "TRAINING_MANAGEMENT", limitValue: 1 },
          { featureCode: "TICKET_HELPDESK", limitValue: 1 },
          { featureCode: "ASSET_MANAGEMENT", limitValue: 1 },
          { featureCode: "ANALYTICS_REPORTS", limitValue: 1 },
          { featureCode: "AUDIT_LOGS", limitValue: 1 },
          { featureCode: "CUSTOM_ROLES", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: 100 },
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 50 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: 25 },
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: 10 },
        ],
      },
      {
        version: 1,
        billing_cycle: "YEARLY",
        price: 990.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "TIMESHEET_MANAGEMENT", limitValue: 1 },
          { featureCode: "SHIFT_MANAGEMENT", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "PAYROLL_MANAGEMENT", limitValue: 1 },
          { featureCode: "PERFORMANCE_MANAGEMENT", limitValue: 1 },
          { featureCode: "TRAINING_MANAGEMENT", limitValue: 1 },
          { featureCode: "TICKET_HELPDESK", limitValue: 1 },
          { featureCode: "ASSET_MANAGEMENT", limitValue: 1 },
          { featureCode: "ANALYTICS_REPORTS", limitValue: 1 },
          { featureCode: "AUDIT_LOGS", limitValue: 1 },
          { featureCode: "CUSTOM_ROLES", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: 100 },
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 50 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: 25 },
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: 10 },
        ],
      },
    ],
  },

  // 4. Enterprise Plan
  {
    code: "ENTERPRISE",
    name: "Enterprise Tier",
    description: "Uncapped enterprise edition with ATS Recruitment, Grievances, Exits, API & SSO",
    price: 299.0,
    currency: "USD",
    versions: [
      {
        version: 1,
        billing_cycle: "MONTHLY",
        price: 299.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "TIMESHEET_MANAGEMENT", limitValue: 1 },
          { featureCode: "SHIFT_MANAGEMENT", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "PAYROLL_MANAGEMENT", limitValue: 1 },
          { featureCode: "RECRUITMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "PERFORMANCE_MANAGEMENT", limitValue: 1 },
          { featureCode: "TRAINING_MANAGEMENT", limitValue: 1 },
          { featureCode: "GRIEVANCE_MANAGEMENT", limitValue: 1 },
          { featureCode: "EXIT_MANAGEMENT", limitValue: 1 },
          { featureCode: "TICKET_HELPDESK", limitValue: 1 },
          { featureCode: "ASSET_MANAGEMENT", limitValue: 1 },
          { featureCode: "ANALYTICS_REPORTS", limitValue: 1 },
          { featureCode: "AUDIT_LOGS", limitValue: 1 },
          { featureCode: "API_ACCESS", limitValue: 1 },
          { featureCode: "SSO_INTEGRATION", limitValue: 1 },
          { featureCode: "CUSTOM_ROLES", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: null }, // Unlimited
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 500 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: null }, // Unlimited
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: null }, // Unlimited
        ],
      },
      {
        version: 1,
        billing_cycle: "YEARLY",
        price: 2990.0,
        features: [
          { featureCode: "EMPLOYEE_MANAGEMENT", limitValue: 1 },
          { featureCode: "DEPARTMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "ATTENDANCE_TRACKING", limitValue: 1 },
          { featureCode: "TIMESHEET_MANAGEMENT", limitValue: 1 },
          { featureCode: "SHIFT_MANAGEMENT", limitValue: 1 },
          { featureCode: "LEAVE_MANAGEMENT", limitValue: 1 },
          { featureCode: "PAYROLL_MANAGEMENT", limitValue: 1 },
          { featureCode: "RECRUITMENT_MANAGEMENT", limitValue: 1 },
          { featureCode: "PERFORMANCE_MANAGEMENT", limitValue: 1 },
          { featureCode: "TRAINING_MANAGEMENT", limitValue: 1 },
          { featureCode: "GRIEVANCE_MANAGEMENT", limitValue: 1 },
          { featureCode: "EXIT_MANAGEMENT", limitValue: 1 },
          { featureCode: "TICKET_HELPDESK", limitValue: 1 },
          { featureCode: "ASSET_MANAGEMENT", limitValue: 1 },
          { featureCode: "ANALYTICS_REPORTS", limitValue: 1 },
          { featureCode: "AUDIT_LOGS", limitValue: 1 },
          { featureCode: "API_ACCESS", limitValue: 1 },
          { featureCode: "SSO_INTEGRATION", limitValue: 1 },
          { featureCode: "CUSTOM_ROLES", limitValue: 1 },
          { featureCode: "MAX_EMPLOYEES", limitValue: null }, // Unlimited
          { featureCode: "STORAGE_LIMIT_GB", limitValue: 500 },
          { featureCode: "MAX_DEPARTMENTS", limitValue: null }, // Unlimited
          { featureCode: "MAX_CUSTOM_ROLES", limitValue: null }, // Unlimited
        ],
      },
    ],
  },
];
