import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "src/common/guards/jwt_auth.guard";
import { TenantGuard } from "src/common/guards/tenant.guard";
import { AttachFeaturesToPlanVersionDto } from "src/modules/platform/dto/subscription/attach_features_to_plan_version.dto";
import { CreateFeatureDto } from "src/modules/platform/dto/subscription/create_feature.dto";
import { CreatePlanDto } from "src/modules/platform/dto/subscription/create_plan.dto";
import { CreatePlanVersionDto } from "src/modules/platform/dto/subscription/create_plan_version.dto";
import { CreateSubscriptionDto } from "src/modules/platform/dto/subscription/create_subscription.dto";
import { SubscriptionService } from "src/modules/platform/services/subscription/subscription.service";

@Controller("platform/subscription")
export class SubscriptionController {
  constructor(private subscriptionService: SubscriptionService) {}

  @Post("create-plan")
  createPlan(@Body() dto: CreatePlanDto) {
    return this.subscriptionService.createPlans(dto);
  }

  @Get("plans")
  getAllPlans() {
    return this.subscriptionService.getAllPlans();
  }

  @Get("plans/:id")
  getPlanById(@Param("id") id: string) {
    return this.subscriptionService.getPlanById(id);
  }

  @Patch("plans/:id")
  updatePlan(
    @Param("id") id: string,
    @Body() dto: { name?: string; price?: number; currency?: string; description?: string; is_active?: boolean }
  ) {
    return this.subscriptionService.updatePlan(id, dto);
  }

  @Delete("plans/:id")
  deletePlan(@Param("id") id: string) {
    return this.subscriptionService.deletePlan(id);
  }

  @Post("create-feature")
  createFeature(@Body() dto: CreateFeatureDto) {
    return this.subscriptionService.createFeatures(dto);
  }

  @Get("features")
  getAllFeatures() {
    return this.subscriptionService.getAllFeatures();
  }

  @Get("features/:id")
  getFeatureById(@Param("id") id: string) {
    return this.subscriptionService.getFeatureById(id);
  }

  @Patch("features/:id")
  updateFeature(
    @Param("id") id: string,
    @Body() dto: { name?: string; description?: string; category?: string; type?: "BOOLEAN" | "LIMIT" }
  ) {
    return this.subscriptionService.updateFeature(id, dto);
  }

  @Delete("features/:id")
  deleteFeature(@Param("id") id: string) {
    return this.subscriptionService.deleteFeature(id);
  }

  @Post("create-plan-version/:planId")
  createPlanVersion(
    @Param("planId") planId: string,
    @Body() dto: CreatePlanVersionDto
  ) {
    return this.subscriptionService.createPlanVersion(planId, dto);
  }

  @Post("attach-features")
  attachFeatures(@Body() dto: AttachFeaturesToPlanVersionDto) {
    return this.subscriptionService.attachFeaturesToPlanVersion(dto);
  }

  @Post("create")
  createSubscription(@Body() dto: CreateSubscriptionDto) {
    return this.subscriptionService.createSubscription(dto);
  }

  @Get(":tenantId")
  getTenantSubscription(@Param("tenantId") tenantId: string) {
    return this.subscriptionService.getTenantSubcription(tenantId);
  }

  @Get("active/:tenantId")
  getActiveTenantSubscription(@Param("tenantId") tenantId: string) {
    return this.subscriptionService.getActiveSubscription(tenantId);
  }

  @Get("check-limit/:tenantId")
  checkLimit(
    @Param("tenantId") tenantId: string,
    @Query("featureCode") featureCode: string
  ) {
    return this.subscriptionService.checkLimit(tenantId, featureCode);
  }

  @Put("increment/:tenantId")
  incrementUsage(
    @Param("tenantId") tenantId: string,
    @Query("featureCode") featureCode: string
  ) {
    return this.subscriptionService.incrementUsage(tenantId, featureCode);
  }

  @Put("decrement/:tenantId")
  decrementUsage(@Param("tenantId") tenantId: string, @Req() req) {
    return this.subscriptionService.decrementUsage(tenantId, req);
  }

  @Put("upgrade/:npvid")
  @UseGuards(JwtAuthGuard, TenantGuard)
  upgradeSubscription(@Req() req: any, @Param("npvid") npvid: string) {
    return this.subscriptionService.upgradeSubscription(req, npvid);
  }

  @Put("downgrade/:npvid")
  @UseGuards(JwtAuthGuard, TenantGuard)
  downgradeSubscription(@Req() req: any, @Param("npvid") npvid: string) {
    return this.subscriptionService.downgradeSubscription(req, npvid);
  }
}