import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { NotificationController } from "src/controllers/notification.controller";
import { WebhookController } from "src/controllers/webhook.controller";
import { Notification_Audit_Trail } from "src/entities/notification_audit_trail.entity";
import { Channel_Configuration } from "src/entities/notification_channel_configuration.entity";
import { Notification_log } from "src/entities/notification_log.entity";
import { Notification_Master } from "src/entities/notification_master.entity";
import { Notification_Preference } from "src/entities/notification_preference.entity";
import { Notification_Receiver } from "src/entities/notification_receive.entity";
import { Notification_Recipient } from "src/entities/notification_recipient.entity";
import { Notification_Retry_Queue } from "src/entities/notification_retry_queue.entity";
import { Notification_Template } from "src/entities/notification_template.entity";
import { Processed_Events } from "src/entities/processed_events.entity";
import { WebhookSubscription } from "src/entities/webhook_subscription.entity";
import { WebhookDeliveryLog } from "src/entities/webhook_delivery_log.entity";
import { NotificationGateway } from "src/gateway/notification.gateway";
import { DlqConsumer } from "src/kafka/dlq.consumer";
import { DlqProducer } from "src/kafka/dlq.producer";
import { NotificationConsumer } from "src/kafka/notification.consumer";
import { NotificationService } from "src/services/notification.service";
import { WebhookService } from "src/services/webhook.service";
import {
    LeaveNotificationHandler,
    AttendanceNotificationHandler,
    ShiftNotificationHandler,
    PayrollNotificationHandler,
    TicketNotificationHandler,
    AssetNotificationHandler,
    ExitNotificationHandler,
    TaskNotificationHandler,
    EmployeeNotificationHandler,
    RecruitmentNotificationHandler,
} from "../handlers";
import { ConnectionManagerService } from "src/config/db_connection_manager.service";
import { RedisClientModule } from "src/redis/redis.module";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { JwtStrategy } from "src/guards/jwt.strategy.service";
import { TenantGuard } from "src/guards/tenant.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { SubscriptionClientService } from "src/clients/subscriptionClient.service";
import { ClientTenantService } from "src/clients/clientTenant.service";
import { TenantMiddleware } from "src/guards/tenant.middleware";

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Notification_Receiver,
            Notification_Audit_Trail,
            Channel_Configuration,
            Notification_log,
            Notification_Master,
            Notification_Preference,
            Notification_Recipient,
            Notification_Retry_Queue,
            Notification_Template,
            Processed_Events,
            WebhookSubscription,
            WebhookDeliveryLog,
        ]),
        RedisClientModule
    ],
    controllers: [NotificationController, WebhookController],
    providers: [
        NotificationService,
        WebhookService,
        NotificationConsumer,
        DlqProducer,
        DlqConsumer,
        NotificationGateway,
        LeaveNotificationHandler,
        AttendanceNotificationHandler,
        ShiftNotificationHandler,
        PayrollNotificationHandler,
        TicketNotificationHandler,
        AssetNotificationHandler,
        ExitNotificationHandler,
        TaskNotificationHandler,
        EmployeeNotificationHandler,
        RecruitmentNotificationHandler,
        ConnectionManagerService,
        JwtAuthGuard,
        JwtStrategy,
        TenantGuard,
        PermissionGuard,
        SubscriptionGuard,
        SubscriptionClientService,
        ClientTenantService
    ],
    exports: [NotificationService, WebhookService, ConnectionManagerService]
})
export class NotificationModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(TenantMiddleware).forRoutes('*')
    }
}