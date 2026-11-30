import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { NotificationModule } from './modules/notification.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification_Audit_Trail } from './entities/notification_audit_trail.entity';
import { Channel_Configuration } from './entities/notification_channel_configuration.entity';
import { Notification_log } from './entities/notification_log.entity';
import { Notification_Master } from './entities/notification_master.entity';
import { Notification_Preference } from './entities/notification_preference.entity';
import { Notification_Template } from './entities/notification_template.entity';
import { Notification_Retry_Queue } from './entities/notification_retry_queue.entity';
import { Notification_Recipient } from './entities/notification_recipient.entity';
import { Notification_Receiver } from './entities/notification_receive.entity';
import { Processed_Events } from './entities/processed_events.entity';
import { WebhookSubscription } from './entities/webhook_subscription.entity';
import { WebhookDeliveryLog } from './entities/webhook_delivery_log.entity';

@Module({
  imports: [ConfigModule.forRoot({
    isGlobal: true,
    envFilePath: '.env'
  }),
  TypeOrmModule.forRootAsync({
    useFactory: () => {
      return {
        type: 'postgres',
        host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
        port: Number(process.env.PG_PORT),
        username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
        password: process.env.PG_PASS,
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
        database: process.env.PG_DB,
        entities: [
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
          WebhookDeliveryLog
        ],
        synchronize: true
      };
    }
  }), NotificationModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
