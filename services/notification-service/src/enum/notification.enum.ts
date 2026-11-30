

export enum Priority_Enum {
    LOW = 'low',
    NORMAL = 'normal',
    MEDIUM = 'medium',
    HIGH = 'high',
    URGENT = 'urgent',
    CRITICAL = 'critical'
}

export enum Notification_Type_Enum {
    REQUEST = 'REQUEST',
    APPROVAL = 'APPROVAL',
    REJECTION = 'REJECTION',
    ALERT = 'ALERT',
    REMINDER = 'REMINDER',
    SYSTEM = 'SYSTEM',
    INFO = 'INFO'
}

export enum Notification_Category_Enum {
    LEAVE = 'LEAVE',
    ATTENDANCE = 'ATTENDANCE',
    PAYROLL = 'PAYROLL',
    SHIFT = 'SHIFT',
    ASSET = 'ASSET',
    HELPDESK = 'HELPDESK',
    ONBOARDING = 'ONBOARDING',
    OFFBOARDING = 'OFFBOARDING',
    TASK = 'TASK',
    SYSTEM = 'SYSTEM',
    GENERAL = 'GENERAL'
}

export enum Status_Enum {
    OPEN = 'open',
    IN_PROGRESS = 'in_progress',
    PENDING = 'pending',
    CLOSE = 'close'
}

export enum Retry_Status_Enum {
    PENDING = 'pending',
    CLOSE = 'close'
}

export enum Delivery_Enum {
    SEND = 'send',
    DELIVERED = 'delivered',
    READ = 'read',
    UNREAD = 'unread'
}

export enum Sending_Status {
    SEND = 'send',
    DONE = 'done'
}