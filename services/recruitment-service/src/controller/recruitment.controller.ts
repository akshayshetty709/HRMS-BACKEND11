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
import { ApplicationPipelineDTO } from 'src/dto/application_pipeline.dto';
import { CreateAssessmentDto } from 'src/dto/assessment.dto';
import { CandidateMasterDTO } from 'src/dto/candidate_master.Dto';
import { HiringAnalyticsDTO } from 'src/dto/hiring_analytics.Dto';
import { InternalMobilityDTO } from 'src/dto/internal_mobility.Dto';
import { InterviewFeedbackDTO } from 'src/dto/interview_feedback.Dto';
import { InterviewScheduleDTO } from 'src/dto/interview_schedule.Dto';
import { JobPostingDto } from 'src/dto/job_posting.Dto';
import { JobRequisitionDTO } from 'src/dto/job_requisition.Dto';
import { OfferManagementDTO } from 'src/dto/offer_management.Dto';
import { OnboardingHandoverDTO } from 'src/dto/onboarding_handover.Dto';
import { PagenationDto } from 'src/dto/pagenationDto';
import { VendorHiringDTO } from 'src/dto/vendor_hiring.Dto';
import { RecruitmentService } from 'src/service/recruitment.service';
import { Vendorservice } from 'src/service/vendoor/vendorservice/recruitment_service';

@Controller()
export class RecruitmentController {
  constructor(private recruitmentservice: RecruitmentService) {}

  @Post('jobrequisition/create')
  async createjobreq(@Body() dto: JobRequisitionDTO) {
    return await this.recruitmentservice.createJobReq(dto);
  }

  @Get('jobrequisition/getall')
  async getalljobreq(@Query() query: PagenationDto) {
    return await this.recruitmentservice.getallJobreq(query);
  }

  @Get('jobrequisition/getby/:id')
  async getbyidjobreq(@Param('id') id: string) {
    return await this.recruitmentservice.jobreqgetbyid(id);
  }

  @Patch('jobrequisition/updateby/:id')
  async updatejobrequiction(
    @Param('id') id: string,
    @Body() dto: JobRequisitionDTO,
  ) {
    return await this.recruitmentservice.jobrequpdate(id, dto);
  }

  @Delete('jobrequisition/deleteby/:id')
  async deletejobreq(@Param('id') id: string) {
    return await this.recruitmentservice.jobreqdelete(id);
  }

  @Post('jobposting/create')
  async createjobposting(@Body() dto: JobPostingDto) {
    return await this.recruitmentservice.createjobposting(dto);
  }

  @Get('jobposting/getall')
  async getalljobpostiing(@Query() query: PagenationDto) {
    return await this.recruitmentservice.jobpostinggetall(query);
  }

  @Get('jobposting/getby/:id')
  async getbyidjobpo(@Param('id') id: string) {
    return await this.recruitmentservice.getbyidjobposting(id);
  }

  @Patch('jobposting/updateby/:id')
  async updatejobposting(@Param('id') id: string, @Body() dto: JobPostingDto) {
    return await this.recruitmentservice.updateJobposting(id, dto);
  }

  @Delete('jobposting/deleteby/:id')
  async deletejobposting(id: string) {
    return await this.recruitmentservice.deleteJobposting(id);
  }

  @Post('internalmobility/create')
  async createInternalMobilbity(@Body() dto: InternalMobilityDTO) {
    return await this.recruitmentservice.createInternalMobility(dto);
  }

  @Get('internalmobility/getall')
  async getallInternalMobility() {
    return await this.recruitmentservice.getallInternalmobility();
  }

  @Get('internalmobility/getby/:id')
  async getbyinternalmobility(@Param('id') id: string) {
    return await this.recruitmentservice.getbyInternalMobility(id);
  }

  @Patch('internalmobility/updateby/:id')
  async updateinternalmobility(
    @Param('id') id: string,
    @Body() dto: InternalMobilityDTO,
  ) {
    return await this.recruitmentservice.updateInternalmobility(id, dto);
  }

