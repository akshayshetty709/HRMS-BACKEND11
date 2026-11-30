import { Module } from '@nestjs/common';
import { RecruitmentService } from '../service/recruitment.service';
import { RecruitmentController } from 'src/controller/recruitment.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobRequisition } from 'src/entity/job_requisition.entity';
import { JobPosting } from 'src/entity/job_posting.entity';
import { InternalMobility } from 'src/entity/internal_mobility.entity';
import { HiringAnalytics } from 'src/entity/hiring_analytics.entity';
import { CandidateMaster } from 'src/entity/candidate_master.entity';
import { InterviewSchedule } from 'src/entity/interview _schedule.entity';
import { IntterviewFeedback } from 'src/entity/interview_feedback.entity';
import { OnboardingHandover } from 'src/entity/onboarding_handover.entity';
import { OfferManagement } from 'src/entity/offer_management.entity';
import { ApplicationPipeline } from 'src/entity/application_pipeline.entity';
import { Assessment } from 'src/entity/assessment.entity';
import { VendorHiring } from 'src/entity/vendor_hiring.entity';
import { VendorController } from 'src/service/vendoor/Vendorcontroller/vendorcontroller';
import { Vendorservice } from 'src/service/vendoor/vendorservice/recruitment_service';

@Module({

  imports:[
    TypeOrmModule.forFeature([
      JobRequisition,
      JobPosting,
      InternalMobility,
      HiringAnalytics,
      CandidateMaster,
      InterviewSchedule,
      IntterviewFeedback,
      OnboardingHandover,
      OfferManagement,
      ApplicationPipeline,
      Assessment,
      VendorHiring,
    ])

  ],
  controllers: [RecruitmentController,VendorController],
  providers: [RecruitmentService,Vendorservice],
  exports:[RecruitmentService,Vendorservice]
})
export class RecruitmentModule {}
