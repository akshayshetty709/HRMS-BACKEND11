import { Injectable, ConflictException } from "@nestjs/common";
import { RedisService } from "src/redis/redis.service";

@Injectable()
export class IdempotencyService {
    constructor(private readonly redisService: RedisService) {}

    private getKey(tenantId: string | undefined, employeeId: string, idempotencyKey: string): string {
        return `attendance:idempotency:${tenantId || 'default'}:${employeeId}:${idempotencyKey}`;
    }

    /**
     * Check if a request has already been processed or is currently in flight
     */
    async check(tenantId: string | undefined, employeeId: string, idempotencyKey?: string): Promise<any | null> {
        if (!idempotencyKey) return null;
        const key = this.getKey(tenantId, employeeId, idempotencyKey);
        try {
            const cached = await this.redisService.get(key);
            if (cached) {
                if (cached.__in_flight) {
                    throw new ConflictException('A concurrent request with the same idempotency key is already being processed.');
                }
                return cached;
            }
            // Mark in flight for 60 seconds
            await this.redisService.set(key, { __in_flight: true }, 60);
        } catch (e) {
            if (e instanceof ConflictException) throw e;
        }
        return null;
    }

    /**
     * Save the result of a processed request
     */
    async saveResult(tenantId: string | undefined, employeeId: string, idempotencyKey: string | undefined, result: any): Promise<void> {
        if (!idempotencyKey) return;
        const key = this.getKey(tenantId, employeeId, idempotencyKey);
        try {
            await this.redisService.set(key, result, 300); // 5 minutes cache
        } catch (e) {}
    }

    /**
     * Release lock if transaction fails
     */
    async release(tenantId: string | undefined, employeeId: string, idempotencyKey?: string): Promise<void> {
        if (!idempotencyKey) return;
        const key = this.getKey(tenantId, employeeId, idempotencyKey);
        try {
            await this.redisService.del(key);
        } catch (e) {}
    }
}
