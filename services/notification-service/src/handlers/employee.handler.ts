import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class EmployeeNotificationHandler {
  private readonly logger = new Logger(EmployeeNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const employeeName = payload?.name || `${payload?.firstName || ''} ${payload?.lastName || ''}`.trim() || 'New Employee';
    const department = payload?.department || 'General';

    this.logger.log(`[EmployeeHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'employee.created':
      case 'employee.onboarding.completed': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['HR_ADMIN', 'HR_MANAGER', 'DEPARTMENT_MANAGER'],
            actorUserId: actor?.userId,
            type: 'INFO',
            category: 'ONBOARDING',
            module: 'employee',
            event: eventType,
            title: `Onboarding Complete: ${employeeName}`,
            message: `${employeeName} has completed employee onboarding in department ${department}.`,
            priority: Priority_Enum.NORMAL,
            entityType: 'employee',
            entityId: aggregate?.id || payload?.id,
            actionUrl: `/employees/employee-profile/${aggregate?.id || payload?.id || ''}`,
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'employee.document.expiring': {
        const targetUser = payload?.employeeId || payload?.employee_id;
        const docName = payload?.documentName || 'Document';
        const expiryDate = payload?.expiryDate || 'Soon';

        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              roles: ['HR_ADMIN'],
              actorUserId: actor?.userId,
              type: 'ALERT',
              category: 'GENERAL',
              module: 'document',
              event: eventType,
              title: `Document Expiring: ${docName}`,
              message: `Your document (${docName}) is set to expire on ${expiryDate}. Please upload an updated copy.`,
              priority: Priority_Enum.HIGH,
              entityType: 'employee_document',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/documentmanagement',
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
