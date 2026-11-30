import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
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
import {
  ApplicationPipeline,
  PipelineStage,
  StageStatus,
} from 'src/entity/application_pipeline.entity';
import {
  Assessment,
  AssessmentResultStatus,
} from 'src/entity/assessment.entity';
import { CandidateMaster } from 'src/entity/candidate_master.entity';
import { HiringAnalytics } from 'src/entity/hiring_analytics.entity';
import { InternalMobility } from 'src/entity/internal_mobility.entity';
import { InterviewSchedule } from 'src/entity/interview _schedule.entity';
import { IntterviewFeedback } from 'src/entity/interview_feedback.entity';
import { JobPosting } from 'src/entity/job_posting.entity';
import { JobRequisition } from 'src/entity/job_requisition.entity';
import {
  OfferManagement,
  OfferStatus,
} from 'src/entity/offer_management.entity';
import {
  HandoverStatus,
  OnboardingHandover,
} from 'src/entity/onboarding_handover.entity';
import { Repository } from 'typeorm';
import { In } from 'typeorm/browser';

@Injectable()
export class RecruitmentService {
  constructor(
    @InjectRepository(JobRequisition)
    private jobrepository: Repository<JobRequisition>,
    @InjectRepository(JobPosting)
    private jobpostingrepository: Repository<JobPosting>,
    @InjectRepository(InternalMobility)
    private internalmobilityrepository: Repository<InternalMobility>,
    @InjectRepository(HiringAnalytics)
    private hiringanalyticsrepository: Repository<HiringAnalytics>,

    @InjectRepository(CandidateMaster)
    private candidateMasterrepository: Repository<CandidateMaster>,
    @InjectRepository(ApplicationPipeline)
    private applicationpipelinerepository: Repository<ApplicationPipeline>,
    @InjectRepository(Assessment)
    private assessmentrepository: Repository<Assessment>,
    @InjectRepository(OnboardingHandover)
    private onboardingrepository: Repository<OnboardingHandover>,

    @InjectRepository(InterviewSchedule)
    private interviewrepository: Repository<InterviewSchedule>,

    @InjectRepository(OfferManagement)
    private offerrepository: Repository<OfferManagement>,
    @InjectRepository(IntterviewFeedback)
    private interviewfeedbackrepository: Repository<IntterviewFeedback>,
  ) {}

