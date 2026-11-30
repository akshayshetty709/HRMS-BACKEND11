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
import { AssetCategoryService } from '../service/asset_category.service';
import { CreateAssetCategoryDto } from '../dto/create_asset_category.dto';
import { UpdateAssetCategoryDto } from '../dto/update_asset_category.dto';
import { JwtAuthGuard } from '../guards/jwt_auth.guard';
import { TenantGuard } from '../guards/tenant.guard';
import { SubscriptionGuard } from '../guards/subscription.guard';
import { PermissionGuard } from '../guards/permission.guard';
import { Feature } from 'src/decorators/feature.decorator';

@Controller('categories')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
@Feature('ASSET_MANAGEMENT')
export class AssetCategoryController {
  constructor(private readonly categoryService: AssetCategoryService) {}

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

  private resolveUserId(req: any): string {
    return req.user?.userId || req.user?.sub || req.user?.id || 'system';
  }

  @Get('')
  async getCategories(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.categoryService.getCategories(tenantId, query);
  }

  @Get('active')
  async getActiveCategories(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.categoryService.getActiveCategories(tenantId);
  }

  @Get(':id')
  async getCategoryById(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.categoryService.getCategoryById(tenantId, id);
  }

  @Post('')
  async createCategory(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Body() dto: CreateAssetCategoryDto,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    const userId = this.resolveUserId(req);
    return this.categoryService.createCategory(tenantId, userId, dto);
  }

  @Patch(':id')
  async updateCategory(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
    @Body() dto: UpdateAssetCategoryDto,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    const userId = this.resolveUserId(req);
    return this.categoryService.updateCategory(tenantId, userId, id, dto);
  }

  @Patch(':id/status')
  async toggleCategoryStatus(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
    @Body('status') status?: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    const userId = this.resolveUserId(req);
    return this.categoryService.toggleCategoryStatus(tenantId, userId, id, status);
  }

  @Delete(':id')
  async deleteCategory(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Param('id') id: string,
  ) {
    const tenantId = this.resolveTenant(req, headerTenant);
    return this.categoryService.deleteCategory(tenantId, id);
  }
}
