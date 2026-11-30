import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('AttendanceServiceBootstrap');
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: true,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'authorization',
      'X-Tenant',
      'x-tenant',
      'x-tenant-id',
      'X-Tenant-Id',
      'x-tenant-domain',
      'X-Tenant-Domain',
      'x-tenant-db',
      'X-Tenant-Db',
      'x-request-id',
      'X-Request-Id',
      'Accept',
      'Origin',
      'X-Requested-With',
    ],
  });

  const port = process.env.PORT ?? 3002;
  await app.listen(port, '0.0.0.0');
  logger.log(`Attendance service listening on http://0.0.0.0:${port}`);

  try {
    const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.KAFKA,
      options: {
        client: {
          brokers,
          clientId: 'attendance-service',
        },
        consumer: {
          groupId: 'attendance-consumer',
          allowTopicCreation: true,
          retry: {
            retries: 5,
            initialRetryTime: 300,
          },
          heartbeatInterval: 3000,
        },
      },
    });
    await app.startAllMicroservices();
    logger.log('Kafka microservice connected');
  } catch (err: any) {
    logger.warn(`Kafka microservice connection deferred: ${err.message}`);
  }
}
bootstrap();
