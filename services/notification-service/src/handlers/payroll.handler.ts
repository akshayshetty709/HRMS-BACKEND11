import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class PayrollNotificationHandler {
  private readonly logger = new Logger(PayrollNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const month = payload?.month || payload?.payPeriod || 'Current Month';
    const year = payload?.year || new Date().getFullYear();

    this.logger.log(`[PayrollHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'payroll.payslip.generated': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'PAYROLL',
              module: 'payroll',
              event: eventType,
              title: `Payslip Available: ${month} ${year}`,
              message: `Your payslip for ${month} ${year} is now ready for view and download.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'payslip',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/payroll/payslips',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'payroll.processing.completed': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['PAYROLL_ADMIN', 'HR_ADMIN', 'TENANT_OWNER'],
            actorUserId: actor?.userId,
            type: 'INFO',
            category: 'PAYROLL',
            module: 'payroll',
            event: eventType,
            title: `Payroll Processing Completed`,
            message: `Payroll cycle for ${month} ${year} was processed successfully for ${payload?.totalEmployees || 'all'} employees.`,
            priority: Priority_Enum.NORMAL,
            entityType: 'payroll_cycle',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/payroll/dashboard',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'payroll.processing.failed': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['PAYROLL_ADMIN', 'TENANT_OWNER'],
            actorUserId: actor?.userId,
            type: 'ALERT',
            category: 'PAYROLL',
            module: 'payroll',
            event: eventType,
            title: `Payroll Processing Failed: ${month} ${year}`,
            message: `Payroll processing encountered errors: ${payload?.errorMessage || 'Check payroll calculation logs'}`,
            priority: Priority_Enum.CRITICAL,
            entityType: 'payroll_cycle',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/payroll/dashboard',
            metadata: payload,
          },
          tenantId
        );
        break;
      }
    }
  }
}
