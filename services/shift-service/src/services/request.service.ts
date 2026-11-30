import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { DataSource, In } from "typeorm";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { ShiftRequest } from "../entities/shift-request.entity";
import { WorkTypeRequest } from "../entities/work-type-request.entity";
import { Shift } from "../entities/shift.entity";
import { EmployeeShift } from "../entities/employee.shift.entity";
import { 
    CreateShiftRequestDto, UpdateShiftRequestDto, UpdateShiftRequestStatusDto, 
    CreateWorkTypeRequestDto, UpdateWorkTypeRequestStatusDto 
} from "../dto/request.dto";

import { EventBusService } from "../kafka/event-bus.service";
import { randomUUID } from "crypto";

@Injectable()
export class RequestService {
    constructor(
        private readonly connectionManager: ConnectionManagerService,
        private readonly datasource: DataSource,
        private readonly eventBus: EventBusService
    ) {}

    private getDbName(req: any): string {
        return (
            req.tenant?.database_name ||
            req.tenant?.data?.database_name ||
            req.dbName ||
            req.headers?.['x-tenant-db'] ||
            req.headers?.['x-tenant']
        );
    }

    private resolveUserId(req: any, dtoEmployeeId?: string): string {
        return (
            req.user?.sub ||
            req.user?.userId ||
            req.user?.id ||
            req.user?.employee_id ||
            dtoEmployeeId ||
            'system'
        );
    }

    private isUserAdmin(req: any): boolean {
        const userRoles: string[] = req.user?.roles || (req.user?.role ? [req.user.role] : []);
        return userRoles.some(r => 
            ["ADMIN", "SUPER_ADMIN", "PLATFORM_SUPER_ADMIN", "TENANT_OWNER", "HR_MANAGER", "HR_ADMIN", "MANAGER"].includes(String(r).toUpperCase())
        ) || !!req.user?.is_tenant_owner;
    }

    private normalizeStatus(status?: string): 'Requested' | 'Approved' | 'Rejected' {
        if (!status) return 'Requested';
        const s = status.toLowerCase();
        if (s === 'approved') return 'Approved';
        if (s === 'rejected') return 'Rejected';
        return 'Requested';
    }

    // --- SHIFT REQUEST CRUD ---

