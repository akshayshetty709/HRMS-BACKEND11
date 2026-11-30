import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { EnterpriseExitManagementModule } from './module/enterprise-exit-management.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResignationRequest } from './entity/resignation_request.entity';
import { ExitApprovalWorkflow } from './entity/exit_approval_workflow.entity';
import { AssetRecovery } from './entity/asset_recovery.entity';
import { DepartmentClearance } from './entity/department_clearance.entity';
import { NoticePeriodTracking } from './entity/notice_period_tracking.entity';
import { FinalSettlement } from './entity/final_settlement.entity';
import { ExitFeedbackAnalytics } from './entity/exit_feedback_analytics.entity';
import { RelievingLetter } from './entity/relieving_letter.entity';
import { OnboardingCandidate } from './entity/onboarding_candidate.entity';
import { OnboardingDocument } from './entity/onboarding_document.entity';
import { OffboardingDocument } from './entity/offboarding_document.entity';
import { OffboardingPipeline } from './entity/offboarding_pipeline.entity';
import { OffboardingStageRecord } from './entity/offboarding_stage_record.entity';

@Module({
  imports: [
    EnterpriseExitManagementModule,

    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    TypeOrmModule.forRootAsync({
      useFactory: () => {
        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS,
          ssl: { rejectUnauthorized: false },
          database: process.env.PG_DB || 'postgres',
          entities: [
            ResignationRequest,
            ExitApprovalWorkflow,
            AssetRecovery,
            DepartmentClearance,
            NoticePeriodTracking,
            FinalSettlement,
            ExitFeedbackAnalytics,
            RelievingLetter,
            OnboardingCandidate,
            OnboardingDocument,
            OffboardingDocument,
            OffboardingPipeline,
            OffboardingStageRecord,
          ],
          synchronize: true,
        };
      },
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
