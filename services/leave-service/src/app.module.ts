import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveApprovals } from './entities/leave_approvals.entity';
import { LeaveAuditLogs } from './entities/leave_audit_logs.entity';
import { LeaveBalance } from './entities/leave_balance.entity';
import { LeavePolicy } from './entities/leave_policies.entity';
import { LeaveRequests } from './entities/leave_requests.entity';
import { LeaveTypes } from './entities/leave_types.entity';
import { LeaveTransaction } from './entities/leave_transactions.entity';
import { PublicHolidays } from './entities/public_holidays.entity';
import { RestrictedLeavePeriods } from './entities/restricted_leave_periods.entity';
import { LeaveApprovalRules } from './entities/leave_approval_rules.entity';
import { LeaveModule } from './modules/leave.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env'
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        console.log('Env Loaded', {
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com'
        })

        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT),
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS,
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB,
          entities: [
            LeaveApprovals,
            LeaveAuditLogs,
            LeaveBalance,
            LeavePolicy,
            LeaveRequests,
            LeaveTypes,
            LeaveTransaction,
            PublicHolidays,
            RestrictedLeavePeriods,
            LeaveApprovalRules,
          ],
          synchronize: true
        }
      }
    }),
    LeaveModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
