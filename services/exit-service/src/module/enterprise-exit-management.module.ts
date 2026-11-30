import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnterpriseExitManagementController } from '../controller/enterprise-exit-management.controller';
import { OnboardingController } from '../controller/onboarding.controller';
import { OffboardingPipelineController } from '../controller/offboarding_pipeline.controller';
import { EnterpriseExitManagementService } from '../service/enterprise-exit-management.service';
import { OnboardingService } from '../service/onboarding.service';
import { OffboardingPipelineService } from '../service/offboarding_pipeline.service';

import { ResignationRequest } from '../entity/resignation_request.entity';
import { ExitApprovalWorkflow } from '../entity/exit_approval_workflow.entity';
import { AssetRecovery } from '../entity/asset_recovery.entity';
import { DepartmentClearance } from '../entity/department_clearance.entity';
import { NoticePeriodTracking } from '../entity/notice_period_tracking.entity';
import { FinalSettlement } from '../entity/final_settlement.entity';
import { ExitFeedbackAnalytics } from '../entity/exit_feedback_analytics.entity';
import { RelievingLetter } from '../entity/relieving_letter.entity';
import { OnboardingCandidate } from '../entity/onboarding_candidate.entity';
import { OnboardingDocument } from '../entity/onboarding_document.entity';
import { OffboardingDocument } from '../entity/offboarding_document.entity';
import { OffboardingPipeline } from '../entity/offboarding_pipeline.entity';
import { OffboardingStageRecord } from '../entity/offboarding_stage_record.entity';

import { EventBusService } from '../kafka/event-bus.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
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
    ]),
  ],
  controllers: [
    EnterpriseExitManagementController,
    OnboardingController,
    OffboardingPipelineController,
  ],
  providers: [
    EnterpriseExitManagementService,
    OnboardingService,
    OffboardingPipelineService,
    EventBusService,
  ],
  exports: [
    EnterpriseExitManagementService,
    OnboardingService,
    OffboardingPipelineService,
    EventBusService,
  ],
})
export class EnterpriseExitManagementModule {}
