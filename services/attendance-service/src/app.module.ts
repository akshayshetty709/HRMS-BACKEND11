import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

import { AttendanceModule } from './modules/attendance.module';
import { Attendance } from './entities/attendance.entity';
import { AttendanceBreaksEntity } from './entities/attendance.breaks.entity';
import { AttendanceRegularization } from './entities/attendance.regularization.entity';
import { AttendanceAuditLogs } from './entities/attendance.audit.logs.entity';
import { AttendanceLocation } from './entities/attendance.location.entity';
import { EmployeeLocationAssignment } from './entities/employee.location.assignment.entity';
import { AttendancePolicy } from './entities/attendance.policy.entity';
import { EmployeeFaceProfile } from './entities/employee.face.profile.entity';
import { AttendanceEvent } from './entities/attendance.event.entity';
import { AttendanceRiskEvent } from './entities/attendance.risk.event.entity';
import { EmployeeDevice } from './entities/employee.device.entity';
import { AttendanceCorrection } from './entities/attendance.correction.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT),
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS,
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB,
          entities: [
            Attendance,
            AttendanceBreaksEntity,
            AttendanceRegularization,
            AttendanceAuditLogs,
            AttendanceLocation,
            EmployeeLocationAssignment,
            AttendancePolicy,
            EmployeeFaceProfile,
            AttendanceEvent,
            AttendanceRiskEvent,
            EmployeeDevice,
            AttendanceCorrection,
          ],
          synchronize: false,
          migrationsRun: false,
        };
      },
    }),
    AttendanceModule,
  ],
})
export class AppModule {}
