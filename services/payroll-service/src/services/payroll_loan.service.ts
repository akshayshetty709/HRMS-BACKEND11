import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PayrollLoans, LoanStatus, LoanType } from "../Entities/payroll_loans.entity";
import { PayrollLoanRepayments } from "../Entities/payroll_loan_repayments.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollLoanService {
    constructor(
        @InjectRepository(PayrollLoans) private readonly loansRepo: Repository<PayrollLoans>,
        @InjectRepository(PayrollLoanRepayments) private readonly repaymentsRepo: Repository<PayrollLoanRepayments>,
        private readonly auditService: PayrollAuditService,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getLoansRepo(tenantId?: string): Promise<Repository<PayrollLoans>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollLoans);
        } catch {
            return this.loansRepo;
        }
    }

    private async getRepaymentsRepo(tenantId?: string): Promise<Repository<PayrollLoanRepayments>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollLoanRepayments);
        } catch {
            return this.repaymentsRepo;
        }
    }

    async getLoans(tenantId: string, query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        loanType?: string;
        department?: string;
    }) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 10;
        const skip = (page - 1) * limit;

        const repo = await this.getLoansRepo(tenantId);
        const qb = repo.createQueryBuilder('l');

        if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
            qb.where('l.tenant_id = :tenantId', { tenantId });
        }

        if (query.search && query.search.trim() !== '') {
            const term = `%${query.search.trim()}%`;
            qb.andWhere('(l.employee_name ILIKE :term OR l.employee_code ILIKE :term OR l.department ILIKE :term OR l.reason ILIKE :term)', { term });
        }

        if (query.status && query.status !== 'all' && query.status !== 'All') {
            qb.andWhere('l.status = :status', { status: query.status });
        }

        if (query.loanType && query.loanType !== 'all') {
            qb.andWhere('l.loan_type = :loanType', { loanType: query.loanType });
        }

        if (query.department && query.department !== 'all') {
            qb.andWhere('l.department = :dept', { dept: query.department });
        }

        qb.orderBy('l.created_at', 'DESC');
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

    async getLoanById(tenantId: string, id: string) {
        const loansRepo = await this.getLoansRepo(tenantId);
        const repaymentsRepo = await this.getRepaymentsRepo(tenantId);

        const loan = await loansRepo.findOne({
            where: { id }
        });
        if (!loan) {
            throw new NotFoundException('Loan or Salary Advance request not found');
        }

        const repayments = await repaymentsRepo.find({
            where: { loan_id: id },
            order: { year: 'ASC', month: 'ASC' }
        });

        return {
            success: true,
            data: {
                ...loan,
                repayments
            }
        };
    }

    async createLoan(tenantId: string, dto: any, userContext?: any) {
        try {
            const principal = Number(dto.amount || 0);
            const months = Number(dto.repayment_months || 12);
            const interest = Number(dto.interest_rate || 0);
            const totalPayable = principal + (principal * (interest / 100));
            const monthlyDeduction = months > 0 ? (totalPayable / months) : totalPayable;

            const loansRepo = await this.getLoansRepo(tenantId);
            const loan = loansRepo.create({
                tenant_id: tenantId,
                employee_id: dto.employee_id || '00000000-0000-0000-0000-000000000000',
                employee_name: dto.employee_name || 'Employee',
                employee_code: dto.employee_code || 'PEP00',
                department: dto.department || 'Engineering',
                loan_type: dto.loan_type || LoanType.LOAN,
                amount: String(principal),
                interest_rate: String(interest),
                repayment_months: months,
                monthly_deduction: monthlyDeduction.toFixed(2),
                total_payable: totalPayable.toFixed(2),
                paid_amount: '0.00',
                remaining_balance: totalPayable.toFixed(2),
                start_date: dto.start_date || new Date().toISOString().slice(0, 10),
                end_date: dto.end_date,
                reason: dto.reason || 'Personal necessity',
                status: dto.status || LoanStatus.REQUESTED
            });

            const saved = await loansRepo.save(loan);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub,
                userName: userContext?.username || userContext?.email,
                action: 'LOAN_REQUEST_CREATED',
                entity: 'Loan',
                entityId: saved.id,
                newValue: saved,
                details: `Requested ${saved.loan_type} for ${saved.employee_name} amount: $${saved.amount}`
            });

            return {
                success: true,
                message: 'Loan / Advance request submitted successfully',
                data: saved
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to submit loan request' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async updateLoan(tenantId: string, id: string, dto: any, userContext?: any) {
        const loansRepo = await this.getLoansRepo(tenantId);
        const loan = await loansRepo.findOne({
            where: { id }
        });
        if (!loan) throw new NotFoundException('Loan not found');

        const prevValue = { ...loan };
        Object.assign(loan, dto);

        if (dto.amount || dto.repayment_months || dto.interest_rate) {
            const principal = Number(loan.amount || 0);
            const months = Number(loan.repayment_months || 12);
            const interest = Number(loan.interest_rate || 0);
            const totalPayable = principal + (principal * (interest / 100));
            loan.total_payable = totalPayable.toFixed(2);
            loan.monthly_deduction = (totalPayable / months).toFixed(2);
            loan.remaining_balance = (totalPayable - Number(loan.paid_amount || 0)).toFixed(2);
        }

        const updated = await loansRepo.save(loan);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'LOAN_UPDATED',
            entity: 'Loan',
            entityId: id,
            previousValue: prevValue,
            newValue: updated,
            details: `Updated loan ${id} for ${updated.employee_name}`
        });

        return {
            success: true,
            message: 'Loan details updated successfully',
            data: updated
        };
    }

    async approveLoan(tenantId: string, id: string, dto: { comment?: string }, userContext?: any) {
        const loansRepo = await this.getLoansRepo(tenantId);
        const loan = await loansRepo.findOne({
            where: { id }
        });
        if (!loan) throw new NotFoundException('Loan not found');

        loan.status = LoanStatus.APPROVED;
        loan.approved_by = userContext?.sub;
        loan.approved_by_name = userContext?.username || userContext?.name || 'Authorized Manager';
        loan.approved_at = new Date();
        loan.approval_comments = dto.comment || 'Approved per HR payroll policy';

        const updated = await loansRepo.save(loan);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            userName: userContext?.username,
            action: 'LOAN_APPROVED',
            entity: 'Loan',
            entityId: id,
            details: `Approved loan for ${loan.employee_name} amount: $${loan.amount}`
        });

        return {
            success: true,
            message: 'Loan application approved successfully',
            data: updated
        };
    }

    async rejectLoan(tenantId: string, id: string, dto: { reason: string }, userContext?: any) {
        const loansRepo = await this.getLoansRepo(tenantId);
        const loan = await loansRepo.findOne({
            where: { id }
        });
        if (!loan) throw new NotFoundException('Loan not found');

        loan.status = LoanStatus.REJECTED;
        loan.rejection_reason = dto.reason;
        loan.approved_by = userContext?.sub;
        loan.approved_at = new Date();

        const updated = await loansRepo.save(loan);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'LOAN_REJECTED',
            entity: 'Loan',
            entityId: id,
            details: `Rejected loan for ${loan.employee_name}. Reason: ${dto.reason}`
        });

        return {
            success: true,
            message: 'Loan application rejected',
            data: updated
        };
    }

    async deleteLoan(tenantId: string, id: string, userContext?: any) {
        const loansRepo = await this.getLoansRepo(tenantId);
        const loan = await loansRepo.findOne({
            where: { id }
        });
        if (!loan) throw new NotFoundException('Loan not found');

        if (loan.status === LoanStatus.ACTIVE && Number(loan.paid_amount || 0) > 0) {
            throw new HttpException(
                { success: false, message: 'Cannot delete an active loan with existing repayment records.' },
                HttpStatus.BAD_REQUEST
            );
        }

        await loansRepo.remove(loan);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'LOAN_DELETED',
            entity: 'Loan',
            entityId: id,
            details: `Deleted loan application ${id}`
        });

        return {
            success: true,
            message: 'Loan application deleted successfully'
        };
    }
}
