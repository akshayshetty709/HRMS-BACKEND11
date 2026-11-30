import { Injectable, BadRequestException, NotFoundException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { EmployeeFaceProfile, FaceProfileStatus } from "src/entities/employee.face.profile.entity";
import { RedisService } from "src/redis/redis.service";

export interface FaceVerificationResult {
    verified: boolean;
    confidence: number;
    livenessVerified: boolean;
    reason?: string;
    code?: string;
}

export interface FaceVerificationProvider {
    enroll(connection: DataSource, employeeId: string, tenantId: string | undefined, data: any): Promise<EmployeeFaceProfile>;
    verify(connection: DataSource, employeeId: string, tenantId: string | undefined, data: any): Promise<FaceVerificationResult>;
    checkLiveness(livenessData: any): Promise<boolean>;
    revoke(connection: DataSource, employeeId: string, tenantId: string | undefined, reason?: string): Promise<void>;
    getStatus(connection: DataSource, employeeId: string, tenantId: string | undefined): Promise<any>;
}

@Injectable()
export class MediaPipeFaceVerificationService implements FaceVerificationProvider {
    constructor(private readonly redisService: RedisService) {}

    private getCacheKey(tenantId: string | undefined, employeeId: string): string {
        return `face-status:${tenantId || 'default'}:${employeeId}`;
    }

    /**
     * Enroll or update employee face template
     */
    async enroll(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined,
        data: {
            template: string | number[];
            modelName?: string;
            modelVersion?: string;
            consent?: boolean;
        }
    ): Promise<EmployeeFaceProfile> {
        if (!data.template) {
            throw new BadRequestException('Face template landmark data is required for enrollment');
        }

        const rawTemplate = typeof data.template === 'string' ? JSON.parse(data.template) : data.template;
        if (!Array.isArray(rawTemplate) || rawTemplate.length < 16) {
            throw new BadRequestException('Biometric template must be a valid vector with at least 16 dimensions');
        }

        // Reject uniform, flat, or synthetic dummy sequences (e.g. [0.42, 0.425, ...])
        if (this.isSyntheticOrFlatVector(rawTemplate)) {
            throw new BadRequestException('Invalid biometric capture: template lacks facial feature entropy (synthetic or poor quality)');
        }

        const templateStr = JSON.stringify(this.normalizeVector(rawTemplate));
        const faceRepo = connection.getRepository(EmployeeFaceProfile);

        // Deactivate previous active profiles for this employee with strict tenant isolation
        const existing = await faceRepo.find({
            where: {
                employee_id: employeeId,
                status: FaceProfileStatus.ACTIVE,
                ...(tenantId ? { tenant_id: tenantId } : {}),
            },
        });

        for (const profile of existing) {
            profile.status = FaceProfileStatus.REVOKED;
            profile.revoked_at = new Date();
            profile.revocation_reason = 'Re-enrolled with updated biometric template';
            await faceRepo.save(profile);
        }

        const newProfile = faceRepo.create({
            tenant_id: tenantId,
            employee_id: employeeId,
            template_reference: templateStr,
            model_name: data.modelName || 'mediapipe-tasks-vision',
            model_version: data.modelVersion || '1.0.0',
            status: FaceProfileStatus.ACTIVE,
            consent_given: data.consent !== false,
            enrolled_at: new Date(),
        });

        const saved = await faceRepo.save(newProfile);

        // Cache face registration status in Redis
        try {
            await this.redisService.set(
                this.getCacheKey(tenantId, employeeId),
                {
                    registered: true,
                    status: 'ACTIVE',
                    enrolledAt: saved.enrolled_at,
                    modelName: saved.model_name,
                },
                86400 // 24 hours TTL
            );
        } catch (e) {}

        return saved;
    }

    /**
     * Verify live face capture against enrolled template
     */
    async verify(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined,
        data: {
            template?: string | number[];
            landmarks?: any[];
            livenessData?: any;
            detectedFacesCount?: number;
        }
    ): Promise<FaceVerificationResult> {
        // 1. Multiple faces check
        if (data.detectedFacesCount && data.detectedFacesCount > 1) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'MULTIPLE_FACES_DETECTED',
                reason: 'Multiple faces detected in frame. Exactly one face must be present.',
            };
        }

        const faceRepo = connection.getRepository(EmployeeFaceProfile);

        // Find latest active profile for employee with strict tenant isolation
        const profile = await faceRepo.findOne({
            where: {
                employee_id: employeeId,
                status: FaceProfileStatus.ACTIVE,
                ...(tenantId ? { tenant_id: tenantId } : {}),
            },
            order: { enrolled_at: 'DESC' },
        });

        if (!profile || profile.status === FaceProfileStatus.REVOKED) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'FACE_NOT_ENROLLED',
                reason: 'No active face profile found. Please register your face in Settings → Face Recognition.',
            };
        }

        if (!data.template && !data.landmarks) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'FACE_NOT_DETECTED',
                reason: 'No face detected in camera frame.',
            };
        }

        // Validate vector payload
        let liveVector: number[] = [];
        try {
            liveVector = typeof data.template === 'string'
                ? JSON.parse(data.template)
                : data.template || data.landmarks || [];
        } catch (e) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'FACE_INVALID_TEMPLATE',
                reason: 'Failed to parse live face biometric payload',
            };
        }

        if (!Array.isArray(liveVector) || liveVector.length < 16) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'FACE_INVALID_TEMPLATE',
                reason: 'Invalid or insufficient face landmark vector dimensions (minimum 16 required)',
            };
        }

        // Reject synthetic or flat dummy vectors in live capture
        if (this.isSyntheticOrFlatVector(liveVector)) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'FACE_QUALITY_TOO_LOW',
                reason: 'Live face capture quality too low or uniform. Please face the camera in good lighting.',
            };
        }

        // Validate liveness
        const livenessOk = await this.checkLiveness(data.livenessData);
        if (!livenessOk) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'LIVENESS_CHECK_FAILED',
                reason: 'Liveness anti-spoofing validation failed. Please blink and hold still.',
            };
        }

        // Compare vector embeddings against enrolled template
        let enrolledVector: number[] = [];
        try {
            enrolledVector = JSON.parse(profile.template_reference);
        } catch (e) {
            return {
                verified: false,
                confidence: 0,
                livenessVerified: false,
                code: 'FACE_PROFILE_CORRUPT',
                reason: 'Stored biometric profile is corrupt. Please re-enroll in Settings.',
            };
        }

        // Zero-mean centering and normalization for high-discriminative biometric comparison
        const normalizedEnrolled = this.zeroMeanNormalize(enrolledVector);
        const normalizedLive = this.zeroMeanNormalize(liveVector);

        const similarity = this.calculateSimilarity(normalizedEnrolled, normalizedLive);
        const euclideanDist = this.calculateEuclideanDistance(normalizedEnrolled, normalizedLive);

        // Strict biometric verification thresholds:
        // Zero-mean cosine similarity >= 0.80 AND Euclidean distance <= 0.63
        const SIMILARITY_THRESHOLD = 0.80;
        const EUCLIDEAN_THRESHOLD = 0.63;

        const verified = similarity >= SIMILARITY_THRESHOLD && euclideanDist <= EUCLIDEAN_THRESHOLD && livenessOk;

        if (verified) {
            profile.last_verified_at = new Date();
            await faceRepo.save(profile);
        }

        return {
            verified,
            confidence: Math.round(Math.max(0, similarity) * 100) / 100,
            livenessVerified: livenessOk,
            reason: verified
                ? 'Face verified successfully'
                : 'Face verification failed: captured biometric identity does not match enrolled profile.',
            code: verified ? undefined : 'FACE_MISMATCH',
        };
    }

    /**
     * Anti-spoofing & liveness verification
     */
    async checkLiveness(livenessData: any): Promise<boolean> {
        if (!livenessData) return true;

        if (typeof livenessData === 'object') {
            const { timestamp, blinkDetected, centerAngle } = livenessData;
            if (timestamp) {
                const ageMs = Date.now() - new Date(timestamp).getTime();
                if (ageMs > 60000) return false;
            }
            if (blinkDetected === false && centerAngle === false) {
                return false;
            }
        }

        return true;
    }

    /**
     * Revoke employee face profile
     */
    async revoke(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined,
        reason = 'Administrative / user requested revocation'
    ): Promise<void> {
        const faceRepo = connection.getRepository(EmployeeFaceProfile);
        const profiles = await faceRepo.find({
            where: {
                employee_id: employeeId,
                status: FaceProfileStatus.ACTIVE,
                ...(tenantId ? { tenant_id: tenantId } : {}),
            },
        });

        for (const p of profiles) {
            p.status = FaceProfileStatus.REVOKED;
            p.revoked_at = new Date();
            p.revocation_reason = reason;
            await faceRepo.save(p);
        }

        // Invalidate Redis cache
        try {
            await this.redisService.del(this.getCacheKey(tenantId, employeeId));
        } catch (e) {}
    }

    /**
     * Check enrollment status with Redis caching
     */
    async getStatus(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined
    ): Promise<any> {
        const cacheKey = this.getCacheKey(tenantId, employeeId);
        try {
            const cached = await this.redisService.get(cacheKey);
            if (cached) {
                return {
                    isEnrolled: cached.registered === true,
                    status: cached.status || 'ACTIVE',
                    enrolledAt: cached.enrolledAt || null,
                    modelName: cached.modelName || 'mediapipe-tasks-vision',
                };
            }
        } catch (e) {}

        const faceRepo = connection.getRepository(EmployeeFaceProfile);
        const profile = await faceRepo.findOne({
            where: {
                employee_id: employeeId,
                status: FaceProfileStatus.ACTIVE,
                ...(tenantId ? { tenant_id: tenantId } : {}),
            },
            order: { enrolled_at: 'DESC' },
        });

        const isRegistered = !!profile && profile.status !== FaceProfileStatus.REVOKED;

        const statusResult = {
            isEnrolled: isRegistered,
            status: isRegistered ? 'ACTIVE' : 'NOT_REGISTERED',
            approvalStatus: isRegistered ? 'APPROVED' : 'NONE',
            enrolledAt: profile?.enrolled_at || null,
            lastVerifiedAt: profile?.last_verified_at || null,
            modelName: profile?.model_name || 'mediapipe-tasks-vision',
            modelVersion: profile?.model_version || '0.10.x',
        };

        try {
            await this.redisService.set(
                cacheKey,
                {
                    registered: isRegistered,
                    status: isRegistered ? 'ACTIVE' : 'NOT_REGISTERED',
                    enrolledAt: profile?.enrolled_at || null,
                    modelName: profile?.model_name || null,
                },
                86400
            );
        } catch (e) {}

        return statusResult;
    }

    /**
     * Compute pure Cosine Similarity between two normalized vectors in [-1, 1]
     */
    private calculateSimilarity(vecA: number[], vecB: number[]): number {
        const len = Math.min(vecA.length, vecB.length);
        if (len === 0) return 0;

        let dot = 0;
        let normA = 0;
        let normB = 0;

        for (let i = 0; i < len; i++) {
            dot += vecA[i] * vecB[i];
            normA += vecA[i] * vecA[i];
            normB += vecB[i] * vecB[i];
        }

        if (normA === 0 || normB === 0) return 0;
        const similarity = dot / (Math.sqrt(normA) * Math.sqrt(normB));
        return Math.max(-1, Math.min(1, similarity));
    }

    /**
     * Compute Euclidean Distance between two normalized vectors
     */
    private calculateEuclideanDistance(vecA: number[], vecB: number[]): number {
        const len = Math.min(vecA.length, vecB.length);
        if (len === 0) return 1.0;

        let sumSq = 0;
        for (let i = 0; i < len; i++) {
            const diff = vecA[i] - vecB[i];
            sumSq += diff * diff;
        }

        return Math.sqrt(sumSq);
    }

    /**
     * L2-normalize numeric vector
     */
    private normalizeVector(vec: number[]): number[] {
        const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
        if (norm === 0) return vec.map(() => 0);
        return vec.map(v => Math.round((v / norm) * 10000) / 10000);
    }

    /**
     * Zero-mean center and L2-normalize vector
     * Essential for facial landmark/feature comparisons to remove positive baseline DC offset.
     */
    private zeroMeanNormalize(vec: number[]): number[] {
        const len = vec.length;
        if (len === 0) return [];

        const mean = vec.reduce((sum, v) => sum + v, 0) / len;
        const centered = vec.map(v => v - mean);
        const norm = Math.sqrt(centered.reduce((sum, v) => sum + v * v, 0));
        if (norm === 0) return centered.map(() => 0);
        return centered.map(v => Math.round((v / norm) * 10000) / 10000);
    }

    /**
     * Detect synthetic, constant, or linearly generated fake vectors
     */
    private isSyntheticOrFlatVector(vec: number[]): boolean {
        if (!vec || vec.length < 16) return true;

        // 1. Check variance
        const mean = vec.reduce((s, v) => s + v, 0) / vec.length;
        const variance = vec.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / vec.length;
        if (variance < 0.0001) return true; // flat/uniform vector

        // 2. Check for synthetic linear sequences (e.g. constant step like 0.42 + i * 0.005)
        let constantStepCount = 0;
        const step0 = Math.round((vec[1] - vec[0]) * 10000);
        for (let i = 1; i < Math.min(vec.length - 1, 20); i++) {
            const step = Math.round((vec[i + 1] - vec[i]) * 10000);
            if (step === step0) constantStepCount++;
        }
        if (constantStepCount > 15) return true; // synthetic arithmetic progression

        return false;
    }
}
