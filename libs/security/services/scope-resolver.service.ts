import { Injectable, ForbiddenException } from "@nestjs/common";
import { SelectQueryBuilder } from "typeorm";
import { Scope } from "../types/rbac.types";

export interface ScopeFilterOptions {
  alias?: string;
  employeeIdColumn?: string;
  departmentIdColumn?: string;
  departmentNameColumn?: string;
  teamIdColumn?: string;
  locationIdColumn?: string;
  tenantIdColumn?: string;
}

@Injectable()
export class ScopeResolverService {
  /**
   * Applies scope-based WHERE filtering to a TypeORM query builder based on the user's evaluated scope.
   */
  applyScopeFilter<T extends object>(
    qb: SelectQueryBuilder<T>,
    userContext: {
      userId: string;
      tenantId?: string;
      department?: string;
      departmentId?: string;
      teamId?: string;
      locationId?: string;
    },
    scope: Scope | string,
    options: ScopeFilterOptions = {}
  ): SelectQueryBuilder<T> {
    const alias = options.alias || qb.alias;
    const empCol = options.employeeIdColumn || "employee_id";
    const deptCol = options.departmentIdColumn || "department_id";
    const deptNameCol = options.departmentNameColumn || "department";
    const teamCol = options.teamIdColumn || "team_id";
    const locCol = options.locationIdColumn || "location_id";

    switch (scope) {
      case Scope.TENANT:
      case "GLOBAL":
        // Full tenant-level access. Multi-tenant DB isolation applies.
        return qb;

      case Scope.LOCATION:
        if (!userContext.locationId) {
          throw new ForbiddenException("LOCATION scope required but user has no assigned location");
        }
        return qb.andWhere(`${alias}.${locCol} = :scopeLocationId`, {
          scopeLocationId: userContext.locationId,
        });

      case Scope.DEPARTMENT:
        if (userContext.departmentId) {
          return qb.andWhere(`${alias}.${deptCol} = :scopeDeptId`, {
            scopeDeptId: userContext.departmentId,
          });
        } else if (userContext.department) {
          return qb.andWhere(`${alias}.${deptNameCol} = :scopeDeptName`, {
            scopeDeptName: userContext.department,
          });
        }
        throw new ForbiddenException("DEPARTMENT scope required but user has no assigned department");

      case Scope.TEAM:
        if (!userContext.teamId && !userContext.userId) {
          throw new ForbiddenException("TEAM scope required but user has no assigned team context");
        }
        return qb.andWhere(
          `(${alias}.${teamCol} = :scopeTeamId OR ${alias}.${empCol} = :scopeUserId)`,
          {
            scopeTeamId: userContext.teamId || "NONE",
            scopeUserId: userContext.userId,
          }
        );

      case Scope.ASSIGNED:
        return qb.andWhere(
          `(${alias}.assigned_to = :scopeAssignedUser OR ${alias}.${empCol} = :scopeAssignedUser)`,
          {
            scopeAssignedUser: userContext.userId,
          }
        );

      case Scope.SELF:
      default:
        return qb.andWhere(
          `(${alias}.${empCol}::text = :scopeSelfId::text OR ${alias}.id::text = :scopeSelfId::text OR ${alias}.user_id::text = :scopeSelfId::text)`,
          {
            scopeSelfId: userContext.userId,
          }
        );
    }
  }
}
