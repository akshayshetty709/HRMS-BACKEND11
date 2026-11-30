import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PassportModule } from "@nestjs/passport";
import { TicketAttachment } from "../entity/ticket_attachment.entity";
import { TicketCategory } from "../entity/ticket_category.entity";
import { TicketComment } from "../entity/ticket_comment.entity";
import { TicketPriority } from "../entity/ticket_priority.entity";
import { TicketStatusHistory } from "../entity/ticket_status_history.entity";
import { Ticket } from "../entity/ticket.entity";
import { TicketFaq } from "../entity/ticket_faq.entity";
import { TicketConfig } from "../entity/ticket_config.entity";
import { TicketService } from "../services/ticket.service";
import { TicketController } from "../controllers/ticket.controller";
import { TicketProducer } from "../kafka/ticket.producer";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { ClientTenantService } from "../clients/clientTenant.service";
import { SubscriptionClientService } from "../clients/subscriptionClient.service";
import { RedisModule } from "../redis/redis.module";
import { JwtStrategy } from "../guards/jwt.strategy.service";
import { JwtAuthGuard } from "../guards/jwt_auth.guard";
import { TenantGuard } from "../guards/tenant.guard";
import { PermissionGuard } from "../guards/permission.guard";
import { SubscriptionGuard } from "../guards/subscription.guard";

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: "jwt" }),
    RedisModule,
    TypeOrmModule.forFeature([
      Ticket,
      TicketStatusHistory,
      TicketPriority,
      TicketComment,
      TicketCategory,
      TicketAttachment,
      TicketFaq,
      TicketConfig,
    ]),
  ],
  controllers: [TicketController],
  providers: [
    TicketService,
    TicketProducer,
    ConnectionManagerService,
    ClientTenantService,
    SubscriptionClientService,
    JwtStrategy,
    JwtAuthGuard,
    TenantGuard,
    PermissionGuard,
    SubscriptionGuard,
  ],
  exports: [
    TicketService,
    ConnectionManagerService,
    ClientTenantService,
    SubscriptionClientService,
    JwtAuthGuard,
    TenantGuard,
    PermissionGuard,
    SubscriptionGuard,
  ],
})
export class TicketModule {}
