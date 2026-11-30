import { Inject, Injectable, OnModuleInit } from "@nestjs/common";
import { kafkaClient } from "./kafka.config";
import { TOPICS } from "./topics";
import { Consumer } from "kafkajs";
import { DlqProducer } from "./dlq.producer";
import { NotificationGateway } from "src/gateway/notification.gateway";
import { NotificationService } from "src/services/notification.service";


@Injectable()
export class DlqConsumer implements OnModuleInit {
    private consumer = kafkaClient.consumer({
        groupId: 'dlq-notification-service-group'
    });

    constructor(
        @Inject(DlqProducer)
        private dlqProducer: DlqProducer,
        @Inject(NotificationGateway)
        private gatWay: NotificationGateway,
        @Inject(NotificationService)
        private notificationService : NotificationService

    ) { }

    async onModuleInit() {

        this.consumer = kafkaClient.consumer({
            groupId: 'dlq-retry-group'
        });

        await this.consumer.connect();

        // i want to write switch case for topics

        await this.consumer.subscribe({
            topic: TOPICS.DLQ_TICKET
        });

        await this.consumer.run({
            eachMessage: async ({ message }: any) => {
                 console.log('Running redis')

                try {
                    const dlqData = JSON.parse(message.value.toString());
                    await this.notificationService.sendServiceData(dlqData); // these for notification

                    this.gatWay.sendNotification(dlqData)// sending directly to socket

                    console.log(`Retrying DLQ event ${dlqData}`)
                } catch (error) {
                    await this.dlqProducer.sendToDLQ(TOPICS.DLQ_TICKET, message, error)
                    console.log('retry attempt failed')
                }
                // retry sending to original topic

                // await this.
            }
        })

    }
}
