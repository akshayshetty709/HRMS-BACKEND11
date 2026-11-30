import { Module } from "@nestjs/common";
import { PlatformUserModule } from "./platform/platform_auth.module";
import { TenantUserModule } from "./tenant/tenant.module";
import { SubscriptionModule } from "./platform/subscription.module";
import { EmployeeEventConsumer } from "../common/kafka/kafka.consumer";

@Module({
  imports: [PlatformUserModule, TenantUserModule, SubscriptionModule],
  providers: [EmployeeEventConsumer],
  exports: [PlatformUserModule, TenantUserModule, SubscriptionModule, EmployeeEventConsumer],
})
export class AuthModule {}