  @Delete('internalmobility/deleteby/:id')
  async deleteinternalmobility(@Param('id') id: string) {
    return await this.recruitmentservice.deleteinternalmobility(id);
  }

  @Post('hiringanalytics/create')
  async createhiring(@Body() dto: HiringAnalyticsDTO) {
    return await this.recruitmentservice.hiringanalyticscreate(dto);
  }

  @Get('hiringanalytics/getall')
  async getallhiring(@Query() query: PagenationDto) {
    return await this.recruitmentservice.getallhiringanalytics(query);
  }
  @Get('hiringanalytics/getby/:id')
  async getbyidhiring(@Param('id') id: string) {
    return await this.recruitmentservice.hiringanalyticsgetby(id);
  }

  @Patch('hiringanalytics/updateby/:id')
  async updatebyhiring(
    @Param('id') id: string,
    @Body() dto: HiringAnalyticsDTO,
  ) {
    return await this.recruitmentservice.hiringanalyticsupdateby(id, dto);
  }

  @Delete('hiringanalytics/deleteby/:id')
  async deletebyidhiring(@Param('id') id: string) {
    return await this.recruitmentservice.hiringanalyticsdeleteby(id);
  }

  @Post('candidate/create')
  async candidatemastercreate(@Body() dto: CandidateMasterDTO) {
    return await this.recruitmentservice.CandidateMastercreate(dto);
  }

  @Get('candidate/getall')
  async candidatemastergetall(@Query() query: PagenationDto) {
    return await this.recruitmentservice.Candidategetall(query);
  }

  @Get('candidate/getby/:id')
  async candidatemastergetby(@Param('id') id: string) {
    return await this.recruitmentservice.Candidategetby(id);
  }

  @Patch('candidate/updateby/:id')
  async candidatemasterupdate(
    @Param('id') id: string,
    @Body() dto: CandidateMasterDTO,
  ) {
    return await this.recruitmentservice.Candidateupdateby(id, dto);
  }

  @Delete('candidate/deleteby/:id')
  async candidatemasterdelete(@Param('id') id: string) {
    return await this.recruitmentservice.Candidatedeleteby(id);
  }

  @Post('applicationpipeline/create')
  async applicationpipelinecreate(@Body() dto: ApplicationPipelineDTO) {
    return await this.recruitmentservice.applicationPipelineCreate(dto);
  }

  @Get('applicationpipeline/getall')
  async applicationpipelinegetall(@Query() query: PagenationDto) {
    return await this.recruitmentservice.applicationPipelineGetAll(query);
  }

  @Get('applicationpipeline/getby/:id')
  async applicationpipelinegetby(@Param('id') id: string) {
    return await this.recruitmentservice.applicationPipelineGetById(id);
  }

  @Patch('applicationpipeline/updateby/:id')
  async applicationpipelineupdate(
    @Param('id') id: string,
   @Body() dto: ApplicationPipelineDTO,
  ) {
    return await this.recruitmentservice.applicationPipelineUpdate(id, dto);
  }

  @Delete('applicationpipeline/deleteby/:id')
  async applicationpipelineDelete(@Param('id') id: string) {
    return await this.recruitmentservice.applicationPipelineDelete(id);
  }

  @Post('assement/create')
  async assementcreate(@Body() dto: CreateAssessmentDto) {
    return await this.recruitmentservice.assessmentCreate(dto);
  }

  @Get('assement/getall')
  async assementgetall(@Query() query: PagenationDto) {
    return await this.recruitmentservice.assessmentGetAll(query);
  }

  @Get('assement/getby/:id')
  async assementgetby(@Param('id') id: string) {
    return await this.recruitmentservice.assessmentGetById(id);
  }

  @Patch('assement/updateby/:id')
  async assementupdateby(
    @Param('id') id: string,
    @Body() dto: CreateAssessmentDto,
  ) {
    return await this.recruitmentservice.assessmentUpdateById(id, dto);
  }

