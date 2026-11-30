import {
  Injectable,
  NotFoundException,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { CreateReferralDto, UpdateReferralStatusDto } from "../dto/referral.dto";
import { EmployeeReferral } from "../entities/employee/employee-referral.entity";
import { ConnectionManagerService } from "../utils/db_connection_manager.service";

@Injectable()
export class ReferralService {
  constructor(private connectionManager: ConnectionManagerService) {}

  private getDbName(req: any): string {
    const dbName =
      req.dbName ||
      req.tenant?.database_name ||
      req.tenant?.data?.database_name ||
      req.headers?.["x-tenant-db"] ||
      (req.headers?.["x-tenant"] as string);

    if (!dbName) {
      throw new HttpException(
        "Tenant database context missing",
        HttpStatus.BAD_REQUEST
      );
    }
    return dbName;
  }

  async getAllReferrals(req: any, status?: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(EmployeeReferral);

    const where: any = {};
    if (status) {
      where.status = status;
    }

    const referrals = await repo.find({
      where,
      order: { created_at: "DESC" },
    });

    const stats = {
      total: referrals.length,
      pending: referrals.filter((r) => r.status === "Pending").length,
      interviewing: referrals.filter((r) => r.status === "Interviewing").length,
      hired: referrals.filter((r) => r.status === "Hired").length,
      rejected: referrals.filter((r) => r.status === "Rejected").length,
      totalBonusPaid: referrals
        .filter((r) => r.status === "Hired")
        .reduce((sum, r) => {
          const val = Number(r.bonus_amount?.replace(/[^0-9.-]+/g, "")) || 0;
          return sum + val;
        }, 0),
    };

    return {
      success: true,
      message: "Referrals retrieved successfully",
      data: referrals,
      stats,
    };
  }

  async createReferral(req: any, dto: CreateReferralDto) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(EmployeeReferral);

    const referrerId = dto.referrer_id || req.user?.sub || req.user?.userId;
    const referrerName =
      dto.referrer_name ||
      `${req.user?.firstName || ""} ${req.user?.lastName || ""}`.trim() ||
      req.user?.email ||
      "Employee";

    const referral = repo.create({
      referrer_id: referrerId,
      referrer_name: referrerName,
      candidate_name: dto.candidate_name,
      candidate_email: dto.candidate_email,
      candidate_phone: dto.candidate_phone,
      job_title: dto.job_title,
      department: dto.department,
      experience: dto.experience,
      resume_url: dto.resume_url,
      bonus_amount: dto.bonus_amount || "$1,000",
      notes: dto.notes,
      status: "Pending",
    });

    const saved = await repo.save(referral);

    return {
      success: true,
      message: "Referral submitted successfully",
      data: saved,
    };
  }

  async updateReferralStatus(
    req: any,
    id: string,
    dto: UpdateReferralStatusDto
  ) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(EmployeeReferral);

    const referral = await repo.findOne({ where: { id } });
    if (!referral) {
      throw new NotFoundException(`Referral with ID ${id} not found`);
    }

    referral.status = dto.status;
    if (dto.bonus_amount !== undefined) referral.bonus_amount = dto.bonus_amount;
    if (dto.notes !== undefined) referral.notes = dto.notes;

    const saved = await repo.save(referral);

    return {
      success: true,
      message: `Referral status updated to ${saved.status}`,
      data: saved,
    };
  }

  async deleteReferral(req: any, id: string) {
    const dbName = this.getDbName(req);
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(EmployeeReferral);

    const referral = await repo.findOne({ where: { id } });
    if (!referral) {
      throw new NotFoundException(`Referral with ID ${id} not found`);
    }

    await repo.delete({ id });

    return {
      success: true,
      message: "Referral deleted successfully",
    };
  }
}
