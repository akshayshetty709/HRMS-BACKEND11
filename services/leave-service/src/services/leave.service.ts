import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { LeaveRequests, LeaveRequestStatus } from "../entities/leave_requests.entity";
import { LeaveTypes } from "../entities/leave_types.entity";
import { LeaveBalance } from "../entities/leave_balance.entity";
import { PublicHolidays } from "../entities/public_holidays.entity";
import { RestrictedLeavePeriods } from "../entities/restricted_leave_periods.entity";
import { LeaveApprovalRules } from "../entities/leave_approval_rules.entity";
import { LeavePolicy, AccrualType } from "../entities/leave_policies.entity";

import { EventBusService } from "../kafka/event-bus.service";
import { randomUUID } from "crypto";

@Injectable()
export class LeaveService {
  constructor(
    private connectionManager: ConnectionManagerService,
    private eventBus: EventBusService
  ) {}

  private calculateWorkingDays(startDateStr: string | Date, endDateStr: string | Date, isHalfDay: boolean = false): number {
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 1;
    if (end < start) return 0;

    let count = 0;
    const cur = new Date(start);
    while (cur <= end) {
      const day = cur.getDay();
      if (day !== 0 && day !== 6) { // Exclude Sun (0) and Sat (6)
        count++;
      }
      cur.setDate(cur.getDate() + 1);
    }

    if (count === 0) count = 1; // Minimum 1 day if weekend selected
    return isHalfDay ? 0.5 : count;
  }

  // --- LEAVE REQUESTS ---

  async getLeaveRequests(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveRequests);

    const user = req.user;
    const userRoles = user?.roles || [user?.role || "EMPLOYEE"];
    const userPermissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isSuperAdmin =
      userRoles.includes("SUPER_ADMIN") ||
      userRoles.includes("PLATFORM_SUPER_ADMIN") ||
      userRoles.includes("TENANT_OWNER") ||
      userRoles.includes("HR_ADMIN");

    const page = Math.max(1, parseInt(query.page || "1", 10));
    const limit = Math.max(1, parseInt(query.limit || "10", 10));
    const skip = (page - 1) * limit;

    const qb = repo.createQueryBuilder("lr")
      .leftJoinAndSelect("lr.leave_type", "lt");

    // RBAC Scope Filtering & Authorized Approvals
    const isAdminOrHR =
      isSuperAdmin ||
      userRoles.includes("TENANT_OWNER") ||
      userRoles.includes("SUPERADMIN") ||
      userRoles.includes("ADMIN") ||
      userRoles.includes("HR") ||
      userRoles.includes("HR_ADMIN") ||
      userRoles.includes("HR_MANAGER") ||
      userPermissions.includes("leave.manage") ||
      userPermissions.includes("leave.admin");

    const isApprover =
      userRoles.includes("MANAGER") ||
      userRoles.includes("REPORTING_MANAGER") ||
      userRoles.includes("DEPARTMENT_MANAGER") ||
      userRoles.includes("TEAM_LEAD") ||
      userPermissions.includes("leave.approve");

    if (!isAdminOrHR) {
      if (isApprover) {
        if (user.department) {
          qb.andWhere("(lr.department = :dept OR lr.employee_id = :userId)", {
            dept: user.department,
            userId: user.userId || user.sub,
          });
        }
      } else {
        // Employee default scope = SELF
        const userId = user.userId || user.sub;
        qb.andWhere("lr.employee_id = :empId", { empId: userId });
      }
    }

    // Search filter
    if (query.search) {
      const s = `%${query.search.toLowerCase()}%`;
      qb.andWhere(
        "(LOWER(lr.employee_name) LIKE :s OR LOWER(lr.reason) LIKE :s OR LOWER(lt.name) LIKE :s)",
        { s }
      );
    }

    // Status filter
    if (query.status && query.status !== "all") {
      const statuses = Array.isArray(query.status)
        ? query.status
        : query.status.split(",").map((st: string) => st.trim().toLowerCase());
      qb.andWhere("LOWER(lr.status) IN (:...statuses)", { statuses });
    }

    // Department filter
    if (query.department) {
      qb.andWhere("lr.department = :dept", { dept: query.department });
    }

    // Leave Type filter
    if (query.leaveTypeId) {
      qb.andWhere("lt.id = :ltId", { ltId: query.leaveTypeId });
    }

    // Specific Employee filter
    if (query.employeeId) {
      qb.andWhere("lr.employee_id = :eId", { eId: query.employeeId });
    }

    // Date range filter
    if (query.startDate) {
      qb.andWhere("lr.start_date >= :sDate", { sDate: query.startDate });
    }
    if (query.endDate) {
      qb.andWhere("lr.end_date <= :eDate", { eDate: query.endDate });
    }

    // Sorting
    const sortField = query.sortBy || "applied_on";
    const sortOrder = (query.sortOrder || "DESC").toUpperCase() as "ASC" | "DESC";
    if (sortField === "leaveType") {
      qb.orderBy("lt.name", sortOrder);
    } else {
      qb.orderBy(`lr.${sortField}`, sortOrder);
    }

    qb.skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    // Query employees and employment_details from the same database
    let enrichedItems = items;
    try {
      const empIds = items.map((i) => i.employee_id).filter(Boolean);
      if (empIds.length > 0) {
        const empQuery = await connection.query(
          `SELECT e.id, e.first_name, e.last_name, e.email, e.phone,
                  ed."employeeId" AS employee_code, ed.department, ed.designation
           FROM employees e
           LEFT JOIN employment_details ed ON ed.employee_id = e.id
           WHERE e.id = ANY($1::uuid[])`,
          [empIds]
        );
        const empMap = new Map(empQuery.map((r: any) => [r.id, r]));

        enrichedItems = items.map((item) => {
          const emp: any = empMap.get(item.employee_id);
          const firstName = emp?.first_name || item.employee_name?.split(" ")[0] || "";
          const lastName = emp?.last_name || item.employee_name?.split(" ").slice(1).join(" ") || "";
          const fullName = (firstName && lastName ? `${firstName} ${lastName}` : firstName || item.employee_name || "Employee").trim();
          const code = emp?.employee_code || (item as any).employee_code;
          const dept = emp?.department || item.department;
          const desig = emp?.designation || item.designation;

          return {
            ...item,
            employee_name: fullName,
            FullName: fullName,
            employee_code: code,
            department: dept,
            designation: desig,
            employee: {
              id: item.employee_id,
              first_name: firstName,
              last_name: lastName,
              FullName: fullName,
              email: emp?.email || item.employee_email,
              phone: emp?.phone,
              employeeId: code,
              department: dept,
              designation: desig,
            },
          };
        });
      }
    } catch (e) {
      console.warn("Direct employee relation lookup skipped:", e);
    }

