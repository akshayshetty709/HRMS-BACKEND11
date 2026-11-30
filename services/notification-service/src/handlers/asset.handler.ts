import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class AssetNotificationHandler {
  private readonly logger = new Logger(AssetNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const assetName = payload?.assetName || payload?.name || payload?.categoryName || 'Asset';
    const employeeName = payload?.employeeName || payload?.employee_name || 'An employee';

    this.logger.log(`[AssetHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'asset.request.created': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['ASSET_ADMIN', 'IT_ADMIN', 'HR_ADMIN'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'ASSET',
            module: 'asset',
            event: eventType,
            title: `Asset Request: ${employeeName}`,
            message: `${employeeName} requested ${assetName}. Reason: ${payload?.reason || 'Work equipment'}`,
            priority: Priority_Enum.NORMAL,
            entityType: 'asset_request',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/asset/requests',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'asset.request.approved': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'APPROVAL',
              category: 'ASSET',
              module: 'asset',
              event: eventType,
              title: `Asset Request Approved`,
              message: `Your request for ${assetName} has been approved.`,
              priority: Priority_Enum.NORMAL,
              entityType: 'asset_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/asset/requests',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'asset.request.rejected': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'REJECTION',
              category: 'ASSET',
              module: 'asset',
              event: eventType,
              title: `Asset Request Rejected`,
              message: `Your request for ${assetName} was rejected. Reason: ${payload?.reason || 'Not available'}`,
              priority: Priority_Enum.HIGH,
              entityType: 'asset_request',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/asset/requests',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'asset.assigned': {
        const targetUser = payload?.employeeId || payload?.employee_id || payload?.userId;
        if (targetUser) {
          await this.notificationService.processDomainEvent(
            {
              tenantId,
              users: [String(targetUser)],
              actorUserId: actor?.userId,
              type: 'INFO',
              category: 'ASSET',
              module: 'asset',
              event: eventType,
              title: `Asset Assigned: ${assetName}`,
              message: `You have been allocated ${assetName} (Asset Tag: ${payload?.assetTag || 'Assigned'}).`,
              priority: Priority_Enum.NORMAL,
              entityType: 'asset_allocation',
              entityId: aggregate?.id || payload?.id,
              actionUrl: '/asset/history',
              metadata: payload,
            },
            tenantId
          );
        }
        break;
      }

      case 'asset.maintenance.due': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['ASSET_ADMIN', 'IT_ADMIN'],
            actorUserId: actor?.userId,
            type: 'ALERT',
            category: 'ASSET',
            module: 'asset',
            event: eventType,
            title: `Asset Maintenance Due: ${assetName}`,
            message: `Scheduled maintenance is due for ${assetName} (${payload?.assetTag || 'Asset'}).`,
            priority: Priority_Enum.HIGH,
            entityType: 'asset',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/asset/dashboard',
            metadata: payload,
          },
          tenantId
        );
        break;
      }
    }
  }
}
