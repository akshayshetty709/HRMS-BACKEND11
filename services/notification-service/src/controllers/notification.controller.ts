import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Feature } from "src/decorators/feature.decorator";
import { LogDto } from "src/dto/log.dto";
import { 
    BulkNotificationActionDto, NotificationDomainEventDto, 
    NotificationDto, QueryNotificationDto 
} from "src/dto/notification.dto";
import { PreferenceDto } from "src/dto/preference.dto";
import { RetryQueueDto } from "src/dto/retry_rueue.dto";
import { TemplateDto } from "src/dto/template.dto";
import { JwtAuthGuard } from "src/guards/jwt_auth.guard";
import { PermissionGuard } from "src/guards/permission.guard";
import { SubscriptionGuard } from "src/guards/subscription.guard";
import { TenantGuard } from "src/guards/tenant.guard";
import { NotificationService } from "src/services/notification.service";

@Controller()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionGuard)
export class NotificationController {
    constructor(private readonly service: NotificationService) {}

    private resolveContext(req: any) {
        const userId = (
            req.user?.sub ||
            req.user?.userId ||
            req.user?.id ||
            req.user?.employee_id ||
            req.headers?.['x-user-id'] ||
            req.query?.userId ||
            req.query?.user_id
        ) as string;

        const tenantId = (
            req.tenant?.database_name ||
            req.tenant?.data?.database_name ||
            req.tenant?.id ||
            req.dbName ||
            req.headers?.['x-tenant-db'] ||
            req.headers?.['x-tenant'] ||
            req.headers?.['x-tenant-id'] ||
            req.query?.tenantId ||
            req.query?.tenant_id
        ) as string;

        return { userId, tenantId };
    }

    // --- USER NOTIFICATIONS REST ENDPOINTS ---

    @Get()
    async getNotificationsRoot(@Req() req: any, @Query() query: QueryNotificationDto) {
        const { userId, tenantId } = this.resolveContext(req);
        const targetUserId = userId || (query as any)?.userId;
        return this.service.getUserNotifications(targetUserId, tenantId, query);
    }

    @Get('notifications')
    async getNotifications(@Req() req: any, @Query() query: QueryNotificationDto) {
        const { userId, tenantId } = this.resolveContext(req);
        const targetUserId = userId || (query as any)?.userId;
        return this.service.getUserNotifications(targetUserId, tenantId, query);
    }

    @Get('notification')
    async getNotificationAlias(@Req() req: any, @Query() query: QueryNotificationDto) {
        const { userId, tenantId } = this.resolveContext(req);
        const targetUserId = userId || (query as any)?.userId;
        return this.service.getUserNotifications(targetUserId, tenantId, query);
    }

    @Get('notifications/unread-count')
    async getUnreadCount(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.getUnreadCount(userId, tenantId);
    }

    @Get('notification/unread-count')
    async getUnreadCountAlias(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.getUnreadCount(userId, tenantId);
    }

    @Get('unread-count')
    async getUnreadCountDirect(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.getUnreadCount(userId, tenantId);
    }

    @Post('notifications/event')
    async triggerDomainEvent(@Req() req: any, @Body() dto: NotificationDomainEventDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.processDomainEvent(dto, tenantId);
    }

    @Post('notification/event')
    async triggerDomainEventAlias(@Req() req: any, @Body() dto: NotificationDomainEventDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.processDomainEvent(dto, tenantId);
    }

    @Post('event')
    async triggerDomainEventDirect(@Req() req: any, @Body() dto: NotificationDomainEventDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.processDomainEvent(dto, tenantId);
    }

    @Post(['notifications', 'notification', 'NotificationCreate'])
    async createNotification(@Req() req: any, @Body() dto: NotificationDto) {
        const { tenantId, userId } = this.resolveContext(req);
        if (!dto.tenant_id && tenantId) dto.tenant_id = tenantId;
        if (!dto.recipient_user_id && userId) dto.recipient_user_id = userId;
        return this.service.notificationCreate(dto, tenantId);
    }

