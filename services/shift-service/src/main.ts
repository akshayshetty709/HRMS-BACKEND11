import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');

  app.connectMicroservice({
    options: {
      client: {
        brokers,
        clientId: 'shift-service'
      },
      consumer: {
        groupId: 'shift-consumer',
        allowTopicCreation: true,
        retry: {
          retries: 5,
          intialRetryTime: 300
        },
        heartBeatInterval: 3000
      }
    }
  });
  
  await app.startAllMicroservices();
  await app.listen(process.env.PORT ?? 3009);
  console.log('Shift service is listening...')
}
bootstrap();
