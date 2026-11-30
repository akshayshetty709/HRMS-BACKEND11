import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { employeeController } from "../controllers/employee.controller";
import { EmployeeGrpcController } from "../controllers/employee.grpc.ontroller";
import { PolicyDisciplineController } from "../controllers/policy-discipline.controller";
import { DepartmentController } from "../controllers/department.controller";
import { DesignationController } from "../controllers/designation.controller";
import { ReferralController } from "../controllers/referral.controller";
import { KafkaModule } from "../kafka/kafka.module";
import { ClientTenantService } from "../middlewares/clients/clientTenant.service";
import { SubscriptionClientService } from "../middlewares/clients/subscriptionClient.service";
import { JwtStrategy } from "../middlewares/jwt.strategy.service";
import { TenantMiddleware } from "../middlewares/tenant.middleware";
import { RedisClientModule } from "../redis/redis.module";
import { EmployeeService } from "../services/employee.service";
import { PolicyDisciplineService } from "../services/policy-discipline.service";
import { DepartmentService } from "../services/department.service";
import { DesignationService } from "../services/designation.service";
import { ReferralService } from "../services/referral.service";
import { ConnectionManagerService } from "../utils/db_connection_manager.service";
import { PermissionGuard } from "../middlewares/permission.guard.service";

@Module({
  imports: [RedisClientModule, KafkaModule],
  controllers: [
    DepartmentController,
    DesignationController,
    ReferralController,
    PolicyDisciplineController,
    employeeController,
    EmployeeGrpcController,
  ],
  providers: [
    EmployeeService,
    DepartmentService,
    DesignationService,
    ReferralService,
    PolicyDisciplineService,
    ClientTenantService,
    ConnectionManagerService,
    JwtStrategy,
    TenantMiddleware,
    SubscriptionClientService,
    PermissionGuard,
  ],
  exports: [
    EmployeeService,
    DepartmentService,
    DesignationService,
    ReferralService,
    PolicyDisciplineService,
    ConnectionManagerService,
    JwtStrategy,
    TenantMiddleware,
    ClientTenantService,
    SubscriptionClientService,
    PermissionGuard,
  ],
})
export class EmployeeModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes("*");
  }
}