    @Post('notifications/:id/read')
    async markAsReadPost(@Req() req: any, @Param('id') id: string) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.markAsRead(id, userId, tenantId);
    }

    @Patch('notifications/:id/read')
    async markAsReadPatch(@Req() req: any, @Param('id') id: string) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.markAsRead(id, userId, tenantId);
    }

    @Post('notification/:id/read')
    async markAsReadAlias(@Req() req: any, @Param('id') id: string) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.markAsRead(id, userId, tenantId);
    }

    @Post('notifications/mark-all-read')
    async markAllReadPost(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.markAllAsRead(userId, tenantId);
    }

    @Post('notifications/all/read')
    async markAllReadPostAlias(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.markAllAsRead(userId, tenantId);
    }

    @Post('notification/mark-all-read')
    async markAllReadAlias(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.markAllAsRead(userId, tenantId);
    }

    // --- BULK OPERATIONS ---

    @Post('notifications/bulk/read')
    async bulkMarkRead(@Req() req: any, @Body() dto: BulkNotificationActionDto) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.bulkMarkAsRead(dto.ids, userId, tenantId);
    }

    @Post('notification/bulk/read')
    async bulkMarkReadAlias(@Req() req: any, @Body() dto: BulkNotificationActionDto) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.bulkMarkAsRead(dto.ids, userId, tenantId);
    }

    @Post('notifications/bulk/delete')
    async bulkDeletePost(@Req() req: any, @Body() dto: BulkNotificationActionDto) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.bulkDelete(dto.ids, userId, tenantId);
    }

    @Delete('notifications/bulk')
    async bulkDeleteDirect(@Req() req: any, @Body() dto: BulkNotificationActionDto) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.bulkDelete(dto.ids, userId, tenantId);
    }

    @Delete('notifications/clear-all')
    async clearAllRead(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.clearAllRead(userId, tenantId);
    }

    @Delete('notification/clear-all')
    async clearAllReadAlias(@Req() req: any) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.clearAllRead(userId, tenantId);
    }

    @Delete('notifications/:id')
    async deleteNotification(@Req() req: any, @Param('id') id: string) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.deleteNotification(id, userId, tenantId);
    }

    @Delete('notification/:id')
    async deleteNotificationAlias(@Req() req: any, @Param('id') id: string) {
        const { userId, tenantId } = this.resolveContext(req);
        return this.service.deleteNotification(id, userId, tenantId);
    }

    // --- LEGACY ENDPOINTS PRESERVED ---

    @Get('getAllData')
    getAll(@Req() req: any) {
        const { tenantId } = this.resolveContext(req);
        return this.service.getAllData(tenantId);
    }

    @Get('getById/:id')
    getById(@Req() req: any, @Param('id') id: string) {
        const { tenantId } = this.resolveContext(req);
        return this.service.getById(id, tenantId);
    }

    @Post('template')
    templateCreate(@Req() req: any, @Body() dto: TemplateDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.notificationTemplate(dto, tenantId);
    }

    @Get(['notifications/preferences', 'preferences'])
    getPreferencesMatrix(@Req() req: any) {
        const { tenantId, userId } = this.resolveContext(req);
        return this.service.getNotificationPreferencesMatrix(tenantId, userId);
    }

    @Post(['notifications/preferences', 'preferences'])
    updatePreferencesMatrixPost(@Req() req: any, @Body() body: any) {
        const { tenantId, userId } = this.resolveContext(req);
        const matrix = Array.isArray(body) ? body : body.preferences || body.matrix || [];
        return this.service.updateNotificationPreferencesMatrix(matrix, tenantId, userId);
    }

    @Patch(['notifications/preferences', 'preferences'])
    updatePreferencesMatrixPatch(@Req() req: any, @Body() body: any) {
        const { tenantId, userId } = this.resolveContext(req);
        const matrix = Array.isArray(body) ? body : body.preferences || body.matrix || [];
        return this.service.updateNotificationPreferencesMatrix(matrix, tenantId, userId);
    }

    @Post('preference')
    preference(@Req() req: any, @Body() dto: PreferenceDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.notificationPreference(dto, tenantId);
    }

    @Post('log')
    log(@Req() req: any, @Body() dto: LogDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.notificationLog(dto, tenantId);
    }

    @Patch('retryQueue')
    retryQueue(@Req() req: any, @Body() dto: RetryQueueDto) {
        const { tenantId } = this.resolveContext(req);
        return this.service.retryQueue(dto, tenantId);
    }

    // --- CHANNEL CONFIGURATION (EMAIL / SMTP / SERVERS) ---

    @Get(['notifications/channels', 'channels'])
    getChannels(@Req() req: any) {
        const { tenantId } = this.resolveContext(req);
        return this.service.getChannels(tenantId);
    }

    @Post(['notifications/channels', 'channels'])
    saveChannel(@Req() req: any, @Body() dto: any) {
        const { tenantId } = this.resolveContext(req);
        return this.service.createOrUpdateChannel(dto, tenantId);
    }

    @Delete(['notifications/channels/:id', 'channels/:id'])
    deleteChannel(@Req() req: any, @Param('id') id: string) {
        const { tenantId } = this.resolveContext(req);
        return this.service.deleteChannel(id, tenantId);
    }

    @Post(['notifications/channels/:id/test', 'channels/:id/test', 'notifications/channels/test', 'channels/test'])
    testChannel(@Req() req: any, @Param('id') id: string, @Body() dto: any) {
        const { tenantId } = this.resolveContext(req);
        return this.service.testChannel(id, dto, tenantId);
    }
}