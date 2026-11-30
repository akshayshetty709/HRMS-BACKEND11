import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RecruitmentModule } from './module/recruitment.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobRequisition } from './entity/job_requisition.entity';
import { JobPosting } from './entity/job_posting.entity';
import { InternalMobility } from './entity/internal_mobility.entity';
import { HiringAnalytics } from './entity/hiring_analytics.entity';
import { IntterviewFeedback } from './entity/interview_feedback.entity';
import { CandidateMaster } from './entity/candidate_master.entity';
import { OnboardingHandover } from './entity/onboarding_handover.entity';
import { OfferManagement } from './entity/offer_management.entity';
import { ApplicationPipeline } from './entity/application_pipeline.entity';
import { Assessment } from './entity/assessment.entity';
import { InterviewSchedule } from './entity/interview _schedule.entity';
import { VendorHiring } from './entity/vendor_hiring.entity';
import { EnterpriseExitManagementModule } from './enterprise-exit-management/enterprise-exit-management.module';


@Module({
  imports: [
    RecruitmentModule,

    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    TypeOrmModule.forRootAsync({
      useFactory: () => {
        console.log('ENV Loaded', {
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
        });

        return {
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT),
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS,
          ssl: (process.env.PG_SSL === 'true' || Boolean(process.env.PG_HOST?.includes('supabase')) || !process.env.PG_HOST || process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com') ? { rejectUnauthorized: false } : false,
          database: process.env.PG_DB,
          entities: [
            JobRequisition,
            JobPosting,
            InternalMobility,
            HiringAnalytics,
            IntterviewFeedback,
            CandidateMaster,
            OnboardingHandover,
            OfferManagement,
            ApplicationPipeline,
            Assessment,
            InterviewSchedule,
            VendorHiring,
          ],
          synchronize: true,
        };
      },
    }),
    RecruitmentModule,
    EnterpriseExitManagementModule,

  ],

  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
