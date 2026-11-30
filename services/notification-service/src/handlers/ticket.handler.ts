import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class TicketNotificationHandler {
  private readonly logger = new Logger(TicketNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const ticketId = payload?.ticketNumber || payload?.ticketCode || aggregate?.id || 'Ticket';
    const ticketTitle = payload?.title || payload?.subject || 'Support request';

    this.logger.log(`[TicketHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'ticket.created': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['HELPDESK_ADMIN', 'HR_ADMIN'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'HELPDESK',
            module: 'ticket',
            event: eventType,
            title: `New Ticket Created: #${ticketId}`,
            message: `${actor?.name || 'An employee'} submitted a new ticket: "${ticketTitle}". Priority: ${payload?.priority || 'Normal'}`,
            priority: Priority_Enum.NORMAL,
            entityType: 'ticket',
            entityId: aggregate?.id || payload?.id,
            actionUrl: `/helpdesk/tickets`,
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'ticket.assigned': {
        const assignedUser = payload?.assignedTo || payload?.assignedAgentId || payload?.agentId;
        if (assignedUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(assignedUser)],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'HELPDESK',
              module: 'ticket',
              event: eventType,
              title: `Ticket Assigned to You: #${ticketId}`,
              message: `You were assigned ticket #${ticketId}: "${ticketTitle}".`,
              priority: Priority_Enum.NORMAL,
              entityType: 'ticket',
              entityId: aggregate?.id || payload?.id,
              actionUrl: `/helpdesk/tickets`,
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'ticket.comment.created': {
        const recipients: string[] = [];
        if (payload?.createdBy && payload.createdBy !== actor?.userId) recipients.push(payload.createdBy);
        if (payload?.assignedTo && payload.assignedTo !== actor?.userId) recipients.push(payload.assignedTo);

        if (recipients.length > 0) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: recipients,
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'HELPDESK',
              module: 'ticket',
              event: eventType,
              title: `New Reply on Ticket #${ticketId}`,
              message: `${actor?.name || 'Someone'} commented: "${payload?.commentText || 'Check details'}"`,
              priority: Priority_Enum.NORMAL,
              entityType: 'ticket',
              entityId: aggregate?.id || payload?.id,
              actionUrl: `/helpdesk/tickets`,
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'ticket.resolved':
      case 'ticket.closed': {
        const creator = payload?.createdBy || payload?.userId || payload?.employeeId;
        if (creator) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(creator)],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'HELPDESK',
              module: 'ticket',
              event: eventType,
              title: `Ticket #${ticketId} Resolved`,
              message: `Your ticket "${ticketTitle}" has been marked as resolved.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'ticket',
              entityId: aggregate?.id || payload?.id,
              actionUrl: `/helpdesk/tickets`,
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