    return {
      success: true,
      data: enrichedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getMyLeaveRequests(req: any, query: any) {
    const user = req.user;
    const userId = user.userId || user.sub;
    return this.getLeaveRequests(req, { ...query, employeeId: userId });
  }

  async getLeaveStats(req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);
    const holidayRepo = connection.getRepository(PublicHolidays);

    const todayStr = new Date().toISOString().split("T")[0];

    const [totalPending, totalApproved, totalRejected, totalCancelled, onLeaveToday, upcomingHolidays] =
      await Promise.all([
        reqRepo.count({ where: [{ status: "requested" }, { status: "pending" }] }),
        reqRepo.count({ where: { status: "approved" } }),
        reqRepo.count({ where: { status: "rejected" } }),
        reqRepo.count({ where: { status: "cancelled" } }),
        reqRepo
          .createQueryBuilder("lr")
          .where("lr.status = :st", { st: "approved" })
          .andWhere("lr.start_date <= :today AND lr.end_date >= :today", { today: todayStr })
          .getCount(),
        holidayRepo
          .createQueryBuilder("h")
          .where("h.start_date >= :today", { today: todayStr })
          .orderBy("h.start_date", "ASC")
          .take(5)
          .getMany(),
      ]);

    return {
      success: true,
      data: {
        pendingRequests: totalPending,
        approvedLeaves: totalApproved,
        rejectedLeaves: totalRejected,
        cancelledLeaves: totalCancelled,
        employeesOnLeaveToday: onLeaveToday,
        upcomingHolidays,
      },
    };
  }

  async applyLeave(req: any, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);
    const typeRepo = connection.getRepository(LeaveTypes);
    const balanceRepo = connection.getRepository(LeaveBalance);

    const user = req.user;
    const employeeId = dto.employeeId || user.userId || user.sub;
    const tenantId = req.tenant?.id || user.tenantId || "00000000-0000-0000-0000-000000000000";

    const leaveType = await typeRepo.findOne({ where: { id: dto.leaveTypeId } });
    if (!leaveType) {
      throw new NotFoundException("Leave type not found");
    }

    const totalDays = this.calculateWorkingDays(dto.startDate, dto.endDate, Boolean(dto.isHalfDay));
    if (totalDays <= 0) {
      throw new BadRequestException("End date cannot be earlier than start date");
    }

    // Check balance if leave balance tracking exists
    const balance = await balanceRepo.findOne({
      where: { employee_id: employeeId, leave_type: { id: leaveType.id } },
    });

    if (balance && Number(balance.available) < totalDays && !leaveType.allow_negative) {
      throw new BadRequestException(
        `Insufficient leave balance. Available: ${balance.available} days, Requested: ${totalDays} days`
      );
    }

