import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Kafka, Producer, ProducerRecord } from 'kafkajs';
import { EventEnvelope } from './event-envelope.interface';

@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventBusService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  constructor() {
    const broker = process.env.KAFKA_BROKER || process.env.KAFKA_BOOTSTRAP_SERVERS || 'kafka:9092';
    const clientId = process.env.SERVICE_NAME || 'attendance-service';

    this.kafka = new Kafka({
      clientId,
      brokers: broker.split(',').map((b) => b.trim()),
      retry: {
        initialRetryTime: 300,
        retries: 8,
      },
    });

    this.producer = this.kafka.producer({
      idempotent: true,
      maxInFlightRequests: 5,
    });
  }

  async onModuleInit() {
    try {
      await this.producer.connect();
      this.isConnected = true;
      this.logger.log('Kafka EventBus producer connected successfully');
    } catch (err: any) {
      this.logger.warn(`Kafka EventBus initial connection warning: ${err.message}`);
    }
  }

  async onModuleDestroy() {
    if (this.isConnected) {
      try {
        await this.producer.disconnect();
        this.isConnected = false;
        this.logger.log('Kafka EventBus producer disconnected');
      } catch (err: any) {
        this.logger.error(`Error disconnecting Kafka producer: ${err.message}`);
      }
    }
  }

  async publish<T = any>(
    topic: string,
    envelope: EventEnvelope<T>,
    customPartitionKey?: string
  ): Promise<boolean> {
    const partitionKey =
      customPartitionKey || envelope.aggregate?.id || envelope.tenantId || 'global';

    const record: ProducerRecord = {
      topic,
      messages: [
        {
          key: String(partitionKey),
          value: JSON.stringify(envelope),
          headers: {
            eventId: envelope.eventId,
            eventType: envelope.eventType,
            eventVersion: String(envelope.eventVersion || 1),
            tenantId: envelope.tenantId,
            correlationId: envelope.correlationId || '',
            occurredAt: envelope.occurredAt,
          },
        },
      ],
    };

    try {
      if (!this.isConnected) {
        await this.producer.connect();
        this.isConnected = true;
      }
      await this.producer.send(record);
      this.logger.log(
        `[EventBus] Published ${envelope.eventType} [ID: ${envelope.eventId}] to topic ${topic} (key: ${partitionKey})`
      );
      return true;
    } catch (err: any) {
      this.logger.error(
        `[EventBus] Failed to publish event ${envelope.eventType} [ID: ${envelope.eventId}]: ${err.message}`,
        err.stack
      );
      return false;
    }
  }
}
