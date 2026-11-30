import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssetMaster } from '../entity/asset_master.entity';
import { AssetCategory } from '../entity/asset_category.entity';
import { AssetType } from '../entity/asset_type.entity';
import { AssetLocation } from '../entity/asset_location.entity';
import { AssetAssignmentHistory } from '../entity/asset_assignment_history.entity';
import { AssetMintenanceRecord } from '../entity/asset_maintenance_record.enity';
import { AssetBatch } from '../entity/asset_batch.entity';
import { AssetRequest, AssetRequestStatus } from '../entity/asset_request.entity';
import { EventBusService } from '../kafka/event-bus.service';
import { randomUUID } from 'crypto';

@Injectable()
export class AssetService {
  constructor(
    @InjectRepository(AssetMaster)
    private readonly assetRepository: Repository<AssetMaster>,
    @InjectRepository(AssetCategory)
    private readonly categoryRepo: Repository<AssetCategory>,
    @InjectRepository(AssetType)
    private readonly typeRepo: Repository<AssetType>,
    @InjectRepository(AssetLocation)
    private readonly locationRepo: Repository<AssetLocation>,
    @InjectRepository(AssetAssignmentHistory)
    private readonly historyRepo: Repository<AssetAssignmentHistory>,
    @InjectRepository(AssetMintenanceRecord)
    private readonly maintenanceRepo: Repository<AssetMintenanceRecord>,
    @InjectRepository(AssetBatch)
    private readonly batchRepo: Repository<AssetBatch>,
    @InjectRepository(AssetRequest)
    private readonly requestRepo: Repository<AssetRequest>,
    private readonly eventBus: EventBusService,
  ) {}

  // -------------------------------------------------------------
  // 1. DASHBOARD METRICS (Real Database Data)
  // -------------------------------------------------------------
  async getDashboardMetrics(tenantId?: string) {
    const tid = tenantId || 'default';

    const totalAssets = await this.assetRepository.count({
      where: { tenant_id: tid, is_deleted: false },
    });
    const inUseAssets = await this.assetRepository.count({
      where: { tenant_id: tid, status: 'In Use', is_deleted: false },
    });
    const availableAssets = await this.assetRepository.count({
      where: { tenant_id: tid, status: 'Available', is_deleted: false },
    });
    const maintenanceAssets = await this.assetRepository.count({
      where: { tenant_id: tid, status: 'Under Maintenance', is_deleted: false },
    });
    const unavailableAssets = Math.max(
      0,
      totalAssets - inUseAssets - availableAssets - maintenanceAssets,
    );

    const pendingRequests = await this.requestRepo.count({
      where: { status: AssetRequestStatus.REQUESTED },
    });
    const approvedRequests = await this.requestRepo.count({
      where: { status: AssetRequestStatus.APPROVED },
    });
    const rejectedRequests = await this.requestRepo.count({
      where: { status: AssetRequestStatus.REJECTED },
    });

    const sumRes = await this.assetRepository
      .createQueryBuilder('a')
      .select('SUM(a.purchase_cost)', 'total_cost')
      .where('a.tenant_id = :tid AND a.is_deleted = false', { tid })
      .getRawOne();

    const totalValue = Number(sumRes?.total_cost || 0);

    const now = new Date();
    const thirtyDaysAhead = new Date();
    thirtyDaysAhead.setDate(now.getDate() + 30);

    const expiringAssets = await this.assetRepository
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'cat')
      .where('a.tenant_id = :tid AND a.is_deleted = false', { tid })
      .andWhere('a.warranty_expiry IS NOT NULL')
      .andWhere('a.warranty_expiry <= :thirtyDaysAhead', { thirtyDaysAhead })
      .orderBy('a.warranty_expiry', 'ASC')
      .limit(5)
      .getMany();

    const expiringSoonList = expiringAssets.map((a) => {
      const daysLeft = a.warranty_expiry
        ? Math.ceil(
            (new Date(a.warranty_expiry).getTime() - now.getTime()) /
              (1000 * 60 * 60 * 24),
          )
        : 0;
      return {
        id: a.id,
        name: a.asset_name,
        category: a.category?.name || a.category_name || 'General',
        tracking_id: a.tracking_id || '—',
        days_left: daysLeft,
      };
    });

