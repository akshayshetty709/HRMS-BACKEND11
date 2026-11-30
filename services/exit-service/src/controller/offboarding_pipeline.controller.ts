import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { OffboardingPipelineService } from '../service/offboarding_pipeline.service';

@Controller('offboarding')
export class OffboardingPipelineController {
  constructor(private readonly pipelineService: OffboardingPipelineService) {}

  @Get('pipeline')
  async getPipelines(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Query() query: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.pipelineService.getPipelines(tenantId, query);
  }

  @Get('records/:id')
  async getRecordById(@Param('id') id: string) {
    return this.pipelineService.getRecordById(id);
  }

  @Post('records')
  async createOffboardingRecord(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Body() dto: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.pipelineService.createOffboardingRecord(dto, tenantId);
  }

  @Patch('records/:id')
  async updateStageRecord(@Param('id') id: string, @Body() dto: any) {
    return this.pipelineService.updateStageRecord(id, dto);
  }

  @Delete('records/:id')
  async deleteStageRecord(@Param('id') id: string) {
    return this.pipelineService.deleteStageRecord(id);
  }

  // Document Management
  @Get('records/:id/documents')
  async getExitDocuments(@Param('id') id: string) {
    return this.pipelineService.getExitDocuments(id);
  }

  @Post('records/:id/documents')
  async addExitDocument(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.pipelineService.addExitDocument(id, dto, tenantId);
  }

  @Delete('documents/:docId')
  async deleteExitDocument(@Param('docId') docId: string) {
    return this.pipelineService.deleteExitDocument(docId);
  }

  // Checks, Emails & Completion
  @Get('records/:id/checks')
  async getOffboardingChecks(@Param('id') id: string) {
    return this.pipelineService.getOffboardingChecks(id);
  }

  @Post('records/:id/send-exit-email')
  async sendExitEmail(@Param('id') id: string) {
    return this.pipelineService.sendExitEmail(id);
  }

  @Post('records/:id/complete')
  async completeOffboarding(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Param('id') id: string,
  ) {
    const tenantId = req.user?.tenantId || headerTenant || headerTenantId;
    return this.pipelineService.completeOffboarding(id, tenantId);
  }
}