  async createJobReq(dto: JobRequisitionDTO) {
    try {
      const jobreq = this.jobrepository.create({
        tenant_id: dto.tenant_id,
        requisition_code: dto.requisition_code,
        department_id: dto.department_id,
        position_title: dto.position_title,
        employment_type: dto.employment_type,
        location_id: dto.location_id,
        vacancy_count: dto.vacancy_count,
        budgeted_salary_max: dto.budgeted_salary_max,
        budgeted_salary_min: dto.budgeted_salary_min,
        approval_status: dto.approval_status,
        requested_by: dto.requested_by,
        approved_by: dto.approved_by,
      });
      await this.jobrepository.save(jobreq);

      return {
        success: true,
        message: 'The Job Requisition Created Successfully',
        status: HttpStatus.OK,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Requisition Created Failed ',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallJobreq(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [jobreq] = await this.jobrepository.findAndCount({
        relations: ['jobposting', 'requiremobility', 'requirehire'],
        skip,
        take: limit,
        order: {
          created_at: 'DESC',
        },
      });
      return {
        success: true,
        message: 'Job Requisition is Featched Successfully',
        data: jobreq,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Requisition Featched Failed',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async jobreqgetbyid(id: string) {
    try {
      const findjobrq = await this.jobrepository.findOne({
        where: { id },
        relations: ['jobposting', 'requiremobility', 'requirehire'],
      });
      if (!findjobrq) {
        throw new NotFoundException('Job Requisition ID Not Found');
      }
      return {
        success: true,
        message: 'The Job Requisition is Featched Successfully',
        data: findjobrq,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Job Requisition Not Found',
          error: error?.message || 'Internal Server Errpr',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async jobrequpdate(id: string, dto: JobRequisitionDTO) {
    try {
      const findid = await this.jobrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The Job Requisition ID not found ');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          findid[key] = dto[key];
        }
      });

      // Object.assign(findid,dto);

      await this.jobrepository.save(findid);

      return {
        success: true,
        message: 'The Job Requisition is updated successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Requisition is not Updated',
          error: error?.message || 'Internal server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async jobreqdelete(id: string) {
    try {
      const findreid = await this.jobrepository.findOne({
        where: { id },
      });
      if (!findreid) {
        throw new NotFoundException('The Job Requisiction id  not found');
      }
      const dletJobreq = await this.jobrepository.remove(findreid);
      return {
        succecc: true,
        message: 'The Job Requisiction is deleted Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Requisiction is Not Deleted',
          error: error?.message || 'INTERNAL SERVER ERROR',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createjobposting(dto: JobPostingDto) {
    try {
      const createjob = this.jobpostingrepository.create({
        tenant_id: dto.tenant_id,
        jobRequisition: { id: dto.requisition_id },
        posting_title: dto.posting_title,
        description: dto.description,
        posting_channel: dto.posting_channel,
        is_internal: dto.is_internal,
        is_external: dto.is_external,
        expiry_date: dto.expiry_date,
        status: dto.status,
        published_at: new Date(),
      });

      await this.jobpostingrepository.save(createjob);

      return {
        success: true,
        message: 'The Job Posting is Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Posting Creating Failed',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async jobpostinggetall(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [total, getalljobp] = await this.jobpostingrepository.findAndCount({
        skip,
        take: limit,
      });
      if (!getalljobp) {
        throw new NotFoundException('The Job Posting is not found');
      }
      return {
        success: true,
        message: 'The JobPosting Is Featched Successfully',
        data: getalljobp,
        total,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Posting Is Not Aavilable ',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getbyidjobposting(id: string) {
    try {
      const checkid = await this.jobpostingrepository.findOne({
        where: { id },
      });
      if (!checkid) {
        throw new NotFoundException('Id Not Valid');
      }
      return {
        success: true,
        message: 'The Job Posting Data Is Featched Successfully',
        data: checkid,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Job Posting Data is not found',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateJobposting(id: string, dto: JobPostingDto) {
    try {
      const findid = await this.jobpostingrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('ID not Found');
      }
      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          findid[key] = dto[key];
        }
      });

      await this.jobpostingrepository.save(findid);

      return {
        success: true,
        message: 'The JobPosting updated successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The JobPosting is Not Updated Successfully',
          error: error?.message || 'INTER SERVER ERROR',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteJobposting(id: string) {
    try {
      const findid = await this.jobpostingrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The Id Is Not Found');
      }
      await this.jobpostingrepository.remove(findid);

      return {
        success: true,
        message: 'The JobPosting is Deleted Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The JobPosting is not Deleted ',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createInternalMobility(dto: InternalMobilityDTO) {
    try {
      const crtintermob = this.internalmobilityrepository.create({
        tenant_id: dto.tenant_id,
        employee_id: dto.employee_id,
        application_status: dto.application_status,
        applied_at: dto.applied_at,
        requisition_id: { id: dto.requisition_id },
      });
      await this.internalmobilityrepository.save(crtintermob);
      return {
        success: true,
        message: 'The InternalMobility is Saved Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The  InternalMobility  is not Saved',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallInternalmobility() {
    try {
      const getall = await this.internalmobilityrepository.find({
        relations: ['requisition_id'],
      });

      return {
        success: true,
        message: 'The Internal Mobility is Featched Successfully',
        data: getall,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Internal Mobility is Not Featched',
          error: error?.message || 'internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getbyInternalMobility(id: string) {
    try {
      const findid = await this.internalmobilityrepository.findOne({
        where: { id },
      });

      if (!findid) {
        throw new NotFoundException('Id Is Not Found');
      }

      return {
        success: true,
        message: 'The Internal Mobility Featched Successfully',
        data: findid,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Internal Mobility Not Featched ',
          error: error?.message || 'Internal Server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateInternalmobility(id: string, dto: InternalMobilityDTO) {
    try {
      const findid = await this.internalmobilityrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The Id Is not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          findid[key] = dto[key];
        }
      });
      await this.internalmobilityrepository.save(findid);

      return {
        success: true,
        message: 'The Internal Mobility updated Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Internal Mobility Not updated  ',
          error: error?.message || 'Internal Server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteinternalmobility(id: string) {
    try {
      const findid = await this.internalmobilityrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The Id Is not Found');
      }

      await this.internalmobilityrepository.remove(findid);

      return {
        success: true,
        message: 'The Internal Mobility Deleted Successfully ',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Internal Mobility Not Deleted ',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // HIRING ANALYTICS

  async hiringanalyticscreate(dto: HiringAnalyticsDTO) {
    try {
      const create = this.hiringanalyticsrepository.create({
        tenant_id: dto.tenant_id,
        hire_count: dto.hire_count,
        offer_count: dto.offer_count,
        cost_per_hire: dto.cost_per_hire,
        time_to_hire_days: dto.time_to_hire_days,
        total_applications: dto.total_applications,
        requisition_id: { id: dto.requisition_id },
        shortlisted_count:dto.shortlisted_count,
      });
      await this.hiringanalyticsrepository.save(create);
      return {
        success: true,
        message: 'The Hiring Analytics Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Hiring Analytics Is Not Created',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallhiringanalytics(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [getall, total] = await this.hiringanalyticsrepository.findAndCount(
        {
          skip,
          take: limit,
          // order: {
          //   : 'DESC',
          // },
        },
      );

      return {
        success: true,
        message: 'The Hiring Analytics is Fetched Successfully',
        data: getall,
        total,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Hiring Analytics is Not Fetched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async hiringanalyticsgetby(id: string) {
    try {
      const getby = await this.hiringanalyticsrepository.find({
        where: { id },
      });
      if (!getby) {
        throw new NotFoundException('The id is not found');
      }
      return {
        success: true,
        message: 'The Hiring Analytics is Fetched Successfully',
        data: getby,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Hiring Analytics is Not Fetchedd ',
          error: error?.message || 'Internal Server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async hiringanalyticsupdateby(id: string, dto: HiringAnalyticsDTO) {
    try {
      const findid = await this.hiringanalyticsrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The ID is Not Found');
      }
      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          findid[key] = dto[key];
        }
      });
      await this.hiringanalyticsrepository.save(findid);
      return {
        success: true,
        message: 'The Hiring Analytics is updateed Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Hiring Analytics is not updated ',
          error: error?.message || 'Internal Server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async hiringanalyticsdeleteby(id: string) {
    try {
      const findid = await this.hiringanalyticsrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The id is not found');
      }
      await this.hiringanalyticsrepository.remove(findid);
      return{
        success:true,
        message:'The Hiring Analytics is deleted Successfully'
      }
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Hiring Analytics is not deleted',
          error: error?.message || 'Internal Server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // CandidateMaster

  async CandidateMastercreate(dto: CandidateMasterDTO) {
    try {
      const createCandidate = this.candidateMasterrepository.create({
        tenant_id: dto.tenant_id,
        first_name: dto.first_name,
        last_name: dto.last_name,
        email: dto.email,
        phone: dto.phone,
        source_type: dto.source_type,
        resume_url: dto.resume_url,
        current_status: dto.current_status,
      });

      await this.candidateMasterrepository.save(createCandidate);

      return {
        success: true,
        message: 'Candidate created successfully',
      };
    } catch (error) {
      throw new Error(error.message);
    }
  }

  async Candidategetall(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [getall, candidates] =
        await this.candidateMasterrepository.findAndCount({
          relations: ['applications', 'assessments', 'onboard'],
          skip,
          take: limit,
          // order: {
          //   : 'DESC',
          // },
        });

      return {
        success: true,
        message: 'The Candidate Is Featched Successfully',
        data: getall,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Candidates not found',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async Candidategetby(id: string) {
    try {
      const candidate = await this.candidateMasterrepository.findOne({
        where: { id },
        relations: ['applications', 'assessments', 'onboard'],
      });

      if (!candidate) {
        throw new NotFoundException('Candidate not found');
      }

      return {
        success: true,
        data: candidate,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Candidate not found',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async Candidateupdateby(id: string, dto: CandidateMasterDTO) {
    try {
      const candidate = await this.candidateMasterrepository.findOne({
        where: { id },
      });

      if (!candidate) {
        throw new NotFoundException('Candidate not found');
      }

      Object.assign(candidate, dto);

      await this.candidateMasterrepository.save(candidate);

      return {
        success: true,
        message: 'Candidate updated successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Candidate not updated',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async Candidatedeleteby(id: string) {
    try {
      const candidate = await this.candidateMasterrepository.findOne({
        where: { id },
      });

      if (!candidate) {
        throw new NotFoundException('Candidate not found');
      }

      await this.candidateMasterrepository.remove(candidate);

      return {
        success: true,
        message: 'Candidate deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Candidate not deleted',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // Applicatrion Pipeline

  async applicationPipelineCreate(dto: ApplicationPipelineDTO) {
    try {
      const pipeline = this.applicationpipelinerepository.create({
        tenant_id: dto.tenant_id,
        requisition_id: dto.requisition_id,
        current_stage: dto.current_stage || PipelineStage.APPLIED,
        stage_status: dto.stage_status || StageStatus.PENDING,
        applied_at: dto.applied_at,
        candidate: { id: dto.candidate_id }, // link candidate
      });

      await this.applicationpipelinerepository.save(pipeline);

      return {
        success: true,
        message: 'ApplicationPipeline created successfully',
        data: pipeline,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'ApplicationPipeline creation failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async applicationPipelineGetAll(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const pipelines = await this.applicationpipelinerepository.findAndCount({
        relations: ['candidate', 'interviews', 'offers'],
        skip,
        take: limit,
      });

      return {
        success: true,
        data: pipelines,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch pipelines',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async applicationPipelineGetById(id: string) {
    try {
      const pipeline = await this.applicationpipelinerepository.findOne({
        where: { id },
        relations: ['candidate', 'interviews', 'offers'],
      });

      if (!pipeline) {
        throw new NotFoundException('Pipeline not found');
      }

      return {
        success: true,
        data: pipeline,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch pipeline',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

 async applicationPipelineUpdate(id: string, dto: ApplicationPipelineDTO) {
  try {
    const pipeline = await this.applicationpipelinerepository.findOne({
      where: { id },
      relations: ['candidate'],
    });

    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }

    // update simple fields
    pipeline.tenant_id = dto.tenant_id ?? pipeline.tenant_id;
    pipeline.requisition_id = dto.requisition_id ?? pipeline.requisition_id;
    pipeline.current_stage = dto.current_stage ?? pipeline.current_stage;
    pipeline.stage_status = dto.stage_status ?? pipeline.stage_status;
    pipeline.applied_at = dto.applied_at ?? pipeline.applied_at;

    // update candidate relation
    if (dto.candidate_id) {
      pipeline.candidate = { id: dto.candidate_id } as CandidateMaster;
    }

    await this.applicationpipelinerepository.save(pipeline);

    return {
      success: true,
      message: 'Pipeline updated successfully',
      data: pipeline,
    };

  } catch (error) {
    throw new HttpException(
      {
        success: false,
        message: 'Pipeline update failed',
        error: error?.message,
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

  async applicationPipelineDelete(id: string) {
    try {
      const pipeline = await this.applicationpipelinerepository.findOne({
        where: { id },
      });

      if (!pipeline) {
        throw new NotFoundException('Pipeline not found');
      }

      await this.applicationpipelinerepository.remove(pipeline);

      return {
        success: true,
        message: 'Pipeline deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Pipeline deletion failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // assement

  async assessmentCreate(dto: CreateAssessmentDto) {
    try {
      const assessment = this.assessmentrepository.create({
        tenant_id: dto.tenant_id,
        assessment_type: dto.assessment_type,
        score: dto.score,
        max_score: dto.max_score,
        result_status: dto.result_status || AssessmentResultStatus.PENDING,
        completed_at: dto.completed_at,
        candidate: { id: dto.candidate_id }, // Link to candidate
      });

      await this.assessmentrepository.save(assessment);

      return {
        success: true,
        message: 'Assessment created successfully',
        data: assessment,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to create assessment',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async assessmentGetAll(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const assessments = await this.assessmentrepository.findAndCount({
        relations: ['candidate'],
        skip,
        take: limit,
      });

      return {
        success: true,
        data: assessments,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch assessments',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async assessmentGetById(id: string) {
    try {
      const assessment = await this.assessmentrepository.findOne({
        where: { id },
        relations: ['candidate'],
      });

      if (!assessment) {
        throw new NotFoundException('Assessment not found');
      }

      return {
        success: true,
        data: assessment,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch assessment',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async assessmentUpdateById(id: string, dto: CreateAssessmentDto) {
    try {
      const assessment = await this.assessmentrepository.findOne({
        where: { id },
      });

      if (!assessment) {
        throw new NotFoundException('Assessment not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          assessment[key] = dto[key];
        }
      });

      await this.assessmentrepository.save(assessment);

      return {
        success: true,
        message: 'Assessment updated successfully',
        data: assessment,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to update assessment',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async assessmentDeleteById(id: string) {
    try {
      const assessment = await this.assessmentrepository.findOne({
        where: { id },
      });

      if (!assessment) {
        throw new NotFoundException('Assessment not found');
      }

      await this.assessmentrepository.remove(assessment);

      return {
        success: true,
        message: 'Assessment deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to delete assessment',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  //onboarding 

  async onboardingHandoverCreate(dto: OnboardingHandoverDTO) {
    try {
      const handover = this.onboardingrepository.create({
        tenant_id: dto.tenant_id,
        employee_id: dto.employee_id,
        handover_status: dto.handover_status || HandoverStatus.PENDING,
        handover_date: dto.handover_date,
        candidateon: { id: dto.candidate_id },
      });

      await this.onboardingrepository.save(handover);

      return {
        success: true,
        message: 'Onboarding handover created successfully',
        data: handover,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to create onboarding handover',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async onboardingHandoverGetAll(query:PagenationDto) {
    try {

      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const handovers = await this.onboardingrepository.find({
        relations: ['candidateon'],
        skip,
        take:limit,
      });

      return {
        success: true,
        data: handovers,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch onboarding handovers',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async onboardingHandoverGetById(id: string) {
    try {
      const handover = await this.onboardingrepository.findOne({
        where: { id },
        relations: ['candidateon'],
      });

      if (!handover) {
        throw new NotFoundException('Onboarding handover not found');
      }

      return {
        success: true,
        data: handover,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch onboarding handover',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async onboardingHandoverUpdateById(id: string, dto: OnboardingHandoverDTO) {
    try {
      const handover = await this.onboardingrepository.findOne({
        where: { id },
      });

      if (!handover) {
        throw new NotFoundException('Onboarding handover not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          handover[key] = dto[key];
        }
      });
      await this.onboardingrepository.save(handover);

      return {
        success: true,
        message: 'Onboarding handover updated successfully',
        data: handover,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to update onboarding handover',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async onboardingHandoverDeleteById(id: string) {
    try {
      const handover = await this.onboardingrepository.findOne({
        where: { id },
      });

      if (!handover) {
        throw new NotFoundException('Onboarding handover not found');
      }

      await this.onboardingrepository.delete(id);

      return {
        success: true,
        message: 'Onboarding handover deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to delete onboarding handover',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
  //Interview schedual

  async interviewCreate(dto: InterviewScheduleDTO) {
    try {
      const interview = this.interviewrepository.create({
        tenant_id: dto.tenant_id,
        interview_type: dto.interview_type,
        scheduled_at: dto.scheduled_at,
        interviewer_id: dto.interviewer_id,
        meeting_link: dto.meeting_link,
        status: dto.status,
        application: { id: dto.application_id },
      });

      await this.interviewrepository.save(interview);

      return {
        success: true,
        message: 'Interview scheduled successfully',
        data: interview,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Interview scheduling failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewGetAll() {
    try {
      const interviews = await this.interviewrepository.find({
        relations: ['application', 'feedbacks'],
      });

      return {
        success: true,
        data: interviews,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch interviews',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewgetby(id:string) {

    try {
      const findid = await this.interviewrepository.findOne({
        where:{id}
      })
      if(!findid){
        throw new NotFoundException('Id Is Found')
      }
      return{
        success:true,
        message:'The Interview Featched Successfully',
        data:findid,
      }
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch interviews',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
      
    }
  }

  async interviewUpdate(id: string, dto: InterviewScheduleDTO) {
    try {
      const interview = await this.interviewrepository.findOne({
        where: { id },
      });

      if (!interview) {
        throw new NotFoundException('Interview not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          interview[key] = dto[key];
        }
      });

      await this.interviewrepository.save(interview);

      return {
        success: true,
        message: 'Interview updated successfully',
        data: interview,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Interview update failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewDelete(id: string) {
    try {
      const interview = await this.interviewrepository.findOne({
        where: { id },
      });

      if (!interview) {
        throw new NotFoundException('Interview not found');
      }

      await this.interviewrepository.delete(id);

      return {
        success: true,
        message: 'Interview deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Interview deletion failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async offerCreate(dto: OfferManagementDTO) {
    try {
      const offer = this.offerrepository.create({
        tenant_id: dto.tenant_id,
        offered_salary: dto.offered_salary,
        offer_status: dto.offer_status || OfferStatus.PENDING,
        offer_letter_url: dto.offer_letter_url,
        accepted_at: dto.accepted_at,
        rejected_at: dto.rejected_at,
        offermanagement: { id: dto.application_id },
      });

      await this.offerrepository.save(offer);

      return {
        success: true,
        message: 'Offer created successfully',
        data: offer,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Offer creation failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async offerGetAll() {
    try {
      const offers = await this.offerrepository.find({
        relations: ['offermanagement'],
      });

      return {
        success: true,
        data: offers,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch offers',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async offerGetById(id: string) {
    try {
      const offer = await this.offerrepository.findOne({
        where: { id },
        relations: ['offermanagement'],
      });

      if (!offer) {
        throw new NotFoundException('Offer not found');
      }

      return {
        success: true,
        data: offer,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch offer',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async offerUpdateById(id: string, dto: OfferManagementDTO) {
    try {
      const offer = await this.offerrepository.findOne({
        where: { id },
      });

      if (!offer) {
        throw new NotFoundException('Offer not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          offer[key] = dto[key];
        }
      });

      await this.offerrepository.save(offer);

      return {
        success: true,
        message: 'Offer updated successfully',
        data: offer,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Offer update failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async offerDelete(id: string) {
    try {
      const offer = await this.offerrepository.findOne({
        where: { id },
      });

      if (!offer) {
        throw new NotFoundException('Offer not found');
      }

      await this.offerrepository.remove(offer);

      return {
        success: true,
        message: 'Offer deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Offer deletion failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewFeedbackCreate(dto: InterviewFeedbackDTO) {
    try {
      const feedback = this.interviewfeedbackrepository.create({
        tenant_id: dto.tenant_id,
        rating: dto.rating,
        comments: dto.comments,
        recommendation: dto.recommendation,
        submitted_at: dto.submitted_at,
        interview: { id: dto.interview_id },
      });

      await this.interviewfeedbackrepository.save(feedback);

      return {
        success: true,
        message: 'Interview feedback created successfully',
        data: feedback,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Interview feedback creation failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewFeedbackGetAll() {
    try {
      const feedbacks = await this.interviewfeedbackrepository.find({
        relations: ['interview'],
      });

      return {
        success: true,
        data: feedbacks,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch feedback',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewFeedbackGetById(id: string) {
    try {
      const feedback = await this.interviewfeedbackrepository.findOne({
        where: { id },
        relations: ['interview'],
      });

      if (!feedback) {
        throw new NotFoundException('Feedback not found');
      }

      return {
        success: true,
        data: feedback,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Failed to fetch feedback',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewFeedbackUpdateById(id: string, dto: InterviewFeedbackDTO) {
    try {
      const feedback = await this.interviewfeedbackrepository.findOne({
        where: { id },
      });

      if (!feedback) {
        throw new NotFoundException('Feedback not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          feedback[key] = dto[key];
        }
      });

      await this.interviewfeedbackrepository.save(feedback);

      return {
        success: true,
        message: 'Feedback updated successfully',
        data: feedback,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Feedback update failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async interviewFeedbackDeleteById(id: string) {
    try {
      const feedback = await this.interviewfeedbackrepository.findOne({
        where: { id },
      });

      if (!feedback) {
        throw new NotFoundException('Feedback not found');
      }

      await this.interviewfeedbackrepository.delete(id);

      return {
        success: true,
        message: 'Feedback deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Feedback deletion failed',
          error: error?.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
