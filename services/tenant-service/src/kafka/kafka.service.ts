import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Kafka, Producer } from "kafkajs";

@Injectable()

export class KafkaService implements OnModuleInit, OnModuleDestroy {
    private kafka = new Kafka({clientId: 'tenant-service', brokers: ['kafka:9092']});
    private producer: Producer;

    async onModuleInit() {
        this.producer = this.kafka.producer({
            allowAutoTopicCreation: false,
            idempotent: true,
            maxInFlightRequests: 5
        })

        await this.producer.connect();
        console.log("Kafka producer connected")
    };

    async onModuleDestroy() {
        await this.producer.disconnect();
        console.log('Kafka producer disconnected')
    };

    async emit (topic: string, event: any){
        this.producer.send({
            topic,
            acks: -1,
            messages: [
                {
                    key: event.payload.tenantId,
                    value: JSON.stringify(event)
                }
            ]
        })
    }
}