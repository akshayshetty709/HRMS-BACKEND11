import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  const app = await NestFactory.create(AppModule);

  // app.connectMicroservice<MicroserviceOptions>({
  //   transport: Transport.KAFKA,
  //   options: {
  //     client: {
  //       brokers,
  //       clientId: 'payroll-service'
  //     },
  //     consumer: {
  //       groupId: 'payroll-consumer',
  //       allowTopicCreation: true,
  //       retry: {
  //         retries: 5,
  //         intialRetryTime: 300
  //       },
  //       heartBeatInterval: 3000
  //     }
  //   }
  // });

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      url: '0.0.0.0:50051',
      package: 'payroll',
      protoPath: '/app/dist/src/proto/payroll.proto'
    }
  })
  await app.startAllMicroservices();
  await app.listen(process.env.PORT ?? 3005, '0.0.0.0');
  console.log('Payroll service is listening on 3005')
}
bootstrap();
