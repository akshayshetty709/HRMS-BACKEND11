import { IsArray, IsBoolean, IsDate, IsEnum, IsOptional, IsString } from "class-validator";
import { Notification_Category_Enum, Notification_Type_Enum, Priority_Enum, Status_Enum } from "src/enum/notification.enum";

export class NotificationDto {
    @IsOptional()
    @IsString()
    tenant_id?: string;

    @IsOptional()
    @IsString()
    recipient_user_id?: string;

    @IsOptional()
    @IsString()
    actor_user_id?: string;

    @IsOptional()
    @IsString()
    notification_type?: string;

    @IsOptional()
    @IsString()
    category?: string;

    @IsOptional()
    @IsString()
    module?: string;

    @IsOptional()
    @IsString()
    event?: string;

    @IsString()
    title: string;

    @IsString()
    message_body: string;

    @IsOptional()
    priority?: any;

    @IsOptional()
    @IsString()
    channel?: string;

    @IsOptional()
    status?: any;

    @IsOptional()
    @IsString()
    entity_type?: string;

    @IsOptional()
    @IsString()
    entity_id?: string;

    @IsOptional()
    @IsString()
    action_url?: string;

    @IsOptional()
    metadata?: any;

    @IsOptional()
    @IsDate()
    scheduled_at?: Date;

    @IsOptional()
    @IsDate()
    sent_at?: Date;

    @IsOptional()
    @IsString()
    created_by?: string;
}

export class NotificationDomainEventDto {
    @IsOptional()
    @IsString()
    tenantId?: string;

    @IsOptional()
    @IsString()
    tenant_id?: string;

    @IsOptional()
    @IsArray()
    users?: string[];

    @IsOptional()
    @IsArray()
    roles?: string[];

    @IsOptional()
    @IsString()
    recipientType?: 'USER' | 'ROLE' | 'MANAGER' | 'REPORTING_MANAGER' | 'DEPARTMENT' | 'TENANT' | 'ALL';

    @IsOptional()
    @IsString()
    employeeId?: string;

    @IsOptional()
    @IsString()
    actorUserId?: string;

    @IsOptional()
    @IsString()
    actor_user_id?: string;

    @IsOptional()
    @IsString()
    type?: string;

    @IsOptional()
    @IsString()
    category?: string;

    @IsOptional()
    @IsString()
    module?: string;

    @IsOptional()
    @IsString()
    event?: string;

    @IsString()
    title: string;

    @IsOptional()
    @IsString()
    message?: string;

    @IsOptional()
    @IsString()
    message_body?: string;

    @IsOptional()
    priority?: any;

    @IsOptional()
    @IsString()
    entityType?: string;

    @IsOptional()
    @IsString()
    entity_type?: string;

    @IsOptional()
    @IsString()
    entityId?: string;

    @IsOptional()
    @IsString()
    entity_id?: string;

    @IsOptional()
    @IsString()
    actionUrl?: string;

    @IsOptional()
    @IsString()
    action_url?: string;

    @IsOptional()
    metadata?: any;
}

export class QueryNotificationDto {
    @IsOptional()
    @IsString()
    status?: string; // 'all', 'unread', 'read', 'open', 'in_progress', 'pending', 'close'

    @IsOptional()
    is_read?: any; // boolean or 'true'/'false'

    @IsOptional()
    @IsString()
    type?: string;

    @IsOptional()
    @IsString()
    notification_type?: string;

    @IsOptional()
    @IsString()
    category?: string;

    @IsOptional()
    @IsString()
    categories?: string;

    @IsOptional()
    @IsString()
    module?: string;

    @IsOptional()
    @IsString()
    modules?: string;

    @IsOptional()
    @IsString()
    priority?: string;

    @IsOptional()
    @IsString()
    priorities?: string;

    @IsOptional()
    @IsString()
    channel?: string;

    @IsOptional()
    @IsString()
    entity_type?: string;

    @IsOptional()
    @IsString()
    entityType?: string;

    @IsOptional()
    @IsString()
    entity_id?: string;

    @IsOptional()
    @IsString()
    entityId?: string;

    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsString()
    q?: string;

    @IsOptional()
    @IsString()
    startDate?: string;

    @IsOptional()
    @IsString()
    fromDate?: string;

    @IsOptional()
    @IsString()
    from?: string;

    @IsOptional()
    @IsString()
    endDate?: string;

    @IsOptional()
    @IsString()
    toDate?: string;

    @IsOptional()
    @IsString()
    to?: string;

    @IsOptional()
    @IsString()
    sortBy?: string;

    @IsOptional()
    @IsString()
    sort_by?: string;

    @IsOptional()
    @IsString()
    sortOrder?: 'ASC' | 'DESC' | 'asc' | 'desc';

    @IsOptional()
    @IsString()
    sort_order?: 'ASC' | 'DESC' | 'asc' | 'desc';

    @IsOptional()
    @IsString()
    userId?: string;

    @IsOptional()
    @IsString()
    user_id?: string;

    @IsOptional()
    @IsString()
    all?: string;

    @IsOptional()
    page?: any;

    @IsOptional()
    limit?: any;
}

export class BulkNotificationActionDto {
    @IsArray()
    ids: string[];
}