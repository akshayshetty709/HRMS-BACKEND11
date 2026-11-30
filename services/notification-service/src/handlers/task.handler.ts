import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class TaskNotificationHandler {
  private readonly logger = new Logger(TaskNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const taskTitle = payload?.title || payload?.taskName || 'Assigned task';
    const dueDate = payload?.dueDate || payload?.due_date || 'Upcoming';

    this.logger.log(`[TaskHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'task.assigned': {
        const assignedUser = payload?.assignedTo || payload?.assigneeId || payload?.userId;
        if (assignedUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(assignedUser)],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'TASK',
              module: 'task',
              event: eventType,
              title: `Task Assigned: ${taskTitle}`,
              message: `You were assigned a new task: "${taskTitle}". Due date: ${dueDate}`,
              priority: Priority_Enum.NORMAL,
              entityType: 'task',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/taskmanagement',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'task.due':
      case 'task.overdue': {
        const assignedUser = payload?.assignedTo || payload?.assigneeId || payload?.userId;
        if (assignedUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(assignedUser)],
              actorUserId: actor?.userId,
              type: 'ALERT',
              category: 'TASK',
              module: 'task',
              event: eventType,
              title: `Task ${eventType === 'task.overdue' ? 'Overdue' : 'Due Soon'}: ${taskTitle}`,
              message: `Task "${taskTitle}" is ${eventType === 'task.overdue' ? 'overdue' : 'due today'}. Please review.`,
              priority: Priority_Enum.URGENT,
              entityType: 'task',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/taskmanagement',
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
