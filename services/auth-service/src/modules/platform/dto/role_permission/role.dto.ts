import { RolesEnum } from "../../entities/roles&permission/role.entity";

export class createRoleDto {
    name!: RolesEnum;
    description?: string;
    permissionIds?: string[];
}

export class updateRoleDto {
    name?: RolesEnum;
    description?: string;
    permissionIds?: string[];
}