import { MiddlewareConsumer, Module, NestMiddleware, NestModule } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ConnectionManagerService } from "src/config/db_connection_manager.service";
import { LeaveController } from "src/controllers/leave.controller";
import { PublicHolidays } from "src/entities/public_holidays.entity";
import { RestrictedLeavePeriods } from "src/entities/restricted_leave_periods.entity";
import { LeaveApprovalRules } from "src/entities/leave_approval_rules.entity";
import { LeaveApprovals } from "src/entities/leave_approvals.entity";
import { LeaveAuditLogs } from "src/entities/leave_audit_logs.entity";
import { LeaveBalance } from "src/entities/leave_balance.entity";
import { LeavePolicy } from "src/entities/leave_policies.entity";
import { LeaveRequests } from "src/entities/leave_requests.entity";
import { LeaveTransaction } from "src/entities/leave_transactions.entity";
import { LeaveTypes } from "src/entities/leave_types.entity";
import { PayrollGrpcClient } from "src/gRPC/payroll.grpc.client";
import { ClientTenantService } from "src/middlewares/clients/clientTenant.service";
import { SubscriptionClientService } from "src/middlewares/clients/subscriptionClient.service";
import { JwtAuthGuard } from "src/middlewares/jwt-auth.guard";
import { JwtStrategy } from "src/middlewares/jwt.strategy.service";
import { PermissionGuard } from "src/middlewares/permission.guard.service";
import { SubscriptionGuard } from "src/middlewares/subscription.guard";
import { TenantGuard } from "src/middlewares/tenant.guard";
import { TenantMiddleware } from "src/middlewares/tenant.middleware";
import { RedisClientModule } from "src/redis/redis.module";
import { LeaveService } from "src/services/leave.service";

import { EventBusService } from "../kafka/event-bus.service";

@Module({
    imports: [
        TypeOrmModule.forFeature([
            LeaveApprovals,
            LeaveAuditLogs,
            LeaveBalance,
            LeavePolicy,
            LeaveRequests,
            LeaveTypes,
            LeaveTransaction,
            PublicHolidays,
            RestrictedLeavePeriods,
            LeaveApprovalRules,
        ]),
        RedisClientModule,
    ],
    providers: [
        LeaveService, 
        EventBusService,
        PayrollGrpcClient, 
        JwtAuthGuard, 
        JwtStrategy, 
        TenantGuard, 
        SubscriptionGuard, 
        PermissionGuard, 
        TenantMiddleware, 
        ClientTenantService, 
        ConnectionManagerService, 
        SubscriptionClientService
    ],
    controllers: [LeaveController],
    exports: [
        LeaveService, 
        EventBusService,
        PayrollGrpcClient, 
        JwtAuthGuard, 
        JwtStrategy, 
        TenantGuard, 
        SubscriptionGuard, 
        PermissionGuard, 
        TenantMiddleware, 
        ClientTenantService, 
        ConnectionManagerService, 
        SubscriptionClientService
    ]
})

export class LeaveModule implements NestModule{
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(TenantMiddleware).forRoutes("*");
    }
}
