import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';

import { Attendance } from '../entities/attendance.entity';
import { AttendanceBreaksEntity } from 'src/entities/attendance.breaks.entity';
import { AttendanceRegularization } from 'src/entities/attendance.regularization.entity';
import { AttendanceAuditLogs } from 'src/entities/attendance.audit.logs.entity';
import { AttendanceLocation } from 'src/entities/attendance.location.entity';
import { EmployeeLocationAssignment } from 'src/entities/employee.location.assignment.entity';
import { AttendancePolicy } from 'src/entities/attendance.policy.entity';
import { EmployeeFaceProfile } from 'src/entities/employee.face.profile.entity';
import { AttendanceEvent } from 'src/entities/attendance.event.entity';
import { AttendanceRiskEvent } from 'src/entities/attendance.risk.event.entity';
import { EmployeeDevice } from 'src/entities/employee.device.entity';
import { AttendanceCorrection } from 'src/entities/attendance.correction.entity';

import { AttendanceController } from '../controllers/attendance.controller';
import { AttendanceAndBreakService } from 'src/services/attendance.service';
import { GeofenceService } from 'src/services/geofence.service';
import { AttendanceStateMachineService } from 'src/services/attendance-state-machine.service';
import { MediaPipeFaceVerificationService } from 'src/services/face-verification.provider';
import { AttendancePolicyService } from 'src/services/attendance-policy.service';
import { RiskDetectionService } from 'src/services/risk-detection.service';
import { IdempotencyService } from 'src/services/idempotency.service';

import { EmployeeGrpcClient } from 'src/grpc/employee.grpc.client';
import { RedisClientModule } from 'src/redis/redis.module';
import { RedisService } from 'src/redis/redis.service';
import { ClientTenantService } from 'src/clients/clientTenant.service';
import { JwtAuthGuard } from 'src/guards/jwt_auth.guard';
import { TenantGuard } from 'src/guards/tenant.guard';
import { PermissionGuard } from 'src/guards/permission.guard';
import { SubscriptionGuard } from 'src/guards/subscription.guard';
import { SubscriptionClientService } from 'src/clients/subscriptionClient.service';
import { TenantMiddleware } from 'src/guards/tenant.middleware';
import { JwtStrategy } from 'src/guards/jwt.strategy.service';
import { ConnectionManagerService } from 'src/config/db_connection_manager.service';
import { EventBusService } from 'src/kafka/event-bus.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attendance,
      AttendanceBreaksEntity,
      AttendanceRegularization,
      AttendanceAuditLogs,
      AttendanceLocation,
      EmployeeLocationAssignment,
      AttendancePolicy,
      EmployeeFaceProfile,
      AttendanceEvent,
      AttendanceRiskEvent,
      EmployeeDevice,
      AttendanceCorrection,
    ]),
    HttpModule,
    RedisClientModule,
  ],
  controllers: [AttendanceController],
  providers: [
    AttendanceAndBreakService,
    GeofenceService,
    AttendanceStateMachineService,
    MediaPipeFaceVerificationService,
    AttendancePolicyService,
    RiskDetectionService,
    IdempotencyService,
    RedisService,
    EventBusService,
    EmployeeGrpcClient,
    ClientTenantService,
    JwtAuthGuard,
    TenantGuard,
    PermissionGuard,
    SubscriptionGuard,
    SubscriptionClientService,
    JwtStrategy,
    ConnectionManagerService,
  ],
  exports: [
    TypeOrmModule,
    AttendanceAndBreakService,
    GeofenceService,
    AttendanceStateMachineService,
    MediaPipeFaceVerificationService,
    AttendancePolicyService,
    RiskDetectionService,
    IdempotencyService,
    EventBusService,
    EmployeeGrpcClient,
    ClientTenantService,
    JwtAuthGuard,
    TenantGuard,
    PermissionGuard,
    SubscriptionGuard,
    SubscriptionClientService,
    JwtStrategy,
    ConnectionManagerService,
  ],
})
export class AttendanceModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}