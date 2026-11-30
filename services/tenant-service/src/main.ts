import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        brokers,
        clientId: 'tenant-service'
      },
      consumer: {
        groupId: 'tenant-consumer',
        allowAutoTopicCreation: true,
        retry: {
          retries: 5,
          initialRetryTime: 300
        },
        heartbeatInterval: 3000
      }
    }
  })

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

  await app.listen(process.env.PORT ?? 3010, '0.0.0.0');
  console.log('Tenant service is listening on port', process.env.PORT ?? 3010);
  app.startAllMicroservices().catch(err => console.warn('Kafka microservice warning:', err.message));
}
bootstrap();
