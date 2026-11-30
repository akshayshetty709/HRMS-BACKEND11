import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  createRoleDto,
  updateRoleDto,
} from "src/modules/platform/dto/role_permission/role.dto";
import { PlatformRole } from "src/modules/platform/entities/roles&permission/role.entity";
import { PlatformPermission } from "src/modules/platform/entities/roles&permission/platform-permission.entity";
import { PlatformRolePermission } from "src/modules/platform/entities/roles&permission/platform-role-permission.entity";
import { In, Repository } from "typeorm";

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(PlatformRole)
    private roleRepo: Repository<PlatformRole>,
    @InjectRepository(PlatformRolePermission)
    private rolePermissionRepo: Repository<PlatformRolePermission>,
    @InjectRepository(PlatformPermission)
    private permissionRepo: Repository<PlatformPermission>
  ) {}

  async createRole(req: any, dto: createRoleDto) {
    const existingRole = await this.roleRepo.findOne({
      where: { name: dto.name },
    });
    if (existingRole) {
      throw new BadRequestException(`${dto.name} role already exists`);
    }

    const role = this.roleRepo.create({
      name: dto.name,
      description: dto.description,
    });

    const savedRole = await this.roleRepo.save(role);

    if (dto.permissionIds && dto.permissionIds.length > 0) {
      await this.assignPermissions(savedRole.id, dto.permissionIds);
    }

    return {
      success: true,
      message: "Platform role created successfully",
      data: await this.findById(savedRole.id),
    };
  }

  async assignPermissions(roleId: string, permissionIds: string[]) {
    const role = await this.roleRepo.findOne({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    const permissions = await this.permissionRepo.findBy({
      id: In(permissionIds),
    });

    if (permissions.length === 0) {
      throw new BadRequestException("No valid permissions found to assign");
    }

    for (const permission of permissions) {
      const existing = await this.rolePermissionRepo.findOne({
        where: {
          role: { id: roleId },
          permission: { id: permission.id },
        },
      });

      if (!existing) {
        const rp = this.rolePermissionRepo.create({
          role,
          permission,
        });
        await this.rolePermissionRepo.save(rp);
      }
    }

    return {
      success: true,
      message: "Permissions assigned to role successfully",
      data: await this.findById(roleId),
    };
  }

  async removePermissions(roleId: string, permissionIds: string[]) {
    const role = await this.roleRepo.findOne({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    await this.rolePermissionRepo
      .createQueryBuilder()
      .delete()
      .from(PlatformRolePermission)
      .where("role_id = :roleId AND permission_id IN (:...permissionIds)", {
        roleId,
        permissionIds,
      })
      .execute();

    return {
      success: true,
      message: "Permissions removed from role successfully",
      data: await this.findById(roleId),
    };
  }

  async findById(id: string) {
    const role = await this.roleRepo.findOne({
      where: { id },
      relations: ["permissions", "permissions.permission"],
    });

    if (!role) {
      throw new NotFoundException("Role not found");
    }

    return {
      success: true,
      data: role,
    };
  }

  async findByName(name: any) {
    return this.roleRepo.findOne({
      where: { name },
      relations: ["permissions", "permissions.permission"],
    });
  }

  async findAll() {
    const roles = await this.roleRepo.find({
      relations: ["permissions", "permissions.permission"],
      order: { created_at: "ASC" },
    });

    return {
      success: true,
      data: roles,
    };
  }

  async updateRole(id: string, dto: updateRoleDto) {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    if (dto.name) {
      role.name = dto.name;
    }
    if (dto.description !== undefined) {
      role.description = dto.description;
    }

    await this.roleRepo.save(role);

    if (dto.permissionIds) {
      // Clear existing and assign new
      await this.rolePermissionRepo.delete({ role: { id } });
      await this.assignPermissions(id, dto.permissionIds);
    }

    return {
      success: true,
      message: "Role updated successfully",
      data: await this.findById(id),
    };
  }

  async deleteRole(id: string) {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    await this.roleRepo.remove(role);

    return {
      success: true,
      message: "Role deleted successfully",
    };
  }
}