import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class LeaveNotificationHandler {
  private readonly logger = new Logger(LeaveNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const employeeName = payload?.employeeName || payload?.employee_name || 'An employee';
    const leaveType = payload?.leaveTypeName || payload?.leave_type?.name || 'leave';
    const totalDays = payload?.totalDays || payload?.total_days || 1;
    const startDate = payload?.startDate || payload?.start_date;
    const endDate = payload?.endDate || payload?.end_date;
    const reason = payload?.reason ? ` (${payload.reason})` : '';

    this.logger.log(`[LeaveHandler] Processing ${eventType} for leave ${aggregate?.id}`);

    switch (eventType) {
      case 'leave.request.created': {
        // Resolve reporting manager + HR managers
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            recipientType: 'REPORTING_MANAGER',
            employeeId: payload?.employeeId || payload?.employee_id || actor?.employeeId,
            roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'LEAVE',
            module: 'leave',
            event: eventType,
            title: `New Leave Request: ${employeeName}`,
            message: `${employeeName} requested ${totalDays} day(s) of ${leaveType} from ${startDate} to ${endDate}${reason}`,
            priority: Priority_Enum.NORMAL,
            entityType: 'leave_request',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/leave/requests',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'leave.request.approved': {
        // Notify the employee
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'APPROVAL',
              category: 'LEAVE',
              module: 'leave',
              event: eventType,
              title: `Leave Request Approved`,
              message: `Your ${leaveType} request for ${startDate} to ${endDate} (${totalDays} day(s)) has been approved.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'leave_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/leave/my-requests',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'leave.request.rejected': {
        // Notify the employee
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        const rejectReason = payload?.rejectionReason || payload?.rejection_reason || 'Not approved';
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'REJECTION',
              category: 'LEAVE',
              module: 'leave',
              event: eventType,
              title: `Leave Request Rejected`,
              message: `Your ${leaveType} request for ${startDate} to ${endDate} was rejected. Reason: ${rejectReason}`,
              priority: Priority_Enum.HIGH,
              entityType: 'leave_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/leave/my-requests',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'leave.request.cancelled': {
        // Notify manager & HR
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            recipientType: 'REPORTING_MANAGER',
            employeeId: payload?.employeeId || payload?.employee_id || actor?.employeeId,
            roles: ['HR_ADMIN'],
            actorUserId: actor?.userId,
            type: 'INFO',
            category: 'LEAVE',
            module: 'leave',
            event: eventType,
            title: `Leave Request Cancelled: ${employeeName}`,
            message: `${employeeName} cancelled their ${leaveType} request for ${startDate} to ${endDate}.`,
            priority: Priority_Enum.LOW,
            entityType: 'leave_request',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/leave/requests',
            metadata: payload,
          },
          tenantId
        );
        break;
      }
    }
  }
}
