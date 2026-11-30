import { ArrayNotEmpty, IsArray, IsNotEmpty, IsString, IsUUID } from "class-validator";

export class AssignedPermissionToRoleDto {
  @IsNotEmpty()
  @IsUUID()
  roleId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  permissionIds!: string[];
}

export class RemovePermissionFromRoleDto {
  @IsNotEmpty()
  @IsUUID()
  roleId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  permissionIds!: string[];
}