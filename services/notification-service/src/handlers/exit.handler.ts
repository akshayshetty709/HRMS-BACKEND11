import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class ExitNotificationHandler {
  private readonly logger = new Logger(ExitNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const employeeName = payload?.employeeName || payload?.employee_name || 'An employee';

    this.logger.log(`[ExitHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'exit.request.created': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            recipientType: 'REPORTING_MANAGER',
            employeeId: payload?.employeeId || payload?.employee_id || actor?.employeeId,
            roles: ['HR_ADMIN', 'HR_MANAGER'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'OFFBOARDING',
            module: 'exit',
            event: eventType,
            title: `Resignation Submitted: ${employeeName}`,
            message: `${employeeName} submitted a resignation request with proposed last working day: ${payload?.lastWorkingDay || payload?.lwd || 'Upcoming'}.`,
            priority: Priority_Enum.HIGH,
            entityType: 'exit_request',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/offboarding/pipeline',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'exit.approved': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'APPROVAL',
              category: 'OFFBOARDING',
              module: 'exit',
              event: eventType,
              title: `Resignation Processed`,
              message: `Your resignation request has been accepted. Last working day: ${payload?.lastWorkingDay || 'Confirmed'}.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'exit_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/offboarding/pipeline',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'exit.settlement.completed': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              roles: ['PAYROLL_ADMIN', 'HR_ADMIN'],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'OFFBOARDING',
              module: 'exit',
              event: eventType,
              title: `Full & Final Settlement Completed`,
              message: `Exit settlement for ${employeeName} has been processed.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'exit_settlement',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/offboarding/pipeline',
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
