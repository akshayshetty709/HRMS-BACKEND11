import { HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { WebhookSubscription } from "../entities/webhook_subscription.entity";
import { WebhookDeliveryLog } from "../entities/webhook_delivery_log.entity";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import * as crypto from "crypto";
import axios from "axios";

@Injectable()
export class WebhookService {
    private readonly logger = new Logger(WebhookService.name);

    constructor(
        @InjectRepository(WebhookSubscription)
        private readonly subRepo: Repository<WebhookSubscription>,
        @InjectRepository(WebhookDeliveryLog)
        private readonly logRepo: Repository<WebhookDeliveryLog>,
        private readonly connectionManager: ConnectionManagerService,
    ) {}

    private async getSubRepo(tenantId?: string): Promise<Repository<WebhookSubscription>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(WebhookSubscription);
        } catch {
            return this.subRepo;
        }
    }

    private async getLogRepo(tenantId?: string): Promise<Repository<WebhookDeliveryLog>> {
        try {
            const connection = await this.connectionManager.getConnection(tenantId);
            return connection.getRepository(WebhookDeliveryLog);
        } catch {
            return this.logRepo;
        }
    }

    async createSubscription(tenantId: string, dto: {
        name: string;
        url: string;
        events: string[];
        secret?: string;
        custom_headers?: Record<string, string>;
    }, userContext?: any) {
        if (!dto.url || !dto.name) {
            throw new HttpException({ success: false, message: 'Webhook Name and URL are required.' }, HttpStatus.BAD_REQUEST);
        }

        const repo = await this.getSubRepo(tenantId);
        const secret = dto.secret || crypto.randomBytes(24).toString('hex');

        const item = repo.create({
            tenant_id: tenantId,
            name: dto.name,
            url: dto.url,
            events: dto.events || ['*'],
            secret: secret,
            custom_headers: dto.custom_headers || {},
            is_active: true,
            created_by: userContext?.sub || userContext?.userId || 'ADMIN',
        });

        const saved = await repo.save(item);
        return {
            success: true,
            message: 'Webhook subscription created successfully',
            data: saved
        };
    }

    async getSubscriptions(tenantId: string) {
        const repo = await this.getSubRepo(tenantId);
        const list = await repo.find({
            order: { created_at: 'DESC' }
        });

        const sanitized = list.map(item => ({
            ...item,
            secret: item.secret ? `whsec_${item.secret.slice(0, 4)}••••••••` : undefined,
            has_secret: Boolean(item.secret),
        }));

        return {
            success: true,
            data: sanitized,
            total: sanitized.length
        };
    }

    async getSubscriptionById(tenantId: string, id: string) {
        const repo = await this.getSubRepo(tenantId);
        const item = await repo.findOne({ where: { id } });
        if (!item) throw new NotFoundException('Webhook subscription not found');

        return {
            success: true,
            data: {
                ...item,
                secret: item.secret ? `whsec_${item.secret.slice(0, 4)}••••••••` : undefined,
                has_secret: Boolean(item.secret),
            }
        };
    }

    async updateSubscription(tenantId: string, id: string, dto: any) {
        const repo = await this.getSubRepo(tenantId);
        const item = await repo.findOne({ where: { id } });
        if (!item) throw new NotFoundException('Webhook subscription not found');

        Object.assign(item, dto);
        const saved = await repo.save(item);

        return {
            success: true,
            message: 'Webhook subscription updated',
            data: saved
        };
    }

    async deleteSubscription(tenantId: string, id: string) {
        const repo = await this.getSubRepo(tenantId);
        const item = await repo.findOne({ where: { id } });
        if (!item) throw new NotFoundException('Webhook subscription not found');

        await repo.remove(item);
        return {
            success: true,
            message: 'Webhook subscription deleted'
        };
    }

    async getDeliveryLogs(tenantId: string, subscriptionId?: string) {
        const repo = await this.getLogRepo(tenantId);
        const qb = repo.createQueryBuilder('l');

        if (subscriptionId) {
            qb.where('l.subscription_id = :subscriptionId', { subscriptionId });
        }

        qb.orderBy('l.created_at', 'DESC').take(50);
        const logs = await qb.getMany();

        return {
            success: true,
            data: logs,
            total: logs.length
        };
    }

    async testWebhook(tenantId: string, id: string) {
        const repo = await this.getSubRepo(tenantId);
        const item = await repo.findOne({ where: { id } });
        if (!item) throw new NotFoundException('Webhook subscription not found');

        const testPayload = {
            event: 'webhook.test',
            timestamp: new Date().toISOString(),
            tenantId,
            data: {
                message: 'This is a test notification ping from HRMS Enterprise Webhook Engine.',
                subscriptionId: item.id,
                subscriptionName: item.name
            }
        };

        const result = await this.dispatchSingleWebhook(tenantId, item, 'webhook.test', testPayload);
        return {
            success: result.success,
            message: result.success ? 'Test webhook delivered successfully' : `Delivery failed: ${result.error}`,
            delivery: result
        };
    }

    async dispatchEventWebhooks(tenantId: string, eventName: string, payload: any) {
        try {
            const repo = await this.getSubRepo(tenantId);
            const subs = await repo.find({ where: { is_active: true } });

            const matchingSubs = subs.filter(s => {
                if (!s.events || s.events.length === 0) return true;
                return s.events.includes('*') || s.events.includes(eventName) || s.events.some(e => eventName.startsWith(e.replace('.*', '')));
            });

            if (matchingSubs.length === 0) return;

            // Dispatch concurrently
            await Promise.allSettled(matchingSubs.map(s => this.dispatchSingleWebhook(tenantId, s, eventName, payload)));
        } catch (e: any) {
            this.logger.warn(`[WebhookService] dispatchEventWebhooks error: ${e.message}`);
        }
    }

    private async dispatchSingleWebhook(tenantId: string, sub: WebhookSubscription, event: string, payload: any) {
        const logRepo = await this.getLogRepo(tenantId);
        const payloadString = JSON.stringify(payload);

        // Compute HMAC signature
        let signature = '';
        if (sub.secret) {
            signature = crypto.createHmac('sha256', sub.secret).update(payloadString).digest('hex');
        }

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-HRMS-Event': event,
            'X-HRMS-Delivery-Id': crypto.randomUUID(),
            'X-HRMS-Timestamp': new Date().toISOString(),
            ...(sub.custom_headers || {})
        };

        if (signature) {
            headers['X-HRMS-Signature'] = `sha256=${signature}`;
        }

        let attempts = 0;
        let success = false;
        let responseStatus: number | null = null;
        let responseBody: string | null = null;
        let errorMessage: string | null = null;

        const maxRetries = Math.min(3, sub.retry_limit || 1);

        for (let i = 1; i <= maxRetries; i++) {
            attempts = i;
            try {
                const res = await axios.post(sub.url, payload, {
                    headers,
                    timeout: 5000
                });
                responseStatus = res.status;
                responseBody = typeof res.data === 'string' ? res.data.slice(0, 500) : JSON.stringify(res.data).slice(0, 500);
                success = res.status >= 200 && res.status < 300;
                if (success) break;
            } catch (err: any) {
                responseStatus = err.response?.status || null;
                responseBody = err.response?.data ? (typeof err.response.data === 'string' ? err.response.data.slice(0, 500) : JSON.stringify(err.response.data).slice(0, 500)) : null;
                errorMessage = err.message || 'Connection timeout or network error';
            }
        }

        const log = logRepo.create({
            tenant_id: tenantId,
            subscription_id: sub.id,
            event,
            payload,
            response_status: responseStatus || 0,
            response_body: responseBody || '',
            success,
            attempts,
            error_message: errorMessage || undefined,
            delivered_at: new Date()
        });

        await logRepo.save(log);

        return {
            success,
            attempts,
            status: responseStatus,
            error: errorMessage
        };
    }
}