    const leaveReq = reqRepo.create({
      tenant_id: tenantId,
      employee_id: employeeId,
      employee_name: dto.employeeName || `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
      employee_email: dto.employeeEmail || user.email,
      department: dto.department || user.department,
      designation: dto.designation || user.designation,
      leave_type: leaveType,
      start_date: dto.startDate,
      end_date: dto.endDate,
      is_half_day: Boolean(dto.isHalfDay),
      total_days: totalDays,
      reason: dto.reason,
      attachment_url: dto.attachmentUrl,
      status: LeaveRequestStatus.REQUESTED,
      applied_on: new Date(),
    });

    const saved = await reqRepo.save(leaveReq);

    // Asynchronous domain event publish to Kafka
    try {
      await this.eventBus.publish(
        "hrms.leave.events",
        {
          eventId: randomUUID(),
          eventType: "leave.request.created",
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: String(tenantId || dbName || "default"),
          correlationId: req.headers?.["x-correlation-id"] || randomUUID(),
          actor: {
            userId: user.userId || user.sub,
            employeeId: employeeId,
            role: user.role,
            name: saved.employee_name,
            email: saved.employee_email,
          },
          source: { service: "leave-service" },
          aggregate: { type: "leave_request", id: String(saved.id) },
          payload: {
            id: saved.id,
            employeeId: saved.employee_id,
            employeeName: saved.employee_name,
            employeeEmail: saved.employee_email,
            leaveTypeId: leaveType.id,
            leaveTypeName: leaveType.name,
            startDate: saved.start_date,
            endDate: saved.end_date,
            totalDays: saved.total_days,
            reason: saved.reason,
            department: saved.department,
            designation: saved.designation,
            status: saved.status,
          },
        },
        saved.id
      );
    } catch (evtErr: any) {
      console.warn(`[LeaveService] Kafka publish warning: ${evtErr.message}`);
    }

    return { success: true, message: "Leave request submitted successfully", data: saved };
  }

  async updateLeave(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);
    const typeRepo = connection.getRepository(LeaveTypes);

    const leaveReq = await reqRepo.findOne({ where: { id }, relations: ["leave_type"] });
    if (!leaveReq) throw new NotFoundException("Leave request not found");

    if (leaveReq.status === "approved" || leaveReq.status === "rejected") {
      throw new BadRequestException("Cannot edit a processed leave request");
    }

    if (dto.leaveTypeId) {
      const lt = await typeRepo.findOne({ where: { id: dto.leaveTypeId } });
      if (lt) leaveReq.leave_type = lt;
    }

    if (dto.startDate) leaveReq.start_date = dto.startDate;
    if (dto.endDate) leaveReq.end_date = dto.endDate;
    if (dto.isHalfDay !== undefined) leaveReq.is_half_day = Boolean(dto.isHalfDay);
    if (dto.reason !== undefined) leaveReq.reason = dto.reason;
    if (dto.attachmentUrl !== undefined) leaveReq.attachment_url = dto.attachmentUrl;

    leaveReq.total_days = this.calculateWorkingDays(
      leaveReq.start_date,
      leaveReq.end_date,
      leaveReq.is_half_day
    );

    const updated = await reqRepo.save(leaveReq);
    return { success: true, message: "Leave request updated", data: updated };
  }

  async approveLeave(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);
    const balanceRepo = connection.getRepository(LeaveBalance);

    const leaveReq = await reqRepo.findOne({ where: { id }, relations: ["leave_type"] });
    if (!leaveReq) throw new NotFoundException("Leave request not found");

    const user = req.user;
    leaveReq.status = LeaveRequestStatus.APPROVED;
    leaveReq.approved_by = user.userId || user.sub;
    leaveReq.approved_by_name = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;
    leaveReq.approved_on = new Date();

    await reqRepo.save(leaveReq);

    // Update balance
    if (leaveReq.leave_type?.id) {
      const balance = await balanceRepo.findOne({
        where: { employee_id: leaveReq.employee_id, leave_type: { id: leaveReq.leave_type.id } },
      });
      if (balance) {
        balance.used = Number(balance.used || 0) + Number(leaveReq.total_days);
        balance.available = Math.max(0, Number(balance.available || 0) - Number(leaveReq.total_days));
        await balanceRepo.save(balance);
      }
    }

    try {
      await this.eventBus.publish(
        "hrms.leave.events",
        {
          eventId: randomUUID(),
          eventType: "leave.request.approved",
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: String(dbName || req.tenant?.id || "default"),
          correlationId: req.headers?.["x-correlation-id"] || randomUUID(),
          actor: {
            userId: user?.userId || user?.sub,
            role: user?.role,
            name: leaveReq.approved_by_name,
          },
          source: { service: "leave-service" },
          aggregate: { type: "leave_request", id: String(leaveReq.id) },
          payload: {
            id: leaveReq.id,
            employeeId: leaveReq.employee_id,
            employeeName: leaveReq.employee_name,
            leaveTypeName: leaveReq.leave_type?.name || "leave",
            startDate: leaveReq.start_date,
            endDate: leaveReq.end_date,
            totalDays: leaveReq.total_days,
            status: "approved",
          },
        },
        leaveReq.id
      );
    } catch (e: any) {}

    return { success: true, message: "Leave request approved successfully", data: leaveReq };
  }

  async rejectLeave(req: any, id: string, dto: { reason: string }) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);

    const leaveReq = await reqRepo.findOne({ where: { id }, relations: ["leave_type"] });
    if (!leaveReq) throw new NotFoundException("Leave request not found");

    leaveReq.status = LeaveRequestStatus.REJECTED;
    leaveReq.rejection_reason = dto.reason || "Not approved";

    await reqRepo.save(leaveReq);

    try {
      await this.eventBus.publish(
        "hrms.leave.events",
        {
          eventId: randomUUID(),
          eventType: "leave.request.rejected",
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: String(dbName || req.tenant?.id || "default"),
          correlationId: req.headers?.["x-correlation-id"] || randomUUID(),
          actor: {
            userId: req.user?.userId || req.user?.sub,
            role: req.user?.role,
          },
          source: { service: "leave-service" },
          aggregate: { type: "leave_request", id: String(leaveReq.id) },
          payload: {
            id: leaveReq.id,
            employeeId: leaveReq.employee_id,
            employeeName: leaveReq.employee_name,
            leaveTypeName: leaveReq.leave_type?.name || "leave",
            startDate: leaveReq.start_date,
            endDate: leaveReq.end_date,
            totalDays: leaveReq.total_days,
            rejectionReason: leaveReq.rejection_reason,
            status: "rejected",
          },
        },
        leaveReq.id
      );
    } catch (e: any) {}

    return { success: true, message: "Leave request rejected", data: leaveReq };
  }

  async cancelLeave(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);
    const balanceRepo = connection.getRepository(LeaveBalance);

    const leaveReq = await reqRepo.findOne({ where: { id }, relations: ["leave_type"] });
    if (!leaveReq) throw new NotFoundException("Leave request not found");

    const wasApproved = leaveReq.status === "approved";
    leaveReq.status = LeaveRequestStatus.CANCELLED;
    leaveReq.cancelled_by = req.user?.userId || req.user?.sub;
    leaveReq.cancelled_on = new Date();

    await reqRepo.save(leaveReq);

    // Restore balance if it was approved previously
    if (wasApproved && leaveReq.leave_type?.id) {
      const balance = await balanceRepo.findOne({
        where: { employee_id: leaveReq.employee_id, leave_type: { id: leaveReq.leave_type.id } },
      });
      if (balance) {
        balance.used = Math.max(0, Number(balance.used || 0) - Number(leaveReq.total_days));
        balance.available = Number(balance.available || 0) + Number(leaveReq.total_days);
        await balanceRepo.save(balance);
      }
    }

    try {
      await this.eventBus.publish(
        "hrms.leave.events",
        {
          eventId: randomUUID(),
          eventType: "leave.request.cancelled",
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          tenantId: String(dbName || req.tenant?.id || "default"),
          correlationId: req.headers?.["x-correlation-id"] || randomUUID(),
          actor: {
            userId: req.user?.userId || req.user?.sub,
            role: req.user?.role,
          },
          source: { service: "leave-service" },
          aggregate: { type: "leave_request", id: String(leaveReq.id) },
          payload: {
            id: leaveReq.id,
            employeeId: leaveReq.employee_id,
            employeeName: leaveReq.employee_name,
            leaveTypeName: leaveReq.leave_type?.name || "leave",
            startDate: leaveReq.start_date,
            endDate: leaveReq.end_date,
            totalDays: leaveReq.total_days,
            status: "cancelled",
          },
        },
        leaveReq.id
      );
    } catch (e: any) {}

    return { success: true, message: "Leave request cancelled", data: leaveReq };
  }

  async deleteLeave(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const reqRepo = connection.getRepository(LeaveRequests);
    await reqRepo.delete({ id });
    return { success: true, message: "Leave request deleted" };
  }

  async bulkApprove(req: any, ids: string[]) {
    for (const id of ids) {
      await this.approveLeave(req, id);
    }
    return { success: true, message: `${ids.length} leave requests approved` };
  }

  async bulkReject(req: any, ids: string[], reason: string) {
    for (const id of ids) {
      await this.rejectLeave(req, id, { reason });
    }
    return { success: true, message: `${ids.length} leave requests rejected` };
  }

  async bulkDelete(req: any, ids: string[]) {
    for (const id of ids) {
      await this.deleteLeave(req, id);
    }
    return { success: true, message: `${ids.length} leave requests deleted` };
  }

  // --- LEAVE BALANCES ---

  async getLeaveBalances(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveBalance);

    const user = req.user;
    const userRoles = user?.roles || [user?.role || "EMPLOYEE"];
    const isSuperAdmin =
      userRoles.includes("SUPER_ADMIN") ||
      userRoles.includes("PLATFORM_SUPER_ADMIN") ||
      userRoles.includes("TENANT_OWNER") ||
      userRoles.includes("HR_ADMIN");

    const page = Math.max(1, parseInt(query.page || "1", 10));
    const limit = Math.max(1, parseInt(query.limit || "10", 10));
    const skip = (page - 1) * limit;

    const qb = repo.createQueryBuilder("lb").leftJoinAndSelect("lb.leave_type", "lt");

    if (!isSuperAdmin) {
      const userId = user.userId || user.sub;
      qb.andWhere("lb.employee_id = :eId", { eId: userId });
    }

    if (query.employeeId) {
      qb.andWhere("lb.employee_id = :empId", { empId: query.employeeId });
    }

    if (query.leaveTypeId) {
      qb.andWhere("lt.id = :ltId", { ltId: query.leaveTypeId });
    }

    qb.skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    // Query employees and employment_details from the same database
    let enrichedItems = items;
    try {
      const empIds = items.map((i) => i.employee_id).filter(Boolean);
      if (empIds.length > 0) {
        const empQuery = await connection.query(
          `SELECT e.id, e.first_name, e.last_name, e.email, e.phone,
                  ed."employeeId" AS employee_code, ed.department, ed.designation
           FROM employees e
           LEFT JOIN employment_details ed ON ed.employee_id = e.id
           WHERE e.id = ANY($1::uuid[])`,
          [empIds]
        );
        const empMap = new Map(empQuery.map((r: any) => [r.id, r]));

        enrichedItems = items.map((item) => {
          const emp: any = empMap.get(item.employee_id);
          const firstName = emp?.first_name || "";
          const lastName = emp?.last_name || "";
          const fullName = (firstName && lastName ? `${firstName} ${lastName}` : firstName || "Employee").trim();
          const code = emp?.employee_code;
          const dept = emp?.department;
          const desig = emp?.designation;

          return {
            ...item,
            employee_name: fullName,
            FullName: fullName,
            employee_code: code,
            department: dept,
            designation: desig,
            employee: {
              id: item.employee_id,
              first_name: firstName,
              last_name: lastName,
              FullName: fullName,
              email: emp?.email,
              phone: emp?.phone,
              employeeId: code,
              department: dept,
              designation: desig,
            },
          };
        });
      }
    } catch (e) {
      console.warn("Direct employee relation lookup skipped in balances:", e);
    }

    return {
      success: true,
      data: enrichedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async assignLeaveBalance(req: any, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const balanceRepo = connection.getRepository(LeaveBalance);
    const typeRepo = connection.getRepository(LeaveTypes);

    const tenantId = req.tenant?.id || "00000000-0000-0000-0000-000000000000";
    const leaveType = await typeRepo.findOne({ where: { id: dto.leaveTypeId } });
    if (!leaveType) throw new NotFoundException("Leave type not found");

    const year = dto.year || new Date().getFullYear();
    const days = Number(dto.days || dto.available || 10);
    const carryforward = Number(dto.carryforward || 0);

    const employeeIds: string[] = Array.isArray(dto.employeeIds)
      ? dto.employeeIds
      : [dto.employeeId];

    const results: any[] = [];
    for (const empId of employeeIds) {
      let existing = await balanceRepo.findOne({
        where: { employee_id: empId, leave_type: { id: leaveType.id }, year },
      });

      if (existing) {
        existing.available = days;
        existing.opening_balance = days;
        existing.accrued = carryforward;
        existing.updated_at = new Date();
        await balanceRepo.save(existing);
        results.push(existing);
      } else {
        const created = balanceRepo.create({
          tenant_id: tenantId,
          employee_id: empId,
          leave_type: leaveType,
          year,
          opening_balance: days,
          accrued: carryforward,
          used: 0,
          available: days,
        });
        const saved = await balanceRepo.save(created);
        results.push(saved);
      }
    }

    return { success: true, message: "Leave assigned successfully", data: results };
  }

  async updateLeaveBalance(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveBalance);

    const balance = await repo.findOne({ where: { id }, relations: ["leave_type"] });
    if (!balance) throw new NotFoundException("Leave balance not found");

    if (dto.available !== undefined) balance.available = Number(dto.available);
    if (dto.used !== undefined) balance.used = Number(dto.used);
    if (dto.opening_balance !== undefined) balance.opening_balance = Number(dto.opening_balance);
    if (dto.accrued !== undefined) balance.accrued = Number(dto.accrued);

    const updated = await repo.save(balance);
    return { success: true, message: "Leave balance updated", data: updated };
  }

  async deleteLeaveBalance(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    await connection.getRepository(LeaveBalance).delete({ id });
    return { success: true, message: "Leave balance removed" };
  }

  // --- PUBLIC HOLIDAYS ---

  async getPublicHolidays(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(PublicHolidays);

    const qb = repo.createQueryBuilder("h");
    if (query.search) {
      qb.andWhere("LOWER(h.name) LIKE :s", { s: `%${query.search.toLowerCase()}%` });
    }
    if (query.year) {
      qb.andWhere("EXTRACT(YEAR FROM h.start_date) = :yr", { yr: query.year });
    }

    qb.orderBy("h.start_date", "ASC");
    const holidays = await qb.getMany();

    return { success: true, data: holidays };
  }

  async createPublicHoliday(req: any, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(PublicHolidays);
    const tenantId = req.tenant?.id || "00000000-0000-0000-0000-000000000000";

    const holiday = repo.create({
      tenant_id: tenantId,
      name: dto.name,
      start_date: dto.startDate,
      end_date: dto.endDate || dto.startDate,
      is_recurring: Boolean(dto.isRecurring),
      description: dto.description,
      applicable_location_id: dto.applicableLocationId,
      applicable_location_name: dto.applicableLocationName,
      applicable_department_id: dto.applicableDepartmentId,
      applicable_department_name: dto.applicableDepartmentName,
      is_active: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
    });

    const saved = await repo.save(holiday);
    return { success: true, message: "Holiday created", data: saved };
  }

  async updatePublicHoliday(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(PublicHolidays);

    const holiday = await repo.findOne({ where: { id } });
    if (!holiday) throw new NotFoundException("Holiday not found");

    if (dto.name) holiday.name = dto.name;
    if (dto.startDate) holiday.start_date = dto.startDate;
    if (dto.endDate) holiday.end_date = dto.endDate;
    if (dto.isRecurring !== undefined) holiday.is_recurring = Boolean(dto.isRecurring);
    if (dto.description !== undefined) holiday.description = dto.description;
    if (dto.isActive !== undefined) holiday.is_active = Boolean(dto.isActive);

    const updated = await repo.save(holiday);
    return { success: true, message: "Holiday updated", data: updated };
  }

  async deletePublicHoliday(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    await connection.getRepository(PublicHolidays).delete({ id });
    return { success: true, message: "Holiday deleted" };
  }

  // --- RESTRICTED LEAVE PERIODS ---

  async getRestrictedPeriods(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(RestrictedLeavePeriods);

    const qb = repo.createQueryBuilder("rp");
    if (query.search) {
      qb.andWhere("(LOWER(rp.name) LIKE :s OR LOWER(rp.reason) LIKE :s)", {
        s: `%${query.search.toLowerCase()}%`,
      });
    }

    qb.orderBy("rp.start_date", "ASC");
    const periods = await qb.getMany();
    return { success: true, data: periods };
  }

  async createRestrictedPeriod(req: any, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(RestrictedLeavePeriods);
    const tenantId = req.tenant?.id || "00000000-0000-0000-0000-000000000000";

    const period = repo.create({
      tenant_id: tenantId,
      name: dto.name,
      start_date: dto.startDate,
      end_date: dto.endDate,
      reason: dto.reason,
      applicable_departments: dto.applicableDepartments || [],
      applicable_locations: dto.applicableLocations || [],
      applicable_leave_types: dto.applicableLeaveTypes || [],
      is_active: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
    });

    const saved = await repo.save(period);
    return { success: true, message: "Restricted period created", data: saved };
  }

  async updateRestrictedPeriod(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(RestrictedLeavePeriods);

    const period = await repo.findOne({ where: { id } });
    if (!period) throw new NotFoundException("Restricted period not found");

    if (dto.name) period.name = dto.name;
    if (dto.startDate) period.start_date = dto.startDate;
    if (dto.endDate) period.end_date = dto.endDate;
    if (dto.reason !== undefined) period.reason = dto.reason;
    if (dto.applicableDepartments) period.applicable_departments = dto.applicableDepartments;
    if (dto.applicableLocations) period.applicable_locations = dto.applicableLocations;
    if (dto.applicableLeaveTypes) period.applicable_leave_types = dto.applicableLeaveTypes;
    if (dto.isActive !== undefined) period.is_active = Boolean(dto.isActive);

    const updated = await repo.save(period);
    return { success: true, message: "Restricted period updated", data: updated };
  }

  async deleteRestrictedPeriod(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    await connection.getRepository(RestrictedLeavePeriods).delete({ id });
    return { success: true, message: "Restricted period deleted" };
  }

  // --- LEAVE TYPES CATALOG ---

  async getLeaveTypes(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveTypes);

    const count = await repo.count();
    if (count === 0) {
      await this.seedDefaultLeaveTypes(dbName, req.tenant?.id || "00000000-0000-0000-0000-000000000000");
    }

    const qb = repo.createQueryBuilder("lt");
    if (query.search) {
      qb.andWhere("(LOWER(lt.name) LIKE :s OR LOWER(lt.code) LIKE :s)", {
        s: `%${query.search.toLowerCase()}%`,
      });
    }

    qb.orderBy("lt.name", "ASC");
    const types = await qb.getMany();
    return { success: true, data: types };
  }

  async createLeaveType(req: any, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveTypes);
    const tenantId = req.tenant?.id || "00000000-0000-0000-0000-000000000000";

    const isPaid = dto.paymentType === "PAID" || dto.isPaid !== false;
    const leaveType = repo.create({
      tenant_id: tenantId,
      name: dto.name,
      code: dto.code || dto.name.toUpperCase().replace(/\s+/g, "_"),
      description: dto.description,
      is_paid: isPaid,
      payment_type: isPaid ? "PAID" : "UNPAID",
      total_days: Number(dto.totalDays || 10),
      max_per_year: Number(dto.totalDays || 10),
      allow_half_day: Boolean(dto.allowHalfDay),
      approval_required: dto.approvalRequired !== false,
      carry_forward: Boolean(dto.carryForward),
      max_carry_forward_days: Number(dto.maxCarryForwardDays || 0),
      is_encashable: Boolean(dto.isEncashable),
      max_encashable_days: Number(dto.maxEncashableDays || 0),
      applicable_gender: dto.applicableGender || "ALL",
      applicable_employee_type: dto.applicableEmployeeType || "ALL",
      applicable_departments: dto.applicableDepartments || [],
      applicable_locations: dto.applicableLocations || [],
      min_employment_period_months: Number(dto.minEmploymentPeriodMonths || 0),
      max_consecutive_days: Number(dto.maxConsecutiveDays || 30),
      requires_document: Boolean(dto.requiresDocument),
      requires_reason: Boolean(dto.requiresReason),
      is_active: dto.isActive !== false,
    });

    const saved = await repo.save(leaveType);
    return { success: true, message: "Leave type created", data: saved };
  }

  async updateLeaveType(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveTypes);

    const lt = await repo.findOne({ where: { id } });
    if (!lt) throw new NotFoundException("Leave type not found");

    if (dto.name) lt.name = dto.name;
    if (dto.description !== undefined) lt.description = dto.description;
    if (dto.paymentType) {
      lt.payment_type = dto.paymentType;
      lt.is_paid = dto.paymentType === "PAID";
    }
    if (dto.totalDays !== undefined) {
      lt.total_days = Number(dto.totalDays);
      lt.max_per_year = Number(dto.totalDays);
    }
    if (dto.allowHalfDay !== undefined) lt.allow_half_day = Boolean(dto.allowHalfDay);
    if (dto.approvalRequired !== undefined) lt.approval_required = Boolean(dto.approvalRequired);
    if (dto.carryForward !== undefined) lt.carry_forward = Boolean(dto.carryForward);
    if (dto.maxCarryForwardDays !== undefined) lt.max_carry_forward_days = Number(dto.maxCarryForwardDays);
    if (dto.isEncashable !== undefined) lt.is_encashable = Boolean(dto.isEncashable);
    if (dto.maxEncashableDays !== undefined) lt.max_encashable_days = Number(dto.maxEncashableDays);
    if (dto.applicableGender) lt.applicable_gender = dto.applicableGender;
    if (dto.applicableEmployeeType) lt.applicable_employee_type = dto.applicableEmployeeType;
    if (dto.applicableDepartments) lt.applicable_departments = dto.applicableDepartments;
    if (dto.applicableLocations) lt.applicable_locations = dto.applicableLocations;
    if (dto.requiresDocument !== undefined) lt.requires_document = Boolean(dto.requiresDocument);
    if (dto.requiresReason !== undefined) lt.requires_reason = Boolean(dto.requiresReason);
    if (dto.isActive !== undefined) lt.is_active = Boolean(dto.isActive);

    const updated = await repo.save(lt);
    return { success: true, message: "Leave type updated", data: updated };
  }

  async deleteLeaveType(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveTypes);
    const reqRepo = connection.getRepository(LeaveRequests);

    // Check if referenced
    const count = await reqRepo.count({ where: { leave_type: { id } } });
    if (count > 0) {
      // Soft deactivate
      await repo.update({ id }, { is_active: false });
      return { success: true, message: "Leave type deactivated (historical records preserved)" };
    }

    await repo.delete({ id });
    return { success: true, message: "Leave type deleted" };
  }

  async seedDefaultLeaveTypes(dbName: string, tenantId: string) {
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveTypes);

    const defaults = [
      {
        name: "Maternity Leave",
        code: "MATERNITY",
        description: "Statutory maternity leave for mothers",
        payment_type: "UNPAID",
        is_paid: false,
        total_days: 90,
        approval_required: true,
        carry_forward: false,
        is_encashable: false,
        applicable_gender: "FEMALE",
      },
      {
        name: "Sick Leave",
        code: "SICK",
        description: "Medical leave for health recovery",
        payment_type: "PAID",
        is_paid: true,
        total_days: 10,
        approval_required: true,
        carry_forward: false,
        is_encashable: false,
        requires_document: true,
      },
      {
        name: "Casual Leave",
        code: "CASUAL",
        description: "Planned personal or vacation leave",
        payment_type: "PAID",
        is_paid: true,
        total_days: 14,
        approval_required: true,
        carry_forward: true,
        max_carry_forward_days: 5,
        is_encashable: true,
        max_encashable_days: 5,
      },
      {
        name: "Compensatory Leave",
        code: "COMPENSATORY",
        description: "Compensatory off earned by working extra on weekends/holidays",
        payment_type: "PAID",
        is_paid: true,
        total_days: 5,
        approval_required: true,
        carry_forward: false,
        is_encashable: false,
      },
    ];

    for (const d of defaults) {
      const existing = await repo.findOne({ where: [{ code: d.code }, { name: d.name }] });
      if (!existing) {
        const item = repo.create({
          tenant_id: tenantId,
          name: d.name,
          code: d.code,
          description: d.description,
          payment_type: d.payment_type,
          is_paid: d.is_paid,
          total_days: d.total_days,
          max_per_year: d.total_days,
          approval_required: d.approval_required,
          carry_forward: d.carry_forward,
          max_carry_forward_days: (d as any).max_carry_forward_days || 0,
          is_encashable: d.is_encashable,
          max_encashable_days: (d as any).max_encashable_days || 0,
          applicable_gender: (d as any).applicable_gender || "ALL",
          is_active: true,
        });
        await repo.save(item);
      }
    }
  }

  // --- MULTIPLE APPROVAL RULES ---

  async getApprovalRules(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveApprovalRules);

    const count = await repo.count();
    if (count === 0) {
      const defaultRule = repo.create({
        tenant_id: req.tenant?.id || "00000000-0000-0000-0000-000000000000",
        name: "Standard Hierarchy Workflow",
        approver_type: "ROLE",
        is_sequential: true,
        minimum_approvals: 2,
        is_active: true,
        levels: [
          { level: 1, approverType: "TEAM_LEAD", approverRole: "TEAM_LEAD", description: "Direct reporting lead" },
          { level: 2, approverType: "DEPARTMENT_MANAGER", approverRole: "DEPARTMENT_MANAGER", description: "Department head" },
          { level: 3, approverType: "HR_MANAGER", approverRole: "HR_MANAGER", description: "HR final sign-off" },
        ],
      });
      await repo.save(defaultRule);
    }

    const rules = await repo.find({ order: { name: "ASC" } });
    return { success: true, data: rules };
  }

  async createApprovalRule(req: any, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveApprovalRules);
    const tenantId = req.tenant?.id || "00000000-0000-0000-0000-000000000000";

    const rule = repo.create({
      tenant_id: tenantId,
      name: dto.name,
      leave_type_id: dto.leaveTypeId,
      leave_type_name: dto.leaveTypeName,
      approver_type: dto.approverType || "ROLE",
      levels: dto.levels || [],
      is_sequential: dto.isSequential !== false,
      minimum_approvals: Number(dto.minimumApprovals || 1),
      is_active: dto.isActive !== false,
    });

    const saved = await repo.save(rule);
    return { success: true, message: "Approval rule created", data: saved };
  }

  async updateApprovalRule(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(LeaveApprovalRules);

    const rule = await repo.findOne({ where: { id } });
    if (!rule) throw new NotFoundException("Approval rule not found");

    if (dto.name) rule.name = dto.name;
    if (dto.leaveTypeId !== undefined) rule.leave_type_id = dto.leaveTypeId;
    if (dto.leaveTypeName !== undefined) rule.leave_type_name = dto.leaveTypeName;
    if (dto.approverType) rule.approver_type = dto.approverType;
    if (dto.levels) rule.levels = dto.levels;
    if (dto.isSequential !== undefined) rule.is_sequential = Boolean(dto.isSequential);
    if (dto.minimumApprovals !== undefined) rule.minimum_approvals = Number(dto.minimumApprovals);
    if (dto.isActive !== undefined) rule.is_active = Boolean(dto.isActive);

    const updated = await repo.save(rule);
    return { success: true, message: "Approval rule updated", data: updated };
  }

  async deleteApprovalRule(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    await connection.getRepository(LeaveApprovalRules).delete({ id });
    return { success: true, message: "Approval rule deleted" };
  }

  // --- LEAVE POLICIES CRUD ---

  async getLeavePolicies(req: any, query: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);

    let sql = `
      SELECT lp.*, lt.name as leave_type_name, lt.code as leave_type_code, lt.payment_type
      FROM leave_policy lp
      LEFT JOIN leave_types lt ON lp.leave_type_id = lt.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (query?.search) {
      params.push(`%${query.search.toLowerCase()}%`);
      sql += ` AND (LOWER(lt.name) LIKE $${params.length} OR LOWER(lt.code) LIKE $${params.length})`;
    }

    sql += ` ORDER BY lp.created_at DESC`;

    const rawPolicies = await connection.query(sql, params).catch(() => []);
    const policies = rawPolicies.map((p: any) => ({
      id: p.id,
      tenant_id: p.tenant_id,
      accrual_type: p.accrual_type,
      accrual_value: Number(p.accrual_value),
      max_balance: Number(p.max_balance),
      max_days_per_request: Number(p.max_days_per_request),
      carry_forward: Boolean(p.carry_forward),
      carry_forward_limit: Number(p.carry_forward_limit),
      applies_after_days: Number(p.applies_after_days),
      is_active: Boolean(p.is_active),
      created_at: p.created_at,
      updated_at: p.updated_at,
      leave_type: {
        id: p.leave_type_id,
        name: p.leave_type_name || "Leave Type",
        code: p.leave_type_code || "LEAVE",
        payment_type: p.payment_type || "PAID",
      },
    }));

    return {
      success: true,
      data: policies,
      total: policies.length,
    };
  }

  async createLeavePolicy(req: any, dto: any) {
    try {
      const dbName = req.dbName || req.tenant?.database_name;
      const connection = await this.connectionManager.getConnection(dbName);
      const tenantId = req.tenant?.id || "bloomtech";

      const typeCheck = await connection.query(
        "SELECT id, name, code, payment_type FROM leave_types WHERE id = $1 LIMIT 1",
        [dto.leaveTypeId]
      );

      if (!typeCheck || typeCheck.length === 0) {
        throw new NotFoundException("Selected leave type does not exist");
      }

      const leaveType = typeCheck[0];

      const rows = await connection.query(
        `INSERT INTO leave_policy (
          id, tenant_id, leave_type_id, accrual_type, accrual_value, max_balance,
          max_days_per_request, carry_forward, carry_forward_limit, applies_after_days, is_active, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW()
        ) RETURNING *`,
        [
          tenantId,
          dto.leaveTypeId,
          dto.accrualType || "monthly",
          Number(dto.accrualValue || 1.25),
          Number(dto.maxBalance || 20),
          Number(dto.maxDaysPerRequest || 5),
          Boolean(dto.carryForward),
          Number(dto.carryForwardLimit || 0),
          Number(dto.appliesAfterDays || 0),
          dto.isActive !== false,
        ]
      );

      const saved = rows[0];

      return {
        success: true,
        message: "Leave policy configured successfully",
        data: {
          ...saved,
          leave_type: leaveType,
        },
      };
    } catch (err: any) {
      console.error("Create Leave Policy Error:", err);
      throw new BadRequestException(err?.message || "Failed to create leave policy");
    }
  }

  async updateLeavePolicy(req: any, id: string, dto: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);

    const check = await connection.query("SELECT * FROM leave_policy WHERE id = $1 LIMIT 1", [id]);
    if (!check || check.length === 0) throw new NotFoundException("Leave policy not found");

    const current = check[0];
    const updated = await connection.query(
      `UPDATE leave_policy SET
        accrual_type = $1,
        accrual_value = $2,
        max_balance = $3,
        max_days_per_request = $4,
        carry_forward = $5,
        carry_forward_limit = $6,
        applies_after_days = $7,
        is_active = $8,
        updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        dto.accrualType || current.accrual_type,
        dto.accrualValue !== undefined ? Number(dto.accrualValue) : current.accrual_value,
        dto.maxBalance !== undefined ? Number(dto.maxBalance) : current.max_balance,
        dto.maxDaysPerRequest !== undefined ? Number(dto.maxDaysPerRequest) : current.max_days_per_request,
        dto.carryForward !== undefined ? Boolean(dto.carryForward) : current.carry_forward,
        dto.carryForwardLimit !== undefined ? Number(dto.carryForwardLimit) : current.carry_forward_limit,
        dto.appliesAfterDays !== undefined ? Number(dto.appliesAfterDays) : current.applies_after_days,
        dto.isActive !== undefined ? Boolean(dto.isActive) : current.is_active,
        id,
      ]
    );

    return {
      success: true,
      message: "Leave policy updated successfully",
      data: updated[0],
    };
  }

  async deleteLeavePolicy(req: any, id: string) {
    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    await connection.query("DELETE FROM leave_policy WHERE id = $1", [id]);
    return {
      success: true,
      message: "Leave policy removed successfully",
    };
  }

  // --- COUNTRY PUBLIC HOLIDAY PROVIDER / SUGGESTIONS & IMPORT ---

  async getCountryHolidaySuggestions(countryCode: string = "US", year: number = 2026) {
    const code = countryCode.toUpperCase();
    const holidaysByCountry: Record<string, Array<{ name: string; date: string; description: string; type: string }>> = {
      US: [
        { name: "New Year's Day", date: `${year}-01-01`, description: "Federal Holiday", type: "National" },
        { name: "Martin Luther King Jr. Day", date: `${year}-01-19`, description: "Federal Holiday celebrating MLK", type: "National" },
        { name: "Presidents' Day", date: `${year}-02-16`, description: "Washington's Birthday", type: "National" },
        { name: "Memorial Day", date: `${year}-05-25`, description: "Honoring military service members", type: "National" },
        { name: "Juneteenth National Independence Day", date: `${year}-06-19`, description: "Federal Holiday", type: "National" },
        { name: "Independence Day", date: `${year}-07-04`, description: "4th of July Celebration", type: "National" },
        { name: "Labor Day", date: `${year}-09-07`, description: "Honoring American workers", type: "National" },
        { name: "Columbus Day / Indigenous Peoples' Day", date: `${year}-10-12`, description: "Federal Holiday", type: "National" },
        { name: "Veterans Day", date: `${year}-11-11`, description: "Honoring military veterans", type: "National" },
        { name: "Thanksgiving Day", date: `${year}-11-26`, description: "Traditional harvest celebration", type: "National" },
        { name: "Christmas Day", date: `${year}-12-25`, description: "Christmas celebration", type: "Religious/Public" },
      ],
      IN: [
        { name: "Republic Day", date: `${year}-01-26`, description: "National Holiday", type: "National" },
        { name: "Maha Shivratri", date: `${year}-02-15`, description: "Religious Holiday", type: "Religious" },
        { name: "Holi Festival of Colors", date: `${year}-03-04`, description: "Spring Festival", type: "Festival" },
        { name: "Id-ul-Fitr (Ramadan Eid)", date: `${year}-03-21`, description: "Islamic Holiday", type: "Religious" },
        { name: "Good Friday", date: `${year}-04-03`, description: "Christian Observance", type: "Religious" },
        { name: "Independence Day", date: `${year}-08-15`, description: "Indian Independence Day", type: "National" },
        { name: "Janmashtami", date: `${year}-09-04`, description: "Lord Krishna Birthday", type: "Religious" },
        { name: "Mahatma Gandhi Jayanti", date: `${year}-10-02`, description: "Gandhi Jayanti", type: "National" },
        { name: "Dussehra (Vijayadashami)", date: `${year}-10-20`, description: "Victory of Good over Evil", type: "Festival" },
        { name: "Diwali (Deepavali)", date: `${year}-11-08`, description: "Festival of Lights", type: "Festival" },
        { name: "Guru Nanak Jayanti", date: `${year}-11-24`, description: "Sikh Festival", type: "Religious" },
        { name: "Christmas Day", date: `${year}-12-25`, description: "Christmas Celebration", type: "Public" },
      ],
      UK: [
        { name: "New Year's Day", date: `${year}-01-01`, description: "Bank Holiday", type: "Bank Holiday" },
        { name: "Good Friday", date: `${year}-04-03`, description: "Bank Holiday", type: "Bank Holiday" },
        { name: "Easter Monday", date: `${year}-04-06`, description: "Bank Holiday", type: "Bank Holiday" },
        { name: "Early May Bank Holiday", date: `${year}-05-04`, description: "Spring Bank Holiday", type: "Bank Holiday" },
        { name: "Spring Bank Holiday", date: `${year}-05-25`, description: "Late May Bank Holiday", type: "Bank Holiday" },
        { name: "Summer Bank Holiday", date: `${year}-08-31`, description: "August Bank Holiday", type: "Bank Holiday" },
        { name: "Christmas Day", date: `${year}-12-25`, description: "Bank Holiday", type: "Bank Holiday" },
        { name: "Boxing Day", date: `${year}-12-26`, description: "Bank Holiday", type: "Bank Holiday" },
      ],
      CA: [
        { name: "New Year's Day", date: `${year}-01-01`, description: "Statutory Holiday", type: "National" },
        { name: "Family Day", date: `${year}-02-16`, description: "Provincial Holiday", type: "Provincial" },
        { name: "Good Friday", date: `${year}-04-03`, description: "Statutory Holiday", type: "National" },
        { name: "Victoria Day", date: `${year}-05-18`, description: "Statutory Holiday", type: "National" },
        { name: "Canada Day", date: `${year}-07-01`, description: "National Holiday", type: "National" },
        { name: "Civic Holiday", date: `${year}-08-03`, description: "Provincial Holiday", type: "Provincial" },
        { name: "Labour Day", date: `${year}-09-07`, description: "Statutory Holiday", type: "National" },
        { name: "National Day for Truth and Reconciliation", date: `${year}-09-30`, description: "Federal Holiday", type: "National" },
        { name: "Thanksgiving Day", date: `${year}-10-12`, description: "Statutory Holiday", type: "National" },
        { name: "Remembrance Day", date: `${year}-11-11`, description: "Statutory Holiday", type: "National" },
        { name: "Christmas Day", date: `${year}-12-25`, description: "Statutory Holiday", type: "National" },
        { name: "Boxing Day", date: `${year}-12-26`, description: "Statutory Holiday", type: "National" },
      ],
      AU: [
        { name: "New Year's Day", date: `${year}-01-01`, description: "National Public Holiday", type: "National" },
        { name: "Australia Day", date: `${year}-01-26`, description: "National Holiday", type: "National" },
        { name: "Good Friday", date: `${year}-04-03`, description: "Public Holiday", type: "National" },
        { name: "Easter Monday", date: `${year}-04-06`, description: "Public Holiday", type: "National" },
        { name: "Anzac Day", date: `${year}-04-25`, description: "Commemorative Public Holiday", type: "National" },
        { name: "King's Birthday", date: `${year}-06-08`, description: "Public Holiday", type: "National" },
        { name: "Labour Day", date: `${year}-10-05`, description: "State Public Holiday", type: "Regional" },
        { name: "Christmas Day", date: `${year}-12-25`, description: "Public Holiday", type: "National" },
        { name: "Boxing Day", date: `${year}-12-26`, description: "Public Holiday", type: "National" },
      ],
      SG: [
        { name: "New Year's Day", date: `${year}-01-01`, description: "Public Holiday", type: "National" },
        { name: "Chinese New Year (Day 1)", date: `${year}-02-17`, description: "Public Holiday", type: "Cultural" },
        { name: "Chinese New Year (Day 2)", date: `${year}-02-18`, description: "Public Holiday", type: "Cultural" },
        { name: "Hari Raya Puasa", date: `${year}-03-21`, description: "Public Holiday", type: "Religious" },
        { name: "Good Friday", date: `${year}-04-03`, description: "Public Holiday", type: "Religious" },
        { name: "Labour Day", date: `${year}-05-01`, description: "Public Holiday", type: "National" },
        { name: "Vesak Day", date: `${year}-05-31`, description: "Public Holiday", type: "Religious" },
        { name: "Hari Raya Haji", date: `${year}-05-27`, description: "Public Holiday", type: "Religious" },
        { name: "National Day", date: `${year}-08-09`, description: "Singapore National Day", type: "National" },
        { name: "Deepavali", date: `${year}-11-08`, description: "Public Holiday", type: "Cultural" },
        { name: "Christmas Day", date: `${year}-12-25`, description: "Public Holiday", type: "Public" },
      ],
      AE: [
        { name: "New Year's Day", date: `${year}-01-01`, description: "Official Holiday", type: "National" },
        { name: "Eid Al Fitr (3 Days)", date: `${year}-03-20`, description: "Islamic Celebration", type: "Religious" },
        { name: "Arafat Day", date: `${year}-05-26`, description: "Islamic Holiday", type: "Religious" },
        { name: "Eid Al Adha", date: `${year}-05-27`, description: "Feast of Sacrifice", type: "Religious" },
        { name: "Islamic New Year", date: `${year}-06-16`, description: "Hijri New Year", type: "Religious" },
        { name: "Prophet Muhammad Birthday", date: `${year}-08-25`, description: "Mawlid al-Nabi", type: "Religious" },
        { name: "Commemoration Day", date: `${year}-11-30`, description: "National Memorial", type: "National" },
        { name: "UAE National Day", date: `${year}-12-02`, description: "55th National Day", type: "National" },
      ]
    };

    const suggestions = holidaysByCountry[code] || holidaysByCountry.US;

    return {
      success: true,
      country: code,
      year,
      data: suggestions,
      total: suggestions.length,
    };
  }

  async importCountryHolidays(req: any, selectedHolidays: any[], countryCode?: string) {
    if (!Array.isArray(selectedHolidays) || selectedHolidays.length === 0) {
      throw new BadRequestException("No holidays selected for import");
    }

    const dbName = req.dbName || req.tenant?.database_name;
    const connection = await this.connectionManager.getConnection(dbName);
    const repo = connection.getRepository(PublicHolidays);
    const tenantId = req.tenant?.id || "00000000-0000-0000-0000-000000000000";

    const imported: any[] = [];
    for (const h of selectedHolidays) {
      const existing = await repo.findOne({
        where: {
          name: h.name,
          start_date: h.date || h.startDate,
        },
      });

      if (!existing) {
        const item = repo.create({
          tenant_id: tenantId,
          name: h.name,
          start_date: h.date || h.startDate,
          end_date: h.endDate || h.date || h.startDate,
          is_recurring: Boolean(h.isRecurring),
          description: h.description || `Official statutory holiday (${countryCode || "Statutory"})`,
          is_active: true,
        });
        const saved = await repo.save(item);
        imported.push(saved);
      }
    }

    return {
      success: true,
      message: `Successfully imported ${imported.length} country holiday(s) into tenant calendar`,
      data: imported,
      importedCount: imported.length,
    };
  }

}
