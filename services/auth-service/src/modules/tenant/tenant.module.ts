import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { TenantUserController } from "./controllers/tenant-user.controller";
import { TenantDashboardController } from "./controllers/tenant-dashboard.controller";
import { TenantAuthService } from "./services/tenant/tenant-auth.service";
import { TenantDashboardService } from "./services/tenant/tenant-dashboard.service";
import { TenantMiddleware } from "../../common/middlewares/tenant.middleware";

@Module({
  controllers: [TenantUserController, TenantDashboardController],
  providers: [TenantAuthService, TenantDashboardService],
  exports: [TenantAuthService, TenantDashboardService],
})
export class TenantUserModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes("*");
  }
}