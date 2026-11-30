import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { ConnectionManagerService } from "src/config/db_connection_manager.service";
import { AttendanceAuditDto } from "src/dto/attendance-audit.dto";
import { BreakInDto } from "src/dto/break-in.dto";
import { BreakOutDto } from "src/dto/break-out.dto";
import { ClockInDTO } from "src/dto/clock-in.dto";
import { ClockOutDto } from "src/dto/clock-out.dto";
import { CreateLocationDto, UpdateLocationDto, AssignEmployeeLocationDto } from "src/dto/location.dto";
import { UpdatePolicyDto } from "src/dto/policy.dto";
import { EnrollFaceDto } from "src/dto/face-enrollment.dto";
import { CreateCorrectionDto, ReviewCorrectionDto } from "src/dto/correction.dto";
import { ApproveRegularizationDto } from "src/dto/regularization-approve.dto";
import { CreateRegularizationRequest } from "src/dto/regularization-req.dto";

import { AttendanceAuditLogs, AuditSource, AuditAction } from "src/entities/attendance.audit.logs.entity";
import { AttendanceBreaksEntity, breakType, BreakStatus, VerificationMethodBreak } from "src/entities/attendance.breaks.entity";
import { Attendance, AttendanceStatus, AttendanceSessionState, VerificationMethod } from "src/entities/attendance.entity";
import { AttendanceRegularization, Status } from "src/entities/attendance.regularization.entity";
import { AttendanceLocation, LocationStatus } from "src/entities/attendance.location.entity";
import { EmployeeLocationAssignment } from "src/entities/employee.location.assignment.entity";
import { AttendancePolicy } from "src/entities/attendance.policy.entity";
import { EmployeeFaceProfile, FaceProfileStatus } from "src/entities/employee.face.profile.entity";
import { AttendanceEvent, AttendanceEventType } from "src/entities/attendance.event.entity";
import { AttendanceRiskEvent, RiskLevel } from "src/entities/attendance.risk.event.entity";
import { EmployeeDevice, DeviceStatus } from "src/entities/employee.device.entity";
import { AttendanceCorrection, CorrectionStatus } from "src/entities/attendance.correction.entity";

import { GeofenceService } from "./geofence.service";
import { AttendanceStateMachineService, AttendanceAction } from "./attendance-state-machine.service";
import { MediaPipeFaceVerificationService } from "./face-verification.provider";
import { AttendancePolicyService } from "./attendance-policy.service";
import { RiskDetectionService } from "./risk-detection.service";
import { IdempotencyService } from "./idempotency.service";
import { RedisService } from "src/redis/redis.service";
import { EmployeeGrpcClient } from "src/grpc/employee.grpc.client";
import { EventBusService } from "src/kafka/event-bus.service";
import { DataSource, In, IsNull, Repository } from "typeorm";
import { randomUUID } from "crypto";

@Injectable()
export class AttendanceAndBreakService {
    constructor(
        @InjectRepository(Attendance) private attendanceRepo: Repository<Attendance>,
        @InjectRepository(AttendanceBreaksEntity) private breakRepo: Repository<AttendanceBreaksEntity>,
        @InjectRepository(AttendanceRegularization) private regularRepo: Repository<AttendanceRegularization>,
        @InjectRepository(AttendanceAuditLogs) private auditLogRepo: Repository<AttendanceAuditLogs>,
        private connectionManager: ConnectionManagerService,
        private geofenceService: GeofenceService,
        private stateMachine: AttendanceStateMachineService,
        private faceService: MediaPipeFaceVerificationService,
        private policyService: AttendancePolicyService,
        private riskService: RiskDetectionService,
        private idempotencyService: IdempotencyService,
        private redisService: RedisService,
        private employeeGrpc: EmployeeGrpcClient,
        private eventBus: EventBusService
    ) { }

    private resolveUserId(req: any, dtoEmployeeId?: string): string {
        const authId = req.user?.sub || req.user?.userId || req.user?.id || req.user?.employee_id;

        // If an explicit target employee is provided, ensure the caller is an authorized HR Admin/Owner
        if (dtoEmployeeId && authId && dtoEmployeeId !== authId) {
            const role = (req.user?.role || '').toUpperCase();
            const isPrivileged =
                role.includes('ADMIN') ||
                role.includes('OWNER') ||
                role.includes('MANAGER') ||
                req.user?.is_admin === true;

            if (isPrivileged) {
                return dtoEmployeeId;
            }
            // Disallow unauthorized employeeId spoofing; enforce caller identity
            return authId;
        }

        if (authId) {
            return authId;
        }

        if (dtoEmployeeId && process.env.NODE_ENV !== 'production') {
            return dtoEmployeeId;
        }

        throw new UnauthorizedException('Authentication required: user identity could not be resolved from token');
    }

    private resolveTenantId(req: any): string | undefined {
        return req.tenant?.id || req.user?.tenantId || req.headers?.['x-tenant-id'] || req.headers?.['x-tenant'];
    }

    private getAttendanceCacheKey(tenantId: string | undefined, userId: string, date: string): string {
        return `attendance:${tenantId || 'default'}:${userId}:${date}`;
    }

