import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShiftModule } from './modules/shift.module';
import { Shift } from './entities/shift.entity';
import { EmployeeShift } from './entities/employee.shift.entity';
import { ShiftWeeklyOff } from './entities/shift.weekly.off.entity';
import { ShiftRequest } from './entities/shift-request.entity';
import { WorkTypeRequest } from './entities/work-type-request.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env'
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS,
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB,
          entities: [Shift, EmployeeShift, ShiftWeeklyOff, ShiftRequest, WorkTypeRequest],
          synchronize: false,
        };
      }
    }),
    ShiftModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
