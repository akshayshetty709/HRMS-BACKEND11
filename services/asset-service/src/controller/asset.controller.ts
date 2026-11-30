import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AssetService } from '../service/asset.service';
import { JwtAuthGuard } from '../guards/jwt_auth.guard';
import { TenantGuard } from '../guards/tenant.guard';
import { SubscriptionGuard } from '../guards/subscription.guard';
import { PermissionGuard } from '../guards/permission.guard';
import { Feature } from 'src/decorators/feature.decorator';


@Controller('')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('ASSET_MANAGEMENT')
export class AssetController {
  constructor(private readonly assetService: AssetService) {}

  private resolveTenant(req: any, headerTenant?: string): string {
    return (
      req.user?.tenantId ||
      req.tenant?.id ||
      req.tenant?.database_name ||
      headerTenant ||
      req.headers?.['x-tenant'] ||
      'default'
    );
  }

  // 1. Dashboard
  @Get('dashboard')
  async getDashboard(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getDashboardMetrics(tenantId);
  }

  // 2. Categorized Assets / Inventory
  @Get('categories/grouped')
  async getCategorizedAssets(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getCategorizedAssets(tenantId, query);
  }

  @Get('assets')
  async getAllAssets(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getAllAssets(tenantId, query);
  }

  @Get('assets/:id')
  async getAssetById(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getAssetById(id, tenantId);
  }

  @Post('assets')
  async createAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Body() dto: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.createAsset(dto, tenantId);
  }

  @Patch('assets/:id')
  async updateAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.updateAsset(id, dto, tenantId);
  }

  @Delete('assets/:id')
  async deleteAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.deleteAsset(id, tenantId);
  }

  @Post('assets/:id/archive')
  async archiveAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.archiveAsset(id, tenantId);
  }

  @Post('assets/:id/restore')
  async restoreAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.restoreAsset(id, tenantId);
  }

  @Post('assets/:id/inactivate')
  async inactivateAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.inactivateAsset(id, tenantId);
  }

  @Post('assets/:id/activate')
  async activateAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.activateAsset(id, tenantId);
  }

  // 3. Asset Batches
  @Get('batches')
  async getAssetBatches(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getAssetBatches(tenantId, query);
  }

  @Post('batches')
  async createBatch(@Body() dto: any) {
    return this.assetService.createBatch(dto);
  }

  @Delete('batches/:id')
  async deleteBatch(@Param('id') id: string) {
    return this.assetService.deleteBatch(id);
  }

  // 4. Asset Requests & Allocation
  @Get('requests')
  async getAssetRequests(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getAssetRequests(tenantId, query);
  }

  @Post('requests')
  async createAssetRequest(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Body() dto: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.createAssetRequest(dto, tenantId, req.user);
  }

  @Post('requests/:id/approve')
  async approveRequest(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.approveRequest(id, tenantId);
  }

  @Post('requests/:id/reject')
  async rejectRequest(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.rejectRequest(id, tenantId);
  }

  @Delete('requests/:id')
  async deleteRequest(@Param('id') id: string) {
    return this.assetService.deleteRequest(id);
  }

  // 5. Asset History
  @Get('history')
  async getAssetHistory(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getAssetHistory(tenantId, query);
  }

  // 6. Direct Asset Allocation to Employee
  @Get('allocations')
  async getAllocations(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.getAllocations(tenantId, query);
  }

  @Post('assets/:id/allocate')
  async allocateAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.allocateAsset(id, dto, tenantId);
  }

  @Post('assets/:id/return')
  async returnAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.returnAsset(id, dto, tenantId);
  }

  @Post('assets/:id/reassign')
  async reassignAsset(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.assetService.reassignAsset(id, dto, tenantId);
  }
}

