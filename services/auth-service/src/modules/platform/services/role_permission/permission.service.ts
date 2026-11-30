import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  createPermissionDto,
  updatePermissionDto,
} from "src/modules/platform/dto/role_permission/permission.dto";
import { PlatformPermission } from "src/modules/platform/entities/roles&permission/platform-permission.entity";
import { In, Repository } from "typeorm";

@Injectable()
export class PermissionService {
  constructor(
    @InjectRepository(PlatformPermission)
    private permissionRepo: Repository<PlatformPermission>
  ) {}

  async createPermission(dto: createPermissionDto) {
    const existing = await this.permissionRepo.findOne({
      where: { code: dto.code },
    });
    if (existing) {
      throw new BadRequestException(
        `Permission with code "${dto.code}" already exists`
      );
    }

    const permission = this.permissionRepo.create({
      code: dto.code,
      name: dto.name,
      module: dto.module,
      action: dto.action,
      description: dto.description || "",
    });

    const saved = await this.permissionRepo.save(permission);
    return {
      success: true,
      message: "Platform permission created successfully",
      data: saved,
    };
  }

  async findAllPermission() {
    const permissions = await this.permissionRepo.find({
      order: { module: "ASC", code: "ASC" },
    });
    return {
      success: true,
      data: permissions,
    };
  }

  async findById(id: string) {
    const permission = await this.permissionRepo.findOne({ where: { id } });
    if (!permission) {
      throw new NotFoundException("Permission not found");
    }
    return {
      success: true,
      data: permission,
    };
  }

  async findByModule(module: string) {
    const permissions = await this.permissionRepo.find({
      where: { module },
      order: { code: "ASC" },
    });
    return {
      success: true,
      data: permissions,
    };
  }

  async updatePermission(id: string, dto: updatePermissionDto) {
    const permission = await this.permissionRepo.findOne({ where: { id } });
    if (!permission) {
      throw new NotFoundException("Permission not found");
    }

    if (dto.code && dto.code !== permission.code) {
      const existing = await this.permissionRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new BadRequestException(
          `Permission with code "${dto.code}" already exists`
        );
      }
    }

    Object.assign(permission, dto);
    const updated = await this.permissionRepo.save(permission);

    return {
      success: true,
      message: "Platform permission updated successfully",
      data: updated,
    };
  }

  async deletePermission(id: string) {
    const permission = await this.permissionRepo.findOne({ where: { id } });
    if (!permission) {
      throw new NotFoundException("Permission not found");
    }
    await this.permissionRepo.remove(permission);
    return {
      success: true,
      message: "Platform permission deleted successfully",
    };
  }

  async bulkCreate(permissions: createPermissionDto[]) {
    const created: PlatformPermission[] = [];
    for (const p of permissions) {
      const existing = await this.permissionRepo.findOne({
        where: { code: p.code },
      });
      if (!existing) {
        const entity = this.permissionRepo.create({
          code: p.code,
          name: p.name,
          module: p.module,
          action: p.action,
          description: p.description || "",
        });
        const saved = await this.permissionRepo.save(entity);
        created.push(saved);
      }
    }
    return {
      success: true,
      message: `Created ${created.length} new permissions`,
      data: created,
    };
  }
}