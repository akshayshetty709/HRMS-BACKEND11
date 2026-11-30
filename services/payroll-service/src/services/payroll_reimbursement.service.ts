import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, In } from "typeorm";
import { PayrollReimbursements, ReimbursementStatus, ReimbursementType } from "../Entities/payroll_reimbursements.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollReimbursementService {
    constructor(
        @InjectRepository(PayrollReimbursements) private readonly reimbRepo: Repository<PayrollReimbursements>,
        private readonly auditService: PayrollAuditService,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getRepository(tenantId?: string): Promise<Repository<PayrollReimbursements>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollReimbursements);
        } catch {
            return this.reimbRepo;
        }
    }

    async getReimbursements(tenantId: string, query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        requestType?: string;
        category?: string;
        department?: string;
    }) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 10;
        const skip = (page - 1) * limit;

        const repo = await this.getRepository(tenantId);
        const qb = repo.createQueryBuilder('r');

        if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
            qb.where('r.tenant_id = :tenantId', { tenantId });
        }

        if (query.search && query.search.trim() !== '') {
            const term = `%${query.search.trim()}%`;
            qb.andWhere('(r.employee_name ILIKE :term OR r.employee_code ILIKE :term OR r.category ILIKE :term OR r.description ILIKE :term)', { term });
        }

        if (query.status && query.status !== 'all' && query.status !== 'All') {
            qb.andWhere('r.status = :status', { status: query.status });
        }

        if (query.requestType && query.requestType !== 'all') {
            qb.andWhere('r.request_type = :reqType', { reqType: query.requestType });
        }

        if (query.category && query.category !== 'all') {
            qb.andWhere('r.category = :cat', { cat: query.category });
        }

        if (query.department && query.department !== 'all') {
            qb.andWhere('r.department = :dept', { dept: query.department });
        }

        qb.orderBy('r.created_at', 'DESC');
        qb.skip(skip).take(limit);

        const [data, total] = await qb.getManyAndCount();
        const totalPages = Math.ceil(total / limit) || 1;

        return {
            success: true,
            data,
            total,
            page,
            limit,
            totalPages
        };
    }

    async getReimbursementById(tenantId: string, id: string) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { id }
        });
        if (!item) throw new NotFoundException('Reimbursement or encashment claim not found');

        return {
            success: true,
            data: item
        };
    }

    async createReimbursement(tenantId: string, dto: any, userContext?: any) {
        try {
            const repo = await this.getRepository(tenantId);
            const claim = repo.create({
                tenant_id: tenantId,
                employee_id: dto.employee_id || '00000000-0000-0000-0000-000000000000',
                employee_name: dto.employee_name || 'Employee',
                employee_code: dto.employee_code || 'PEP00',
                department: dto.department || 'Operations',
                request_type: dto.request_type || ReimbursementType.REIMBURSEMENT,
                category: dto.category || 'Travel & Transport',
                amount: String(dto.amount || 0),
                expense_date: dto.expense_date || new Date().toISOString().slice(0, 10),
                submission_date: dto.submission_date || new Date().toISOString().slice(0, 10),
                description: dto.description || '',
                receipt_url: dto.receipt_url || null,
                status: dto.status || ReimbursementStatus.REQUESTED
            });

            const saved = await repo.save(claim);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub,
                action: 'REIMBURSEMENT_CLAIMED',
                entity: 'Reimbursement',
                entityId: saved.id,
                newValue: saved,
                details: `Submitted ${saved.request_type} of $${saved.amount} for ${saved.employee_name}`
            });

            return {
                success: true,
                message: 'Claim submitted successfully',
                data: saved
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to submit claim' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async updateReimbursement(tenantId: string, id: string, dto: any, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claim = await repo.findOne({
            where: { id }
        });
        if (!claim) throw new NotFoundException('Claim not found');

        const prevValue = { ...claim };
        Object.assign(claim, dto);
        const updated = await repo.save(claim);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'REIMBURSEMENT_UPDATED',
            entity: 'Reimbursement',
            entityId: id,
            previousValue: prevValue,
            newValue: updated,
            details: `Updated reimbursement claim ${id}`
        });

        return {
            success: true,
            message: 'Claim updated successfully',
            data: updated
        };
    }

    async approveReimbursement(tenantId: string, id: string, dto: { comment?: string }, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claim = await repo.findOne({
            where: { id }
        });
        if (!claim) throw new NotFoundException('Claim not found');

        claim.status = ReimbursementStatus.APPROVED;
        claim.approved_by = userContext?.sub;
        claim.approved_by_name = userContext?.username || 'Finance Lead';
        claim.approved_at = new Date();
        claim.comments = dto.comment || 'Verified and approved';

        const updated = await repo.save(claim);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'REIMBURSEMENT_APPROVED',
            entity: 'Reimbursement',
            entityId: id,
            details: `Approved reimbursement claim of $${claim.amount} for ${claim.employee_name}`
        });

        return {
            success: true,
            message: 'Claim approved successfully',
            data: updated
        };
    }

    async rejectReimbursement(tenantId: string, id: string, dto: { reason: string }, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claim = await repo.findOne({
            where: { id }
        });
        if (!claim) throw new NotFoundException('Claim not found');

        claim.status = ReimbursementStatus.REJECTED;
        claim.rejection_reason = dto.reason;
        claim.approved_by = userContext?.sub;
        claim.approved_at = new Date();

        const updated = await repo.save(claim);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'REIMBURSEMENT_REJECTED',
            entity: 'Reimbursement',
            entityId: id,
            details: `Rejected reimbursement claim for ${claim.employee_name}. Reason: ${dto.reason}`
        });

        return {
            success: true,
            message: 'Claim rejected',
            data: updated
        };
    }

    async markPaidReimbursement(tenantId: string, id: string, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claim = await repo.findOne({
            where: { id }
        });
        if (!claim) throw new NotFoundException('Claim not found');

        claim.status = ReimbursementStatus.PAID;
        claim.paid_at = new Date();

        const updated = await repo.save(claim);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'REIMBURSEMENT_PAID',
            entity: 'Reimbursement',
            entityId: id,
            details: `Marked reimbursement claim as paid for ${claim.employee_name}`
        });

        return {
            success: true,
            message: 'Claim marked as paid successfully',
            data: updated
        };
    }

    async deleteReimbursement(tenantId: string, id: string, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claim = await repo.findOne({
            where: { id }
        });
        if (!claim) throw new NotFoundException('Claim not found');

        if (claim.status === ReimbursementStatus.PAID) {
            throw new HttpException(
                { success: false, message: 'Disbursed/Paid claims cannot be deleted directly.' },
                HttpStatus.BAD_REQUEST
            );
        }

        await repo.remove(claim);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'REIMBURSEMENT_DELETED',
            entity: 'Reimbursement',
            entityId: id,
            details: `Deleted reimbursement claim ${id}`
        });

        return {
            success: true,
            message: 'Claim deleted successfully'
        };
    }

    async bulkApprove(tenantId: string, ids: string[], userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claims = await repo.find({
            where: { id: In(ids) }
        });

        for (const c of claims) {
            if (c.status !== ReimbursementStatus.PAID) {
                c.status = ReimbursementStatus.APPROVED;
                c.approved_by = userContext?.sub;
                c.approved_at = new Date();
                await repo.save(c);
            }
        }

        return {
            success: true,
            approvedCount: claims.length,
            message: `Successfully approved ${claims.length} claims`
        };
    }

    async bulkReject(tenantId: string, ids: string[], reason: string, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const claims = await repo.find({
            where: { id: In(ids) }
        });

        for (const c of claims) {
            if (c.status !== ReimbursementStatus.PAID) {
                c.status = ReimbursementStatus.REJECTED;
                c.rejection_reason = reason;
                c.approved_by = userContext?.sub;
                c.approved_at = new Date();
                await repo.save(c);
            }
        }

        return {
            success: true,
            rejectedCount: claims.length,
            message: `Successfully rejected ${claims.length} claims`
        };
    }
}
