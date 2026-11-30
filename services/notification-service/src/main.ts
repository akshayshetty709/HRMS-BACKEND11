import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  /////
  // const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
  const app = await NestFactory.create(AppModule);
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'notification-service',
        brokers:['kafka:9092'],
        // brokers:['localhost:9092']
      },
      consumer: {
        groupId: 'notification-consumer',
        allowAutoTopicCreation: true,
        retry:{
          retries:5,
          initialRetryTime:300
        },
        heartBeatInterval:3000
      }
    }
  })


  await app.listen(Number(process.env.PORT) || 3008, '0.0.0.0');
  console.log('Notification service listening on port 3008');
  await app.startAllMicroservices();
  console.log('Notification Kafka microservices connected');
}
bootstrap();