  @Delete('assement/deleteby/:id')
  async assementdeleteby(@Param('id') id: string) {
    return await this.recruitmentservice.assessmentDeleteById(id);
  }

  @Post('onboarding/create')
  async onboardingcreate(@Body() dto: OnboardingHandoverDTO) {
    return await this.recruitmentservice.onboardingHandoverCreate(dto);
  }

  @Get('onboarding/getall')
  async onboardinggetall(@Query() query: PagenationDto) {
    return await this.recruitmentservice.onboardingHandoverGetAll(query);
  }

  @Get('onboarding/getby/:id')
  async onboardinggetby(id: string) {
    return await this.recruitmentservice.onboardingHandoverGetById(id);
  }
  @Patch('onboarding/update/:id')
  async onboardingupdateby(
    @Param('id') id: string,
    @Body() dto: OnboardingHandoverDTO,
  ) {
    return await this.recruitmentservice.onboardingHandoverUpdateById(id, dto);
  }
  @Delete('onboarding/delete/:id')
  async onboardingdeleteby(@Param('id') id: string) {
    return await this.recruitmentservice.onboardingHandoverDeleteById(id);
  }

  @Post('interview/create')
  async interviewCreate(@Body() dto: InterviewScheduleDTO) {
    return this.recruitmentservice.interviewCreate(dto);
  }

  @Get('interview/getall')
  async interviewGetAll() {
    return this.recruitmentservice.interviewGetAll();
  }

   @Get('interview/getby/:id')
  async interviewGetby(@Param('id') id:string) {
    return this.recruitmentservice.interviewgetby(id);
  }

  @Patch('interview/updateby/:id')
  async interviewUpdate(
    @Param('id') id: string,
    @Body() dto: InterviewScheduleDTO,
  ) {
    return this.recruitmentservice.interviewUpdate(id, dto);
  }

  @Delete('interview/deleteby/:id')
  async interviewDelete(@Param('id') id: string) {
    return this.recruitmentservice.interviewDelete(id);
  }

  // ---------------- OFFER ---------------- //

  @Post('offer/create')
  async offerCreate(@Body() dto: OfferManagementDTO) {
    return this.recruitmentservice.offerCreate(dto);
  }

  @Get('offer/getall')
  async offerGetAll() {
    return this.recruitmentservice.offerGetAll();
  }

  @Get('offer/getby/:id')
  async offerGetById(@Param('id') id: string) {
    return this.recruitmentservice.offerGetById(id);
  }

  @Patch('offer/updateby/:id')
  async offerUpdate(@Param('id') id: string, @Body() dto: OfferManagementDTO) {
    return this.recruitmentservice.offerUpdateById(id, dto);
  }

  @Delete('offer/deleteby/:id')
  async offerDelete(@Param('id') id: string) {
    return this.recruitmentservice.offerDelete(id);
  }

  // ---------------- FEEDBACK ---------------- //

  @Post('feedback/create')
  async interviewFeedbackCreate(@Body() dto: InterviewFeedbackDTO) {
    return this.recruitmentservice.interviewFeedbackCreate(dto);
  }

  @Get('feedback/getall')
  async interviewFeedbackGetAll() {
    return this.recruitmentservice.interviewFeedbackGetAll();
  }

  @Get('feedback/getby/:id')
  async interviewFeedbackGetById(@Param('id') id: string) {
    return this.recruitmentservice.interviewFeedbackGetById(id);
  }

  @Patch('feedback/updateby/:id')
  async interviewFeedbackUpdate(
    @Param('id') id: string,
    @Body() dto: InterviewFeedbackDTO,
  ) {
    return this.recruitmentservice.interviewFeedbackUpdateById(id, dto);
  }

  @Delete('feedback/deleteby/:id')
  async interviewFeedbackDelete(@Param('id') id: string) {
    return this.recruitmentservice.interviewFeedbackDeleteById(id);
  }





}
