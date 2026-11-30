import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AssetRecoveryDto } from 'src/dto/asset_recovery.dto';
import { DepartmanetCearanceDto } from 'src/dto/department_clearance.dto';
import { CreateExitApprovalWorkflowDto } from 'src/dto/exit_approval_Work_flow.dto';
import { ExitFeedbackAnalyticsDto } from 'src/dto/exit_feedback_analytics.dto';
import { FinalSettlementDto } from 'src/dto/final_settlement.dto';
import { NoticePeriodTrackingDto } from 'src/dto/notice_period_tracking.dto';
import { PagenationDto } from 'src/dto/pagenation.dto';
import { RelievingLetterDto } from 'src/dto/relieving_letter.dto';
import { ResignationRequestDto } from 'src/dto/resignation_request.dto';
import { AssetRecovery } from 'src/entity/asset_recovery.entity';
import { DepartmentClearance } from 'src/entity/department_clearance.entity';
import { ExitApprovalWorkflow } from 'src/entity/exit_approval_workflow.entity';
import { ExitFeedbackAnalytics } from 'src/entity/exit_feedback_analytics.entity';
import { FinalSettlement } from 'src/entity/final_settlement.entity';
import { NoticePeriodTracking } from 'src/entity/notice_period_tracking.entity';
import { RelievingLetter } from 'src/entity/relieving_letter.entity';
import { ResignationRequest } from 'src/entity/resignation_request.entity';
import { Repository } from 'typeorm';

import { EventBusService } from '../kafka/event-bus.service';
import { randomUUID } from 'crypto';

@Injectable()
export class EnterpriseExitManagementService {
  constructor(
    @InjectRepository(ResignationRequest)
    private resignationrequestRepository: Repository<ResignationRequest>,
    @InjectRepository(ExitApprovalWorkflow)
    private workflowRepository: Repository<ExitApprovalWorkflow>,
    @InjectRepository(AssetRecovery)
    private assetRepo: Repository<AssetRecovery>,
    @InjectRepository(DepartmentClearance)
    private departmentclearancerepository: Repository<DepartmentClearance>,
    @InjectRepository(NoticePeriodTracking)
    private noticeRepo: Repository<NoticePeriodTracking>,
    @InjectRepository(FinalSettlement)
    private finalsettlementrepo: Repository<FinalSettlement>,
    @InjectRepository(ExitFeedbackAnalytics)
    private analyticsRepo:Repository<ExitFeedbackAnalytics>,
    @InjectRepository(RelievingLetter)
    private relievingletterrepo:Repository<RelievingLetter>,
    private readonly eventBus: EventBusService,
  ) {}

