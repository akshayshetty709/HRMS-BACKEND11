export interface SeedLeaveType {
  code: string;
  name: string;
  description: string;
  is_paid: boolean;
  payment_type: string;
  allow_half_day: boolean;
  allow_negative: boolean;
  max_per_year: number;
  total_days: number;
  approval_required: boolean;
  carry_forward: boolean;
  max_carry_forward_days: number;
  is_encashable: boolean;
  max_encashable_days: number;
  applicable_gender: string;
  applicable_employee_type: string;
  min_employment_period_months: number;
  max_consecutive_days: number;
  requires_document: boolean;
  requires_reason: boolean;
}

export interface SeedHoliday {
  name: string;
  start_date: string;
  end_date: string;
  is_recurring: boolean;
  description: string;
}

export interface SeedRestrictedPeriod {
  name: string;
  start_date: string;
  end_date: string;
  reason: string;
}

export interface SeedApprovalRule {
  name: string;
  approver_type: string;
  is_sequential: boolean;
  minimum_approvals: number;
  levels: Array<{
    level: number;
    approverRole?: string;
    approverType: string;
    specificUserId?: string;
    description?: string;
  }>;
}

export const DEFAULT_LEAVE_TYPES: SeedLeaveType[] = [
  {
    code: "SICK",
    name: "Sick Leave",
    description: "Paid leave for health issues, recovery, and medical appointments",
    is_paid: true,
    payment_type: "PAID",
    allow_half_day: true,
    allow_negative: false,
    max_per_year: 12,
    total_days: 12,
    approval_required: true,
    carry_forward: false,
    max_carry_forward_days: 0,
    is_encashable: false,
    max_encashable_days: 0,
    applicable_gender: "ALL",
    applicable_employee_type: "ALL",
    min_employment_period_months: 0,
    max_consecutive_days: 7,
    requires_document: true,
    requires_reason: true,
  },
  {
    code: "CASUAL",
    name: "Casual Leave",
    description: "Paid time off for personal matters, emergencies, and brief personal leaves",
    is_paid: true,
    payment_type: "PAID",
    allow_half_day: true,
    allow_negative: false,
    max_per_year: 12,
    total_days: 12,
    approval_required: true,
    carry_forward: true,
    max_carry_forward_days: 5,
    is_encashable: false,
    max_encashable_days: 0,
    applicable_gender: "ALL",
    applicable_employee_type: "ALL",
    min_employment_period_months: 1,
    max_consecutive_days: 3,
    requires_document: false,
    requires_reason: true,
  },
  {
    code: "MATERNITY",
    name: "Maternity Leave",
    description: "Paid leave for female employees for child birth and postnatal care",
    is_paid: true,
    payment_type: "PAID",
    allow_half_day: false,
    allow_negative: false,
    max_per_year: 182,
    total_days: 182,
    approval_required: true,
    carry_forward: false,
    max_carry_forward_days: 0,
    is_encashable: false,
    max_encashable_days: 0,
    applicable_gender: "FEMALE",
    applicable_employee_type: "FULL_TIME",
    min_employment_period_months: 3,
    max_consecutive_days: 182,
    requires_document: true,
    requires_reason: true,
  },
  {
    code: "PATERNITY",
    name: "Paternity Leave",
    description: "Paid leave for male employees on birth or adoption of child",
    is_paid: true,
    payment_type: "PAID",
    allow_half_day: false,
    allow_negative: false,
    max_per_year: 15,
    total_days: 15,
    approval_required: true,
    carry_forward: false,
    max_carry_forward_days: 0,
    is_encashable: false,
    max_encashable_days: 0,
    applicable_gender: "MALE",
    applicable_employee_type: "FULL_TIME",
    min_employment_period_months: 3,
    max_consecutive_days: 15,
    requires_document: true,
    requires_reason: true,
  },
  {
    code: "COMP_OFF",
    name: "Compensatory Off",
    description: "Leave credited in lieu of overtime or working on weekends / public holidays",
    is_paid: true,
    payment_type: "PAID",
    allow_half_day: true,
    allow_negative: false,
    max_per_year: 10,
    total_days: 10,
    approval_required: true,
    carry_forward: false,
    max_carry_forward_days: 0,
    is_encashable: true,
    max_encashable_days: 5,
    applicable_gender: "ALL",
    applicable_employee_type: "ALL",
    min_employment_period_months: 0,
    max_consecutive_days: 2,
    requires_document: false,
    requires_reason: true,
  },
  {
    code: "BEREAVEMENT",
    name: "Bereavement Leave",
    description: "Paid leave on demise of an immediate family member",
    is_paid: true,
    payment_type: "PAID",
    allow_half_day: false,
    allow_negative: false,
    max_per_year: 5,
    total_days: 5,
    approval_required: true,
    carry_forward: false,
    max_carry_forward_days: 0,
    is_encashable: false,
    max_encashable_days: 0,
    applicable_gender: "ALL",
    applicable_employee_type: "ALL",
    min_employment_period_months: 0,
    max_consecutive_days: 5,
    requires_document: false,
    requires_reason: true,
  },
  {
    code: "UNPAID",
    name: "Leave Without Pay (LWP)",
    description: "Unpaid leave when paid leave balances have been exhausted",
    is_paid: false,
    payment_type: "UNPAID",
    allow_half_day: true,
    allow_negative: true,
    max_per_year: 60,
    total_days: 60,
    approval_required: true,
    carry_forward: false,
    max_carry_forward_days: 0,
    is_encashable: false,
    max_encashable_days: 0,
    applicable_gender: "ALL",
    applicable_employee_type: "ALL",
    min_employment_period_months: 0,
    max_consecutive_days: 30,
    requires_document: false,
    requires_reason: true,
  },
];