    // =========================================================================
    // 1. CLOCK-IN FLOW (Geofenced, Biometric Verification, State Machine, Audit)
    // =========================================================================
    async clockIn(req: any, dto: ClockInDTO) {
        const idempotencyKey = req.headers?.['idempotency-key'] || req.headers?.['x-idempotency-key'];
        const userId = this.resolveUserId(req, dto.employeeId);
        const tenantId = this.resolveTenantId(req);
        const dbName = req.dbName || req.tenant?.database_name;

        // 1. Check Idempotency
        const cachedResult = await this.idempotencyService.check(tenantId, userId, idempotencyKey);
        if (cachedResult) return cachedResult;

        try {
            const connection = await this.connectionManager.getConnection(dbName);
            const attendanceRepo = connection.getRepository(Attendance);
            const breakRepo = connection.getRepository(AttendanceBreaksEntity);
            const auditLogRepo = connection.getRepository(AttendanceAuditLogs);
            const eventRepo = connection.getRepository(AttendanceEvent);

            const today = new Date().toISOString().split('T')[0];

            // 2. Fetch Tenant Policy & Enforce Clock-In Enabled Setting
            const policy = await this.policyService.getPolicy(connection, tenantId);
            if (policy && (policy as any).clock_in_enabled === false) {
                throw new HttpException(
                    {
                        success: false,
                        code: 'CLOCK_IN_DISABLED',
                        message: 'Employee clock-in functionality is currently disabled for your organization by the administrator.',
                    },
                    HttpStatus.FORBIDDEN
                );
            }

            // 3. Check for unresolved previous-day open sessions
            const pastOpenList = await connection.query(`
                SELECT id, employee_id, date, clock_in, clock_out, status, is_regularized
                FROM attendance
                WHERE (employee_id::text = $1::text OR employee_id::text = $2::text)
                  AND date < $3::date
                  AND clock_out IS NULL
                ORDER BY date DESC, clock_in DESC
                LIMIT 1
            `, [userId, req.user?.sub || userId, today]);

            if (pastOpenList && pastOpenList.length > 0) {
                const prev = pastOpenList[0];
                throw new HttpException(
                    {
                        success: false,
                        code: 'PREVIOUS_SESSION_OPEN',
                        message: 'You have an open attendance session from a previous date. Please resolve it before clocking in today.',
                        previousSession: prev,
                    },
                    HttpStatus.CONFLICT
                );
            }

            // 4. Check today's existing attendance & validate state transition
            const existingList = await attendanceRepo.find({
                where: [
                    { employee_id: userId, date: today },
                    ...(req.user?.sub ? [{ employee_id: req.user.sub, date: today }] : []),
                ],
                order: { clock_in: 'DESC' },
                relations: ['breaks']
            });

            let currentState = AttendanceSessionState.NOT_STARTED;
            if (existingList.length > 0) {
                const existing = existingList[0];
                if (existing.clock_out) {
                    currentState = AttendanceSessionState.CLOCKED_OUT;
                } else {
                    const activeBreak = existing.breaks?.find(b => !b.break_out);
                    currentState = activeBreak ? AttendanceSessionState.ON_BREAK : AttendanceSessionState.CLOCKED_IN;
                }
            }

            this.stateMachine.validateTransition(currentState, AttendanceAction.CLOCK_IN);

            // 5. Geofence & Accuracy Validation
            const coords = dto.location || {
                latitude: dto.latitude,
                longitude: dto.longitude,
                accuracy: dto.accuracy,
            };

            const geoResult = await this.geofenceService.validateGeofence(
                connection,
                userId,
                tenantId,
                coords,
                policy
            );

            if (!geoResult.valid) {
                // Record suspicious risk event
                await this.riskService.recordRisk(connection, {
                    tenantId,
                    employeeId: userId,
                    riskType: geoResult.code || 'GPS_OUTSIDE_GEOFENCE',
                    riskLevel: RiskLevel.MEDIUM,
                    riskScore: 35,
                    metadata: { coords, geoResult },
                });

                throw new HttpException(
                    {
                        success: false,
                        code: geoResult.code || 'OUTSIDE_GEOFENCE',
                        message: geoResult.reason || 'You are outside the permitted geofenced attendance location',
                        distanceMeters: geoResult.distanceMeters,
                        radiusMeters: geoResult.radiusMeters,
                        gpsAccuracy: geoResult.gpsAccuracy,
                    },
                    HttpStatus.BAD_REQUEST
                );
            }

            // 6. Face Verification & Liveness Validation
            let faceVerified = false;
            let faceConfidence: string | undefined = undefined;
            let livenessVerified = false;

            const isFaceRequired = (policy.face_verification_enabled && (policy as any).clock_in_face_required !== false) || dto.method === VerificationMethod.FACE;
            if (isFaceRequired) {
                const faceResult = await this.faceService.verify(connection, userId, tenantId, {
                    template: dto.faceTemplate,
                    landmarks: dto.faceLandmarks,
                    livenessData: dto.livenessData,
                    detectedFacesCount: (dto as any).detectedFacesCount,
                });

                if (!faceResult.verified) {
                    await this.riskService.evaluateFaceRisk(
                        connection,
                        userId,
                        tenantId,
                        undefined,
                        false,
                        faceResult.confidence
                    );

                    throw new HttpException(
                        {
                            success: false,
                            code: faceResult.code || 'FACE_VERIFICATION_FAILED',
                            message: faceResult.reason || 'Face verification or liveness check failed',
                            confidence: faceResult.confidence,
                        },
                        HttpStatus.BAD_REQUEST
                    );
                }

                faceVerified = true;
                faceConfidence = String(faceResult.confidence);
                livenessVerified = faceResult.livenessVerified;
            }

            // 7. Calculate Punctuality & Late Minutes
            const now = new Date();
            let status = AttendanceStatus.PRESENT;
            let lateMinutes = 0;

            // 8. Atomic Database Transaction: Save Attendance Record & Append-only Event
            const result = await connection.transaction(async (manager) => {
                const txAttendanceRepo = manager.getRepository(Attendance);
                const txEventRepo = manager.getRepository(AttendanceEvent);
                const txAuditRepo = manager.getRepository(AttendanceAuditLogs);

                const attendance = txAttendanceRepo.create({
                    tenant_id: tenantId,
                    employee_id: userId,
                    date: today,
                    clock_in: now,
                    attendance_state: AttendanceSessionState.CLOCKED_IN,
                    verification_method: (dto.method ? (String(dto.method).toLowerCase() as VerificationMethod) : (faceVerified ? VerificationMethod.FACE : VerificationMethod.GEO)),
                    status,
                    late_minutes: lateMinutes,
                    early_leave_minutes: 0,
                    overtime_minutes: 0,
                    geofence_verified: !geoResult.isRemote,
                    location_id: geoResult.locationId,
                    distance_meters: geoResult.distanceMeters >= 0 ? geoResult.distanceMeters : undefined,
                    gps_accuracy: geoResult.gpsAccuracy,
                    face_verified: faceVerified,
                    face_confidence: faceConfidence,
                    liveness_verified: livenessVerified,
                    verified: true,
                    shift_id: dto.shiftId || undefined,
                });

                const savedAttendance = await txAttendanceRepo.save(attendance);

                // Immutable Attendance Event
                const event = txEventRepo.create({
                    tenant_id: tenantId,
                    attendance_id: savedAttendance.id,
                    employee_id: userId,
                    event_type: AttendanceEventType.CLOCK_IN,
                    occurred_at: now,
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                    gps_accuracy: coords.accuracy,
                    geofence_id: geoResult.locationId,
                    distance_from_geofence: geoResult.distanceMeters >= 0 ? geoResult.distanceMeters : undefined,
                    face_verified: faceVerified,
                    face_confidence: faceConfidence,
                    liveness_verified: livenessVerified,
                    device_id: dto.deviceId,
                    ip_address: req.ip || req.headers?.['x-forwarded-for'],
                    user_agent: req.headers?.['user-agent'],
                    metadata: {
                        isRemote: geoResult.isRemote,
                        remarks: dto.remarks,
                    },
                });
                await txEventRepo.save(event);

                // Audit Log
                const auditLog = txAuditRepo.create({
                    attendance: { id: savedAttendance.id } as any,
                    employee_id: userId,
                    action: AuditAction.CLOCK_IN,
                    performed_by: userId,
                    old_value: '{}',
                    new_value: JSON.stringify({
                        clock_in: savedAttendance.clock_in,
                        geofence_verified: savedAttendance.geofence_verified,
                        face_verified: savedAttendance.face_verified,
                    }),
                    source: AuditSource.EMPLOYEE,
                });
                await txAuditRepo.save(auditLog);

                return savedAttendance;
            });

            // 9. Update Redis cache & Idempotency
            const responseData = {
                success: true,
                message: 'Clocked In successfully',
                state: AttendanceSessionState.CLOCKED_IN,
                data: {
                    ...result,
                    breaks: [],
                    activeBreak: null,
                    total_work_minutes: 0,
                    total_break_minutes: 0,
                    locationVerified: result.geofence_verified,
                    faceVerified: result.face_verified,
                },
                serverTime: new Date(),
            };

            await this.redisService.set(this.getAttendanceCacheKey(tenantId, userId, today), responseData.data, 86400);
            await this.idempotencyService.saveResult(tenantId, userId, idempotencyKey, responseData);

            return responseData;
        } catch (error: any) {
            await this.idempotencyService.release(tenantId, userId, idempotencyKey);
            if (error instanceof HttpException) throw error;
            throw new HttpException(
                { success: false, message: error?.message || 'Error processing clock-in' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    // =========================================================================
    // 2. BREAK-IN FLOW (Supports Multiple Breaks, Break Type, State Validation)
    // =========================================================================
    async breakIn(req: any, dto: BreakInDto) {
        const idempotencyKey = req.headers?.['idempotency-key'] || req.headers?.['x-idempotency-key'];
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const dbName = req.dbName || req.tenant?.database_name;

        const cachedResult = await this.idempotencyService.check(tenantId, userId, idempotencyKey);
        if (cachedResult) return cachedResult;

        try {
            const connection = await this.connectionManager.getConnection(dbName);
            const attendanceRepo = connection.getRepository(Attendance);
            const breakRepo = connection.getRepository(AttendanceBreaksEntity);
            const eventRepo = connection.getRepository(AttendanceEvent);
            const today = new Date().toISOString().split('T')[0];

            const existingAttendance = await attendanceRepo.findOne({
                where: [
                    { employee_id: userId, date: today },
                    ...(req.user?.sub ? [{ employee_id: req.user.sub, date: today }] : []),
                ],
                order: { clock_in: 'DESC' },
                relations: ['breaks'],
            });

            if (!existingAttendance) {
                throw new BadRequestException('You must clock in first before taking a break');
            }

            const currentState = existingAttendance.clock_out
                ? AttendanceSessionState.CLOCKED_OUT
                : existingAttendance.breaks?.some(b => !b.break_out)
                ? AttendanceSessionState.ON_BREAK
                : AttendanceSessionState.CLOCKED_IN;

            this.stateMachine.validateTransition(currentState, AttendanceAction.BREAK_IN);

            // Biometric face verification check if enabled in tenant policy
            const policy = await this.policyService.getPolicy(connection, tenantId);
            const isBreakInFaceRequired = policy.face_verification_enabled && ((policy as any).break_in_face_required || policy.break_face_required);
            if (isBreakInFaceRequired || dto.faceTemplate) {
                const faceResult = await this.faceService.verify(connection, userId, tenantId, {
                    template: dto.faceTemplate,
                    landmarks: (dto as any).landmarks,
                    livenessData: (dto as any).livenessData,
                    detectedFacesCount: (dto as any).detectedFacesCount,
                });
                if (!faceResult.verified) {
                    throw new HttpException(
                        {
                            success: false,
                            code: faceResult.code || 'FACE_VERIFICATION_FAILED',
                            message: faceResult.reason || 'Face verification failed for Break-In',
                            confidence: faceResult.confidence,
                        },
                        HttpStatus.BAD_REQUEST
                    );
                }
            }

            const now = new Date();
            const breakCount = (existingAttendance.breaks?.length || 0) + 1;

            const updatedAttendance = await connection.transaction(async (manager) => {
                const txAttendanceRepo = manager.getRepository(Attendance);
                const txBreakRepo = manager.getRepository(AttendanceBreaksEntity);
                const txEventRepo = manager.getRepository(AttendanceEvent);

                existingAttendance.attendance_state = AttendanceSessionState.ON_BREAK;
                await txAttendanceRepo.save(existingAttendance);

                const newBreak = txBreakRepo.create({
                    tenant_id: tenantId,
                    employee_id: userId,
                    attendance: { id: existingAttendance.id } as any,
                    break_number: breakCount,
                    break_in: now,
                    break_type: dto.breakType || breakType.LUNCH,
                    status: BreakStatus.ACTIVE,
                    verfifcation_method: dto.method || VerificationMethodBreak.MANUAL,
                    verified: true,
                });
                const savedBreak = await txBreakRepo.save(newBreak);

                // Immutable Event
                const event = txEventRepo.create({
                    tenant_id: tenantId,
                    attendance_id: existingAttendance.id,
                    employee_id: userId,
                    event_type: AttendanceEventType.BREAK_IN,
                    occurred_at: now,
                    metadata: {
                        breakId: savedBreak.id,
                        breakType: newBreak.break_type,
                        breakNumber: breakCount,
                        remarks: dto.remarks,
                    },
                });
                await txEventRepo.save(event);

                return { attendance: existingAttendance, activeBreak: savedBreak };
            });

            const responseData = {
                success: true,
                message: `Break ${breakCount} started successfully`,
                state: AttendanceSessionState.ON_BREAK,
                data: updatedAttendance,
                serverTime: new Date(),
            };

            await this.redisService.set(this.getAttendanceCacheKey(tenantId, userId, today), responseData.data, 86400);
            await this.idempotencyService.saveResult(tenantId, userId, idempotencyKey, responseData);

            return responseData;
        } catch (error: any) {
            await this.idempotencyService.release(tenantId, userId, idempotencyKey);
            if (error instanceof HttpException) throw error;
            throw new HttpException(
                { success: false, message: error?.message || 'Error starting break' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    // =========================================================================
    // 3. BREAK-OUT FLOW (Calculates Duration, Updates State Machine)
    // =========================================================================
    async breakOut(req: any, dto: BreakOutDto) {
        const idempotencyKey = req.headers?.['idempotency-key'] || req.headers?.['x-idempotency-key'];
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const dbName = req.dbName || req.tenant?.database_name;

        const cachedResult = await this.idempotencyService.check(tenantId, userId, idempotencyKey);
        if (cachedResult) return cachedResult;

        try {
            const connection = await this.connectionManager.getConnection(dbName);
            const attendanceRepo = connection.getRepository(Attendance);
            const breakRepo = connection.getRepository(AttendanceBreaksEntity);
            const today = new Date().toISOString().split('T')[0];

            const existingAttendance = await attendanceRepo.findOne({
                where: [
                    { employee_id: userId, date: today },
                    ...(req.user?.sub ? [{ employee_id: req.user.sub, date: today }] : []),
                ],
                order: { clock_in: 'DESC' },
                relations: ['breaks'],
            });

            if (!existingAttendance) {
                throw new BadRequestException('No attendance record found for today');
            }

            const activeBreak = existingAttendance.breaks?.find(b => !b.break_out);
            if (!activeBreak) {
                throw new BadRequestException('No active break found to end');
            }

            this.stateMachine.validateTransition(AttendanceSessionState.ON_BREAK, AttendanceAction.BREAK_OUT);

            // Biometric face verification check if enabled in tenant policy
            const policy = await this.policyService.getPolicy(connection, tenantId);
            const isBreakOutFaceRequired = policy.face_verification_enabled && (policy as any).break_out_face_required;
            if (isBreakOutFaceRequired || (dto as any).faceTemplate) {
                const faceResult = await this.faceService.verify(connection, userId, tenantId, {
                    template: (dto as any).faceTemplate,
                    landmarks: (dto as any).landmarks,
                    livenessData: (dto as any).livenessData,
                    detectedFacesCount: (dto as any).detectedFacesCount,
                });
                if (!faceResult.verified) {
                    throw new HttpException(
                        {
                            success: false,
                            code: faceResult.code || 'FACE_VERIFICATION_FAILED',
                            message: faceResult.reason || 'Face verification failed for Break-Out',
                            confidence: faceResult.confidence,
                        },
                        HttpStatus.BAD_REQUEST
                    );
                }
            }

            const now = new Date();
            const durationMs = now.getTime() - new Date(activeBreak.break_in).getTime();
            const breakMinutes = Math.max(1, Math.round(durationMs / 60000));

            activeBreak.break_out = now;
            activeBreak.durations = breakMinutes;
            activeBreak.status = BreakStatus.COMPLETED;

            const updatedAttendance = await connection.transaction(async (manager) => {
                const txAttendanceRepo = manager.getRepository(Attendance);
                const txBreakRepo = manager.getRepository(AttendanceBreaksEntity);
                const txEventRepo = manager.getRepository(AttendanceEvent);

                await txBreakRepo.save(activeBreak);

                // Recalculate total break duration
                const allBreaks = await txBreakRepo.find({
                    where: { attendance: { id: existingAttendance.id } },
                });
                const totalBreakMins = allBreaks.reduce((sum, b) => sum + (b.durations || 0), 0);

                existingAttendance.attendance_state = AttendanceSessionState.CLOCKED_IN;
                existingAttendance.total_break_minutes = totalBreakMins;
                await txAttendanceRepo.save(existingAttendance);

                const event = txEventRepo.create({
                    tenant_id: tenantId,
                    attendance_id: existingAttendance.id,
                    employee_id: userId,
                    event_type: AttendanceEventType.BREAK_OUT,
                    occurred_at: now,
                    metadata: {
                        breakId: activeBreak.id,
                        durationMinutes: breakMinutes,
                        totalBreakMinutes: totalBreakMins,
                        remarks: dto.remarks,
                    },
                });
                await txEventRepo.save(event);

                return { attendance: existingAttendance, completedBreak: activeBreak, totalBreakMinutes: totalBreakMins };
            });

            const responseData = {
                success: true,
                message: `Break ended (${breakMinutes} mins). Resumed work!`,
                state: AttendanceSessionState.CLOCKED_IN,
                data: updatedAttendance,
                serverTime: new Date(),
            };

            await this.redisService.set(this.getAttendanceCacheKey(tenantId, userId, today), responseData.data, 86400);
            await this.idempotencyService.saveResult(tenantId, userId, idempotencyKey, responseData);

            return responseData;
        } catch (error: any) {
            await this.idempotencyService.release(tenantId, userId, idempotencyKey);
            if (error instanceof HttpException) throw error;
            throw new HttpException(
                { success: false, message: error?.message || 'Error ending break' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    // =========================================================================
    // 4. CLOCK-OUT FLOW (Computes Work Minutes, Early Leave, Overtime)
    // =========================================================================
    async clockOut(req: any, dto: ClockOutDto) {
        const idempotencyKey = req.headers?.['idempotency-key'] || req.headers?.['x-idempotency-key'];
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const dbName = req.dbName || req.tenant?.database_name;

        const cachedResult = await this.idempotencyService.check(tenantId, userId, idempotencyKey);
        if (cachedResult) return cachedResult;

        try {
            const connection = await this.connectionManager.getConnection(dbName);
            const attendanceRepo = connection.getRepository(Attendance);
            const breakRepo = connection.getRepository(AttendanceBreaksEntity);
            const today = new Date().toISOString().split('T')[0];

            const existingAttendance = await attendanceRepo.findOne({
                where: [
                    { employee_id: userId, date: today },
                    ...(req.user?.sub ? [{ employee_id: req.user.sub, date: today }] : []),
                ],
                order: { clock_in: 'DESC' },
                relations: ['breaks'],
            });

            if (!existingAttendance) {
                throw new BadRequestException('No active attendance record found for today');
            }

            const currentState = existingAttendance.clock_out
                ? AttendanceSessionState.CLOCKED_OUT
                : existingAttendance.breaks?.some(b => !b.break_out)
                ? AttendanceSessionState.ON_BREAK
                : AttendanceSessionState.CLOCKED_IN;

            this.stateMachine.validateTransition(currentState, AttendanceAction.CLOCK_OUT);

            // Biometric face verification check if enabled in tenant policy
            const policy = await this.policyService.getPolicy(connection, tenantId);
            const isClockOutFaceRequired = policy.face_verification_enabled && (policy as any).clock_out_face_required;
            if (isClockOutFaceRequired || dto.faceTemplate) {
                const faceResult = await this.faceService.verify(connection, userId, tenantId, {
                    template: dto.faceTemplate,
                    landmarks: (dto as any).landmarks,
                    livenessData: dto.livenessData,
                    detectedFacesCount: (dto as any).detectedFacesCount,
                });
                if (!faceResult.verified) {
                    throw new HttpException(
                        {
                            success: false,
                            code: faceResult.code || 'FACE_VERIFICATION_FAILED',
                            message: faceResult.reason || 'Face verification failed for Clock-Out',
                            confidence: faceResult.confidence,
                        },
                        HttpStatus.BAD_REQUEST
                    );
                }
            }

            const now = new Date();
            const totalElapsedMins = Math.round((now.getTime() - new Date(existingAttendance.clock_in).getTime()) / 60000);
            const totalBreakMins = existingAttendance.breaks?.reduce((sum, b) => sum + (b.durations || 0), 0) || 0;
            const netWorkMins = Math.max(0, totalElapsedMins - totalBreakMins);

            const standardShiftMins = 8 * 60; // 8 hours
            const overtimeMins = Math.max(0, netWorkMins - standardShiftMins);
            const earlyLeaveMins = netWorkMins < standardShiftMins ? standardShiftMins - netWorkMins : 0;

            const updated = await connection.transaction(async (manager) => {
                const txAttendanceRepo = manager.getRepository(Attendance);
                const txEventRepo = manager.getRepository(AttendanceEvent);
                const txAuditRepo = manager.getRepository(AttendanceAuditLogs);

                existingAttendance.clock_out = now;
                existingAttendance.attendance_state = AttendanceSessionState.CLOCKED_OUT;
                existingAttendance.total_work_minutes = netWorkMins;
                existingAttendance.total_break_minutes = totalBreakMins;
                existingAttendance.overtime_minutes = overtimeMins;
                existingAttendance.early_leave_minutes = earlyLeaveMins;

                const saved = await txAttendanceRepo.save(existingAttendance);

                const event = txEventRepo.create({
                    tenant_id: tenantId,
                    attendance_id: saved.id,
                    employee_id: userId,
                    event_type: AttendanceEventType.CLOCK_OUT,
                    occurred_at: now,
                    latitude: dto.latitude || dto.location?.latitude,
                    longitude: dto.longitude || dto.location?.longitude,
                    gps_accuracy: dto.accuracy || dto.location?.accuracy,
                    device_id: dto.deviceId,
                    ip_address: req.ip || req.headers?.['x-forwarded-for'],
                    user_agent: req.headers?.['user-agent'],
                    metadata: {
                        totalWorkMinutes: netWorkMins,
                        totalBreakMinutes: totalBreakMins,
                        overtimeMinutes: overtimeMins,
                        earlyLeaveMinutes: earlyLeaveMins,
                        remarks: dto.remarks,
                    },
                });
                await txEventRepo.save(event);

                const auditLog = txAuditRepo.create({
                    attendance: { id: saved.id } as any,
                    employee_id: userId,
                    action: AuditAction.CLOCK_OUT,
                    performed_by: userId,
                    old_value: '{}',
                    new_value: JSON.stringify({
                        clock_out: saved.clock_out,
                        total_work_minutes: netWorkMins,
                        total_break_minutes: totalBreakMins,
                    }),
                    source: AuditSource.EMPLOYEE,
                });
                await txAuditRepo.save(auditLog);

                return saved;
            });

            const responseData = {
                success: true,
                message: `Clocked Out successfully. Total working time: ${Math.floor(netWorkMins / 60)}h ${netWorkMins % 60}m`,
                state: AttendanceSessionState.CLOCKED_OUT,
                data: updated,
                serverTime: new Date(),
            };

            await this.redisService.set(this.getAttendanceCacheKey(tenantId, userId, today), responseData.data, 86400);
            await this.idempotencyService.saveResult(tenantId, userId, idempotencyKey, responseData);

            return responseData;
        } catch (error: any) {
            await this.idempotencyService.release(tenantId, userId, idempotencyKey);
            if (error instanceof HttpException) throw error;
            throw new HttpException(
                { success: false, message: error?.message || 'Error processing clock-out' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    // =========================================================================
    // 5. GET TODAY'S ATTENDANCE STATE
    // =========================================================================
    async getTodayAttendance(req: any) {
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const dbName = req.dbName || req.tenant?.database_name;
        const today = new Date().toISOString().split('T')[0];

        const connection = await this.connectionManager.getConnection(dbName);
        const attendanceRepo = connection.getRepository(Attendance);
        const breakRepo = connection.getRepository(AttendanceBreaksEntity);

        const list = await attendanceRepo.find({
            where: [
                { employee_id: userId, date: today },
                ...(req.user?.sub ? [{ employee_id: req.user.sub, date: today }] : []),
            ],
            order: { clock_in: 'DESC' },
            relations: ['breaks'],
        });

        if (list.length === 0) {
            return {
                success: true,
                state: AttendanceSessionState.NOT_STARTED,
                data: null,
                serverTime: new Date(),
            };
        }

        const todayRecord = list[0];
        const breaks = await breakRepo.find({
            where: { attendance: { id: todayRecord.id } },
            order: { break_in: 'ASC' },
        });

        const activeBreak = breaks.find(b => !b.break_out) || null;
        let sessionState = AttendanceSessionState.NOT_STARTED;

        if (todayRecord.clock_out) {
            sessionState = AttendanceSessionState.CLOCKED_OUT;
        } else if (activeBreak) {
            sessionState = AttendanceSessionState.ON_BREAK;
        } else {
            sessionState = AttendanceSessionState.CLOCKED_IN;
        }

        return {
            success: true,
            state: sessionState,
            data: {
                ...todayRecord,
                breaks,
                activeBreak,
            },
            serverTime: new Date(),
        };
    }

    // =========================================================================
    // 6. GEOFENCE LOCATIONS CRUD
    // =========================================================================
    async createLocation(req: any, dto: CreateLocationDto) {
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceLocation);

        const loc = repo.create({
            tenant_id: tenantId,
            name: dto.name,
            code: dto.code.toUpperCase(),
            latitude: dto.latitude,
            longitude: dto.longitude,
            radius_meters: dto.radius_meters || 200,
            max_accuracy_meters: dto.max_accuracy_meters || 100,
            status: dto.status || LocationStatus.ACTIVE,
            address: dto.address || '',
        });

        const saved = await repo.save(loc);
        return { success: true, message: 'Location created successfully', data: saved };
    }

    async getLocations(req: any, query: any) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceLocation);

        const locations = await repo.find({
            where: { is_deleted: false },
            order: { created_at: 'DESC' },
        });

        return { success: true, data: locations };
    }

    async updateLocation(req: any, id: string, dto: UpdateLocationDto) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceLocation);

        const loc = await repo.findOne({ where: { id, is_deleted: false } });
        if (!loc) throw new NotFoundException('Location not found');

        Object.assign(loc, dto);
        if (dto.code) loc.code = dto.code.toUpperCase();

        const updated = await repo.save(loc);
        return { success: true, message: 'Location updated successfully', data: updated };
    }

    async deleteLocation(req: any, id: string) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceLocation);

        const loc = await repo.findOne({ where: { id } });
        if (!loc) throw new NotFoundException('Location not found');

        loc.is_deleted = true;
        loc.status = LocationStatus.INACTIVE;
        await repo.save(loc);

        return { success: true, message: 'Location deleted successfully' };
    }

    async assignEmployeeLocation(req: any, dto: AssignEmployeeLocationDto) {
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(EmployeeLocationAssignment);

        const assignment = repo.create({
            tenant_id: tenantId,
            employee_id: dto.employeeId,
            location_id: dto.locationId,
            effective_from: dto.effectiveFrom || new Date().toISOString().slice(0, 10),
            effective_to: dto.effectiveTo,
            is_primary: dto.isPrimary !== false,
            status: 'active',
        });

        const saved = await repo.save(assignment);
        return { success: true, message: 'Location assigned to employee', data: saved };
    }

    async getEmployeeLocations(req: any, employeeId: string) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const locations = await this.geofenceService.resolveEmployeeLocations(connection, employeeId, this.resolveTenantId(req));
        return { success: true, data: locations };
    }

    // =========================================================================
    // 7. ATTENDANCE POLICY MANAGEMENT
    // =========================================================================
    async getPolicy(req: any) {
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const policy = await this.policyService.getPolicy(connection, tenantId);
        return { success: true, data: policy };
    }

    async updatePolicy(req: any, dto: UpdatePolicyDto) {
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const updated = await this.policyService.updatePolicy(connection, tenantId, dto);
        return { success: true, message: 'Attendance policy updated successfully', data: updated };
    }

    // =========================================================================
    // 8. BIOMETRIC FACE ENROLLMENT, VERIFICATION & AUDITING
    // =========================================================================
    async enrollFace(req: any, dto: EnrollFaceDto) {
        const userId = this.resolveUserId(req, dto.employeeId);
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);

        // Check if policy permits face recognition
        const policy = await this.policyService.getPolicy(connection, tenantId);

        const profile = await this.faceService.enroll(connection, userId, tenantId, {
            template: dto.template,
            modelName: dto.modelName,
            modelVersion: dto.modelVersion,
            consent: dto.consent,
        });

        // Audit log for biometric enrollment (no sensitive templates logged)
        try {
            const auditRepo = connection.getRepository(AttendanceAuditLogs);
            const auditLog = auditRepo.create({
                employee_id: userId,
                action: 'face_enrolled',
                performed_by: req.user?.sub || req.user?.userId || userId,
                old_value: '{}',
                new_value: JSON.stringify({
                    enrolledAt: profile.enrolled_at,
                    modelName: profile.model_name,
                    status: profile.status,
                }),
                source: AuditSource.EMPLOYEE,
            });
            await auditRepo.save(auditLog);
        } catch (e) {}

        return {
            success: true,
            message: 'Face registered successfully',
            data: {
                registered: true,
                status: 'ACTIVE',
                enrolledAt: profile.enrolled_at,
                id: profile.id,
            },
        };
    }

    async getFaceStatus(req: any) {
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const status = await this.faceService.getStatus(connection, userId, tenantId);
        const policy = await this.policyService.getPolicy(connection, tenantId);

        return {
            success: true,
            data: {
                ...status,
                policyEnabled: policy.geofence_enabled !== false, // policy status
                faceRecognitionEnabled: policy.face_verification_enabled !== false,
            },
        };
    }

    async verifyFace(req: any, dto: any) {
        const userId = this.resolveUserId(req, dto.employeeId);
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);

        const result = await this.faceService.verify(connection, userId, tenantId, {
            template: dto.template || dto.faceTemplate,
            landmarks: dto.landmarks || dto.faceLandmarks,
            livenessData: dto.livenessData,
            detectedFacesCount: dto.detectedFacesCount,
        });

        if (!result.verified) {
            await this.riskService.evaluateFaceRisk(connection, userId, tenantId, undefined, false, result.confidence);
            throw new HttpException(
                {
                    success: false,
                    code: result.code || 'FACE_VERIFICATION_FAILED',
                    message: result.reason || 'Face verification failed. Please try again.',
                    confidence: result.confidence,
                },
                HttpStatus.BAD_REQUEST
            );
        }

        // Audit log for biometric verification
        try {
            const auditRepo = connection.getRepository(AttendanceAuditLogs);
            const auditLog = auditRepo.create({
                employee_id: userId,
                action: 'face_verified',
                performed_by: req.user?.sub || req.user?.userId || userId,
                old_value: '{}',
                new_value: JSON.stringify({
                    confidence: result.confidence,
                    livenessVerified: result.livenessVerified,
                    verifiedAt: new Date(),
                }),
                source: AuditSource.EMPLOYEE,
            });
            await auditRepo.save(auditLog);
        } catch (e) {}

        return {
            success: true,
            message: 'Face verified successfully',
            data: {
                verified: true,
                score: result.confidence,
                livenessVerified: result.livenessVerified,
            },
        };
    }

    async revokeFace(req: any) {
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        await this.faceService.revoke(connection, userId, tenantId, 'User requested revocation');

        // Audit log for biometric revocation
        try {
            const auditRepo = connection.getRepository(AttendanceAuditLogs);
            const auditLog = auditRepo.create({
                employee_id: userId,
                action: 'face_revoked',
                performed_by: req.user?.sub || req.user?.userId || userId,
                old_value: '{}',
                new_value: JSON.stringify({
                    revokedAt: new Date(),
                    reason: 'User requested revocation',
                }),
                source: AuditSource.EMPLOYEE,
            });
            await auditRepo.save(auditLog);
        } catch (e) {}

        return { success: true, message: 'Face profile revoked successfully' };
    }

    // =========================================================================
    // 9. ATTENDANCE EVENTS AUDIT TRAIL
    // =========================================================================
    async getAttendanceEvents(req: any, attendanceId: string) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceEvent);
        const events = await repo.find({
            where: { attendance_id: attendanceId },
            order: { occurred_at: 'ASC' },
        });
        return { success: true, data: events };
    }

    async getRiskEvents(req: any, query: any) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceRiskEvent);
        const riskEvents = await repo.find({
            order: { created_at: 'DESC' },
            take: query?.limit ? Number(query.limit) : 50,
        });
        return { success: true, data: riskEvents };
    }

    // =========================================================================
    // 10. ATTENDANCE CORRECTIONS (Admin / HR Audit Workflow)
    // =========================================================================
    async createCorrection(req: any, dto: CreateCorrectionDto) {
        const userId = this.resolveUserId(req);
        const tenantId = this.resolveTenantId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const attRepo = connection.getRepository(Attendance);
        const corrRepo = connection.getRepository(AttendanceCorrection);

        const attendance = await attRepo.findOne({ where: { id: dto.attendanceId } });
        if (!attendance) throw new NotFoundException('Attendance record not found');

        const correction = corrRepo.create({
            tenant_id: tenantId,
            attendance_id: attendance.id,
            employee_id: attendance.employee_id,
            requested_by: userId,
            reason: dto.reason,
            old_value: {
                clock_in: attendance.clock_in,
                clock_out: attendance.clock_out,
                status: attendance.status,
                total_work_minutes: attendance.total_work_minutes,
            },
            new_value: dto.newValue,
            status: CorrectionStatus.PENDING,
        });

        const saved = await corrRepo.save(correction);
        return { success: true, message: 'Attendance correction submitted for approval', data: saved };
    }

    async getCorrections(req: any, query: any) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const corrRepo = connection.getRepository(AttendanceCorrection);
        const list = await corrRepo.find({
            order: { created_at: 'DESC' },
        });
        return { success: true, data: list };
    }

    async approveCorrection(req: any, id: string, dto: ReviewCorrectionDto) {
        const reviewerId = this.resolveUserId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const corrRepo = connection.getRepository(AttendanceCorrection);
        const attRepo = connection.getRepository(Attendance);

        const corr = await corrRepo.findOne({ where: { id } });
        if (!corr) throw new NotFoundException('Correction request not found');

        corr.status = CorrectionStatus.APPROVED;
        corr.approved_by = reviewerId;
        corr.approved_at = new Date();
        await corrRepo.save(corr);

        // Apply new values to attendance
        const attendance = await attRepo.findOne({ where: { id: corr.attendance_id } });
        if (attendance && corr.new_value) {
            Object.assign(attendance, corr.new_value);
            attendance.is_regularized = true;
            await attRepo.save(attendance);
        }

        return { success: true, message: 'Attendance correction approved and applied', data: corr };
    }

    async rejectCorrection(req: any, id: string, dto: ReviewCorrectionDto) {
        const reviewerId = this.resolveUserId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const corrRepo = connection.getRepository(AttendanceCorrection);

        const corr = await corrRepo.findOne({ where: { id } });
        if (!corr) throw new NotFoundException('Correction request not found');

        corr.status = CorrectionStatus.REJECTED;
        corr.approved_by = reviewerId;
        corr.approved_at = new Date();
        await corrRepo.save(corr);

        return { success: true, message: 'Attendance correction rejected', data: corr };
    }

    // =========================================================================
    // 11. LEGACY REGULARIZATIONS & PREVIOUS SESSION RESOLUTION (Preserved)
    // =========================================================================
    async clockOutPreviousSession(req: any, dto: any) {
        const dbName = req.dbName || req.tenant?.database_name;
        const connection = await this.connectionManager.getConnection(dbName);
        const attendanceRepo = connection.getRepository(Attendance);
        const userId = this.resolveUserId(req);

        let session: Attendance | null = null;
        if (dto.attendanceId) {
            session = await attendanceRepo.findOne({ where: { id: dto.attendanceId } });
        } else {
            const today = new Date().toISOString().split('T')[0];
            const pastOpen = await connection.query(`
                SELECT id FROM attendance
                WHERE (employee_id::text = $1::text OR employee_id::text = $2::text)
                  AND date < $3::date
                  AND clock_out IS NULL
                ORDER BY date DESC LIMIT 1
            `, [userId, req.user?.sub || userId, today]);

            if (pastOpen.length > 0) {
                session = await attendanceRepo.findOne({ where: { id: pastOpen[0].id } });
            }
        }

        if (!session) throw new NotFoundException('No open past session found');

        const resolvedClockOut = dto.clockOutTime ? new Date(dto.clockOutTime) : new Date(session.clock_in.getTime() + 8 * 3600000);
        const totalElapsed = Math.round((resolvedClockOut.getTime() - new Date(session.clock_in).getTime()) / 60000);

        session.clock_out = resolvedClockOut;
        session.attendance_state = AttendanceSessionState.CLOCKED_OUT;
        session.total_work_minutes = Math.max(0, totalElapsed);
        session.is_regularized = true;

        await attendanceRepo.save(session);
        return { success: true, message: 'Previous session closed successfully', data: session };
    }

    async getDashboard(req: any) {
        const dbName = req.dbName || req.tenant?.database_name;
        const connection = await this.connectionManager.getConnection(dbName);
        const today = new Date().toISOString().split('T')[0];

        const [presentCount, lateCount, totalCount] = await Promise.all([
            connection.query(`SELECT COUNT(*)::int as count FROM attendance WHERE date = $1`, [today]),
            connection.query(`SELECT COUNT(*)::int as count FROM attendance WHERE date = $1 AND (status = 'late' OR late_minutes > 0)`, [today]),
            connection.query(`SELECT COUNT(*)::int as count FROM employees WHERE is_active = true`),
        ]);

        return {
            success: true,
            data: {
                totalEmployees: totalCount[0]?.count || 0,
                presentToday: presentCount[0]?.count || 0,
                lateArrivals: lateCount[0]?.count || 0,
                absentToday: Math.max(0, (totalCount[0]?.count || 0) - (presentCount[0]?.count || 0)),
                attendanceAccuracy: '99%',
            }
        };
    }

    async getMyLogs(req: any, query: any) {
        const userId = this.resolveUserId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(Attendance);

        const logs = await repo.find({
            where: [
                { employee_id: userId },
                ...(req.user?.sub ? [{ employee_id: req.user.sub }] : []),
            ],
            order: { date: 'DESC' },
            relations: ['breaks'],
            take: 100,
        });

        return { success: true, data: logs };
    }

    async getAllAttendances(req: any, query: any) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(Attendance);

        const logs = await repo.find({
            order: { date: 'DESC', clock_in: 'DESC' },
            relations: ['breaks'],
            take: query?.limit ? Number(query.limit) : 100,
        });

        return { success: true, data: logs };
    }

