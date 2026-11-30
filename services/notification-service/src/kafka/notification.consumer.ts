import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Consumer } from "kafkajs";
import { NotificationService } from "src/services/notification.service";
import { Processed_Events } from "../entities/processed_events.entity";
import { DlqProducer } from "./dlq.producer";
import { NotificationGateway } from "src/gateway/notification.gateway";
import { kafkaClient } from "./kafka.config";
import { 
    AttendanceNotificationHandler, AssetNotificationHandler, 
    EmployeeNotificationHandler, ExitNotificationHandler, 
    LeaveNotificationHandler, PayrollNotificationHandler, 
    RecruitmentNotificationHandler, ShiftNotificationHandler, 
    TaskNotificationHandler, TicketNotificationHandler 
} from "../handlers";

@Injectable()
export class NotificationConsumer implements OnModuleInit {
    private readonly logger = new Logger(NotificationConsumer.name);
    private consumer = kafkaClient.consumer({
        groupId: 'notification-service-group'
    });

    constructor(
        @InjectRepository(Processed_Events)
        private readonly processedEventsRepo: Repository<Processed_Events>,
        @Inject(NotificationGateway)
        private readonly gateway: NotificationGateway,
        @Inject(NotificationService)
        private readonly notificationService: NotificationService,
        @Inject(DlqProducer)
        private readonly dlqProducer: DlqProducer,
        private readonly leaveHandler: LeaveNotificationHandler,
        private readonly attendanceHandler: AttendanceNotificationHandler,
        private readonly shiftHandler: ShiftNotificationHandler,
        private readonly payrollHandler: PayrollNotificationHandler,
        private readonly ticketHandler: TicketNotificationHandler,
        private readonly assetHandler: AssetNotificationHandler,
        private readonly exitHandler: ExitNotificationHandler,
        private readonly taskHandler: TaskNotificationHandler,
        private readonly employeeHandler: EmployeeNotificationHandler,
        private readonly recruitmentHandler: RecruitmentNotificationHandler
    ) {}

    async onModuleInit() {
        try {
            await this.consumer.connect();
            this.logger.log('[NotificationConsumer] Connected to Kafka broker');

            const topicsToSubscribe = [
                'hrms.leave.events',
                'hrms.attendance.events',
                'hrms.shift.events',
                'hrms.payroll.events',
                'hrms.helpdesk.events',
                'hrms.asset.events',
                'hrms.exit.events',
                'hrms.task.events',
                'hrms.employee.events',
                'hrms.recruitment.events',
                'hrms.reimbursement.events',
                'ticket_created',
                'grievance_created',
                'notification_created'
            ];

            for (const topic of topicsToSubscribe) {
                await this.consumer.subscribe({ topic, fromBeginning: false });
            }

            this.logger.log(`[NotificationConsumer] Subscribed to ${topicsToSubscribe.length} domain topics`);

            await this.consumer.run({
                eachMessage: async ({ topic, message }: any) => {
                    const rawValue = message.value?.toString();
                    if (!rawValue) return;

                    let eventData: any;
                    try {
                        eventData = JSON.parse(rawValue);
                    } catch (e) {
                        this.logger.warn(`[NotificationConsumer] Non-JSON payload received on topic ${topic}`);
                        return;
                    }

                    // 1. Extract event metadata and validate
                    const eventId = eventData?.eventId || eventData?.id || message.headers?.eventId?.toString() || message.key?.toString();
                    const eventType = (eventData?.eventType || eventData?.eventName || topic || '').toLowerCase();
                    const tenantId = eventData?.tenantId || eventData?.tenant_id || eventData?.dbName || eventData?.tenant?.database_name || message.headers?.tenantId?.toString() || message.headers?.['x-tenant']?.toString();

                    if (!eventData?.tenantId && tenantId) {
                        eventData.tenantId = tenantId;
                    }

                    this.logger.log(`[NotificationConsumer] Consumed ${eventType} [Tenant: ${tenantId || 'DEFAULT'}] [EventID: ${eventId || 'N/A'}] from ${topic}`);

                    // 2. Idempotency Check: prevent duplicate notifications
                    if (eventId) {
                        try {
                            const alreadyProcessed = await this.processedEventsRepo.findOne({
                                where: { event_id: String(eventId) }
                            });
                            if (alreadyProcessed) {
                                this.logger.log(`[NotificationConsumer] Skipping already processed event: ${eventId}`);
                                return;
                            }
                        } catch (idempErr: any) {
                            this.logger.warn(`[NotificationConsumer] Idempotency check warning: ${idempErr.message}`);
                        }
                    }

                    // 3. Route to Domain Handler
                    try {
                        if (eventType.startsWith('leave.')) {
                            await this.leaveHandler.handle(eventData);
                        } else if (eventType.startsWith('attendance.')) {
                            await this.attendanceHandler.handle(eventData);
                        } else if (eventType.startsWith('shift.') || eventType.startsWith('roster.')) {
                            await this.shiftHandler.handle(eventData);
                        } else if (eventType.startsWith('payroll.')) {
                            await this.payrollHandler.handle(eventData);
                        } else if (eventType.startsWith('ticket.') || topic === 'ticket_created' || topic === 'grievance_created') {
                            await this.ticketHandler.handle(eventData);
                        } else if (eventType.startsWith('asset.')) {
                            await this.assetHandler.handle(eventData);
                        } else if (eventType.startsWith('exit.')) {
                            await this.exitHandler.handle(eventData);
                        } else if (eventType.startsWith('task.')) {
                            await this.taskHandler.handle(eventData);
                        } else if (eventType.startsWith('employee.') || eventType.startsWith('document.')) {
                            await this.employeeHandler.handle(eventData);
                        } else if (eventType.startsWith('candidate.') || eventType.startsWith('interview.') || eventType.startsWith('offer.')) {
                            await this.recruitmentHandler.handle(eventData);
                        } else {
                            // Generic fallback domain event
                            if (eventData?.title && (eventData?.message || eventData?.message_body)) {
                                await this.notificationService.processDomainEvent(eventData, tenantId);
                            }
                        }

                        // 4. Mark Idempotency Record
                        if (eventId) {
                            try {
                                const processed = this.processedEventsRepo.create({
                                    event_id: String(eventId),
                                    consumer_group: 'notification-service-group',
                                    event_type: eventType
                                });
                                await this.processedEventsRepo.save(processed);
                            } catch (saveErr) {}
                        }
                    } catch (handlerErr: any) {
                        this.logger.error(`[NotificationConsumer] Handler failure for ${eventType}: ${handlerErr.message}`, handlerErr.stack);
                        // Forward to Dead Letter Queue (DLQ)
                        try {
                            await this.dlqProducer.sendToDLQ(topic, message, handlerErr);
                        } catch (dlqErr: any) {
                            this.logger.error(`[NotificationConsumer] DLQ forwarding failed: ${dlqErr.message}`);
                        }
                    }
                }
            });
        } catch (initErr: any) {
            this.logger.error(`[NotificationConsumer] Initialization failed: ${initErr.message}`);
        }
    }
}