export const DEFAULT_PUBLIC_HOLIDAYS: SeedHoliday[] = [
  {
    name: "New Year's Day",
    start_date: "2026-01-01",
    end_date: "2026-01-01",
    is_recurring: true,
    description: "First day of the year",
  },
  {
    name: "Republic Day",
    start_date: "2026-01-26",
    end_date: "2026-01-26",
    is_recurring: true,
    description: "National Holiday honoring the Constitution of India",
  },
  {
    name: "Holi",
    start_date: "2026-03-04",
    end_date: "2026-03-04",
    is_recurring: false,
    description: "Festival of Colors",
  },
  {
    name: "Good Friday",
    start_date: "2026-04-03",
    end_date: "2026-04-03",
    is_recurring: false,
    description: "Christian holiday commemorating the crucifixion of Jesus",
  },
  {
    name: "Eid al-Fitr",
    start_date: "2026-03-20",
    end_date: "2026-03-20",
    is_recurring: false,
    description: "Islamic celebration marking the end of Ramadan",
  },
  {
    name: "Independence Day",
    start_date: "2026-08-15",
    end_date: "2026-08-15",
    is_recurring: true,
    description: "National Independence Day",
  },
  {
    name: "Mahatma Gandhi Jayanti",
    start_date: "2026-10-02",
    end_date: "2026-10-02",
    is_recurring: true,
    description: "Birth anniversary of Mahatma Gandhi",
  },
  {
    name: "Dussehra",
    start_date: "2026-10-20",
    end_date: "2026-10-20",
    is_recurring: false,
    description: "Vijayadashami festival celebration",
  },
  {
    name: "Diwali (Deepavali)",
    start_date: "2026-11-08",
    end_date: "2026-11-09",
    is_recurring: false,
    description: "Festival of Lights",
  },
  {
    name: "Christmas Day",
    start_date: "2026-12-25",
    end_date: "2026-12-25",
    is_recurring: true,
    description: "Celebration of the birth of Jesus Christ",
  },
];

export const DEFAULT_APPROVAL_RULES: SeedApprovalRule[] = [
  {
    name: "Standard Multi-Level Leave Approval",
    approver_type: "ROLE",
    is_sequential: true,
    minimum_approvals: 2,
    levels: [
      {
        level: 1,
        approverRole: "TEAM_LEAD",
        approverType: "TEAM_LEAD",
        description: "Direct Team Lead initial screening and approval",
      },
      {
        level: 2,
        approverRole: "DEPARTMENT_MANAGER",
        approverType: "DEPARTMENT_MANAGER",
        description: "Department Manager operational sign-off",
      },
      {
        level: 3,
        approverRole: "HR_MANAGER",
        approverType: "HR_MANAGER",
        description: "HR Policy compliance verification and final approval",
      },
    ],
  },
  {
    name: "Single Level Direct Manager Approval",
    approver_type: "MANAGER",
    is_sequential: true,
    minimum_approvals: 1,
    levels: [
      {
        level: 1,
        approverRole: "DEPARTMENT_MANAGER",
        approverType: "MANAGER",
        description: "Direct Reporting Manager approval",
      },
    ],
  },
];

export const DEFAULT_RESTRICTED_PERIODS: SeedRestrictedPeriod[] = [
  {
    name: "Fiscal Year-End Audit & Financial Closing",
    start_date: "2026-03-25",
    end_date: "2026-03-31",
    reason: "Mandatory corporate financial closing and regulatory audits across departments",
  },
  {
    name: "Q3 Major Product Release Freeze",
    start_date: "2026-09-20",
    end_date: "2026-09-30",
    reason: "Critical product release and production deployment stabilization window",
  },
];
