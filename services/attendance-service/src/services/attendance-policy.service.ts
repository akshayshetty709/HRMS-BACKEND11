import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AttendancePolicy } from "src/entities/attendance.policy.entity";
import { RedisService } from "src/redis/redis.service";

@Injectable()
export class AttendancePolicyService {
    constructor(private readonly redisService: RedisService) {}

    private getCacheKey(tenantId?: string): string {
        return `attendance-policy:${tenantId || 'default'}`;
    }

    /**
     * Get active tenant attendance policy with Redis caching
     */
    async getPolicy(connection: DataSource, tenantId?: string): Promise<AttendancePolicy> {
        const cacheKey = this.getCacheKey(tenantId);
        try {
            const cached = await this.redisService.get(cacheKey);
            if (cached) return cached;
        } catch (e) {}

        const fallbackPolicy: AttendancePolicy = {
            id: 'default',
            tenant_id: tenantId,
            clock_in_enabled: true,
            geofence_enabled: true,
            face_verification_enabled: false,
            clock_in_face_required: true,
            clock_out_face_required: false,
            break_in_face_required: false,
            break_out_face_required: false,
            liveness_enabled: false,
            gps_accuracy_limit: 100,
            late_grace_minutes: 15,
            early_leave_enabled: true,
            early_leave_grace_minutes: 15,
            break_tracking_enabled: true,
            break_location_required: false,
            break_face_required: false,
            remote_clock_in_allowed: false,
            device_binding_enabled: false,
            overtime_enabled: true,
            created_at: new Date(),
            updated_at: new Date(),
        };

        try {
            const policyRepo = connection.getRepository(AttendancePolicy);
            let policy = await policyRepo.findOne({
                where: tenantId ? { tenant_id: tenantId } : {},
                order: { created_at: 'DESC' },
            });

            if (!policy) {
                policy = policyRepo.create({
                    ...fallbackPolicy,
                    tenant_id: tenantId,
                });
                try {
                    policy = await policyRepo.save(policy);
                } catch (saveErr) {
                    // Fallback to in-memory default if save fails
                    return fallbackPolicy;
                }
            }

            try {
                await this.redisService.set(cacheKey, policy, 3600); // 1 hour TTL
            } catch (e) {}

            return policy;
        } catch (err: any) {
            // Safe resilient fallback ensuring attendance/face enrollment never crashes
            return fallbackPolicy;
        }
    }

    /**
     * Update tenant attendance policy and refresh cache
     */
    async updatePolicy(connection: DataSource, tenantId: string | undefined, dto: Partial<AttendancePolicy>): Promise<AttendancePolicy> {
        const policyRepo = connection.getRepository(AttendancePolicy);
        let policy = await policyRepo.findOne({
            where: tenantId ? { tenant_id: tenantId } : {},
        });

        if (!policy) {
            policy = policyRepo.create({
                tenant_id: tenantId,
                ...dto,
            });
        } else {
            Object.assign(policy, dto);
        }

        const saved = await policyRepo.save(policy);

        // Invalidate and refresh cache
        const cacheKey = this.getCacheKey(tenantId);
        try {
            await this.redisService.set(cacheKey, saved, 3600);
        } catch (e) {}

        return saved;
    }
}
