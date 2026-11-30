import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe, Logger } from "@nestjs/common";

async function bootstrap() {
  const logger = new Logger("PaymentServiceBootstrap");
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    })
  );

  app.enableCors({
    origin: true,
    credentials: true,
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "authorization",
      "X-Tenant",
      "x-tenant",
      "x-tenant-id",
      "X-Tenant-Id",
      "x-tenant-domain",
      "X-Tenant-Domain",
      "x-tenant-db",
      "X-Tenant-Db",
      "x-request-id",
      "X-Request-Id",
      "Accept",
      "Origin",
      "X-Requested-With",
    ],
  });

  const port = process.env.PORT || 3014;
  await app.listen(port, "0.0.0.0");
  logger.log(`Payment Service is running and listening on port: ${port}`);
}

bootstrap().catch((err) => {
  console.error("Failed to bootstrap Payment Service:", err);
});
