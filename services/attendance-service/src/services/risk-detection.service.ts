import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AttendanceRiskEvent, RiskLevel } from "src/entities/attendance.risk.event.entity";

@Injectable()
export class RiskDetectionService {
    /**
     * Record an attendance risk event
     */
    async recordRisk(
        connection: DataSource,
        params: {
            tenantId?: string;
            employeeId: string;
            attendanceId?: string;
            riskType: string;
            riskLevel: RiskLevel;
            riskScore: number;
            metadata?: any;
        }
    ): Promise<AttendanceRiskEvent | null> {
        try {
            const riskRepo = connection.getRepository(AttendanceRiskEvent);
            const risk = riskRepo.create({
                tenant_id: params.tenantId,
                employee_id: params.employeeId,
                attendance_id: params.attendanceId,
                risk_type: params.riskType,
                risk_level: params.riskLevel,
                risk_score: params.riskScore,
                metadata: params.metadata || {},
            });
            return await riskRepo.save(risk);
        } catch (e) {
            console.warn('[RiskDetection] Failed to record risk event:', e);
            return null;
        }
    }

    /**
     * Evaluate GPS risk signals
     */
    async evaluateGpsRisk(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined,
        attendanceId: string | undefined,
        distanceMeters: number,
        radiusMeters: number,
        accuracy: number,
        maxAccuracy: number
    ): Promise<void> {
        if (distanceMeters > radiusMeters) {
            await this.recordRisk(connection, {
                tenantId,
                employeeId,
                attendanceId,
                riskType: 'GPS_OUTSIDE_GEOFENCE',
                riskLevel: distanceMeters > radiusMeters * 3 ? RiskLevel.HIGH : RiskLevel.MEDIUM,
                riskScore: Math.min(100, Math.round((distanceMeters / radiusMeters) * 20)),
                metadata: { distanceMeters, radiusMeters, accuracy },
            });
        }

        if (accuracy > maxAccuracy) {
            await this.recordRisk(connection, {
                tenantId,
                employeeId,
                attendanceId,
                riskType: 'LOW_GPS_ACCURACY',
                riskLevel: accuracy > maxAccuracy * 3 ? RiskLevel.HIGH : RiskLevel.LOW,
                riskScore: Math.min(100, Math.round((accuracy / maxAccuracy) * 15)),
                metadata: { accuracy, maxAccuracy },
            });
        }
    }

    /**
     * Evaluate Face Verification risk signals
     */
    async evaluateFaceRisk(
        connection: DataSource,
        employeeId: string,
        tenantId: string | undefined,
        attendanceId: string | undefined,
        verified: boolean,
        confidence: number
    ): Promise<void> {
        if (!verified) {
            await this.recordRisk(connection, {
                tenantId,
                employeeId,
                attendanceId,
                riskType: 'FACE_MISMATCH',
                riskLevel: confidence < 0.4 ? RiskLevel.HIGH : RiskLevel.MEDIUM,
                riskScore: Math.round((1 - confidence) * 100),
                metadata: { confidence },
            });
        }
    }
}
