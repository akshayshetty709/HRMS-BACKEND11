import { SetMetadata } from '@nestjs/common';
import { Scope } from '../types/rbac.types';

export const REQUIRE_PERMISSIONS_KEY = 'permissions';
export const PERMISSION_OPTIONS_KEY = 'permission_options';
export const PERMISSION_SCOPE_KEY = 'permission_scope';

export const Permissions = (...permissions: string[]) => SetMetadata(REQUIRE_PERMISSIONS_KEY, permissions);
export const RequirePermissions = (...permissions: string[]) => SetMetadata(REQUIRE_PERMISSIONS_KEY, permissions);

export const RequirePermission = (
  permission: string,
  options?: { mode?: 'ALL' | 'ANY'; minScope?: Scope }
) => {
  return (target: any, key?: string | symbol, descriptor?: any) => {
    SetMetadata(REQUIRE_PERMISSIONS_KEY, [permission])(target, key!, descriptor);
    if (options) {
      SetMetadata(PERMISSION_OPTIONS_KEY, options)(target, key!, descriptor);
    }
  };
};

export const PermissionScope = (minScope: Scope) => SetMetadata(PERMISSION_SCOPE_KEY, minScope);
