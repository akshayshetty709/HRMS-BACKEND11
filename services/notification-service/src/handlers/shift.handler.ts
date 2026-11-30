import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class ShiftNotificationHandler {
  private readonly logger = new Logger(ShiftNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const employeeName = payload?.employeeName || payload?.employee_name || 'An employee';
    const shiftName = payload?.shiftName || payload?.shift_name || payload?.name || 'Shift';
    const effectiveDate = payload?.effectiveDate || payload?.effective_date || payload?.date || 'Upcoming';

    this.logger.log(`[ShiftHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'shift.request.created': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            recipientType: 'REPORTING_MANAGER',
            employeeId: payload?.employeeId || payload?.employee_id || actor?.employeeId,
            roles: ['HR_ADMIN', 'HR_MANAGER'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'SHIFT',
            module: 'shift',
            event: eventType,
            title: `Shift Request: ${employeeName}`,
            message: `${employeeName} requested shift change to ${shiftName} effective ${effectiveDate}. Reason: ${payload?.reason || 'Schedule adjustment'}`,
            priority: Priority_Enum.NORMAL,
            entityType: 'shift_request',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/shift/requests',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'shift.request.approved': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'APPROVAL',
              category: 'SHIFT',
              module: 'shift',
              event: eventType,
              title: `Shift Request Approved`,
              message: `Your shift request for ${shiftName} starting ${effectiveDate} has been approved.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'shift_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/shift/roster',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'shift.request.rejected': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'REJECTION',
              category: 'SHIFT',
              module: 'shift',
              event: eventType,
              title: `Shift Request Rejected`,
              message: `Your shift request for ${shiftName} was rejected. Reason: ${payload?.rejectionReason || payload?.reason || 'Not approved'}`,
              priority: Priority_Enum.HIGH,
              entityType: 'shift_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/shift/requests',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'shift.assigned': {
        const targetUser = payload?.employeeId || payload?.employee_id;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'SHIFT',
              module: 'shift',
              event: eventType,
              title: `New Shift Assigned: ${shiftName}`,
              message: `You have been assigned to ${shiftName} starting ${effectiveDate}.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'shift_assignment',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/shift/roster',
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
