import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PayrollContracts, ContractStatus, ContractType } from "../Entities/payroll_contracts.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollContractService {
    constructor(
        @InjectRepository(PayrollContracts) private readonly contractsRepo: Repository<PayrollContracts>,
        private readonly auditService: PayrollAuditService,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getRepository(tenantId?: string): Promise<Repository<PayrollContracts>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollContracts);
        } catch {
            return this.contractsRepo;
        }
    }

    async getContracts(tenantId: string, query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        contractType?: string;
        expiryFilter?: string; // '7_days' | '15_days' | '30_days' | 'expired' | 'all'
        department?: string;
    }) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 10;
        const skip = (page - 1) * limit;

        const repo = await this.getRepository(tenantId);
        const qb = repo.createQueryBuilder('c');

        if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
            qb.where('c.tenant_id = :tenantId', { tenantId });
        }

        if (query.search && query.search.trim() !== '') {
            const term = `%${query.search.trim()}%`;
            qb.andWhere('(c.employee_name ILIKE :term OR c.employee_code ILIKE :term OR c.contract_title ILIKE :term OR c.department ILIKE :term)', { term });
        }

        if (query.status && query.status !== 'all' && query.status !== 'All') {
            qb.andWhere('c.status = :status', { status: query.status });
        }

        if (query.contractType && query.contractType !== 'all') {
            qb.andWhere('c.contract_type = :ctype', { ctype: query.contractType });
        }

        if (query.department && query.department !== 'all') {
            qb.andWhere('c.department = :dept', { dept: query.department });
        }

        const today = new Date().toISOString().slice(0, 10);

        if (query.expiryFilter === 'expired') {
            qb.andWhere('c.end_date < :today', { today });
        } else if (query.expiryFilter === '7_days') {
            const d = new Date();
            d.setDate(d.getDate() + 7);
            const future = d.toISOString().slice(0, 10);
            qb.andWhere('c.end_date >= :today AND c.end_date <= :future', { today, future });
        } else if (query.expiryFilter === '15_days') {
            const d = new Date();
            d.setDate(d.getDate() + 15);
            const future = d.toISOString().slice(0, 10);
            qb.andWhere('c.end_date >= :today AND c.end_date <= :future', { today, future });
        } else if (query.expiryFilter === '30_days') {
            const d = new Date();
            d.setDate(d.getDate() + 30);
            const future = d.toISOString().slice(0, 10);
            qb.andWhere('c.end_date >= :today AND c.end_date <= :future', { today, future });
        }

        qb.orderBy('c.end_date', 'ASC');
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

    async getContractById(tenantId: string, id: string) {
        const repo = await this.getRepository(tenantId);
        const contract = await repo.findOne({
            where: { id }
        });
        if (!contract) throw new NotFoundException('Payroll contract not found');

        return {
            success: true,
            data: contract
        };
    }

    async createContract(tenantId: string, dto: any, userContext?: any) {
        try {
            const repo = await this.getRepository(tenantId);
            const contract = repo.create({
                tenant_id: tenantId,
                employee_id: dto.employee_id || '00000000-0000-0000-0000-000000000000',
                employee_name: dto.employee_name || 'Employee',
                employee_code: dto.employee_code || 'PEP00',
                department: dto.department || 'Engineering',
                designation: dto.designation || 'Software Engineer',
                contract_title: dto.contract_title || 'Employment Contract',
                contract_type: dto.contract_type || ContractType.FULL_TIME,
                salary: String(dto.salary || 50000),
                start_date: dto.start_date || new Date().toISOString().slice(0, 10),
                end_date: dto.end_date || new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
                renewal_date: dto.renewal_date || null,
                status: dto.status || ContractStatus.ACTIVE,
                terms: dto.terms || 'Standard full-time employment terms.',
                compensation_details: dto.compensation_details || '',
                document_url: dto.document_url || null
            });

            const saved = await repo.save(contract);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub,
                action: 'CONTRACT_CREATED',
                entity: 'Contract',
                entityId: saved.id,
                newValue: saved,
                details: `Created contract for ${saved.employee_name} (${saved.contract_title})`
            });

            return {
                success: true,
                message: 'Payroll contract created successfully',
                data: saved
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to create contract' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async updateContract(tenantId: string, id: string, dto: any, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const contract = await repo.findOne({
            where: { id }
        });
        if (!contract) throw new NotFoundException('Contract not found');

        const prevValue = { ...contract };
        Object.assign(contract, dto);
        const updated = await repo.save(contract);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'CONTRACT_UPDATED',
            entity: 'Contract',
            entityId: id,
            previousValue: prevValue,
            newValue: updated,
            details: `Updated contract ${id}`
        });

        return {
            success: true,
            message: 'Contract updated successfully',
            data: updated
        };
    }

    async renewContract(tenantId: string, id: string, dto: { new_end_date: string; new_salary?: string; terms?: string }, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const contract = await repo.findOne({
            where: { id }
        });
        if (!contract) throw new NotFoundException('Contract not found');

        contract.end_date = dto.new_end_date;
        if (dto.new_salary) contract.salary = String(dto.new_salary);
        if (dto.terms) contract.terms = dto.terms;
        contract.renewal_date = new Date().toISOString().slice(0, 10);
        contract.status = ContractStatus.RENEWED;

        const updated = await repo.save(contract);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'CONTRACT_RENEWED',
            entity: 'Contract',
            entityId: id,
            details: `Renewed contract for ${contract.employee_name} until ${dto.new_end_date}`
        });

        return {
            success: true,
            message: 'Contract renewed successfully',
            data: updated
        };
    }

    async deleteContract(tenantId: string, id: string, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const contract = await repo.findOne({
            where: { id }
        });
        if (!contract) throw new NotFoundException('Contract not found');

        await repo.remove(contract);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'CONTRACT_DELETED',
            entity: 'Contract',
            entityId: id,
            details: `Deleted contract ${id}`
        });

        return {
            success: true,
            message: 'Contract deleted successfully'
        };
    }
}
