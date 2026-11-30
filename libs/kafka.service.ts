import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Kafka, Producer } from 'kafkajs';
import { randomUUID } from 'crypto';

export const kafkaClient = new Kafka({
  clientId: 'hrms-backend',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092']
});

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private producer: Producer;

  async onModuleInit() {
    this.producer = kafkaClient.producer({
      idempotent: true,
      maxInFlightRequests: 1,
    });
    await this.producer.connect();
  }

  /**
   * Publishes transactional auditing events to Kafka topic with partition key routing
   */
  async emitEvent(topic: string, eventName: string, payload: any, partitionKey: string) {
    const message = {
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      eventName,
      data: payload,
    };

    await this.producer.send({
      topic,
      messages: [
        {
          key: partitionKey,
          value: JSON.stringify(message),
        },
      ],
    });
  }

  async onModuleDestroy() {
    await this.producer.disconnect();
  }
}