import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PassportModule } from "@nestjs/passport";
import { PaymentTransaction } from "./entities/payment_transaction.entity";
import { PaymentWebhookLog } from "./entities/payment_webhook_log.entity";
import { PaymentConfig } from "./entities/payment_config.entity";
import { PaymentService } from "./services/payment.service";
import { KafkaProducerService } from "./kafka/kafka.service";
import { PaymentController } from "./controllers/payment.controller";
import { JwtStrategy } from "./guards/jwt.strategy";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    PassportModule.register({ defaultStrategy: "jwt" }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: "postgres",
          host: process.env.PG_HOST || "aws-0-ap-south-1.pooler.supabase.com",
          port: Number(process.env.PG_PORT) || 6543,
          username: process.env.PG_USER || "postgres.rpobqsvvmvktjxiimzfo",
          password: process.env.PG_PASS || "SuperAdmin@2026",
          ssl:
            process.env.PG_SSL === "true" ||
            Boolean(process.env.PG_HOST?.includes("supabase")) ||
            !process.env.PG_HOST ||
            process.env.PG_HOST === "aws-0-ap-south-1.pooler.supabase.com"
              ? { rejectUnauthorized: false }
              : false,
          database: process.env.PG_DB || "postgres",
          entities: [PaymentTransaction, PaymentWebhookLog, PaymentConfig],
          synchronize: true, // auto-create payment tables if missing
          migrationsRun: false,
        };
      },
    }),
    TypeOrmModule.forFeature([PaymentTransaction, PaymentWebhookLog, PaymentConfig]),
  ],
  controllers: [PaymentController],
  providers: [PaymentService, KafkaProducerService, JwtStrategy, JwtAuthGuard],
  exports: [PaymentService],
})
export class AppModule {}
