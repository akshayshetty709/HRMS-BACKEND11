import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { EmployeeModule } from './modules/employee.module';
import { ConfigModule } from '@nestjs/config';
import * as crypto from 'crypto';

(global as any).crypto = crypto

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env'
    }),
    EmployeeModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})

export class AppModule { }
