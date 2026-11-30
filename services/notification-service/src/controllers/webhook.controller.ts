import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { WebhookService } from "../services/webhook.service";
import { JwtAuthGuard } from "../guards/jwt_auth.guard";
import { TenantGuard } from "../guards/tenant.guard";
import { PermissionGuard } from "../guards/permission.guard";
import { Permission } from "../decorators/permission.decorator";

@Controller(["webhooks", "notifications/webhooks"])
@UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
export class WebhookController {
    constructor(private readonly webhookService: WebhookService) {}

    @Post()
    @Permission("notification.manage", "system.admin")
    create(@Req() req: any, @Body() dto: any) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.createSubscription(tenantId, dto, req.user);
    }

    @Get()
    @Permission("notification.read", "notification.manage", "system.admin")
    findAll(@Req() req: any) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.getSubscriptions(tenantId);
    }

    @Get(":id")
    @Permission("notification.read", "notification.manage", "system.admin")
    findOne(@Req() req: any, @Param("id") id: string) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.getSubscriptionById(tenantId, id);
    }

    @Patch(":id")
    @Permission("notification.manage", "system.admin")
    update(@Req() req: any, @Param("id") id: string, @Body() dto: any) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.updateSubscription(tenantId, id, dto);
    }

    @Delete(":id")
    @Permission("notification.manage", "system.admin")
    remove(@Req() req: any, @Param("id") id: string) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.deleteSubscription(tenantId, id);
    }

    @Get(":id/logs")
    @Permission("notification.read", "notification.manage", "system.admin")
    getLogs(@Req() req: any, @Param("id") id: string) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.getDeliveryLogs(tenantId, id);
    }

    @Post(":id/test")
    @Permission("notification.manage", "system.admin")
    testWebhook(@Req() req: any, @Param("id") id: string) {
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || 'default';
        return this.webhookService.testWebhook(tenantId, id);
    }
}
