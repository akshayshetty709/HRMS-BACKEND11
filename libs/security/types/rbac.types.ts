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

export const SCOPE_HIERARCHY: Record<Scope, number> = {
  [Scope.TENANT]: 6,
  [Scope.LOCATION]: 5,
  [Scope.DEPARTMENT]: 4,
  [Scope.TEAM]: 3,
  [Scope.ASSIGNED]: 2,
  [Scope.SELF]: 1,
};

/**
 * Compare two scopes. Returns positive if a > b, negative if a < b, 0 if equal.
 */
export function compareScopes(a: Scope | string, b: Scope | string): number {
  const rankA = SCOPE_HIERARCHY[a as Scope] || 0;
  const rankB = SCOPE_HIERARCHY[b as Scope] || 0;
  return rankA - rankB;
}

/**
 * Returns true if scope 'actual' satisfies the required minimum scope 'required'
 */
export function isScopeSatisfied(actual: Scope | string, required: Scope | string): boolean {
  return compareScopes(actual, required) >= 0;
}

export interface EvaluatedPermission {
  code: string;
  scope: Scope;
  isOverride?: boolean;
  effect?: PermissionOverrideEffect;
}

export interface UserAuthorizationContext {
  userId: string;
  sub: string;
  tenantId: string;
  dbName: string;
  email: string;
  department?: string;
  departmentId?: string;
  teamId?: string;
  locationId?: string;
  roles: string[];
  permissions: EvaluatedPermission[];
  effectivePermissionsMap: Record<string, Scope>;
}

export interface RequirePermissionOptions {
  mode?: "ALL" | "ANY";
  minScope?: Scope;
}
