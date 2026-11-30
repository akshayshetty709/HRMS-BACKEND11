import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Normalize X-Tenant header (case-insensitive extraction)
  app.use((req: any, res: any, next: any) => {
    const rawTenant =
      req.headers['x-tenant'] ||
      req.headers['X-Tenant'] ||
      req.headers['X-TENANT'] ||
      req.headers['x-tenant-id'] ||
      req.headers['X-Tenant-Id'] ||
      req.headers['x-tenant-domain'];

    if (rawTenant && typeof rawTenant === 'string') {
      const normalized = rawTenant.trim().toLowerCase();
      req.headers['x-tenant'] = normalized;
      req['tenantCode'] = normalized;
    }
    next();
  });

  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  app.connectMicroservice({
    transport: Transport.KAFKA,
    options: {
      client: {
        brokers,
        clientId: 'api-gateway',
      },
      consumer: {
        groupId: 'gateway-consumer',
      },
    },
  });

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

  app.setGlobalPrefix('');
  await app.startAllMicroservices();
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
  console.log(`Gateway running on http://0.0.0.0:${process.env.PORT ?? 3000}`);
}
bootstrap();
