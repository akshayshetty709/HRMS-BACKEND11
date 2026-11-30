import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AssetRecoveryDto } from 'src/dto/asset_recovery.dto';
import { DepartmanetCearanceDto } from 'src/dto/department_clearance.dto';
import { ExitFeedbackAnalyticsDto } from 'src/dto/exit_feedback_analytics.dto';
import { FinalSettlementDto } from 'src/dto/final_settlement.dto';
import { NoticePeriodTrackingDto } from 'src/dto/notice_period_tracking.dto';
import { PagenationDto } from 'src/dto/pagenation.dto';
import { RelievingLetterDto } from 'src/dto/relieving_letter.dto';
import { ResignationRequestDto } from 'src/dto/resignation_request.dto';
import { ExitApprovalWorkflow } from 'src/entity/exit_approval_workflow.entity';
import { NoticePeriodTracking } from 'src/entity/notice_period_tracking.entity';
import { EnterpriseExitManagementService } from 'src/service/enterprise-exit-management.service';

@Controller()
export class EnterpriseExitManagementController {
  constructor(
    private enterprisemanagementservice: EnterpriseExitManagementService,
  ) {}

  @Post('resignationrequest/create')
  async ResignationRequestcreare(@Body() dto: ResignationRequestDto) {
   return await this.enterprisemanagementservice.cerateResignationRequest(dto);
  }

  @Get('resignationrequest/getall')
  async ResignationRequestgetall(@Query() query: PagenationDto) {
     return await this.enterprisemanagementservice.getallResignationRequest(query);
  }

  @Get('resignationrequest/getby/:id')
  async ResignationRequestgetbyid(@Param('id') id: string) {
     return await this.enterprisemanagementservice.getbyresreq(id);
  }

  @Patch('resignationrequest/updateby/:id')
  async ResignationRequestupdatebyid(
    @Param('id') id: string,
    @Body() dto: ResignationRequestDto,
  ) {
    return  await this.enterprisemanagementservice.updateresignationrequest(id, dto);
  }

  @Delete('resignationrequest/deleteby/:id')
  async ResignationRequestdeletebyid(@Param('id') id: string) {
     return await this.enterprisemanagementservice.deleteresreq(id);
  }

  @Post('exitwork/create')
  async createworkflow(@Body() dto: ExitApprovalWorkflow) {
    return  await this.enterprisemanagementservice.createWorkflow(dto);
  }

  @Get('exitwork/getall')
  async getakllworkflow(@Query() query: PagenationDto) {
     return await this.enterprisemanagementservice.getAllWorkflows(query);
  }

  @Get('exitwork/getby/:id')
  async getbyidworkflow(@Param('id') id: string) {
     return await this.enterprisemanagementservice.getWorkflowById(id);
  }

  @Patch('exitwork/update/:id')
  async updatebyworkflow(
    @Param('id') id: string,
    @Body() dto: ExitApprovalWorkflow,
  ) {
     return await this.enterprisemanagementservice.updateWorkflow(id, dto);
  }

  @Delete('exitwork/delete/:id')
  async deleteworkflow(@Param('id') id: string) {
    return  await this.enterprisemanagementservice.deleteWorkflow(id);
  }


  @Post('assetrecory/create')
  async createAssetrecory(@Body() dto:AssetRecoveryDto){
    return await this.enterprisemanagementservice.createAssetrecory(dto);
  }

  @Get('assetrecory/getall')
    async getallAssetrecory(@Query() query:PagenationDto){
    return await this.enterprisemanagementservice.getAllAssets(query);
  }

  @Get('assetrecory/getby/:id')
    async getbyAssetrecory(@Param('id') id:string){
    return await this.enterprisemanagementservice.getAssetById(id);
  }

  @Patch('assetrecory/update/:id')
    async updateAssetrecory(@Param('id') id:string,@Body() dto:AssetRecoveryDto){
    return await this.enterprisemanagementservice.updateAsset(id,dto);
  }

  @Delete('assetrecory/delete/:id')
    async deleteAssetrecory(@Param('id') id:string){
    return await this.enterprisemanagementservice.deleteAsset(id);
  }

  @Post('departmentclearance/create')
  async createdepartmentclearance(@Body() dto:DepartmanetCearanceDto){
    return  await this.enterprisemanagementservice.createDepartmentclearance(dto)
  }

