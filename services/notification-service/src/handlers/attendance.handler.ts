import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class AttendanceNotificationHandler {
  private readonly logger = new Logger(AttendanceNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const employeeName = payload?.employeeName || payload?.employee_name || 'An employee';
    const date = payload?.date || new Date().toISOString().split('T')[0];

    this.logger.log(`[AttendanceHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'attendance.missed_clockout': {
        const targetUser = payload?.employeeId || payload?.employee_id || actor?.employeeId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              roles: ['HR_ADMIN'],
              actorUserId: actor?.userId,
              type: 'ALERT',
              category: 'ATTENDANCE',
              module: 'attendance',
              event: eventType,
              title: `Missed Clock-Out Detected`,
              message: `You have an open attendance session on ${date} without a clock-out. Please regularize your attendance.`,
              priority: Priority_Enum.HIGH,
              entityType: 'attendance_record',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/attendance/regularization',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'attendance.regularization.created': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            recipientType: 'REPORTING_MANAGER',
            employeeId: payload?.employeeId || payload?.employee_id || actor?.employeeId,
            roles: ['HR_ADMIN', 'HR_MANAGER'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'ATTENDANCE',
            module: 'attendance',
            event: eventType,
            title: `Attendance Regularization: ${employeeName}`,
            message: `${employeeName} requested regularization for ${date}. Reason: ${payload?.reason || 'Shift adjustment'}`,
            priority: Priority_Enum.NORMAL,
            entityType: 'regularization_request',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/attendance/requests',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'attendance.regularization.approved': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'APPROVAL',
              category: 'ATTENDANCE',
              module: 'attendance',
              event: eventType,
              title: `Regularization Approved`,
              message: `Your attendance regularization for ${date} was approved.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'regularization_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/attendance/my-attendance',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'attendance.regularization.rejected': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'REJECTION',
              category: 'ATTENDANCE',
              module: 'attendance',
              event: eventType,
              title: `Regularization Rejected`,
              message: `Your attendance regularization for ${date} was rejected. Reason: ${payload?.reason || 'Not approved'}`,
              priority: Priority_Enum.HIGH,
              entityType: 'regularization_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/attendance/my-attendance',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'attendance.overtime.generated': {
        const targetUser = payload?.employeeId || payload?.employee_id;
        const hours = payload?.hours || payload?.overtimeHours || '0';
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              roles: ['PAYROLL_ADMIN', 'HR_ADMIN'],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'ATTENDANCE',
              module: 'attendance',
              event: eventType,
              title: `Overtime Logged: ${hours} hrs`,
              message: `${hours} hours of overtime logged on ${date} for ${employeeName}.`,
              priority: Priority_Enum.LOW,
              entityType: 'overtime_record',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/attendance/logs',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }
    }
  }
}
