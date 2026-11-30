import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Kafka, Producer } from "kafkajs";

@Injectable()
export class kafkaService implements OnModuleInit, OnModuleDestroy {
    private kafka = new Kafka({
        clientId: 'employee-service',
        brokers: ['kafka:9092'],
        retry: {
            retries: 10,
            initialRetryTime: 300
        }
    });
    private producer: Producer;

    async onModuleInit() {
        this.producer = this.kafka.producer({
            allowAutoTopicCreation: false,
            idempotent: true,
            maxInFlightRequests: 5,
        });
        await this.producer.connect();
        console.log('Kafka producer connected');
    }

    async onModuleDestroy() {
        await this.producer.disconnect();
        console.log('Kafka producer disconnected')
    }

    async emit(topic: string, event: any) {
        await this.producer.send({
            topic,
            acks: -1,
            messages: [
                {
                    key: String(event.payload.employeeId),
                    value: JSON.stringify(event)
                }
            ],

        });
    }
}