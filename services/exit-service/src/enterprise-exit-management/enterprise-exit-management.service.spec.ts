import { Test, TestingModule } from '@nestjs/testing';
import { EnterpriseExitManagementService } from '../service/enterprise-exit-management.service';

describe('EnterpriseExitManagementService', () => {
  let service: EnterpriseExitManagementService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EnterpriseExitManagementService],
    }).compile();

    service = module.get<EnterpriseExitManagementService>(EnterpriseExitManagementService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
