import { Metadata } from "@grpc/grpc-js";
import { HttpException, HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { firstValueFrom, timeout } from "rxjs";
import { ConnectionManagerService } from "src/config/db_connection_manager.service";
import { createShiftDto, employeeShiftAssignDto, shiftWeeklyOffDto, unassignShiftDto, updateShiftDto } from "src/dto/shift.dto";
import { EmployeeShift } from "src/entities/employee.shift.entity";
import { Shift } from "src/entities/shift.entity";
import { ShiftWeeklyOff } from "src/entities/shift.weekly.off.entity";
import { EmployeeGrpClient } from "src/grpc/employee.grpc.client";
import { DataSource, Repository } from "typeorm";

@Injectable()
export class ShiftService {
    constructor(
        @InjectRepository(Shift) private shiftRepo: Repository<Shift>,
        @InjectRepository(EmployeeShift) private assignEmployeeShiftRepo: Repository<EmployeeShift>,
        @InjectRepository(ShiftWeeklyOff) private shiftWeeklyOffRepo: Repository<ShiftWeeklyOff>,
        private datasource: DataSource,
        private readonly employeeGrpcClient: EmployeeGrpClient,
        private connectionManager: ConnectionManagerService
    ) { }

    async CreateShift(req: any, dto: createShiftDto) {
        const queryRunner = this.datasource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRepo = connection.getRepository(Shift);
            const shiftWeeklyOffRepo = connection.getRepository(ShiftWeeklyOff);

            const { weekly_offs, ...shiftData } = dto;
            const shift = shiftRepo.create(shiftData);
            const savedShift = await shiftRepo.save(shift);

            if (weekly_offs && Array.isArray(weekly_offs) && weekly_offs.length > 0) {
                for (const off of weekly_offs) {
                    const weeklyOff = shiftWeeklyOffRepo.create({
                        shift: { id: savedShift.id },
                        day_of_week: off.dayOfWeek,
                        is_full_day: off.isFullDay !== undefined ? off.isFullDay : true
                    });
                    await shiftWeeklyOffRepo.save(weeklyOff);
                }
            }

            await queryRunner.commitTransaction();

            return {
                success: true,
                message: 'Shift created successfully',
                data: savedShift
            };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw new HttpException(
                { success: false, message: error.message || 'Failed to create shift' },
                HttpStatus.BAD_REQUEST
            );
        } finally {
            await queryRunner.release();
        }
    }

    async UpdateShift(req: any, id: string, dto: updateShiftDto) {
        const queryRunner = this.datasource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRepo = connection.getRepository(Shift);
            const shiftWeeklyOffRepo = connection.getRepository(ShiftWeeklyOff);

            const shift = await shiftRepo.findOne({ where: { id, is_deleted: false } });
            if (!shift) {
                throw new NotFoundException('Shift not found');
            }

            const { weekly_offs, ...shiftData } = dto;
            Object.assign(shift, shiftData);
            shift.updated_at = new Date();

            const updatedShift = await shiftRepo.save(shift);

            if (weekly_offs && Array.isArray(weekly_offs)) {
                await shiftWeeklyOffRepo.delete({ shift: { id } });
                for (const off of weekly_offs) {
                    const weeklyOff = shiftWeeklyOffRepo.create({
                        shift: { id: updatedShift.id },
                        day_of_week: off.dayOfWeek,
                        is_full_day: off.isFullDay !== undefined ? off.isFullDay : true
                    });
                    await shiftWeeklyOffRepo.save(weeklyOff);
                }
            }

            await queryRunner.commitTransaction();

            return {
                success: true,
                message: 'Shift updated successfully',
                data: updatedShift
            };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw new HttpException(
                { success: false, message: error.message || 'Failed to update shift' },
                HttpStatus.BAD_REQUEST
            );
        } finally {
            await queryRunner.release();
        }
    }

    async DeleteShift(req: any, id: string) {
        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRepo = connection.getRepository(Shift);

            const shift = await shiftRepo.findOne({ where: { id } });
            if (!shift) {
                throw new NotFoundException('Shift not found');
            }

            shift.is_deleted = true;
            shift.is_active = false;
            shift.updated_at = new Date();
            await shiftRepo.save(shift);

            return {
                success: true,
                message: 'Shift deleted successfully'
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error.message || 'Failed to delete shift' },
                HttpStatus.BAD_REQUEST
            );
        }
    }

    async getALLShifts(req: any) {
        try {
            const dbName = req.tenant.database_name;
            console.log("dbName: ", dbName)
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRepo = connection.getRepository(Shift);
            const shiftWeeklyOffRepo = connection.getRepository(ShiftWeeklyOff);

            const shifts = await shiftRepo.find({ 
                where: { is_deleted: false },
                order: { created_at: 'DESC' }
            });

            // Fetch weekly offs for each shift
            const weeklyOffs = await shiftWeeklyOffRepo.find({ relations: ['shift'] });
            const shiftsWithOffs = shifts.map(shift => {
                const offs = weeklyOffs.filter(w => w.shift?.id === shift.id).map(w => ({
                    id: w.id,
                    dayOfWeek: w.day_of_week,
                    isFullDay: w.is_full_day
                }));
                return { ...shift, weekly_offs: offs };
            });

            return {
                success: true,
                message: 'Shifts retrieved successfully',
                data: shiftsWithOffs
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error retrieving shifts' },
                HttpStatus.BAD_REQUEST
            );
        }
    }

    async EmployeeShiftAssign(req: any, dto: employeeShiftAssignDto) {
        const queryRunner = this.datasource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftRepo = connection.getRepository(Shift);
            const employeeShiftRepo = connection.getRepository(EmployeeShift);

            const { employeeId, effectiveFrom, effectiveTo, shiftId } = dto;

            let employee: any = null;   

            try {
                const metadata = new Metadata();
                metadata.add('tenant', dbName);
                employee = await firstValueFrom(
                    this.employeeGrpcClient.employeeService
                        .GetEmployeeById({ id: employeeId }, metadata)
                        .pipe(timeout(3000))
                );
            } catch (err: any) {
                // Resilient fallback: direct tenant_users query
                const userCheck = await connection.query(
                    `SELECT id, first_name, last_name, email, is_deleted FROM tenant_users WHERE id::text = $1::text OR user_id::text = $1::text`,
                    [employeeId]
                );
                if (userCheck && userCheck.length > 0) {
                    employee = userCheck[0];
                }
            }

            const shiftExists = await shiftRepo.findOne({
                where: { id: shiftId, is_deleted: false }
            });

            if (!shiftExists) {
                throw new NotFoundException('Shift not found');
            }

            if (!employee || employee.isDeleted || employee.is_deleted) {
                throw new NotFoundException('Employee not found to assign shift');
            }

            const from = new Date(effectiveFrom);
            const to = new Date(effectiveTo);

            if (from >= to) {
                throw new Error('Invalid shift time range: effectiveFrom must be before effectiveTo');
            }

            await employeeShiftRepo.update(
                { employee_id: employeeId, is_active: true },
                { is_active: false }
            );

            await employeeShiftRepo.insert({
                employee_id: employeeId,
                shift: { id: shiftId },
                shift_range: () => `tstzrange ('${from.toISOString()}', '${to.toISOString()}', '[)')`,
                is_active: true
            });

            await queryRunner.commitTransaction();

            return {
                success: true,
                message: 'Shift assigned for employee successfully'
            };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();

            if (error.code === '23P01') {
                throw new HttpException(
                    { success: false, message: 'Shift overlaps with existing assignment' },
                    HttpStatus.CONFLICT
                );
            }

            throw new HttpException(
                { success: false, message: error?.message || 'Shift assignment failed' },
                HttpStatus.BAD_REQUEST
            );
        } finally {
            await queryRunner.release();
        }
    }

    async UnassignShift(req: any, dto: unassignShiftDto) {
        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);
            const employeeShiftRepo = connection.getRepository(EmployeeShift);

            const { employeeId, shiftId, assignmentId } = dto;

            if (assignmentId) {
                await employeeShiftRepo.update({ id: assignmentId }, { is_active: false });
            } else if (employeeId && shiftId) {
                await employeeShiftRepo.update({ employee_id: employeeId, shift: { id: shiftId } }, { is_active: false });
            } else if (employeeId) {
                await employeeShiftRepo.update({ employee_id: employeeId, is_active: true }, { is_active: false });
            } else {
                throw new HttpException({ success: false, message: 'Provide employeeId or assignmentId' }, HttpStatus.BAD_REQUEST);
            }

            return {
                success: true,
                message: 'Shift unassigned successfully'
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error unassigning shift' },
                HttpStatus.BAD_REQUEST
            );
        }
    }

    async getAssignedShifts(req: any) {
        try {
            const dbName = req.tenant.database_name;
            const employeeId = req.query.employeeId;

            const connection = await this.connectionManager.getConnection(dbName);

            let query = `
                SELECT es.id, es.employee_id as "employeeId", es.shift_id as "shiftId", 
                       es.shift_range as "shiftRange", es.is_active as "isActive", 
                       es.created_at as "createdAt", es.updated_at as "updatedAt",
                       s.id as "shift_id", s.name as "shift_name", s.start_time as "shift_startTime", 
                       s.end_time as "shift_endTime", s.grace_minutes as "shift_graceMinutes", 
                       s.is_night_shift as "shift_isNightShift", s.timezone as "shift_timezone",
                       u.id as "user_id", u.first_name as "employeeFirstName", u.last_name as "employeeLastName",
                       u.employee_id as "employeeCode", u.department as "department", u.designation as "designation",
                       u.email as "email", u.phone as "phone"
                FROM employee_shifts es
                JOIN shifts s ON s.id = es.shift_id
                LEFT JOIN tenant_users u ON u.id::text = es.employee_id::text OR u.user_id::text = es.employee_id::text
                WHERE es.is_active = true
            `;

            const params: any[] = [];
            if (employeeId) {
                query += ` AND (es.employee_id::text = $1::text OR u.id::text = $1::text OR u.user_id::text = $1::text)`;
                params.push(employeeId);
            }

            query += ` ORDER BY es.created_at DESC`;

            const rawResults = await connection.query(query, params);

            const mapped = rawResults.map((r: any) => ({
                id: r.id,
                employee_id: r.employeeId,
                is_active: r.isActive,
                shift_range: r.shiftRange,
                created_at: r.createdAt,
                updated_at: r.updatedAt,
                shift: {
                    id: r.shift_id,
                    name: r.shift_name,
                    start_time: r.shift_startTime,
                    end_time: r.shift_endTime,
                    grace_minutes: r.shift_graceMinutes,
                    is_night_shift: r.shift_isNightShift,
                    timezone: r.shift_timezone
                },
                employee: {
                    id: r.user_id || r.employeeId,
                    first_name: r.employeeFirstName,
                    last_name: r.employeeLastName,
                    employee_id: r.employeeCode,
                    department: r.department,
                    designation: r.designation,
                    email: r.email,
                    phone: r.phone
                }
            }));

            return {
                success: true,
                message: 'Assigned shifts retrieved successfully',
                data: mapped
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error getting assigned shifts' },
                HttpStatus.BAD_REQUEST
            );
        }
    }

    async getTodayShifts(req: any) {
        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);

            // Fetch active assignments whose range covers NOW() or active assignments today
            const query = `
                SELECT es.id, es.employee_id as "employeeId", es.shift_id as "shiftId", 
                       es.shift_range as "shiftRange", es.is_active as "isActive", 
                       s.id as "shift_id", s.name as "shift_name", s.start_time as "shift_startTime", 
                       s.end_time as "shift_endTime", s.grace_minutes as "shift_graceMinutes", 
                       s.is_night_shift as "shift_isNightShift", s.timezone as "shift_timezone",
                       u.id as "user_id", u.first_name as "employeeFirstName", u.last_name as "employeeLastName",
                       u.employee_id as "employeeCode", u.department as "department", u.designation as "designation",
                       u.email as "email", u.phone as "phone"
                FROM employee_shifts es
                JOIN shifts s ON s.id = es.shift_id
                LEFT JOIN tenant_users u ON u.id::text = es.employee_id::text OR u.user_id::text = es.employee_id::text
                WHERE es.is_active = true AND s.is_deleted = false
                ORDER BY s.start_time ASC, u.first_name ASC
            `;

            const rawResults = await connection.query(query);

            const mapped = rawResults.map((r: any) => ({
                id: r.id,
                employee_id: r.employeeId,
                is_active: r.isActive,
                shift_range: r.shiftRange,
                shift: {
                    id: r.shift_id,
                    name: r.shift_name,
                    start_time: r.shift_startTime,
                    end_time: r.shift_endTime,
                    grace_minutes: r.shift_graceMinutes,
                    is_night_shift: r.shift_isNightShift,
                    timezone: r.shift_timezone
                },
                employee: {
                    id: r.user_id || r.employeeId,
                    first_name: r.employeeFirstName || "Employee",
                    last_name: r.employeeLastName || "",
                    employee_id: r.employeeCode || r.employeeId?.substring(0, 8),
                    department: r.department || "General",
                    designation: r.designation || "Staff",
                    email: r.email || "",
                    phone: r.phone || ""
                }
            }));

            return {
                success: true,
                message: "Today's shifts retrieved successfully",
                data: mapped
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || "Error retrieving today's shifts" },
                HttpStatus.BAD_REQUEST
            );
        }
    }

    async shiftWeeklyOff(req: any, dto: shiftWeeklyOffDto) {
        const queryRunner = this.datasource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const dbName = req.tenant.database_name;
            const connection = await this.connectionManager.getConnection(dbName);
            const shiftWeeklyOffRepo = connection.getRepository(ShiftWeeklyOff);

            const { shiftId, dayOfWeek, isFullDay } = dto;
            const weeklyOff = shiftWeeklyOffRepo.create({
                shift: { id: shiftId },
                day_of_week: dayOfWeek,
                is_full_day: isFullDay !== undefined ? isFullDay : true
            });

            await shiftWeeklyOffRepo.save(weeklyOff);
            await queryRunner.commitTransaction();

            return {
                success: true,
                message: 'Shift weekly off created'
            };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw new HttpException(
                { success: false, message: error.message },
                HttpStatus.BAD_REQUEST
            );
        } finally {
            await queryRunner.release();
        }
    }

    async getRoster(req: any, query: any = {}) {
        try {
            const dbName = req.tenant?.database_name || req.tenant?.data?.database_name || req.dbName || req.headers?.['x-tenant-db'] || req.headers?.['x-tenant'] || 'postgres';
            const connection = await this.connectionManager.getConnection(dbName);

            // 1. Calculate Date Range (Default: current week Monday to Sunday)
            let startDateStr = query.startDate || query.start_date || query.from;
            let endDateStr = query.endDate || query.end_date || query.to;

            if (!startDateStr || !endDateStr) {
                const now = new Date();
                const day = now.getDay();
                const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
                const monday = new Date(now);
                monday.setDate(diffToMonday);
                monday.setHours(0, 0, 0, 0);

                const sunday = new Date(monday);
                sunday.setDate(monday.getDate() + 6);
                sunday.setHours(23, 59, 59, 999);

                startDateStr = startDateStr || monday.toISOString().split('T')[0];
                endDateStr = endDateStr || sunday.toISOString().split('T')[0];
            }

            const start = new Date(startDateStr + 'T00:00:00.000Z');
            const end = new Date(endDateStr + 'T23:59:59.999Z');

            // Generate list of dates in the range
            const dateList: string[] = [];
            const curr = new Date(start);
            while (curr <= end) {
                dateList.push(curr.toISOString().split('T')[0]);
                curr.setDate(curr.getDate() + 1);
            }

            // 2. Fetch Employees
            const search = (query.search || '').trim().toLowerCase();
            const department = (query.department || query.departmentId || '').trim();

            let employeesQuery = `
                SELECT 
                    e.id, 
                    e.first_name, 
                    e.last_name, 
                    e.email,
                    ed.employee_id as "employeeCode",
                    COALESCE(ed.department, 'General') as department,
                    COALESCE(ed.designation, 'Staff') as designation
                FROM employees e
                LEFT JOIN employment_details ed ON ed."employeeId" = e.id
                WHERE e.is_active = true AND e.is_deleted = false
            `;
            const params: any[] = [];
            if (department) {
                params.push(`%${department}%`);
                employeesQuery += ` AND ed.department ILIKE $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                employeesQuery += ` AND (e.first_name ILIKE $${params.length} OR e.last_name ILIKE $${params.length} OR ed.employee_id ILIKE $${params.length} OR e.email ILIKE $${params.length})`;
            }
            employeesQuery += ` ORDER BY e.first_name ASC`;

            let employeeRows: any[] = [];
            try {
                employeeRows = await connection.query(employeesQuery, params);
            } catch (empErr) {
                // Fallback to tenant_users if employees query fails
                employeeRows = await connection.query(
                    `SELECT id, first_name, last_name, email, employee_id as "employeeCode", department, designation FROM tenant_users WHERE is_active = true AND is_deleted = false ORDER BY first_name ASC`
                );
            }

            // 3. Fetch active shifts & weekly offs
            const shiftRepo = connection.getRepository(Shift);
            const weeklyOffRepo = connection.getRepository(ShiftWeeklyOff);
            const allShifts = await shiftRepo.find({ where: { is_deleted: false } });
            const allWeeklyOffs = await weeklyOffRepo.find({ relations: ['shift'] });

            const weeklyOffMap = new Map<string, Set<number>>();
            for (const off of allWeeklyOffs) {
                if (off.shift?.id) {
                    if (!weeklyOffMap.has(off.shift.id)) {
                        weeklyOffMap.set(off.shift.id, new Set());
                    }
                    weeklyOffMap.get(off.shift.id)!.add(off.day_of_week);
                }
            }

            // 4. Fetch shift assignments
            const employeeShiftRows = await connection.query(`
                SELECT es.id, es.employee_id, es.shift_id, es.shift_range, es.is_active,
                       s.id as s_id, s.name as s_name, s.start_time as s_start_time, s.end_time as s_end_time,
                       s.is_night_shift as s_is_night_shift
                FROM employee_shifts es
                JOIN shifts s ON s.id = es.shift_id
                WHERE es.is_active = true AND s.is_deleted = false
            `);

            const employeeAssignmentMap = new Map<string, any>();
            for (const row of employeeShiftRows) {
                employeeAssignmentMap.set(String(row.employee_id), row);
            }

            // 5. Fetch approved shift requests in range
            let shiftRequests: any[] = [];
            try {
                shiftRequests = await connection.query(`
                    SELECT sr.id, sr.employee_id, sr.requested_shift_id, sr.date, sr.till, sr.status,
                           s.name as s_name, s.start_time as s_start_time, s.end_time as s_end_time, s.is_night_shift as s_is_night_shift
                    FROM shift_requests sr
                    JOIN shifts s ON s.id = sr.requested_shift_id
                    WHERE sr.status = 'Approved' AND sr.date <= $1 AND sr.till >= $2
                `, [endDateStr, startDateStr]);
            } catch (err) {}

            // 6. Build matrix for each employee and date
            const rosterList = employeeRows.map((emp: any) => {
                const empId = String(emp.id);
                const empName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || 'Employee';
                const empCode = emp.employeeCode || emp.employee_id || empId.substring(0, 8);
                const assigned = employeeAssignmentMap.get(empId);

                const schedule: Record<string, any> = {};

                for (const dateStr of dateList) {
                    const d = new Date(dateStr + 'T00:00:00.000Z');
                    const dayOfWeek = d.getUTCDay(); // 0 is Sun, 6 is Sat

                    // Check for approved shift request override
                    const reqOverride = shiftRequests.find(
                        r => String(r.employee_id) === empId && r.date <= dateStr && r.till >= dateStr
                    );

                    if (reqOverride) {
                        schedule[dateStr] = {
                            shiftId: reqOverride.requested_shift_id,
                            shiftName: reqOverride.s_name,
                            startTime: reqOverride.s_start_time,
                            endTime: reqOverride.s_end_time,
                            isNightShift: reqOverride.s_is_night_shift,
                            isOverride: true,
                            status: 'Scheduled'
                        };
                    } else if (assigned) {
                        const shiftId = assigned.shift_id;
                        const shiftOffs = weeklyOffMap.get(shiftId);
                        const isWeeklyOff = shiftOffs ? shiftOffs.has(dayOfWeek) : (dayOfWeek === 0 || dayOfWeek === 6);

                        if (isWeeklyOff) {
                            schedule[dateStr] = {
                                shiftId: null,
                                shiftName: 'Weekly Off',
                                startTime: null,
                                endTime: null,
                                isNightShift: false,
                                isWeeklyOff: true,
                                status: 'Off'
                            };
                        } else {
                            schedule[dateStr] = {
                                shiftId: assigned.s_id,
                                shiftName: assigned.s_name,
                                startTime: assigned.s_start_time,
                                endTime: assigned.s_end_time,
                                isNightShift: assigned.s_is_night_shift,
                                isWeeklyOff: false,
                                status: 'Scheduled'
                            };
                        }
                    } else {
                        // Unassigned employee
                        if (dayOfWeek === 0 || dayOfWeek === 6) {
                            schedule[dateStr] = {
                                shiftId: null,
                                shiftName: 'Weekly Off',
                                isWeeklyOff: true,
                                status: 'Off'
                            };
                        } else {
                            schedule[dateStr] = {
                                shiftId: null,
                                shiftName: 'Unassigned',
                                isWeeklyOff: false,
                                status: 'Unassigned'
                            };
                        }
                    }
                }

                return {
                    id: empId,
                    employeeId: empId,
                    name: empName,
                    code: empCode,
                    initials: ((emp.first_name?.[0] || '') + (emp.last_name?.[0] || '')).toUpperCase() || 'EM',
                    department: emp.department,
                    designation: emp.designation,
                    email: emp.email,
                    assignedShift: assigned ? {
                        id: assigned.s_id,
                        name: assigned.s_name,
                        startTime: assigned.s_start_time,
                        endTime: assigned.s_end_time
                    } : null,
                    schedule
                };
            });

            return {
                success: true,
                message: 'Shift roster retrieved successfully',
                data: rosterList,
                meta: {
                    startDate: startDateStr,
                    endDate: endDateStr,
                    totalEmployees: rosterList.length,
                    dateList
                }
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to retrieve shift roster' },
                HttpStatus.BAD_REQUEST
            );
        }
    }

    async getDashboard(req: any) {
        try {
            const dbName = req.tenant?.database_name || req.tenant?.data?.database_name || req.dbName || req.headers?.['x-tenant-db'] || req.headers?.['x-tenant'] || 'postgres';
            const connection = await this.connectionManager.getConnection(dbName);

            const shiftRepo = connection.getRepository(Shift);
            const totalShifts = await shiftRepo.count({ where: { is_deleted: false } });

            const [assignedCountRes] = await connection.query(`
                SELECT count(DISTINCT employee_id) as count FROM employee_shifts WHERE is_active = true
            `);

            let pendingRequestsCount = 0;
            let recentRequests: any[] = [];
            try {
                const reqRes = await connection.query(`
                    SELECT count(*) as count FROM shift_requests WHERE status = 'Requested'
                `);
                pendingRequestsCount = parseInt(reqRes[0]?.count || '0', 10);

                recentRequests = await connection.query(`
                    SELECT sr.id, sr.employee_id, sr.requested_shift_id, sr.date, sr.till, sr.description, sr.status, sr.created_at,
                           s.name as "shiftName"
                    FROM shift_requests sr
                    LEFT JOIN shifts s ON s.id = sr.requested_shift_id
                    ORDER BY sr.created_at DESC
                    LIMIT 5
                `);
            } catch (err) {}

            return {
                success: true,
                data: {
                    totalShifts,
                    assignedEmployees: parseInt(assignedCountRes?.count || '0', 10),
                    pendingRequests: pendingRequestsCount,
                    recentRequests
                }
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Failed to retrieve shift dashboard' },
                HttpStatus.BAD_REQUEST
            );
        }
    }
}
