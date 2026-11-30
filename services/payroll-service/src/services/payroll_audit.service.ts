import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PayrollAuditLogs } from "../Entities/payroll_audit_logs.entity";

@Injectable()
export class PayrollAuditService {
    constructor(
        @InjectRepository(PayrollAuditLogs)
        private readonly auditRepo: Repository<PayrollAuditLogs>
    ) {}

    async log(data: {
        tenantId: string;
        userId?: string;
        userName?: string;
        action: string;
        entity: string;
        entityId?: string;
        previousValue?: any;
        newValue?: any;
        details?: string;
        ipAddress?: string;
    }) {
        try {
            const entry = this.auditRepo.create({
                tenant_id: data.tenantId,
                user_id: data.userId,
                user_name: data.userName || 'System Admin',
                action: data.action,
                entity: data.entity,
                entity_id: data.entityId,
                previous_value: data.previousValue,
                new_value: data.newValue,
                details: data.details,
                ip_address: data.ipAddress,
            });
            return await this.auditRepo.save(entry);
        } catch (err) {
            console.error('Failed to write payroll audit log:', err);
        }
    }

    async getLogs(tenantId: string, limit = 50) {
        return this.auditRepo.find({
            where: { tenant_id: tenantId },
            order: { created_at: 'DESC' },
            take: limit
        });
    }
}