    return {
      success: true,
      data: {
        kpis: {
          total_assets: totalAssets,
          in_use: inUseAssets,
          available: availableAssets,
          under_maintenance: maintenanceAssets,
          pending_requests: pendingRequests,
          return_requests: 0,
          total_value: totalValue,
          expiring_soon_30d: expiringSoonList.length,
        },
        asset_status_donut: {
          total: totalAssets,
          in_use: inUseAssets,
          available: availableAssets,
          unavailable: unavailableAssets,
          under_maintenance: maintenanceAssets,
        },
        request_status_donut: {
          total: pendingRequests + approvedRequests + rejectedRequests,
          rejected: rejectedRequests,
          requested: pendingRequests,
          approved: approvedRequests,
        },
        expiring_soon_list: expiringSoonList,
      },
    };
  }

  // -------------------------------------------------------------
  // 2. CATEGORIZED ASSETS / INVENTORY (Real Database Data)
  // -------------------------------------------------------------
  async getCategorizedAssets(
    tenantId?: string,
    query?: { search?: string; category?: string; page?: number },
  ) {
    const tid = tenantId || 'default';
    const qb = this.assetRepository
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'cat')
      .where('a.tenant_id = :tid AND a.is_deleted = :del', { tid, del: false });

    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(a.asset_name) LIKE :term OR LOWER(a.tracking_id) LIKE :term OR LOWER(a.batch_no) LIKE :term OR LOWER(a.category_name) LIKE :term OR LOWER(cat.name) LIKE :term)',
        { term },
      );
    }

    if (query?.category && query.category.trim() !== '' && query.category !== 'all') {
      qb.andWhere('(a.category_id = :catId OR LOWER(a.category_name) = :catName OR LOWER(cat.name) = :catName)', {
        catId: query.category,
        catName: query.category.toLowerCase(),
      });
    }

    const allAssets = await qb.orderBy('a.created_at', 'DESC').getMany();

    // Group assets by category
    const categoriesMap: { [key: string]: { category_name: string; category_id?: string; assets: any[] } } = {};

    for (const asset of allAssets) {
      const catName = asset.category?.name || asset.category_name || 'General';
      const catId = asset.category?.id || asset.category_id;
      if (!categoriesMap[catName]) {
        categoriesMap[catName] = {
          category_name: catName,
          category_id: catId,
          assets: [],
        };
      }
      categoriesMap[catName].assets.push(asset);
    }

    const grouped = Object.keys(categoriesMap).map((catName) => ({
      category_name: catName,
      category_id: categoriesMap[catName].category_id,
      count: categoriesMap[catName].assets.length,
      assets: categoriesMap[catName].assets,
    }));

    return {
      success: true,
      data: grouped,
      total_count: allAssets.length,
    };
  }

  // -------------------------------------------------------------
  // 2.1 FLAT ASSETS LIST (Real Database Data for Inventory Table)
  // -------------------------------------------------------------
  async getAllAssets(
    tenantId?: string,
    query?: { search?: string; category?: string; status?: string; page?: number; limit?: number },
  ) {
    const tid = tenantId || 'default';
    const qb = this.assetRepository
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'cat')
      .where('a.tenant_id = :tid AND a.is_deleted = :del', { tid, del: false });

    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(a.asset_name) LIKE :term OR LOWER(a.tracking_id) LIKE :term OR LOWER(a.serial_number) LIKE :term OR LOWER(a.employee_name) LIKE :term OR LOWER(a.employee_code) LIKE :term OR LOWER(a.category_name) LIKE :term OR LOWER(cat.name) LIKE :term)',
        { term },
      );
    }

    if (query?.category && query.category.trim() !== '' && query.category !== 'ALL' && query.category !== 'all') {
      qb.andWhere('(a.category_id = :catId OR LOWER(a.category_name) = :catName OR LOWER(cat.name) = :catName)', {
        catId: query.category,
        catName: query.category.toLowerCase(),
      });
    }

    if (query?.status && query.status.trim() !== '' && query.status !== 'ALL' && query.status !== 'all') {
      qb.andWhere('LOWER(a.status) = :status', { status: query.status.toLowerCase() });
    }

    const limit = query?.limit ? Number(query.limit) : 200;
    const page = query?.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;

    const [assets, totalCount] = await qb
      .orderBy('a.created_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    const formatted = assets.map((a: any) => ({
      ...a,
      asset_tag: a.tracking_id || a.asset_tag || a.id.slice(0, 8),
      code: a.tracking_id || a.asset_tag || a.id.slice(0, 8),
      name: a.asset_name,
    }));

    return {
      success: true,
      data: formatted,
      total_count: totalCount,
    };
  }

  async getAssetById(id: string, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
      relations: ['category'],
    });
    if (!asset) throw new NotFoundException('Asset not found');
    return {
      success: true,
      data: {
        ...asset,
        asset_tag: asset.tracking_id || (asset as any).asset_tag || asset.id.slice(0, 8),
        code: asset.tracking_id || (asset as any).asset_tag || asset.id.slice(0, 8),
        name: asset.asset_name,
      },
    };
  }

  // -------------------------------------------------------------
  // 3. CREATE ASSET
  // -------------------------------------------------------------
  async createAsset(dto: any, tenantId?: string) {
    try {
      const tid = tenantId || dto.tenant_id || 'default';
      let resolvedCategory: AssetCategory | null = null;

      if (dto.category_id) {
        resolvedCategory = await this.categoryRepo.findOne({
          where: { id: dto.category_id, tenant_id: tid },
        });
        if (!resolvedCategory) {
          throw new BadRequestException('Selected asset category does not exist');
        }
        if (!resolvedCategory.is_active || resolvedCategory.status?.toLowerCase() === 'inactive') {
          throw new BadRequestException('Selected asset category is inactive. Please choose an active category.');
        }
      } else if (dto.category_name) {
        resolvedCategory = await this.categoryRepo
          .createQueryBuilder('c')
          .where('c.tenant_id = :tid', { tid })
          .andWhere('LOWER(c.name) = :name', { name: dto.category_name.trim().toLowerCase() })
          .getOne();

        if (resolvedCategory && (!resolvedCategory.is_active || resolvedCategory.status?.toLowerCase() === 'inactive')) {
          throw new BadRequestException('Selected asset category is inactive. Please choose an active category.');
        }
      }

      const categoryName = resolvedCategory ? resolvedCategory.name : (dto.category_name || 'General');
      const categoryId = resolvedCategory ? resolvedCategory.id : dto.category_id;

      const trackingId =
        dto.tracking_id?.trim() ||
        `${resolvedCategory?.code || 'AST'}-${Math.floor(1000 + Math.random() * 9000)}`;

      const asset = this.assetRepository.create({
        tenant_id: tid,
        asset_name: (dto.asset_name || dto.name || '').trim(),
        tracking_id: trackingId,
        batch_no: dto.batch_no?.trim() || 'DEFAULT',
        category_id: categoryId,
        category_name: categoryName,
        category: resolvedCategory || undefined,
        status: dto.status || 'Available',
        serial_number: dto.serial_number?.trim() || null,
        model: dto.model?.trim() || null,
        manufacturer: dto.manufacturer?.trim() || null,
        purchase_cost: Number(dto.purchase_cost || 0),
        purchase_date: dto.purchase_date ? new Date(dto.purchase_date) : undefined,
        warranty_expiry: dto.warranty_expiry ? new Date(dto.warranty_expiry) : undefined,
        assigned_to: dto.assigned_to || null,
        employee_name: dto.employee_name?.trim() || null,
        employee_code: dto.employee_code?.trim() || null,
        is_active: true,
        is_deleted: false,
      });

      const saved = await this.assetRepository.save(asset);
      return {
        success: true,
        message: 'Asset created successfully',
        data: saved,
      };
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      throw new HttpException({ success: false, message: err?.message }, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // -------------------------------------------------------------
  // 4. UPDATE ASSET
  // -------------------------------------------------------------
  async updateAsset(id: string, dto: any, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
      relations: ['category'],
    });

    if (!asset) throw new NotFoundException('Asset not found');

    if (dto.category_id && dto.category_id !== asset.category_id) {
      const newCategory = await this.categoryRepo.findOne({
        where: { id: dto.category_id, tenant_id: tid },
      });
      if (!newCategory) {
        throw new BadRequestException('Selected asset category does not exist');
      }
      if (!newCategory.is_active || newCategory.status?.toLowerCase() === 'inactive') {
        throw new BadRequestException('Cannot assign an inactive category to an asset');
      }
      asset.category_id = newCategory.id;
      asset.category_name = newCategory.name;
      asset.category = newCategory;
    }

    if (dto.asset_name !== undefined) asset.asset_name = dto.asset_name.trim();
    if (dto.tracking_id !== undefined) asset.tracking_id = dto.tracking_id.trim();
    if (dto.batch_no !== undefined) asset.batch_no = dto.batch_no.trim();
    if (dto.status !== undefined) asset.status = dto.status;
    if (dto.serial_number !== undefined) asset.serial_number = dto.serial_number?.trim() || null;
    if (dto.model !== undefined) asset.model = dto.model?.trim() || null;
    if (dto.manufacturer !== undefined) asset.manufacturer = dto.manufacturer?.trim() || null;
    if (dto.purchase_cost !== undefined) asset.purchase_cost = Number(dto.purchase_cost || 0);
    if (dto.purchase_date !== undefined) asset.purchase_date = dto.purchase_date ? new Date(dto.purchase_date) : (undefined as any);
    if (dto.warranty_expiry !== undefined) asset.warranty_expiry = dto.warranty_expiry ? new Date(dto.warranty_expiry) : (undefined as any);
    if (dto.assigned_to !== undefined) asset.assigned_to = dto.assigned_to;
    if (dto.employee_name !== undefined) asset.employee_name = dto.employee_name;
    if (dto.employee_code !== undefined) asset.employee_code = dto.employee_code;

    const updated = await this.assetRepository.save(asset);
    return {
      success: true,
      message: 'Asset updated successfully',
      data: updated,
    };
  }

  // -------------------------------------------------------------
  // 5. DELETE ASSET (Soft Delete)
  // -------------------------------------------------------------
  async deleteAsset(id: string, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');

    asset.is_deleted = true;
    await this.assetRepository.save(asset);
    return {
      success: true,
      message: 'Asset deleted successfully',
    };
  }

  // -------------------------------------------------------------
  // 5.1 ASSET LIFECYCLE: ARCHIVE / RESTORE / INACTIVATE / ACTIVATE
  // -------------------------------------------------------------
  async archiveAsset(id: string, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    if (asset.status === 'Allocated' || asset.status === 'In Use') {
      throw new BadRequestException('Cannot archive an actively allocated asset. Please return it first.');
    }

    asset.status = 'Archived';
    const saved = await this.assetRepository.save(asset);
    return { success: true, message: `Asset "${asset.asset_name}" archived successfully`, data: saved };
  }

  async restoreAsset(id: string, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');

    asset.status = 'Available';
    const saved = await this.assetRepository.save(asset);
    return { success: true, message: `Asset "${asset.asset_name}" restored to Available`, data: saved };
  }

  async inactivateAsset(id: string, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    if (asset.status === 'Allocated' || asset.status === 'In Use') {
      throw new BadRequestException('Cannot mark an allocated asset as Inactive. Please return it first.');
    }

    asset.status = 'Inactive';
    const saved = await this.assetRepository.save(asset);
    return { success: true, message: `Asset "${asset.asset_name}" marked as Inactive`, data: saved };
  }

  async activateAsset(id: string, tenantId?: string) {
    const tid = tenantId || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, tenant_id: tid, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');

    asset.status = 'Available';
    const saved = await this.assetRepository.save(asset);
    return { success: true, message: `Asset "${asset.asset_name}" activated and marked as Available`, data: saved };
  }

  // -------------------------------------------------------------
  // 6. ASSET REQUESTS & ALLOCATIONS (Real Database Data)
  // -------------------------------------------------------------
  async getAssetRequests(tenantId?: string, query?: { search?: string }) {
    const tid = tenantId || 'default';
    const qb = this.requestRepo.createQueryBuilder('r');

    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(r.request_user_name) LIKE :term OR LOWER(r.request_user_code) LIKE :term OR LOWER(r.asset_category) LIKE :term)',
        { term },
      );
    }

    const requests = await qb.orderBy('r.requested_date', 'DESC').getMany();

    const totalAssets = await this.assetRepository.count({ where: { tenant_id: tid, is_deleted: false } });
    const inUseAssets = await this.assetRepository.count({ where: { tenant_id: tid, status: 'In Use', is_deleted: false } });

    return {
      success: true,
      data: requests,
      counts: {
        total_assets: totalAssets,
        total_requests: requests.length,
        total_allocations: inUseAssets,
      },
    };
  }

  async createAssetRequest(dto: any, tenantId?: string, user?: any) {
    const req = this.requestRepo.create({
      request_user_name: dto.request_user_name || user?.name || 'Employee',
      request_user_code: dto.request_user_code || user?.employeeId || user?.userId || 'EMP00',
      asset_category: dto.asset_category || 'General',
      requested_date: dto.requested_date || new Date().toISOString().slice(0, 10),
      status: AssetRequestStatus.REQUESTED,
      reason: dto.reason || '',
    });
    const saved = await this.requestRepo.save(req);

    try {
      await this.eventBus.publish(
        'hrms.asset.events',
        {
          eventId: randomUUID(),
          eventType: 'asset.request.created',
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: tenantId || 'default',
          actor: {
            name: saved.request_user_name,
            userId: saved.request_user_code,
          },
          source: { service: 'asset-service' },
          aggregate: { type: 'asset_request', id: String(saved.id) },
          payload: {
            id: saved.id,
            employeeName: saved.request_user_name,
            employeeId: saved.request_user_code,
            assetName: saved.asset_category,
            categoryName: saved.asset_category,
            reason: saved.reason,
            status: saved.status,
          },
        },
        saved.id,
      );
    } catch (e: any) {}

    return { success: true, message: 'Asset request submitted successfully', data: saved };
  }

  async approveRequest(id: string, tenantId?: string) {
    const req = await this.requestRepo.findOne({ where: { id } });
    if (!req) throw new NotFoundException('Request not found');

    req.status = AssetRequestStatus.APPROVED;
    const updated = await this.requestRepo.save(req);

    try {
      await this.eventBus.publish(
        'hrms.asset.events',
        {
          eventId: randomUUID(),
          eventType: 'asset.request.approved',
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: tenantId || 'default',
          source: { service: 'asset-service' },
          aggregate: { type: 'asset_request', id: String(updated.id) },
          payload: {
            id: updated.id,
            employeeName: updated.request_user_name,
            employeeId: updated.request_user_code,
            assetName: updated.asset_category,
            status: 'approved',
          },
        },
        updated.id,
      );
    } catch (e: any) {}

    return { success: true, message: 'Asset request approved', data: updated };
  }

  async rejectRequest(id: string, tenantId?: string) {
    const req = await this.requestRepo.findOne({ where: { id } });
    if (!req) throw new NotFoundException('Request not found');

    req.status = AssetRequestStatus.REJECTED;
    const updated = await this.requestRepo.save(req);

    try {
      await this.eventBus.publish(
        'hrms.asset.events',
        {
          eventId: randomUUID(),
          eventType: 'asset.request.rejected',
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: tenantId || 'default',
          source: { service: 'asset-service' },
          aggregate: { type: 'asset_request', id: String(updated.id) },
          payload: {
            id: updated.id,
            employeeName: updated.request_user_name,
            employeeId: updated.request_user_code,
            assetName: updated.asset_category,
            status: 'rejected',
          },
        },
        updated.id,
      );
    } catch (e: any) {}

    return { success: true, message: 'Asset request rejected', data: updated };
  }

  async deleteRequest(id: string) {
    const req = await this.requestRepo.findOne({ where: { id } });
    if (!req) throw new NotFoundException('Request not found');

    await this.requestRepo.remove(req);
    return { success: true, message: 'Request deleted' };
  }

  // -------------------------------------------------------------
  // 7. ASSET BATCHES (Real Database Data)
  // -------------------------------------------------------------
  async getAssetBatches(tenantId?: string, query?: { search?: string }) {
    const qb = this.batchRepo.createQueryBuilder('b');
    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(b.batch_number) LIKE :term OR LOWER(b.description) LIKE :term)',
        { term },
      );
    }

    const batches = await qb.orderBy('b.batch_number', 'ASC').getMany();

    return {
      success: true,
      data: batches,
      total_count: batches.length,
    };
  }

  async createBatch(dto: any) {
    const batch = this.batchRepo.create({
      batch_number: dto.batch_number?.trim(),
      assets_count: Number(dto.assets_count || 0),
      description: dto.description?.trim() || '',
    });
    const saved = await this.batchRepo.save(batch);
    return { success: true, message: 'Batch created successfully', data: saved };
  }

  async deleteBatch(id: string) {
    const batch = await this.batchRepo.findOne({ where: { id } });
    if (!batch) throw new NotFoundException('Batch not found');
    await this.batchRepo.remove(batch);
    return { success: true, message: 'Batch removed successfully' };
  }

  // -------------------------------------------------------------
  // 9. ASSET ALLOCATION TO EMPLOYEE (Real Database Operations)
  // -------------------------------------------------------------
  async allocateAsset(id: string, dto: any, tenantId?: string) {
    const tid = tenantId || dto.tenantId || dto.tenant_id || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');

    if (asset.status === 'Allocated' || asset.status === 'In Use') {
      throw new BadRequestException('Asset is already allocated to another employee. Please return or reassign it first.');
    }
    if (asset.status === 'Under Maintenance' || asset.status === 'Retired' || asset.status === 'Damaged') {
      throw new BadRequestException(`Cannot allocate asset with status "${asset.status}"`);
    }

    const employeeId = dto.employee_id || dto.employeeId || dto.assigned_to;
    const employeeName = dto.employee_name || dto.employeeName || 'Employee';
    const employeeCode = dto.employee_code || dto.employeeCode || 'EMP';
    const assignedDate = dto.assigned_date || dto.allocationDate || new Date().toISOString().slice(0, 10);

    asset.status = 'Allocated';
    asset.assigned_to = employeeId;
    asset.employee_name = employeeName;
    asset.employee_code = employeeCode;

    const savedAsset = await this.assetRepository.save(asset);

    // Record in Assignment History
    const history = this.historyRepo.create({
      tenant_id: tid,
      asset_id: asset.id,
      asset_name: asset.asset_name,
      assigned_to: employeeId,
      employee_name: employeeName,
      employee_code: employeeCode,
      assigned_date: assignedDate,
      return_status: 'Active',
      remarks: dto.remarks || dto.notes || 'Allocated to employee',
    });
    await this.historyRepo.save(history);

    try {
      if (this.eventBus) {
        await this.eventBus.publish(
          'hrms.asset.events',
          {
            eventId: randomUUID(),
            eventType: 'asset.allocated',
            eventVersion: 1,
            occurredAt: new Date().toISOString(),
            tenantId: tid,
            source: { service: 'asset-service' },
            aggregate: { type: 'asset', id: String(asset.id) },
            payload: {
              assetId: asset.id,
              assetName: asset.asset_name,
              employeeId,
              employeeName,
              employeeCode,
              assignedDate,
            },
          },
          asset.id,
        );
      }
    } catch (e) {}

    return {
      success: true,
      message: `Asset "${asset.asset_name}" allocated to ${employeeName} successfully`,
      data: savedAsset,
    };
  }

  async returnAsset(id: string, dto: any, tenantId?: string) {
    const tid = tenantId || dto.tenantId || dto.tenant_id || 'default';
    const asset = await this.assetRepository.findOne({
      where: { id, is_deleted: false },
    });
    if (!asset) throw new NotFoundException('Asset not found');

    const previousEmployeeName = asset.employee_name || 'Employee';
    const returnStatus = dto.return_status || dto.condition || 'Available';
    const returnedDate = dto.returned_date || dto.returnDate || new Date().toISOString().slice(0, 10);

    // Update active assignment history entry
    const activeHistory = await this.historyRepo.findOne({
      where: { asset_id: asset.id, return_status: 'Active' },
      order: { created_at: 'DESC' },
    });

    if (activeHistory) {
      activeHistory.returned_date = returnedDate;
      activeHistory.return_status = returnStatus;
      if (dto.remarks) activeHistory.remarks = `${activeHistory.remarks || ''} - Return note: ${dto.remarks}`;
      await this.historyRepo.save(activeHistory);
    }

    asset.status = returnStatus === 'Damaged' ? 'Damaged' : returnStatus === 'Under Maintenance' ? 'Under Maintenance' : 'Available';
    asset.assigned_to = null as any;
    asset.employee_name = null as any;
    asset.employee_code = null as any;

    const savedAsset = await this.assetRepository.save(asset);

    return {
      success: true,
      message: `Asset returned from ${previousEmployeeName} and marked as ${asset.status}`,
      data: savedAsset,
    };
  }

  async reassignAsset(id: string, dto: any, tenantId?: string) {
    // 1. Return from previous
    await this.returnAsset(id, { return_status: 'Available', remarks: 'Reassigned to new employee' }, tenantId);
    // 2. Allocate to new
    return this.allocateAsset(id, dto, tenantId);
  }

  async getAllocations(tenantId?: string, query?: { search?: string; status?: string }) {
    const tid = tenantId || 'default';
    const qb = this.assetRepository
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.category', 'cat')
      .where('a.is_deleted = false')
      .andWhere('a.tenant_id = :tid', { tid })
      .andWhere('a.assigned_to IS NOT NULL');

    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(a.asset_name) LIKE :term OR LOWER(a.asset_tag) LIKE :term OR LOWER(a.employee_name) LIKE :term OR LOWER(a.employee_code) LIKE :term)',
        { term },
      );
    }

    if (query?.status && query.status !== 'ALL') {
      qb.andWhere('a.status = :status', { status: query.status });
    }

    const allocations = await qb.orderBy('a.updated_at', 'DESC').getMany();

    // Directly enrich employee details from the database if present
    let enriched = allocations;
    try {
      const empIds = allocations.map((a: any) => a.assigned_to).filter(Boolean);
      if (empIds.length > 0) {
        const empQuery = await this.assetRepository.query(
          `SELECT e.id, e.first_name, e.last_name, e.email, e.phone,
                  ed."employeeId" AS employee_code, ed.department, ed.designation
           FROM employees e
           LEFT JOIN employment_details ed ON ed.employee_id = e.id
           WHERE e.id = ANY($1::uuid[])`,
          [empIds]
        );
        const empMap = new Map(empQuery.map((r: any) => [r.id, r]));

        enriched = allocations.map((item: any) => {
          const emp: any = empMap.get(item.assigned_to);
          const firstName = emp?.first_name || item.employee_name?.split(' ')[0] || '';
          const lastName = emp?.last_name || item.employee_name?.split(' ').slice(1).join(' ') || '';
          const fullName = (firstName && lastName ? `${firstName} ${lastName}` : firstName || item.employee_name || 'Employee').trim();
          const code = emp?.employee_code || item.employee_code;
          const dept = emp?.department;
          const desig = emp?.designation;

          return {
            ...item,
            employee_name: fullName,
            FullName: fullName,
            employee_code: code,
            employee_department: dept,
            employee_designation: desig,
            employee_email: emp?.email,
          };
        });
      }
    } catch (e) {
      // Graceful fallback
    }

    return {
      success: true,
      data: enriched,
      total_count: enriched.length,
    };
  }

  // -------------------------------------------------------------
  // 10. ASSET HISTORY (Real Database Data)
  // -------------------------------------------------------------
  async getAssetHistory(tenantId?: string, query?: { search?: string }) {
    const tid = tenantId || 'default';
    const qb = this.historyRepo.createQueryBuilder('h')
      .where('h.tenant_id = :tid', { tid });

    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(h.asset_name) LIKE :term OR LOWER(h.employee_name) LIKE :term OR LOWER(h.employee_code) LIKE :term)',
        { term },
      );
    }

    const history = await qb.orderBy('h.assigned_date', 'DESC').getMany();

    return {
      success: true,
      data: history,
      total_count: history.length,
    };
  }
}

