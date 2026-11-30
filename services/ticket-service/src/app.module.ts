import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TicketModule } from './modules/ticket.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Ticket } from './entity/ticket.entity';
import { TicketAttachment } from './entity/ticket_attachment.entity';
import { TicketCategory } from './entity/ticket_category.entity';
import { TicketComment } from './entity/ticket_comment.entity';
import { TicketPriority } from './entity/ticket_priority.entity';
import { TicketStatusHistory } from './entity/ticket_status_history.entity';
import { TicketFaq } from './entity/ticket_faq.entity';
import { TicketConfig } from './entity/ticket_config.entity';
import { RedisModule } from './redis/redis.module';
import { TenantMiddleware } from './guards/tenant.middleware';
import { ClientTenantService } from './clients/clientTenant.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    RedisModule,
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS || 'hrms_pg',
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB || 'postgres',
          entities: [
            Ticket,
            TicketStatusHistory,
            TicketPriority,
            TicketComment,
            TicketCategory,
            TicketAttachment,
            TicketFaq,
            TicketConfig,
          ],
          synchronize: false,
        };
      },
    }),
    TicketModule,
  ],
  controllers: [AppController],
  providers: [AppService, ClientTenantService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
