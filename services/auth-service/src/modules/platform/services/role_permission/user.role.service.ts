import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { AssignRoleToUserDto } from "src/modules/platform/dto/role_permission/user.role.dto";
import { PlatformUserRole } from "src/modules/platform/entities/roles&permission/user.role.entity";
import { PlatformRole } from "src/modules/platform/entities/roles&permission/role.entity";
import { User } from "src/modules/platform/entities/users/user.entity";
import { Repository } from "typeorm";

@Injectable()
export class UserRoleService {
  constructor(
    @InjectRepository(PlatformUserRole)
    private userRoleRepo: Repository<PlatformUserRole>,
    @InjectRepository(PlatformRole)
    private roleRepo: Repository<PlatformRole>,
    @InjectRepository(User)
    private userRepo: Repository<User>
  ) {}

  async assignRole(dto: AssignRoleToUserDto) {
    const user = await this.userRepo.findOne({ where: { id: dto.userId } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    const role = await this.roleRepo.findOne({ where: { id: dto.roleId } });
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    // Check if assignment already exists
    let userRole = await this.userRoleRepo.findOne({
      where: {
        user: { id: dto.userId },
        role: { id: dto.roleId },
      },
    });

    if (!userRole) {
      userRole = this.userRoleRepo.create({
        user,
        role,
      });
      await this.userRoleRepo.save(userRole);
    }

    // Also update user's primary role
    user.role = role;
    await this.userRepo.save(user);

    return {
      success: true,
      message: "Role assigned to user successfully",
      data: userRole,
    };
  }

  async getUserRoles(userId: string) {
    const userRoles = await this.userRoleRepo.find({
      where: { user: { id: userId } },
      relations: ["role", "role.permissions", "role.permissions.permission"],
    });

    return {
      success: true,
      data: userRoles,
    };
  }

  async removeUserRole(userId: string, roleId: string) {
    const userRole = await this.userRoleRepo.findOne({
      where: {
        user: { id: userId },
        role: { id: roleId },
      },
    });

    if (!userRole) {
      throw new NotFoundException("User role mapping not found");
    }

    await this.userRoleRepo.remove(userRole);

    return {
      success: true,
      message: "Role removed from user successfully",
    };
  }
}