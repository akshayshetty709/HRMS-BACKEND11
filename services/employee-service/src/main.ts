import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { MicroserviceOptions, Transport } from "@nestjs/microservices";
import { ValidationPipe, Logger } from "@nestjs/common";

async function bootstrap() {
  const logger = new Logger("EmployeeServiceBootstrap");
  const app = await NestFactory.create(AppModule);

  // Parse cookies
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

  // Kafka Microservice
  try {
    const brokers = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.KAFKA,
      options: {
        client: {
          brokers,
          clientId: "employee-service",
        },
        consumer: {
          groupId: "employee-consumer",
          allowTopicCreation: true,
          retry: {
            retries: 5,
            initialRetryTime: 300,
          },
          heartbeatInterval: 3000,
        },
      },
    });
  } catch (err: any) {
    logger.warn(`Kafka Microservice config warning: ${err.message}`);
  }

  // gRPC Microservice
  try {
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.GRPC,
      options: {
        url: "0.0.0.0:50051",
        package: "employee",
        protoPath: "/app/dist/src/proto/employee.proto",
      },
    });
  } catch (err: any) {
    logger.warn(`gRPC Microservice config warning: ${err.message}`);
  }

  try {
    await app.startAllMicroservices();
    logger.log("Employee Microservices started");
  } catch (err: any) {
    logger.warn(`Microservices startup deferred: ${err.message}`);
  }

  const port = process.env.PORT ?? 3001;
  await app.listen(port, "0.0.0.0");
  logger.log(`Employee service is listening on http://0.0.0.0:${port}`);
}
bootstrap();
