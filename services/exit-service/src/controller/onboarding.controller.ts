import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { OnboardingService } from '../service/onboarding.service';

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Get('candidates')
  async getHiredCandidates(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Query() query: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.onboardingService.getHiredCandidates(tenantId, query);
  }

  @Get('candidates/:id')
  async getCandidateById(@Param('id') id: string) {
    return this.onboardingService.getCandidateById(id);
  }

  @Post('candidates')
  async createCandidate(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Body() dto: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.onboardingService.createCandidate(dto, tenantId);
  }

  @Patch('candidates/:id')
  async updateCandidate(@Param('id') id: string, @Body() dto: any) {
    return this.onboardingService.updateCandidate(id, dto);
  }

  @Delete('candidates/:id')
  async deleteCandidate(@Param('id') id: string) {
    return this.onboardingService.deleteCandidate(id);
  }

  // Document Management
  @Get('candidates/:id/documents')
  async getCandidateDocuments(@Param('id') id: string) {
    return this.onboardingService.getCandidateDocuments(id);
  }

  @Post('candidates/:id/documents')
  async addCandidateDocument(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.onboardingService.addCandidateDocument(id, dto, tenantId);
  }

  @Delete('documents/:docId')
  async deleteCandidateDocument(@Param('docId') docId: string) {
    return this.onboardingService.deleteCandidateDocument(docId);
  }

  // Offer Letter
  @Post('candidates/:id/send-offer')
  async sendOfferLetter(@Param('id') id: string) {
    return this.onboardingService.sendOfferLetter(id);
  }

  @Post('candidates/:id/resend-offer')
  async resendOfferLetter(@Param('id') id: string) {
    return this.onboardingService.resendOfferLetter(id);
  }

  // Convert to Employee
  @Post('candidates/:id/convert-to-employee')
  async convertToEmployee(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.onboardingService.convertToEmployee(id, dto, tenantId);
  }
}