    async createShiftRequest(req: any, dto: CreateShiftRequestDto) {
        try {
            const dbName = this.getDbName(req);
            if (!dbName) {
                throw new BadRequestException('Tenant database context required');
            }
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRequestRepo = connection.getRepository(ShiftRequest);
            const shiftRepo = connection.getRepository(Shift);

            const requestedShiftId = dto.requested_shift_id || dto.requestedShiftId;
            if (!requestedShiftId) {
                throw new BadRequestException('Requested shift ID is required');
            }

            const requestedShift = await shiftRepo.findOne({ where: { id: requestedShiftId } });
            if (!requestedShift) {
                throw new NotFoundException(`Requested shift with ID ${requestedShiftId} not found`);
            }

            const isAdmin = this.isUserAdmin(req);
            const inputEmployeeId = dto.employee_id || dto.employeeId;
            const employeeId = (!isAdmin || !inputEmployeeId) ? this.resolveUserId(req, inputEmployeeId) : inputEmployeeId;

            let prevShiftId = dto.previous_shift_id || dto.previousShiftId;
            if (!prevShiftId) {
                try {
                    const employeeShiftRepo = connection.getRepository(EmployeeShift);
                    const activeShift = await employeeShiftRepo.findOne({
                        where: { employee_id: employeeId, is_active: true },
                        relations: ['shift']
                    });
                    if (activeShift && activeShift.shift) {
                        prevShiftId = activeShift.shift.id;
                    }
                } catch (err) {}
            }

            const dateVal = dto.date || dto.effectiveDate || dto.startDate || new Date().toISOString().split('T')[0];
            const tillVal = dto.till || dto.endDate || dateVal;
            const descriptionVal = dto.description || dto.reason || 'Shift change request';
            const permanentVal = dto.permanent !== undefined ? Boolean(dto.permanent) : (!dto.endDate && !dto.till);

            const request = shiftRequestRepo.create({
                employee_id: employeeId,
                requested_shift_id: requestedShiftId,
                previous_shift_id: prevShiftId || undefined,
                date: new Date(dateVal),
                till: new Date(tillVal),
                description: descriptionVal,
                permanent: permanentVal,
                status: 'Requested'
            });

            const saved = await shiftRequestRepo.save(request);

            // Publish domain event to Kafka
            try {
                const shiftInfo = await connection.getRepository(Shift).findOne({ where: { id: requestedShiftId } });
                await this.eventBus.publish(
                    'hrms.shift.events',
                    {
                        eventId: randomUUID(),
                        eventType: 'shift.request.created',
                        eventVersion: 1,
                        occurredAt: new Date().toISOString(),
                        tenantId: String(dbName || 'default'),
                        correlationId: req.headers?.['x-correlation-id'] || randomUUID(),
                        actor: {
                            userId: req.user?.userId || req.user?.sub,
                            employeeId: employeeId,
                            role: req.user?.role
                        },
                        source: { service: 'shift-service' },
                        aggregate: { type: 'shift_request', id: String(saved.id) },
                        payload: {
                            id: saved.id,
                            employeeId: saved.employee_id,
                            requestedShiftId: saved.requested_shift_id,
                            shiftName: (shiftInfo as any)?.shift_name || (shiftInfo as any)?.name || 'Shift',
                            effectiveDate: dateVal,
                            tillDate: tillVal,
                            reason: descriptionVal,
                            permanent: permanentVal,
                            status: saved.status
                        }
                    },
                    saved.id
                );
            } catch (evtErr: any) {}

            return { success: true, message: 'Shift request created successfully', data: saved };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message || 'Failed to create shift request' }, HttpStatus.BAD_REQUEST);
        }
    }

    async listShiftRequests(req: any, query: any = {}) {
        try {
            const dbName = this.getDbName(req);
            if (!dbName) {
                throw new BadRequestException('Tenant database context required');
            }
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRequestRepo = connection.getRepository(ShiftRequest);

            const isAdmin = this.isUserAdmin(req);
            const userId = this.resolveUserId(req);

            const search = (typeof query === 'string' ? query : query?.search || '')?.trim()?.toLowerCase();
            const statusFilter = query?.status;
            const page = Math.max(1, parseInt(query?.page || '1', 10));
            const limit = Math.max(1, Math.min(100, parseInt(query?.limit || '50', 10)));

            let requests: ShiftRequest[];
            if (isAdmin) {
                requests = await shiftRequestRepo.find({
                    relations: ['requestedShift', 'previousShift'],
                    order: { created_at: 'DESC' }
                });
            } else {
                const sub = req.user?.sub;
                const uid = req.user?.userId;
                const empId = req.user?.employee_id;
                const idSet = Array.from(new Set([userId, sub, uid, empId].filter(Boolean)));

                requests = await shiftRequestRepo.find({
                    where: idSet.map(id => ({ employee_id: id })),
                    relations: ['requestedShift', 'previousShift'],
                    order: { created_at: 'DESC' }
                });
            }

            // Fetch employee mappings from employees and tenant_users
            const empMap = new Map<string, { firstName: string; lastName: string; name: string; initials: string; employeeId: string; email: string }>();
            try {
                const employees = await connection.query("SELECT id, first_name, last_name, email FROM employees");
                for (const emp of (employees || [])) {
                    const first = emp.first_name || "";
                    const last = emp.last_name || "";
                    const name = `${first} ${last}`.trim() || "Employee";
                    const initials = ((first[0] || "") + (last[0] || "")).toUpperCase() || "EE";
                    empMap.set(String(emp.id), {
                        firstName: first,
                        lastName: last,
                        name,
                        initials,
                        employeeId: emp.id,
                        email: emp.email || ""
                    });
                }
            } catch (err) {}

            try {
                const tenantUsers = await connection.query("SELECT id, user_id, employee_id, first_name, last_name, email FROM tenant_users");
                for (const u of (tenantUsers || [])) {
                    const first = u.first_name || "";
                    const last = u.last_name || "";
                    const name = `${first} ${last}`.trim() || "Employee";
                    const initials = ((first[0] || "") + (last[0] || "")).toUpperCase() || "EE";
                    const obj = {
                        firstName: first,
                        lastName: last,
                        name,
                        initials,
                        employeeId: u.employee_id || u.user_id || u.id,
                        email: u.email || ""
                    };
                    if (u.id) empMap.set(String(u.id), obj);
                    if (u.user_id) empMap.set(String(u.user_id), obj);
                    if (u.employee_id) empMap.set(String(u.employee_id), obj);
                }
            } catch (err) {}

            const mapped = requests.map(r => {
                const emp = empMap.get(String(r.employee_id)) || {
                    firstName: "Employee",
                    lastName: "",
                    name: "Employee",
                    initials: "EE",
                    employeeId: r.employee_id,
                    email: ""
                };

                const dateStr = r.date ? new Date(r.date).toISOString().split('T')[0] : '';
                const tillStr = r.till ? new Date(r.till).toISOString().split('T')[0] : '';

                return {
                    id: r.id,
                    employee_id: r.employee_id,
                    employeeId: r.employee_id,
                    employee: emp,
                    employee_name: emp.name,
                    name: emp.name,
                    initials: emp.initials,
                    requestedShift: r.requestedShift?.name || 'Unknown Shift',
                    requested_shift_name: r.requestedShift?.name || 'Unknown Shift',
                    requested_shift_id: r.requested_shift_id,
                    requestedShiftId: r.requested_shift_id,
                    previousShift: r.previousShift?.name || 'Current Shift',
                    currentShift: r.previousShift?.name || 'Current Shift',
                    current_shift_name: r.previousShift?.name || 'Current Shift',
                    previous_shift_id: r.previous_shift_id,
                    previousShiftId: r.previous_shift_id,
                    date: dateStr,
                    till: tillStr,
                    effectiveDate: dateStr,
                    effective_date: dateStr,
                    endDate: tillStr,
                    end_date: tillStr,
                    status: r.status || 'Requested',
                    description: r.description,
                    reason: r.description,
                    permanent: r.permanent,
                    created_at: r.created_at,
                    updated_at: r.updated_at
                };
            });

            // Filter by search and status
            let filtered = mapped;
            if (statusFilter && statusFilter !== 'all') {
                const sf = statusFilter.toLowerCase();
                filtered = filtered.filter(r => {
                    const rs = r.status.toLowerCase();
                    if (sf === 'pending' || sf === 'requested') {
                        return rs === 'pending' || rs === 'requested';
                    }
                    return rs === sf;
                });
            }

            if (search) {
                filtered = filtered.filter(r => 
                    r.name.toLowerCase().includes(search) || 
                    r.requestedShift.toLowerCase().includes(search) ||
                    (r.description && r.description.toLowerCase().includes(search)) ||
                    (r.employee?.email && r.employee.email.toLowerCase().includes(search))
                );
            }

            const total = filtered.length;
            const totalPages = Math.ceil(total / limit) || 1;
            const paginated = filtered.slice((page - 1) * limit, page * limit);

            return {
                success: true,
                data: paginated,
                total,
                page,
                limit,
                totalPages
            };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message || 'Failed to list shift requests' }, HttpStatus.BAD_REQUEST);
        }
    }

    async getShiftRequestById(req: any, id: string) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRequestRepo = connection.getRepository(ShiftRequest);

            const request = await shiftRequestRepo.findOne({
                where: { id },
                relations: ['requestedShift', 'previousShift']
            });

            if (!request) {
                throw new NotFoundException(`Shift request not found`);
            }

            return { success: true, data: request };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async updateShiftRequest(req: any, id: string, dto: UpdateShiftRequestDto) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRequestRepo = connection.getRepository(ShiftRequest);

            const request = await shiftRequestRepo.findOne({ where: { id } });
            if (!request) {
                throw new NotFoundException(`Shift request not found`);
            }

            if (request.status !== 'Requested') {
                throw new BadRequestException(`Cannot edit request with status ${request.status}`);
            }

            const requestedShiftId = dto.requested_shift_id || dto.requestedShiftId;
            if (requestedShiftId) {
                request.requested_shift_id = requestedShiftId;
            }

            const dateVal = dto.date || dto.effectiveDate;
            if (dateVal) {
                request.date = new Date(dateVal);
            }

            const tillVal = dto.till || dto.endDate;
            if (tillVal) {
                request.till = new Date(tillVal);
            }

            const descVal = dto.description || dto.reason;
            if (descVal !== undefined) {
                request.description = descVal;
            }

            if (dto.permanent !== undefined) {
                request.permanent = Boolean(dto.permanent);
            }

            const saved = await shiftRequestRepo.save(request);
            return { success: true, message: 'Shift request updated successfully', data: saved };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async updateShiftRequestStatus(req: any, id: string, dto: UpdateShiftRequestStatusDto) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRequestRepo = connection.getRepository(ShiftRequest);

            const request = await shiftRequestRepo.findOne({
                where: { id },
                relations: ['requestedShift', 'previousShift']
            });

            if (!request) {
                throw new NotFoundException(`Shift request not found`);
            }

            const normalizedStatus = this.normalizeStatus(dto.status);
            request.status = normalizedStatus;
            await shiftRequestRepo.save(request);

            // If approved, update active employee shift
            if (normalizedStatus === 'Approved') {
                try {
                    const employeeShiftRepo = connection.getRepository(EmployeeShift);
                    const from = new Date(request.date);
                    let to = request.till ? new Date(request.till) : new Date(from.getTime() + 365 * 24 * 60 * 60 * 1000);

                    // Ensure 'from' is strictly before 'to' for valid postgres tstzrange
                    if (from >= to || request.permanent) {
                        to = new Date(from.getTime() + 10 * 365 * 24 * 60 * 60 * 1000); // 10 years future for permanent
                    }

                    // Deactivate previous active shifts
                    await employeeShiftRepo.update(
                        { employee_id: request.employee_id, is_active: true },
                        { is_active: false }
                    );

                    // Insert new active shift
                    await employeeShiftRepo.insert({
                        employee_id: request.employee_id,
                        shift: { id: request.requested_shift_id },
                        shift_range: () => `tstzrange ('${from.toISOString()}', '${to.toISOString()}', '[)')`,
                        is_active: true
                    });
                } catch (err: any) {
                    console.warn('[Shift Service] Failed to assign employee shift on approval:', err.message);
                }
            }

            // Publish approval/rejection domain event to Kafka
            try {
                const eventType = normalizedStatus === 'Approved' ? 'shift.request.approved' : 'shift.request.rejected';
                await this.eventBus.publish(
                    'hrms.shift.events',
                    {
                        eventId: randomUUID(),
                        eventType,
                        eventVersion: 1,
                        occurredAt: new Date().toISOString(),
                        tenantId: String(dbName || 'default'),
                        correlationId: req.headers?.['x-correlation-id'] || randomUUID(),
                        actor: {
                            userId: req.user?.userId || req.user?.sub,
                            role: req.user?.role,
                            name: req.user?.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : 'Manager'
                        },
                        source: { service: 'shift-service' },
                        aggregate: { type: 'shift_request', id: String(request.id) },
                        payload: {
                            id: request.id,
                            employeeId: request.employee_id,
                            requestedShiftId: request.requested_shift_id,
                            shiftName: (request.requestedShift as any)?.shift_name || (request.requestedShift as any)?.name || 'Shift',
                            effectiveDate: request.date,
                            tillDate: request.till,
                            rejectionReason: (dto as any).rejection_reason || (dto as any).reason || 'Not approved',
                            status: normalizedStatus.toLowerCase()
                        }
                    },
                    request.id
                );
            } catch (evtErr: any) {}

            return { success: true, message: `Shift request ${normalizedStatus.toLowerCase()} successfully` };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async bulkApproveRequests(req: any, ids: string[]) {
        try {
            if (!ids || !Array.isArray(ids) || ids.length === 0) {
                throw new BadRequestException('Shift request IDs are required');
            }

            let successCount = 0;
            for (const id of ids) {
                try {
                    await this.updateShiftRequestStatus(req, id, { status: 'Approved' });
                    successCount++;
                } catch (err) {}
            }

            return { success: true, message: `${successCount} shift request(s) approved successfully` };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async bulkRejectRequests(req: any, ids: string[], reason?: string) {
        try {
            if (!ids || !Array.isArray(ids) || ids.length === 0) {
                throw new BadRequestException('Shift request IDs are required');
            }

            let successCount = 0;
            for (const id of ids) {
                try {
                    await this.updateShiftRequestStatus(req, id, { status: 'Rejected', reason });
                    successCount++;
                } catch (err) {}
            }

            return { success: true, message: `${successCount} shift request(s) rejected` };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async deleteShiftRequest(req: any, id: string) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRequestRepo = connection.getRepository(ShiftRequest);

            const request = await shiftRequestRepo.findOne({ where: { id } });
            if (!request) {
                throw new NotFoundException(`Shift request not found`);
            }

            await shiftRequestRepo.remove(request);
            return { success: true, message: 'Shift request deleted successfully' };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    // --- WORK TYPE REQUEST CRUD ---

    async createWorkTypeRequest(req: any, dto: CreateWorkTypeRequestDto) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const workTypeRepo = connection.getRepository(WorkTypeRequest);

            const isAdmin = this.isUserAdmin(req);
            const inputEmployeeId = dto.employee_id || dto.employeeId;
            const employeeId = (!isAdmin || !inputEmployeeId) ? this.resolveUserId(req, inputEmployeeId) : inputEmployeeId;

            const requestedType = dto.requested_work_type || dto.requestedWorkType || 'Work From Home';
            const previousType = dto.previous_work_type || dto.previousWorkType || 'Work From Office';
            const dateVal = dto.date || dto.effectiveDate || new Date().toISOString().split('T')[0];
            const tillVal = dto.till || dto.endDate || dateVal;
            const descriptionVal = dto.description || dto.reason || 'Work type adjustment request';
            const permanentVal = dto.permanent !== undefined ? Boolean(dto.permanent) : false;

            const request = workTypeRepo.create({
                employee_id: employeeId,
                requested_work_type: requestedType,
                previous_work_type: previousType,
                date: new Date(dateVal),
                till: new Date(tillVal),
                description: descriptionVal,
                permanent: permanentVal,
                status: 'Requested'
            });

            const saved = await workTypeRepo.save(request);
            return { success: true, message: 'Work type request created successfully', data: saved };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async listWorkTypeRequests(req: any, query: any = {}) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const workTypeRepo = connection.getRepository(WorkTypeRequest);

            const search = (typeof query === 'string' ? query : query?.search || '')?.trim()?.toLowerCase();
            const requests = await workTypeRepo.find({
                order: { created_at: 'DESC' }
            });

            // Fetch employee mappings
            const empMap = new Map<string, { firstName: string; lastName: string; name: string; initials: string; employeeId: string; email: string }>();
            try {
                const employees = await connection.query("SELECT id, first_name, last_name, email FROM employees");
                for (const emp of (employees || [])) {
                    const first = emp.first_name || "";
                    const last = emp.last_name || "";
                    const name = `${first} ${last}`.trim() || "Employee";
                    const initials = ((first[0] || "") + (last[0] || "")).toUpperCase() || "EE";
                    empMap.set(String(emp.id), {
                        firstName: first,
                        lastName: last,
                        name,
                        initials,
                        employeeId: emp.id,
                        email: emp.email || ""
                    });
                }
            } catch (err) {}

            try {
                const tenantUsers = await connection.query("SELECT id, user_id, employee_id, first_name, last_name, email FROM tenant_users");
                for (const u of (tenantUsers || [])) {
                    const first = u.first_name || "";
                    const last = u.last_name || "";
                    const name = `${first} ${last}`.trim() || "Employee";
                    const initials = ((first[0] || "") + (last[0] || "")).toUpperCase() || "EE";
                    const obj = {
                        firstName: first,
                        lastName: last,
                        name,
                        initials,
                        employeeId: u.employee_id || u.user_id || u.id,
                        email: u.email || ""
                    };
                    if (u.id) empMap.set(String(u.id), obj);
                    if (u.user_id) empMap.set(String(u.user_id), obj);
                    if (u.employee_id) empMap.set(String(u.employee_id), obj);
                }
            } catch (err) {}

            const mapped = requests.map(r => {
                const emp = empMap.get(String(r.employee_id)) || {
                    firstName: "Employee",
                    lastName: "",
                    name: "Employee",
                    initials: "EE",
                    employeeId: r.employee_id,
                    email: ""
                };

                const dateStr = r.date ? new Date(r.date).toISOString().split('T')[0] : '';
                const tillStr = r.till ? new Date(r.till).toISOString().split('T')[0] : '';

                return {
                    id: r.id,
                    employee_id: r.employee_id,
                    employeeId: r.employee_id,
                    employee: emp,
                    employee_name: emp.name,
                    name: emp.name,
                    initials: emp.initials,
                    requestedWorkType: r.requested_work_type,
                    requested_work_type: r.requested_work_type,
                    previousWorkType: r.previous_work_type,
                    previous_work_type: r.previous_work_type,
                    date: dateStr,
                    till: tillStr,
                    effectiveDate: dateStr,
                    effective_date: dateStr,
                    endDate: tillStr,
                    end_date: tillStr,
                    status: r.status || 'Requested',
                    description: r.description,
                    reason: r.description,
                    permanent: r.permanent,
                    created_at: r.created_at
                };
            });

            const filtered = search 
                ? mapped.filter(r => 
                    r.name.toLowerCase().includes(search) || 
                    r.requestedWorkType.toLowerCase().includes(search) ||
                    (r.description && r.description.toLowerCase().includes(search))
                  )
                : mapped;

            return { success: true, data: filtered };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async updateWorkTypeRequestStatus(req: any, id: string, dto: UpdateWorkTypeRequestStatusDto) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const workTypeRepo = connection.getRepository(WorkTypeRequest);

            const request = await workTypeRepo.findOne({ where: { id } });
            if (!request) {
                throw new NotFoundException(`Work type request not found`);
            }

            const normalizedStatus = this.normalizeStatus(dto.status);
            request.status = normalizedStatus;
            await workTypeRepo.save(request);
            
            return { success: true, message: `Work type request ${normalizedStatus.toLowerCase()} successfully` };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }

    async deleteWorkTypeRequest(req: any, id: string) {
        try {
            const dbName = this.getDbName(req);
            const connection = await this.connectionManager.getConnection(dbName);
            const workTypeRepo = connection.getRepository(WorkTypeRequest);

            const request = await workTypeRepo.findOne({ where: { id } });
            if (!request) {
                throw new NotFoundException(`Work type request not found`);
            }

            await workTypeRepo.remove(request);
            return { success: true, message: 'Work type request deleted successfully' };
        } catch (e: any) {
            throw new HttpException({ success: false, message: e.message }, HttpStatus.BAD_REQUEST);
        }
    }
}
