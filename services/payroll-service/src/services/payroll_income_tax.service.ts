import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PayrollIncomeTax, TaxRegime, TaxStatus } from "../Entities/payroll_income_tax.entity";
import { PayrollAuditService } from "./payroll_audit.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";

@Injectable()
export class PayrollIncomeTaxService {
    constructor(
        @InjectRepository(PayrollIncomeTax) private readonly taxRepo: Repository<PayrollIncomeTax>,
        private readonly auditService: PayrollAuditService,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getRepository(tenantId?: string): Promise<Repository<PayrollIncomeTax>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(PayrollIncomeTax);
        } catch {
            return this.taxRepo;
        }
    }

    async getTaxDeclarations(tenantId: string, query: {
        page?: number;
        limit?: number;
        search?: string;
        taxYear?: string;
        regime?: string;
        status?: string;
        department?: string;
    }) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 10;
        const skip = (page - 1) * limit;

        const repo = await this.getRepository(tenantId);
        const qb = repo.createQueryBuilder('t');

        if (tenantId && !tenantId.startsWith('tenant_') && tenantId !== 'hrms_pg_db') {
            qb.where('t.tenant_id = :tenantId', { tenantId });
        }

        if (query.search && query.search.trim() !== '') {
            const term = `%${query.search.trim()}%`;
            qb.andWhere('(t.employee_name ILIKE :term OR t.employee_code ILIKE :term OR t.department ILIKE :term)', { term });
        }

        if (query.taxYear && query.taxYear !== 'all') {
            qb.andWhere('t.tax_year = :year', { year: query.taxYear });
        }

        if (query.regime && query.regime !== 'all') {
            qb.andWhere('t.regime = :regime', { regime: query.regime });
        }

        if (query.status && query.status !== 'all') {
            qb.andWhere('t.status = :status', { status: query.status });
        }

        if (query.department && query.department !== 'all') {
            qb.andWhere('t.department = :dept', { dept: query.department });
        }

        qb.orderBy('t.created_at', 'DESC');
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

    async getTaxDeclarationById(tenantId: string, id: string) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { id }
        });
        if (!item) throw new NotFoundException('Tax record not found');

        return {
            success: true,
            data: item
        };
    }

    async calculateTax(gross: number, regime: TaxRegime, s80c = 0, s80d = 0, other = 0) {
        const standardDeduction = 50000;
        let totalDeductions = standardDeduction;

        if (regime === TaxRegime.OLD) {
            totalDeductions += Math.min(s80c, 150000) + Math.min(s80d, 50000) + other;
        }

        const taxableIncome = Math.max(0, gross - totalDeductions);
        let tax = 0;

        if (regime === TaxRegime.NEW) {
            if (taxableIncome > 1500000) tax += (taxableIncome - 1500000) * 0.30 + 150000;
            else if (taxableIncome > 1200000) tax += (taxableIncome - 1200000) * 0.20 + 90000;
            else if (taxableIncome > 900000) tax += (taxableIncome - 900000) * 0.15 + 45000;
            else if (taxableIncome > 600000) tax += (taxableIncome - 600000) * 0.10 + 15000;
            else if (taxableIncome > 300000) tax += (taxableIncome - 300000) * 0.05;
        } else {
            if (taxableIncome > 1000000) tax += (taxableIncome - 1000000) * 0.30 + 112500;
            else if (taxableIncome > 500000) tax += (taxableIncome - 500000) * 0.20 + 12500;
            else if (taxableIncome > 250000) tax += (taxableIncome - 250000) * 0.05;
        }

        const monthlyTds = tax / 12;

        return {
            grossIncome: gross,
            standardDeduction,
            totalDeductions,
            taxableIncome,
            totalTax: Math.round(tax),
            monthlyTds: Math.round(monthlyTds)
        };
    }

    async submitTaxDeclaration(tenantId: string, dto: any, userContext?: any) {
        try {
            const gross = Number(dto.gross_income || 600000);
            const regime = dto.regime || TaxRegime.NEW;
            const s80c = Number(dto.section_80c || 0);
            const s80d = Number(dto.section_80d || 0);
            const other = Number(dto.other_exemptions || 0);

            const calc = await this.calculateTax(gross, regime, s80c, s80d, other);

            const repo = await this.getRepository(tenantId);
            const record = repo.create({
                tenant_id: tenantId,
                employee_id: dto.employee_id || '00000000-0000-0000-0000-000000000000',
                employee_name: dto.employee_name || 'Employee',
                employee_code: dto.employee_code || 'PEP00',
                department: dto.department || 'Engineering',
                tax_year: dto.tax_year || '2026-2027',
                regime,
                gross_income: String(gross),
                standard_deduction: String(calc.standardDeduction),
                section_80c: String(s80c),
                section_80d: String(s80d),
                other_exemptions: String(other),
                taxable_income: String(calc.taxableIncome),
                total_tax: String(calc.totalTax),
                tax_paid_to_date: String(dto.tax_paid_to_date || 0),
                monthly_tds: String(calc.monthlyTds),
                status: dto.status || TaxStatus.SUBMITTED,
                document_urls: dto.document_urls || []
            });

            const saved = await repo.save(record);

            await this.auditService.log({
                tenantId,
                userId: userContext?.sub,
                action: 'TAX_DECLARATION_SUBMITTED',
                entity: 'IncomeTax',
                entityId: saved.id,
                newValue: saved,
                details: `Submitted tax declaration for ${saved.employee_name} (${saved.tax_year})`
            });

            return {
                success: true,
                message: 'Tax declaration submitted successfully',
                data: saved
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to submit tax declaration' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async updateTaxDeclaration(tenantId: string, id: string, dto: any, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { id }
        });
        if (!item) throw new NotFoundException('Tax declaration not found');

        const prevValue = { ...item };
        Object.assign(item, dto);

        const gross = Number(item.gross_income || 0);
        const s80c = Number(item.section_80c || 0);
        const s80d = Number(item.section_80d || 0);
        const other = Number(item.other_exemptions || 0);
        const calc = await this.calculateTax(gross, item.regime, s80c, s80d, other);

        item.taxable_income = String(calc.taxableIncome);
        item.total_tax = String(calc.totalTax);
        item.monthly_tds = String(calc.monthlyTds);

        const updated = await repo.save(item);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'TAX_DECLARATION_UPDATED',
            entity: 'IncomeTax',
            entityId: id,
            previousValue: prevValue,
            newValue: updated,
            details: `Updated tax declaration ${id}`
        });

        return {
            success: true,
            message: 'Tax declaration updated successfully',
            data: updated
        };
    }

    async approveTaxDeclaration(tenantId: string, id: string, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { id }
        });
        if (!item) throw new NotFoundException('Tax declaration not found');

        item.status = TaxStatus.APPROVED;
        item.approved_by = userContext?.sub;
        item.approved_by_name = userContext?.username || 'Tax Officer';
        item.approved_at = new Date();

        const updated = await repo.save(item);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'TAX_DECLARATION_APPROVED',
            entity: 'IncomeTax',
            entityId: id,
            details: `Approved tax declaration for ${item.employee_name}`
        });

        return {
            success: true,
            message: 'Tax declaration approved',
            data: updated
        };
    }

    async rejectTaxDeclaration(tenantId: string, id: string, dto: { reason: string }, userContext?: any) {
        const repo = await this.getRepository(tenantId);
        const item = await repo.findOne({
            where: { id }
        });
        if (!item) throw new NotFoundException('Tax declaration not found');

        item.status = TaxStatus.REJECTED;
        item.rejection_reason = dto.reason;
        item.approved_by = userContext?.sub;
        item.approved_at = new Date();

        const updated = await repo.save(item);

        await this.auditService.log({
            tenantId,
            userId: userContext?.sub,
            action: 'TAX_DECLARATION_REJECTED',
            entity: 'IncomeTax',
            entityId: id,
            details: `Rejected tax declaration for ${item.employee_name}. Reason: ${dto.reason}`
        });

        return {
            success: true,
            message: 'Tax declaration rejected',
            data: updated
        };
    }
}
