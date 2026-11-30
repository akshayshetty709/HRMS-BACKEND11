import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import { RoleService } from "../services/role_permission/role.service";
import { PermissionService } from "../services/role_permission/permission.service";
import { UserRoleService } from "../services/role_permission/user.role.service";
import {
  createRoleDto,
  updateRoleDto,
} from "src/modules/platform/dto/role_permission/role.dto";
import {
  createPermissionDto,
  updatePermissionDto,
} from "src/modules/platform/dto/role_permission/permission.dto";
import {
  AssignedPermissionToRoleDto,
  RemovePermissionFromRoleDto,
} from "src/modules/platform/dto/role_permission/role.permission.dto";
import { AssignRoleToUserDto } from "src/modules/platform/dto/role_permission/user.role.dto";

@Controller("platform/role_permission")
export class RolePermissionController {
  constructor(
    private role: RoleService,
    private permission: PermissionService,
    private userRole: UserRoleService
  ) {}

  // ================= ROLE ENDPOINTS =================
  @Post("role/create")
  async roleCreate(@Req() req: any, @Body() dto: createRoleDto) {
    return this.role.createRole(req, dto);
  }

  @Get("role")
  async getRole() {
    return this.role.findAll();
  }

  @Get("role/:id")
  async getRoleById(@Param("id") id: string) {
    return this.role.findById(id);
  }

  @Put("role/:id")
  async updateRole(@Param("id") id: string, @Body() dto: updateRoleDto) {
    return this.role.updateRole(id, dto);
  }

  @Delete("role/:id")
  async deleteRole(@Param("id") id: string) {
    return this.role.deleteRole(id);
  }

  @Post("role/:id/permissions")
  async assignPermissionsToRole(
    @Param("id") id: string,
    @Body() dto: AssignedPermissionToRoleDto
  ) {
    return this.role.assignPermissions(id, dto.permissionIds);
  }

  @Delete("role/:id/permissions")
  async removePermissionsFromRole(
    @Param("id") id: string,
    @Body() dto: RemovePermissionFromRoleDto
  ) {
    return this.role.removePermissions(id, dto.permissionIds);
  }

  // ================= PERMISSION ENDPOINTS =================
  @Post("permission/create")
  async permissionCreate(@Body() dto: createPermissionDto) {
    return this.permission.createPermission(dto);
  }

  @Get("permission")
  async getPermission() {
    return this.permission.findAllPermission();
  }

  @Get("permission/:id")
  async getPermissionById(@Param("id") id: string) {
    return this.permission.findById(id);
  }

  @Get("permission/module/:module")
  async getPermissionByModule(@Param("module") module: string) {
    return this.permission.findByModule(module);
  }

  @Put("permission/:id")
  async updatePermission(
    @Param("id") id: string,
    @Body() dto: updatePermissionDto
  ) {
    return this.permission.updatePermission(id, dto);
  }

  @Delete("permission/:id")
  async deletePermission(@Param("id") id: string) {
    return this.permission.deletePermission(id);
  }

  // ================= USER ROLE ENDPOINTS =================
  @Post("user-role/assign")
  async userRoleAssign(@Body() dto: AssignRoleToUserDto) {
    return this.userRole.assignRole(dto);
  }

  @Post("user-role/create/:tenantId")
  async userRoleCreate(
    @Body() dto: AssignRoleToUserDto,
    @Param("tenantId") tenantId: string
  ) {
    return this.userRole.assignRole(dto);
  }

  @Get("user-role/:userId")
  async getUserRole(@Param("userId") userId: string) {
    return this.userRole.getUserRoles(userId);
  }

  @Delete("user-role/:userId/:roleId")
  async removeUserRole(
    @Param("userId") userId: string,
    @Param("roleId") roleId: string
  ) {
    return this.userRole.removeUserRole(userId, roleId);
  }
}