  @Get('departmentclearance/getall')
   async getalldepartmentclearance(@Query() query:PagenationDto){
    return  await this.enterprisemanagementservice.getallDepartmentclearence(query)
  }
  
  @Get('departmentclearance/getby/:id')
   async getbydepartmentclearance(@Param('id') id:string){
    return  await this.enterprisemanagementservice.getbydepartmentClearance(id)
  }

  @Patch('departmentclearance/update/:id')
   async updatebydepartmentclearance(@Param('id') id:string ,@Body() dto:DepartmanetCearanceDto){
    return  await this.enterprisemanagementservice.updatedepartmentclearance(id,dto)
  }

  @Delete('departmentclearance/delete/:id')
    async deletebydepartmentclearance(@Param('id') id:string){
    return  await this.enterprisemanagementservice.deleteDepartmentclearance(id)
  }

  @Post('noticeperiod/create')
  async createNoticePeriod(@Body() dto:NoticePeriodTracking){
    return await this.enterprisemanagementservice.createNoticePeriod(dto)
  }

  @Get('noticeperiod/getall')
    async getallNoticePeriod(@Query() query:PagenationDto){
    return await this.enterprisemanagementservice.getAllNoticePeriods(query)
  }

  @Get('noticeperiod/getby/:id')
    async getbyNoticePeriod(@Param('id') id:string){
    return await this.enterprisemanagementservice.getNoticePeriodById(id)
  }

  @Patch('noticeperiod/update/:id')
    async updatebyNoticePeriod(@Param('id') id:string,@Body() dto:NoticePeriodTrackingDto){
    return await this.enterprisemanagementservice.updateNoticePeriod(id,dto)
  }

  @Delete('noticeperiod/delete/:id')
   async deleteNoticePeriod(@Param('id') id:string){
    return await this.enterprisemanagementservice.deleteNoticePeriod(id)
  }

  @Post('finalsettalment/create')
  async finalsettalmentcreate(@Body() dto:FinalSettlementDto){
    return await this.enterprisemanagementservice.createfinalsettalment(dto)
  }

  @Get('finalsettalment/getall')
  async finalsettalmentgetall(@Query() query:PagenationDto){
    return await this.enterprisemanagementservice.getallfinalsettlement(query)                   
  }

  @Get('finalsettalment/getby/:id')
  async finalsettalmentgetby(@Param('id') id:string ){
    return await this.enterprisemanagementservice.getbyfinalsettlement(id)                   
  }


  @Patch('finalsettalment/update/:id')
  async finalsettalmentupdate(@Param('id') id:string , @Body() dto:FinalSettlementDto){
    return await this.enterprisemanagementservice.updatefinalsettlement(id,dto)

  }

  @Delete('finalsettalment/delete/:id')
  async finalesettalmentdelete(@Param('id') id:string){
    return await this.enterprisemanagementservice.deletefinalsettlement(id)

  }

  @Post('feedbackanalytics/create')
    async FeedbackAnalyticscreate(@Body() dto:ExitFeedbackAnalyticsDto){
    return await this.enterprisemanagementservice.createAnalytics(dto)

  }

  @Get('feedbackanalytics/getall')
    async FeedbackAnalyticsgetall(@Query()  query:PagenationDto){
    return await this.enterprisemanagementservice.getAllAnalytics(query)

  }

  @Get('feedbackanalytics/getby/:id')
    async FeedbackAnalyticsgetby(@Param('id') id:string){
    return await this.enterprisemanagementservice.getAnalyticsById(id)

  }

  @Patch('feedbackanalytics/update/:id')
     async FeedbackAnalyticsupdateby(@Param('id') id:string,@Body() dto:ExitFeedbackAnalyticsDto){
    return await this.enterprisemanagementservice.updateAnalytics(id,dto)

  }

  @Delete('feedbackanalytics/delete/:id')
     async FeedbackAnalyticsdeleteby(@Param('id') id:string){
    return await this.enterprisemanagementservice.deleteAnalytics(id)

  }

  @Post('relievingletter/create')
  async createrelevingletter(@Body() dto:RelievingLetterDto){
    return await this.enterprisemanagementservice.createrelivingletter(dto)
  }

}
