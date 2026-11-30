import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssetCategory } from '../entity/asset_category.entity';
import { AssetMaster } from '../entity/asset_master.entity';
import { CreateAssetCategoryDto } from '../dto/create_asset_category.dto';
import { UpdateAssetCategoryDto } from '../dto/update_asset_category.dto';

@Injectable()
export class AssetCategoryService {
  constructor(
    @InjectRepository(AssetCategory)
    private readonly categoryRepo: Repository<AssetCategory>,
    @InjectRepository(AssetMaster)
    private readonly assetRepo: Repository<AssetMaster>,
  ) {}

  // 1. Get Paginated Categories with real asset count
  async getCategories(
    tenantId: string,
    query: {
      search?: string;
      status?: string;
      page?: number | string;
      limit?: number | string;
    } = {},
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const qb = this.categoryRepo
      .createQueryBuilder('c')
      .leftJoin('c.assets', 'a', 'a.is_deleted = :isDel', { isDel: false })
      .addSelect('COUNT(DISTINCT a.id)', 'assets_count')
      .where('c.tenant_id = :tenantId', { tenantId: tenantId || 'default' })
      .groupBy('c.id');

    if (query.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere('(LOWER(c.name) LIKE :term OR LOWER(c.code) LIKE :term OR LOWER(c.description) LIKE :term)', {
        term,
      });
    }

    if (query.status && query.status !== 'all') {
      const statusLower = query.status.toLowerCase();
      if (statusLower === 'active') {
        qb.andWhere('(c.is_active = true OR LOWER(c.status) = :st)', { st: 'active' });
      } else if (statusLower === 'inactive') {
        qb.andWhere('(c.is_active = false OR LOWER(c.status) = :st)', { st: 'inactive' });
      } else {
        qb.andWhere('LOWER(c.status) = :st', { st: statusLower });
      }
    }

    qb.orderBy('c.created_at', 'DESC');

    const rawAndEntities = await qb.offset(skip).limit(limit).getRawAndEntities();
    const total = await this.categoryRepo
      .createQueryBuilder('c')
      .where('c.tenant_id = :tenantId', { tenantId: tenantId || 'default' })
      .andWhere(
        query.search && query.search.trim() !== ''
          ? '(LOWER(c.name) LIKE :term OR LOWER(c.code) LIKE :term OR LOWER(c.description) LIKE :term)'
          : '1=1',
        { term: `%${(query.search || '').trim().toLowerCase()}%` },
      )
      .andWhere(
        query.status && query.status !== 'all'
          ? query.status.toLowerCase() === 'active'
            ? '(c.is_active = true OR LOWER(c.status) = :st)'
            : '(c.is_active = false OR LOWER(c.status) = :st)'
          : '1=1',
        { st: (query.status || '').toLowerCase() },
      )
      .getCount();

    const data = rawAndEntities.entities.map((entity, index) => {
      const raw = rawAndEntities.raw[index];
      return {
        ...entity,
        assets_count: parseInt(raw?.assets_count || '0', 10),
      };
    });

    return {
      success: true,
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // 2. Get Active Categories for selection dropdowns
  async getActiveCategories(tenantId: string) {
    const categories = await this.categoryRepo
      .createQueryBuilder('c')
      .where('c.tenant_id = :tenantId', { tenantId: tenantId || 'default' })
      .andWhere('(c.is_active = true AND LOWER(c.status) = :activeStatus)', {
        activeStatus: 'active',
      })
      .orderBy('c.name', 'ASC')
      .getMany();

    return {
      success: true,
      data: categories,
    };
  }

  // 3. Get Category by ID
  async getCategoryById(tenantId: string, id: string) {
    const category = await this.categoryRepo.findOne({
      where: { id, tenant_id: tenantId || 'default' },
    });

    if (!category) {
      throw new NotFoundException('Asset category not found');
    }

    const assetsCount = await this.assetRepo.count({
      where: { category_id: id, is_deleted: false },
    });

    return {
      success: true,
      data: {
        ...category,
        assets_count: assetsCount,
      },
    };
  }

  // 4. Create Category (enforces uniqueness within tenant)
  async createCategory(
    tenantId: string,
    userId: string,
    dto: CreateAssetCategoryDto,
  ) {
    const trimmedName = dto.name.trim();
    const trimmedCode = dto.code.trim().toUpperCase();

    // Check duplicate name or code in tenant
    const existing = await this.categoryRepo
      .createQueryBuilder('c')
      .where('c.tenant_id = :tenantId', { tenantId: tenantId || 'default' })
      .andWhere('(LOWER(c.name) = :name OR UPPER(c.code) = :code)', {
        name: trimmedName.toLowerCase(),
        code: trimmedCode,
      })
      .getOne();

    if (existing) {
      if (existing.code.toUpperCase() === trimmedCode) {
        throw new BadRequestException(
          `Category code "${trimmedCode}" already exists in your organization.`,
        );
      }
      throw new BadRequestException(
        `Category name "${trimmedName}" already exists in your organization.`,
      );
    }

    const isActive = dto.status?.toLowerCase() === 'inactive' ? false : (dto.is_active !== undefined ? dto.is_active : true);
    const status = isActive ? 'Active' : 'Inactive';

    const category = this.categoryRepo.create({
      tenant_id: tenantId || 'default',
      name: trimmedName,
      code: trimmedCode,
      description: dto.description?.trim() || '',
      status,
      is_active: isActive,
      created_by: userId,
      updated_by: userId,
    });

    const saved = await this.categoryRepo.save(category);

    return {
      success: true,
      message: 'Asset category created successfully',
      data: saved,
    };
  }

  // 5. Update Category
  async updateCategory(
    tenantId: string,
    userId: string,
    id: string,
    dto: UpdateAssetCategoryDto,
  ) {
    const category = await this.categoryRepo.findOne({
      where: { id, tenant_id: tenantId || 'default' },
    });

    if (!category) {
      throw new NotFoundException('Asset category not found');
    }

    const trimmedName = dto.name !== undefined ? dto.name.trim() : category.name;
    const trimmedCode = dto.code !== undefined ? dto.code.trim().toUpperCase() : category.code;

    // Check duplicate excluding self
    const duplicate = await this.categoryRepo
      .createQueryBuilder('c')
      .where('c.tenant_id = :tenantId', { tenantId: tenantId || 'default' })
      .andWhere('c.id != :id', { id })
      .andWhere('(LOWER(c.name) = :name OR UPPER(c.code) = :code)', {
        name: trimmedName.toLowerCase(),
        code: trimmedCode,
      })
      .getOne();

    if (duplicate) {
      if (duplicate.code.toUpperCase() === trimmedCode) {
        throw new BadRequestException(
          `Category code "${trimmedCode}" is already in use by another category.`,
        );
      }
      throw new BadRequestException(
        `Category name "${trimmedName}" is already in use by another category.`,
      );
    }

    if (dto.name !== undefined) category.name = trimmedName;
    if (dto.code !== undefined) category.code = trimmedCode;
    if (dto.description !== undefined) category.description = dto.description.trim();

    if (dto.status !== undefined) {
      category.status = dto.status.toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
      category.is_active = category.status === 'Active';
    } else if (dto.is_active !== undefined) {
      category.is_active = Boolean(dto.is_active);
      category.status = category.is_active ? 'Active' : 'Inactive';
    }

    category.updated_by = userId;
    category.updated_at = new Date();

    const updated = await this.categoryRepo.save(category);

    return {
      success: true,
      message: 'Asset category updated successfully',
      data: updated,
    };
  }

  // 6. Delete Category with dependency check
  async deleteCategory(tenantId: string, id: string) {
    const category = await this.categoryRepo.findOne({
      where: { id, tenant_id: tenantId || 'default' },
    });

    if (!category) {
      throw new NotFoundException('Asset category not found');
    }

    // Check if category is used by active assets
    const activeAssetsCount = await this.assetRepo.count({
      where: [
        { category_id: id, is_deleted: false },
        { category_name: category.name, is_deleted: false },
      ],
    });

    if (activeAssetsCount > 0) {
      throw new BadRequestException(
        `This category is currently assigned to ${activeAssetsCount} asset(s) and cannot be deleted. Please reassign the assets or deactivate the category instead.`,
      );
    }

    await this.categoryRepo.remove(category);

    return {
      success: true,
      message: 'Asset category deleted successfully',
    };
  }

  // 7. Toggle Status (Activate / Deactivate)
  async toggleCategoryStatus(
    tenantId: string,
    userId: string,
    id: string,
    targetStatus?: string,
  ) {
    const category = await this.categoryRepo.findOne({
      where: { id, tenant_id: tenantId || 'default' },
    });

    if (!category) {
      throw new NotFoundException('Asset category not found');
    }

    const nextActive =
      targetStatus !== undefined
        ? targetStatus.toLowerCase() === 'active'
        : !category.is_active;

    category.is_active = nextActive;
    category.status = nextActive ? 'Active' : 'Inactive';
    category.updated_by = userId;
    category.updated_at = new Date();

    const saved = await this.categoryRepo.save(category);

    return {
      success: true,
      message: `Asset category ${saved.status.toLowerCase()}d successfully`,
      data: saved,
    };
  }
}
