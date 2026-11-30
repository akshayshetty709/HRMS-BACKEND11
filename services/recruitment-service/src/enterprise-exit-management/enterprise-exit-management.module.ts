import { Module } from '@nestjs/common';
import { EnterpriseExitManagementController } from './enterprise-exit-management.controller';
import { EnterpriseExitManagementService } from './enterprise-exit-management.service';

@Module({
  controllers: [EnterpriseExitManagementController],
  providers: [EnterpriseExitManagementService]
})
export class EnterpriseExitManagementModule {}
