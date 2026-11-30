import { Test, TestingModule } from '@nestjs/testing';
import { EnterpriseExitManagementController } from '../controller/enterprise-exit-management.controller';

describe('EnterpriseExitManagementController', () => {
  let controller: EnterpriseExitManagementController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EnterpriseExitManagementController],
    }).compile();

    controller = module.get<EnterpriseExitManagementController>(EnterpriseExitManagementController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
