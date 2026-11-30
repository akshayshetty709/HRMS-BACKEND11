import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe, Logger } from "@nestjs/common";
import { MicroserviceOptions, Transport } from "@nestjs/microservices";

async function bootstrap() {
  const logger = new Logger("LeaveServiceBootstrap");
  const app = await NestFactory.create(AppModule);

  // Subdomain tenant resolver & cookie parser middleware
  app.use((req: any, _res: any, next: any) => {
    const host = req.headers.host?.split(":")[0];
    const parts = host?.split(".");
    if (parts && parts.length >= 2 && !req.headers["x-tenant"]) {
      req.headers["x-tenant"] = parts[0];
    }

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

  const port = process.env.PORT ?? 3004;
  await app.listen(port, "0.0.0.0");
  logger.log(`Leave service is listening on http://0.0.0.0:${port}`);

  // Kafka Microservice if brokers available
  try {
    const brokers = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.KAFKA,
      options: {
        client: {
          brokers,
          clientId: "leave-service",
        },
        consumer: {
          groupId: "leave-consumer-server",
          allowTopicCreation: true,
          retry: {
            retries: 5,
            initialRetryTime: 300,
          },
          heartbeatInterval: 3000,
        },
      },
    });
    app.startAllMicroservices().then(() => {
      logger.log("Leave Microservices initialized");
    }).catch((err: any) => {
      logger.warn(`Kafka Microservice startup deferred: ${err.message}`);
    });
  } catch (err: any) {
    logger.warn(`Kafka Microservice startup deferred: ${err.message}`);
  }
}

bootstrap();