  async cerateResignationRequest(dto: ResignationRequestDto) {
    try {
      const idreq = await this.resignationrequestRepository.find({
        where: { employee_id: dto.employee_id },
      });

      if (idreq.length > 0) {
        throw new HttpException(
          'Resignation request for this employee already exists',
          HttpStatus.BAD_REQUEST,
        );
      }
      const createre = this.resignationrequestRepository.create({
        tenant_id: dto.tenant_id,
        employee_id: dto.employee_id,
        last_working_day: dto.last_working_day,
        notice_period_days: dto.notice_period_days,
        status: dto.status,
        reason: dto.reason,
        resignation_date: dto.resignation_date,
      });

      const saved = await this.resignationrequestRepository.save(createre);

      // Publish domain event to Kafka
      try {
        await this.eventBus.publish(
          'hrms.exit.events',
          {
            eventId: randomUUID(),
            eventType: 'exit.request.created',
            eventVersion: 1,
            occurredAt: new Date().toISOString(),
            tenantId: dto.tenant_id || 'default',
            actor: {
              employeeId: dto.employee_id,
            },
            source: { service: 'exit-service' },
            aggregate: { type: 'resignation_request', id: String(saved.id) },
            payload: {
              id: saved.id,
              employeeId: saved.employee_id,
              lastWorkingDay: saved.last_working_day,
              noticePeriodDays: saved.notice_period_days,
              reason: saved.reason,
              status: saved.status
            }
          },
          saved.id
        );
      } catch (e: any) {}

      return {
        success: true,
        message: 'The Resignation Request is Created Successfully',
        data: saved,
      };
    } catch (error: any) {
      throw new HttpException(
        {
          success: false,
          message: 'The Resignation Request is Not Created',
          error: error?.message || 'The Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallResignationRequest(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);

      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;
      const Getresreq = await this.resignationrequestRepository.findAndCount({
        relations: ['workflows','relievingLetter'],
        skip,
        take: limit,
        order: {
          created_at: 'DESC',
        },
      });

      return {
        success: true,
        message: 'The Resignation Request is Featched Successfully',
        data: Getresreq,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Resignation Request is Not Featched ',
          error: error?.message || 'The Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getbyresreq(id: string) {
    try {
      const idverf = await this.resignationrequestRepository.findOne({
        where: { id },
        relations: ['workflows'],
      });
      if (!idverf) {
        throw new NotFoundException('Id is not Found');
      }
      return {
        success: true,
        message: 'The Resignation Request is Featched Successfully',
        data: idverf,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Resignation Request is Not Featched ',
          error: error?.message || 'The Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateresignationrequest(id: string, dto: ResignationRequestDto) {
    try {
      const idver = await this.resignationrequestRepository.find({
        where: { id },
      });
      if (!idver) {
        throw new NotFoundException('Id is not Found');
      }
      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          idver[key] = dto[key];
        }
      });
      await this.resignationrequestRepository.save(idver);

      return {
        success: true,
        message: 'The Resignation Request is updated Succesfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Resignation Request is not updated ',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteresreq(id: string) {
    try {
      const iddel = await this.resignationrequestRepository.find({
        where: { id },
      });
      if (!iddel) {
        throw new NotFoundException('The Id is not found');
      }
      // if(iddel.length > 0){
      //   throw new HttpException('The ID is already deleted',HttpStatus.ALREADY_REPORTED);
      // }
      await this.resignationrequestRepository.remove(iddel);

      return {
        success: true,
        message: 'The Resignation Request is Deleated  Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Resignation Request is Not Updated',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createWorkflow(dto: CreateExitApprovalWorkflowDto) {
    try {
      const existing = await this.workflowRepository.find({
        where: {
          resignation_id: dto.resignation_id,
          approval_level: dto.approval_level,
        },
      });

      if (existing.length > 0) {
        throw new HttpException(
          'Approval level already exists for this resignation',
          HttpStatus.BAD_REQUEST,
        );
      }

      const create = this.workflowRepository.create({
        tenant_id: dto.tenant_id,
        resignation_id: dto.resignation_id,
        approver_id: dto.approver_id,
        approval_level: dto.approval_level,
        status: dto.status,
        remarks: dto.remarks,
        approved_at: new Date(),
      });

      await this.workflowRepository.save(create);

      return {
        success: true,
        message: 'Workflow created successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Workflow not created',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAllWorkflows(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);
      const skip = (page - 1) * limit;

      const [data, count] = await this.workflowRepository.findAndCount({
        skip,
        take: limit,
        order: { approval_level: 'ASC' },
      });

      return {
        success: true,
        message: 'Workflows fetched successfully',
        data,
        total: count,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Workflows not fetched',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getWorkflowById(id: string) {
    try {
      const workflow = await this.workflowRepository.findOne({
        where: { id },
        relations: ['request'],
      });

      if (!workflow) {
        throw new NotFoundException('Workflow not found');
      }

      return {
        success: true,
        message: 'Workflow fetched successfully',
        data: workflow,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Workflow not fetched',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateWorkflow(id: string, dto: CreateExitApprovalWorkflowDto) {
    try {
      const workflow = await this.workflowRepository.findOne({
        where: { id },
      });

      if (!workflow) {
        throw new NotFoundException('Workflow not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          workflow[key] = dto[key];
        }
      });

      await this.workflowRepository.save(workflow);

      return {
        success: true,
        message: 'Workflow updated successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Workflow not updated',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteWorkflow(id: string) {
    try {
      const workflow = await this.workflowRepository.findOne({
        where: { id },
      });

      if (!workflow) {
        throw new NotFoundException('Workflow not found');
      }

      await this.workflowRepository.remove(workflow);

      return {
        success: true,
        message: 'Workflow deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Workflow not deleted',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createAssetrecory(dto: AssetRecoveryDto) {
    try {
      const create = this.assetRepo.create({
        tenant_id: dto.tenant_id,
        employee_id: dto.employee_id,
        asset_id: dto.asset_id,
        status: dto.status,
        remarks: dto.remarks,
      });

      await this.assetRepo.save(create);

      return {
        success: true,
        message: 'Asset recovery created successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Asset recovery not created',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAllAssets(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);
      const skip = (page - 1) * limit;

      const [data, total] = await this.assetRepo.findAndCount({
        skip,
        take: limit,
        order: { returned_date: 'DESC' },
      });

      return {
        success: true,
        message: 'Asset recovery fetched successfully',
        data,
        total,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Asset recovery not fetched',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAssetById(id: string) {
    try {
      const asset = await this.assetRepo.findOne({
        where: { id },
      });

      if (!asset) {
        throw new NotFoundException('Asset recovery not found');
      }

      return {
        success: true,
        message: 'Asset recovery fetched successfully',
        data: asset,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Asset recovery not fetched',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateAsset(id: string, dto: AssetRecoveryDto) {
    try {
      const asset = await this.assetRepo.findOne({
        where: { id },
      });

      if (!asset) {
        throw new NotFoundException('Asset recovery not found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          asset[key] = dto[key];
        }
      });

      await this.assetRepo.save(asset);

      return {
        success: true,
        message: 'Asset recovery updated successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Asset recovery not updated',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteAsset(id: string) {
    try {
      const asset = await this.assetRepo.findOne({
        where: { id },
      });

      if (!asset) {
        throw new NotFoundException('Asset recovery not found');
      }

      await this.assetRepo.remove(asset);

      return {
        success: true,
        message: 'Asset recovery deleted successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Asset recovery not deleted',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createDepartmentclearance(dto: DepartmanetCearanceDto) {
    try {
      const findreid = await this.departmentclearancerepository.find({
        where: { resignation_id: dto.resignation_id },
      });
      if (findreid.length > 0) {
        throw new HttpException(
          'Already DepartmentClearance is Creted',
          HttpStatus.BAD_REQUEST,
        );
      }
      const create = this.departmentclearancerepository.create({
        tenant_id: dto.tenant_id,
        clearance_status: dto.clearance_status,
        resignation_id: dto.resignation_id,
        approved_by: dto.approved_by,
        department_id: dto.department_id,
        approved_at: dto.approved_at,
      });

      await this.departmentclearancerepository.save(create);

      return {
        success: true,
        message: 'The Department Clearance is Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Department Clearance Is Not Created',
          error: error?.message || 'Internal Server Error,',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallDepartmentclearence(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [getall,total] = await this.departmentclearancerepository.findAndCount({
        relations: ['resrequest'],
        skip,
        take: limit,
        order: {
          approved_at: 'DESC',
        },
        
      });
      return {
        success: true,
        message: 'The Department Clerance is Featched Successfully',
        data: getall,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Department Clearance Is Not Featched',
          error: error?.message || 'Internal Server Error,',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getbydepartmentClearance(id: string) {
    try {
      const getby = await this.departmentclearancerepository.find({
        where: { id },
      });

      if (!getby) {
        throw new NotFoundException('Id Not Found');
      }
      return {
        success: true,
        message: 'The Department Clearance iS Featched Successfully',
        data: getby,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Department Clearance Is Not Featched',
          error: error?.message || 'Internal Server Error,',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updatedepartmentclearance(id: string, dto: DepartmanetCearanceDto) {
    try {
      const getid = await this.departmentclearancerepository.find({
        where: { id },
      });

      if (!getid) {
        throw new NotFoundException('Id is Not Found');
      }
      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          getid[key] = dto[key];
        }
      });

      await this.departmentclearancerepository.save(getid);

      return {
        success: true,
        message: 'The Department Clearance iS Updated Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Department Clearance Is Not Updated',
          error: error?.message || 'Internal Server Error,',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteDepartmentclearance(id: string) {
    try {
      const getid = await this.departmentclearancerepository.find({
        where: { id },
      });

      if (!getid) {
        throw new NotFoundException('Id is Not Found');
      }
      await this.departmentclearancerepository.remove(getid);
      return {
        success: true,
        message: 'The Department Clearance iS Deleted Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Department Clearance Is Not Deleted',
          error: error?.message || 'Internal Server Error,',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createNoticePeriod(dto: NoticePeriodTrackingDto) {
    try {
      const existing = await this.noticeRepo.find({
        where: {
          employee_id: dto.employee_id,
        },
      });

      if (existing.length > 0) {
        throw new HttpException(
          'Notice Period already created for this employee',
          HttpStatus.BAD_REQUEST,
        );
      }

      // const start = new Date(dto.start_date);
      // const end = new Date(dto.end_date);
      // const diff =
      //   Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) ||
      //   0;

      const create = this.noticeRepo.create({
        tenant_id: dto.tenant_id,
        employee_id: dto.employee_id,
        start_date: dto.start_date,
        end_date: dto.end_date,
      });

      await this.noticeRepo.save(create);

      return {
        success: true,
        message: 'Notice Period Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Notice Period Not Created',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAllNoticePeriods(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [data, count] = await this.noticeRepo.findAndCount({
        skip,
        take: limit,
        order: {
          start_date: 'DESC',
        },
      });

      return {
        success: true,
        message: 'Notice Periods Fetched Successfully',
        data,
        total: count,
        page,
        limit,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Notice Periods Not Fetched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getNoticePeriodById(id: string) {
    try {
      const data = await this.noticeRepo.findOne({
        where: { id },
      });

      if (!data) {
        throw new NotFoundException('Id Not Found');
      }

      return {
        success: true,
        message: 'Notice Period Fetched Successfully',
        data,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Notice Period Not Fetched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateNoticePeriod(id: string, dto: NoticePeriodTrackingDto) {
    try {
      const record = await this.noticeRepo.findOne({
        where: { id },
      });

      if (!record) {
        throw new NotFoundException('Id Not Found');
      }

      // // optional: recalculate remaining_days if dates updated
      // if (dto.start_date && dto.end_date) {
      //   const start = new Date(dto.start_date);
      //   const end = new Date(dto.end_date);

      //   dto['remaining_days'] = Math.ceil(
      //     (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
      //   );
      // }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          record[key] = dto[key];
        }
      });

      await this.noticeRepo.save(record);

      return {
        success: true,
        message: 'Notice Period Updated Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Notice Period Not Updated',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteNoticePeriod(id: string) {
    try {
      const record = await this.noticeRepo.findOne({
        where: { id },
      });

      if (!record) {
        throw new NotFoundException('Id Not Found');
      }

      await this.noticeRepo.remove(record);

      return {
        success: true,
        message: 'Notice Period Deleted Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Notice Period Not Deleted',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createfinalsettalment(dto: FinalSettlementDto) {
    try {
      const findid = await this.finalsettlementrepo.find({
        where: { employee_id: dto.employee_id },
      });
      if (findid.length > 0) {
        throw new HttpException(
          'The Employee is alreday created',
          HttpStatus.BAD_REQUEST,
        );
      }
      const create = this.finalsettlementrepo.create({
        tenant_id: dto.tenant_id,
        employee_id: dto.employee_id,
        deductions: dto.deductions,
        gross_pay: dto.gross_pay,
        net_pay: dto.net_pay,
        processed_at: dto.processed_at,
        settlement_status: dto.settlement_status,
      });

      await this.finalsettlementrepo.save(create);

      return {
        success: true,
        message: 'The Final Settlement Is Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'the Final Settlement is not Created',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallfinalsettlement(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const getall = await this.finalsettlementrepo.findAndCount({
        skip,
        order: {
          processed_at: 'DESC',
        },
      });
      return {
        success: true,
        message: 'The Final Settlement Is Featched Successfully',
        data: getall,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'the Final Settlement is not Featched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getbyfinalsettlement(id: string) {
    try {
      const findid = await this.finalsettlementrepo.find({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The id is not found');
      }
      return {
        success: true,
        message: 'The Final Settlement Is Featched Successfully',
        data: findid,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'the Final Settlement is not Featched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updatefinalsettlement(id:string,dto:FinalSettlementDto){
    try {
      const findid = await this.finalsettlementrepo.find({
        where:{id}
      });
       if (!findid) {
        throw new NotFoundException('The id is not found');
      }
  Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          findid[key] = dto[key];
        }
      });

      await this.finalsettlementrepo.save(findid);

        return {
        success: true,
        message: 'Final settlement Updated Successfully',
      };

    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'the Final Settlement is not updated',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deletefinalsettlement(id:string){

    try {
        const findid = await this.finalsettlementrepo.find({
          where:{id}
        })
         if (!findid) {
        throw new NotFoundException('The id is not found');
      }

    await this.finalsettlementrepo.remove(findid);

       return {
        success: true,
        message: 'Final settlement Deleted Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'the Final Settlement is not deleted',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createAnalytics(dto: ExitFeedbackAnalyticsDto) {
    try {
 

      const create = this.analyticsRepo.create({
        tenant_id: dto.tenant_id,
        total_exits: dto.total_exits,
        voluntary_exits: dto.voluntary_exits,
        involuntary_exits: dto.involuntary_exits,
        average_notice_period: dto.average_notice_period,
      });

      await this.analyticsRepo.save(create);

      return {
        success: true,
        message: 'Exit Feedback Analytics Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Exit Feedback Analytics Not Created',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAllAnalytics(query: PagenationDto) {
    try {
      const page = Math.max(Number(query.page) || 1, 1);
      const limit = Math.max(Number(query.limit) || 10, 1);

      const skip = (page - 1) * limit;

      const [data, count] = await this.analyticsRepo.findAndCount({
        skip,
        take: limit,
        order: {
          total_exits: 'DESC',
        },
      });

      return {
        success: true,
        message: 'Exit Feedback Analytics Fetched Successfully',
        data,
        total: count,
        page,
        limit,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Exit Feedback Analytics Not Fetched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAnalyticsById(id: string) {
    try {
      const data = await this.analyticsRepo.findOne({
        where: { id },
      });

      if (!data) {
        throw new NotFoundException('Id Not Found');
      }

      return {
        success: true,
        message: 'Exit Feedback Analytics Fetched Successfully',
        data,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Exit Feedback Analytics Not Fetched',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateAnalytics(
    id: string,
    dto: ExitFeedbackAnalyticsDto,
  ) {
    try {
      const record = await this.analyticsRepo.findOne({
        where: { id },
      });

      if (!record) {
        throw new NotFoundException('Id Not Found');
      }

      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          record[key] = dto[key];
        }
      });

      await this.analyticsRepo.save(record);

      return {
        success: true,
        message: 'Exit Feedback Analytics Updated Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Exit Feedback Analytics Not Updated',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteAnalytics(id: string) {
    try {
      const record = await this.analyticsRepo.findOne({
        where: { id },
      });

      if (!record) {
        throw new NotFoundException('Id Not Found');
      }

      await this.analyticsRepo.remove(record);

      return {
        success: true,
        message: 'Exit Feedback Analytics Deleted Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'Exit Feedback Analytics Not Deleted',
          error: error?.message || 'Internal Server Error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createrelivingletter(dto: RelievingLetterDto) {
  try {
    // Use the correct column name for the relation
    const reqid = await this.relievingletterrepo.find({
      where: { resignationRequest: { id: dto.resignation_request_id },
        employee_id:dto.employee_id
    },
    });

    if (reqid.length > 0) {
      throw new HttpException(
        'Relieving letter already created for this resignation',
        HttpStatus.BAD_REQUEST,
      );
    }

    const create = this.relievingletterrepo.create({
      tenant_id: dto.tenant_id,
      resignationRequest: { id: dto.resignation_request_id }, 
      issued_date: dto.issued_date,
      // relieving_date: dto.relieving_date,
      document_url:dto.document_url,
      employee_id:dto.employee_id,

    });

    await this.relievingletterrepo.save(create);

    return {
      success: true,
      message: 'Relieving letter created successfully',
    };
  } catch (error) {
    throw new HttpException(
      {
        success: false,
        message: 'Relieving letter not created',
        error: error?.message || 'Internal server error',
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
}