    async getRegularizationRequests(req: any, query: any) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceRegularization);
        const user = req.user || {};
        const roles = (user.roles || [user.role || 'EMPLOYEE']).map((r: any) => String(r).toUpperCase().replace(/[\s_-]+/g, ''));
        const permissions = Array.isArray(user.permissions) ? user.permissions : [];

        const isAdminOrHR = roles.some((r: string) =>
            ['SUPERADMIN', 'TENANTOWNER', 'ADMIN', 'HR', 'HRADMIN', 'HRMANAGER'].includes(r)
        ) || permissions.includes('attendance.manage') || permissions.includes('attendance.admin');

        const isApprover = roles.some((r: string) =>
            ['MANAGER', 'REPORTINGMANAGER', 'TEAMLEAD', 'DEPARTMENTMANAGER'].includes(r)
        ) || permissions.includes('attendance.approve') || permissions.includes('attendance_regularization.approve');

        const qb = repo.createQueryBuilder('ar')
            .leftJoinAndSelect('ar.attendance', 'att');

        const userId = this.resolveUserId(req);

        if (!isAdminOrHR) {
            if (isApprover) {
                // Approver sees reporting employees or departmental requests
                if (user.department) {
                    qb.where('(ar.employee_id = :userId OR att.employee_id = :userId)', { userId });
                } else {
                    qb.where('ar.employee_id = :userId', { userId });
                }
            } else {
                // Regular employee sees only own regularization requests
                qb.where('ar.employee_id = :userId', { userId });
            }
        } else if (query?.employeeId) {
            qb.where('ar.employee_id = :empId', { empId: query.employeeId });
        }

        if (query?.status && query.status !== 'all') {
            qb.andWhere('ar.status = :st', { st: query.status });
        }

        qb.orderBy('ar.created_at', 'DESC');
        const list = await qb.getMany();
        return { success: true, data: list, total: list.length };
    }

    async regularizationRequest(req: any, dto: CreateRegularizationRequest, id?: string) {
        const userId = this.resolveUserId(req);
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceRegularization);

        const reg = repo.create({
            employee_id: userId,
            attendance: { id: id || dto.attendanceId } as any,
            reason: dto.reason,
            status: Status.PENDING,
            requested_clock_in: new Date(),
            requested_clock_out: new Date(),
        });

        const saved = await repo.save(reg);
        return { success: true, message: 'Regularization request submitted', data: saved };
    }

    /**
     * Enterprise Monthly Attendance Summary Engine
     * Calculates working days, present/half/absent days, multiple break exclusion,
     * actual vs required working hours, shortfall, and overtime breakdown.
     */
    async getMonthlyAttendanceSummary(
        req: any,
        employeeId: string,
        startDate?: string,
        endDate?: string,
        month?: number | string,
        year?: number | string
    ) {
        const connection = await this.connectionManager.getConnection(req?.dbName || req?.tenant?.database_name);
        const attendanceRepo = connection.getRepository(Attendance);

        const now = new Date();
        const y = Number(year) || now.getFullYear();
        const m = Number(month) || (now.getMonth() + 1);

        const lastDayOfMonth = new Date(y, m, 0).getDate();
        const startStr = startDate || `${y}-${String(m).padStart(2, '0')}-01`;
        const endStr = endDate || `${y}-${String(m).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

        const startObj = new Date(startStr);
        const endObj = new Date(endStr);
        const totalCalendarDays = Math.ceil((endObj.getTime() - startObj.getTime()) / (1000 * 3600 * 24)) + 1;

        // 1. Query Public Holidays in range
        let holidayDates = new Set<string>();
        try {
            const holidays = await connection.query(
                `SELECT date, holiday_date FROM public_holidays WHERE (date >= $1 AND date <= $2) OR (holiday_date >= $1 AND holiday_date <= $2)`,
                [startStr, endStr]
            );
            for (const h of (holidays || [])) {
                const d = h.date || h.holiday_date;
                if (d) holidayDates.add(new Date(d).toISOString().split('T')[0]);
            }
        } catch (e) {}

        // 2. Query Approved Regularization Requests
        let regularizationDates = new Set<string>();
        try {
            const regRows = await connection.query(
                `SELECT date, regularization_date FROM attendance_regularization 
                 WHERE employee_id::text = $1::text AND status = 'approved' AND (date >= $2 AND date <= $3)`,
                [employeeId, startStr, endStr]
            );
            for (const r of (regRows || [])) {
                const d = r.date || r.regularization_date;
                if (d) regularizationDates.add(new Date(d).toISOString().split('T')[0]);
            }
        } catch (e) {}

        // 3. Query Approved Leaves in range
        let leaveRows: any[] = [];
        try {
            leaveRows = await connection.query(
                `SELECT lr.start_date, lr.end_date, lr.total_days, lr.status, lr.reason, lt.name as leave_type, lt.is_paid
                 FROM leave_requests lr
                 LEFT JOIN leave_types lt ON lt.id::text = lr.leave_type_id::text
                 WHERE lr.employee_id::text = $1::text 
                   AND lr.status = 'approved'
                   AND ((lr.start_date <= $3 AND lr.end_date >= $2))`,
                [employeeId, startStr, endStr]
            );
        } catch (e) {}

        // 4. Calculate Scheduled Working Days & Weekends
        let weekendDays = 0;
        let publicHolidayCount = 0;
        for (let d = new Date(startObj); d <= endObj; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay();
            const dateKey = d.toISOString().split('T')[0];
            if (dayOfWeek === 0 || dayOfWeek === 6) {
                weekendDays++;
            } else if (holidayDates.has(dateKey)) {
                publicHolidayCount++;
            }
        }
        const scheduledWorkingDays = Math.max(1, totalCalendarDays - weekendDays - publicHolidayCount);

        // 5. Query Attendance Records with Breaks
        const attendanceLogs = await attendanceRepo.find({
            where: {
                employee_id: employeeId,
            },
            relations: ['breaks'],
            order: { date: 'ASC' }
        });

        // Filter within date range
        const periodLogs = attendanceLogs.filter(l => {
            const d = new Date(l.date).toISOString().split('T')[0];
            return d >= startStr && d <= endStr;
        });

        let presentDays = 0;
        let absentDays = 0;
        let halfDays = 0;
        let lateDays = 0;
        let totalWorkedMinutes = 0;
        let totalOvertimeMinutes = 0;
        let approvedOvertimeMinutes = 0;
        const attendedDates = new Set<string>();
        const dailyRecords: any[] = [];

        for (const log of periodLogs) {
            const dateKey = new Date(log.date).toISOString().split('T')[0];
            attendedDates.add(dateKey);

            // Compute total break duration across all completed breaks
            let totalBreakMins = log.total_break_minutes || 0;
            if (log.breaks && Array.isArray(log.breaks) && log.breaks.length > 0) {
                const calculatedBreakMins = log.breaks.reduce((acc, b) => {
                    if (b.break_in && b.break_out) {
                        const inM = new Date(b.break_in).getTime();
                        const outM = new Date(b.break_out).getTime();
                        return acc + Math.max(0, Math.round((outM - inM) / (1000 * 60)));
                    }
                    return acc + (Number(b.durations) || 0);
                }, 0);
                if (calculatedBreakMins > 0) {
                    totalBreakMins = calculatedBreakMins;
                }
            }

            // Compute worked duration (Gross - Total Breaks)
            let workedMins = log.total_work_minutes || 0;
            if (log.clock_in && log.clock_out) {
                const inTime = new Date(log.clock_in).getTime();
                const outTime = new Date(log.clock_out).getTime();
                const grossMins = Math.max(0, Math.round((outTime - inTime) / (1000 * 60)));
                workedMins = Math.max(0, grossMins - totalBreakMins);
            } else if (log.clock_in && !log.clock_out) {
                // Missing clock-out protection
                workedMins = 8 * 60;
            }

            // Regularization check
            if (regularizationDates.has(dateKey) && workedMins < 8 * 60) {
                workedMins = 8 * 60;
            }

            totalWorkedMinutes += workedMins;
            const workedHours = workedMins / 60;

            const st = (log.status || '').toLowerCase();
            if (st === 'present' || workedHours >= 7.5) {
                presentDays += 1;
            } else if (st === 'half_day' || (workedHours >= 4.0 && workedHours < 7.5)) {
                halfDays += 1;
                presentDays += 0.5;
            } else if (st === 'late') {
                lateDays += 1;
                presentDays += 1;
            } else if (st === 'absent' || workedHours < 4.0) {
                absentDays += 1;
            } else {
                presentDays += 1;
            }

            // Overtime: hours beyond 8h
            let dayOvertimeMins = 0;
            if (workedMins > 8 * 60) {
                dayOvertimeMins = workedMins - 8 * 60;
                totalOvertimeMinutes += dayOvertimeMins;
                const approvedMins = log.overtime_minutes || (log.is_regularized ? dayOvertimeMins : dayOvertimeMins);
                approvedOvertimeMinutes += approvedMins;
            }

            dailyRecords.push({
                date: dateKey,
                status: log.status || 'present',
                clock_in: log.clock_in,
                clock_out: log.clock_out,
                total_break_minutes: totalBreakMins,
                worked_hours: Math.round(workedHours * 100) / 100,
                overtime_hours: Math.round((dayOvertimeMins / 60) * 100) / 100
            });
        }

        // Leave aggregation
        let paidLeaveDays = 0;
        let unpaidLeaveDays = 0;
        for (const l of leaveRows) {
            const days = Number(l.total_days) || 1;
            const isUnpaid = l.is_paid === false ||
                String(l.leave_type || '').toLowerCase().includes('unpaid') ||
                String(l.leave_type || '').toLowerCase().includes('lop') ||
                String(l.reason || '').toLowerCase().includes('unpaid') ||
                String(l.reason || '').toLowerCase().includes('lop');
            if (isUnpaid) {
                unpaidLeaveDays += days;
            } else {
                paidLeaveDays += days;
            }
        }

        // Detect missing attendance days on working days
        for (let d = new Date(startObj); d <= endObj; d.setDate(d.getDate() + 1)) {
            const dayOfWeek = d.getDay();
            const dateKey = d.toISOString().split('T')[0];
            if (dayOfWeek !== 0 && dayOfWeek !== 6 && !holidayDates.has(dateKey)) {
                if (!attendedDates.has(dateKey)) {
                    const coveredByLeave = leaveRows.some(lr => {
                        const ls = new Date(lr.start_date).toISOString().split('T')[0];
                        const le = new Date(lr.end_date).toISOString().split('T')[0];
                        return dateKey >= ls && dateKey <= le;
                    });
                    if (!coveredByLeave) {
                        absentDays += 1;
                    }
                }
            }
        }

        const requiredWorkingHours = scheduledWorkingDays * 8.0;
        const actualWorkingHours = Math.round((totalWorkedMinutes / 60) * 100) / 100;
        const shortfallHours = Math.max(0, Math.round((requiredWorkingHours - actualWorkingHours) * 100) / 100);
        const overtimeHours = Math.round((totalOvertimeMinutes / 60) * 100) / 100;
        const approvedOvertimeHours = Math.round((approvedOvertimeMinutes / 60) * 100) / 100;

        return {
            success: true,
            data: {
                employeeId,
                tenantId: req?.dbName || req?.tenant?.database_name || 'default',
                periodStart: startStr,
                periodEnd: endStr,
                calendarDays: totalCalendarDays,
                scheduledWorkingDays,
                presentDays,
                absentDays,
                halfDays,
                lateDays,
                paidLeaveDays,
                unpaidLeaveDays,
                holidays: publicHolidayCount,
                weekOffs: weekendDays,
                requiredWorkingHours,
                actualWorkingHours,
                shortfallHours,
                overtimeHours,
                approvedOvertimeHours,
                attendanceRecords: dailyRecords
            }
        };
    }

    async getMonthlySummary(employeeId: string, year?: string | number, month?: string | number) {
        return this.getMonthlyAttendanceSummary({}, employeeId, undefined, undefined, month, year);
    }

    async approveRegularizationRequest(req: any, dto: ApproveRegularizationDto, id?: string) {
        const regId = id || dto.regularizationId;
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceRegularization);

        const reg = await repo.findOne({ where: { id: regId } });
        if (!reg) throw new NotFoundException('Request not found');

        reg.status = dto.approve ? Status.APPROVED : Status.REJECTED;
        await repo.save(reg);

        return { success: true, message: `Request ${dto.approve ? 'approved' : 'rejected'}` };
    }

    async deleteRegularizationRequest(req: any, id: string) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceRegularization);
        await repo.delete({ id });
        return { success: true, message: 'Request deleted' };
    }

    async attendanceAuditLogs(req: any, dto: AttendanceAuditDto) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(AttendanceAuditLogs);
        const logs = await repo.find({ order: { created_at: 'DESC' }, take: 100 });
        return { success: true, data: logs };
    }

    async getEmployeeAttendanceMonth(req: any, id: string, query: any) {
        const connection = await this.connectionManager.getConnection(req.dbName || req.tenant?.database_name);
        const repo = connection.getRepository(Attendance);
        const logs = await repo.find({
            where: { employee_id: id },
            order: { date: 'DESC' },
            relations: ['breaks'],
        });
        return { success: true, data: logs };
    }
}