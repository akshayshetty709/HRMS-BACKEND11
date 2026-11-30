import { MiddlewareConsumer, Module, NestMiddleware, NestModule } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ConnectionManagerService } from "src/config/db_connection_manager.service";
import { ShiftController } from "src/controllers/shift.controller";
import { EmployeeShift } from "src/entities/employee.shift.entity";
import { Shift } from "src/entities/shift.entity";
import { ShiftWeeklyOff } from "src/entities/shift.weekly.off.entity";
import { EmployeeGrpClient } from "src/grpc/employee.grpc.client";
import { ClientTenantService } from "src/middlewares/clients/clientTenant.service";
import { SubscriptionClientService } from "src/middlewares/clients/subscriptionClient.service";
import { JwtAuthGuard } from "src/middlewares/jwt-auth.guard";
import { JwtStrategy } from "src/middlewares/jwt.strategy.service";
import { PermissionGuard } from "src/middlewares/permission.guard.service";
import { SubscriptionGuard } from "src/middlewares/subscription.guard";
import { TenantGuard } from "src/middlewares/tenant.guard";
import { TenantMiddleware } from "src/middlewares/tenant.middleware";
import { RedisClientModule } from "src/redis/redis.module";
import { ShiftService } from "src/services/shift.service";

import { RequestController } from "src/controllers/request.controller";
import { RequestService } from "src/services/request.service";

import { ShiftRequest } from "src/entities/shift-request.entity";
import { WorkTypeRequest } from "src/entities/work-type-request.entity";

import { EventBusService } from "src/kafka/event-bus.service";

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Shift, EmployeeShift, ShiftWeeklyOff, ShiftRequest, WorkTypeRequest
        ]),
        RedisClientModule
    ],
    providers: [ShiftService, RequestService, EventBusService, EmployeeGrpClient, JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard, ClientTenantService, SubscriptionClientService, ConnectionManagerService, JwtStrategy, TenantMiddleware],
    controllers: [RequestController, ShiftController],
    exports: [ShiftService, RequestService, EventBusService, EmployeeGrpClient, JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard, ClientTenantService, SubscriptionClientService, ConnectionManagerService, JwtStrategy, TenantMiddleware]
})

export class ShiftModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(TenantMiddleware).forRoutes('*');
    }
}