import { Injectable, Logger } from '@nestjs/common';
import { NotificationService } from '../services/notification.service';
import { Priority_Enum } from '../enum/notification.enum';

@Injectable()
export class RecruitmentNotificationHandler {
  private readonly logger = new Logger(RecruitmentNotificationHandler.name);

  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: any) {
    const { eventType, tenantId, payload, actor, aggregate } = event;
    const candidateName = payload?.candidateName || payload?.name || 'Candidate';
    const jobRole = payload?.jobTitle || payload?.position || 'Open Role';

    this.logger.log(`[RecruitmentHandler] Processing ${eventType}`);

    switch (eventType) {
      case 'candidate.created': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['RECRUITER', 'HR_ADMIN', 'HR_MANAGER'],
            actorUserId: actor?.userId,
            type: 'INFO',
            category: 'GENERAL',
            module: 'recruitment',
            event: eventType,
            title: `New Candidate Applied: ${candidateName}`,
            message: `${candidateName} applied for ${jobRole}.`,
            priority: Priority_Enum.NORMAL,
            entityType: 'candidate',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/recruitment',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'interview.scheduled': {
        const interviewers = payload?.interviewers || payload?.interviewerIds || [];
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            users: Array.isArray(interviewers) ? interviewers.map(String) : [],
            roles: ['RECRUITER'],
            actorUserId: actor?.userId,
            type: 'REQUEST',
            category: 'GENERAL',
            module: 'recruitment',
            event: eventType,
            title: `Interview Scheduled: ${candidateName}`,
            message: `Interview scheduled with ${candidateName} for ${jobRole} on ${payload?.scheduledTime || 'Scheduled Time'}.`,
            priority: Priority_Enum.HIGH,
            entityType: 'interview',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/recruitment',
            metadata: payload,
          },
          tenantId
        );
        break;
      }

      case 'offer.accepted': {
        await this.notificationService.processDomainEvent(
          {
            tenantId,
            roles: ['HR_ADMIN', 'HR_MANAGER', 'RECRUITER'],
            actorUserId: actor?.userId,
            type: 'APPROVAL',
            category: 'ONBOARDING',
            module: 'recruitment',
            event: eventType,
            title: `Job Offer Accepted: ${candidateName}`,
            message: `${candidateName} has accepted the offer for ${jobRole}. Joining date: ${payload?.joiningDate || 'Upcoming'}.`,
            priority: Priority_Enum.HIGH,
            entityType: 'offer',
            entityId: aggregate?.id || payload?.id,
            actionUrl: '/onboarding/hired-candidates',
            metadata: payload,
          },
          tenantId
        );
        break;
      }
    }
  }
}
