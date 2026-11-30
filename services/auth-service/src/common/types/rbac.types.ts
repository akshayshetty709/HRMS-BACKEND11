export enum Scope {
  TENANT = "TENANT",       // Global across entire tenant organization (Rank 6)
  LOCATION = "LOCATION",   // Restricted to assigned physical location/office (Rank 5)
  DEPARTMENT = "DEPARTMENT", // Restricted to assigned department(s) (Rank 4)
  TEAM = "TEAM",           // Restricted to direct reports or team members (Rank 3)
  ASSIGNED = "ASSIGNED",   // Restricted to explicitly assigned items/cases (Rank 2)
  SELF = "SELF",           // Restricted exclusively to own user record (Rank 1)
}

export enum PermissionOverrideEffect {
  ALLOW = "ALLOW",
  DENY = "DENY",
}

export const SCOPE_HIERARCHY: Record<string, number> = {
  TENANT: 6,
  GLOBAL: 6,
  LOCATION: 5,
  DEPARTMENT: 4,
  TEAM: 3,
  ASSIGNED: 2,
  SELF: 1,
};
