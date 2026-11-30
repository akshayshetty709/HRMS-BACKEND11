import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe, Logger } from "@nestjs/common";
import { MicroserviceOptions } from "@nestjs/microservices";

async function bootstrap() {
  const logger = new Logger("AuthServiceBootstrap");
  const app = await NestFactory.create(AppModule);

  // Parse Cookie header into req.cookies
  app.use((req: any, _res: any, next: any) => {
    if (req.headers.cookie && !req.cookies) {
      req.cookies = {};
      req.headers.cookie.split(";").forEach((cookieStr: string) => {
        const [key, ...values] = cookieStr.split("=");
        if (key) {
          req.cookies[key.trim()] = decodeURIComponent(values.join("=").trim());
        }
      });
    }
    next();
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    })
  );

  // CORS support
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

  const port = process.env.PORT ?? 3003;
  await app.listen(port, "0.0.0.0");
  logger.log(`Auth Service is listening on http://0.0.0.0:${port}`);

  // Connect Kafka microservice asynchronously in background
  try {
    const brokers = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
    app.connectMicroservice<MicroserviceOptions>({
      options: {
        client: {
          brokers,
          clientId: "auth-service",
        },
        consumer: {
          groupId: "auth-consumer",
          allowTopicCreation: true,
          retry: {
            retries: 2,
            initialRetryTime: 300,
          },
          heartbeatInterval: 3000,
        },
      },
    });
    app.startAllMicroservices().catch((err) => {
      logger.warn(`Kafka Microservice startup skipped/deferred: ${err.message}`);
    });
  } catch (err: any) {
    logger.warn(`Kafka Microservice setup error: ${err.message}`);
  }
}
bootstrap();
