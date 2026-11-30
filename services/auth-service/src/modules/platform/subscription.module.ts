import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SubscriptionController } from "./controllers/subscription.controller";
import { Features } from "./entities/subscriptions/features.entity";
import { PlanFeatures } from "./entities/subscriptions/plan_features.entity";
import { PlanVersions } from "./entities/subscriptions/plan_versions.entity";
import { Plans } from "./entities/subscriptions/plans.entity";
import { SubscriptionUsage } from "./entities/subscriptions/subscription_usage.entity";
import { TenantSubscriptions } from "./entities/subscriptions/tenant_subscription.entity";
import { SubscriptionService } from "./services/subscription/subscription.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Plans,
      Features,
      PlanVersions,
      PlanFeatures,
      TenantSubscriptions,
      SubscriptionUsage,
    ]),
  ],
  providers: [SubscriptionService],
  controllers: [SubscriptionController],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}