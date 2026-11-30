import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Kafka, Producer, ProducerRecord } from 'kafkajs';
import { EventEnvelope } from './event-envelope.interface';
import { OutboxEvent, OutboxStatus } from './outbox.entity';

@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventBusService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  constructor() {
    const broker = process.env.KAFKA_BROKER || process.env.KAFKA_BOOTSTRAP_SERVERS || 'kafka:9092';
    const clientId = process.env.SERVICE_NAME || 'hrms-service';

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

  /**
   * Publishes a typed domain event envelope to Kafka with partition key routing
   */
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

  /**
   * Saves event to Transactional Outbox table in PostgreSQL and publishes to Kafka.
   * If Kafka publish fails, the outbox record remains PENDING for reliable retry.
   */
  async publishWithOutbox<T = any>(
    entityManagerOrRepo: any,
    topic: string,
    envelope: EventEnvelope<T>
  ): Promise<OutboxEvent> {
    const outboxRepo =
      entityManagerOrRepo.getRepository
        ? entityManagerOrRepo.getRepository(OutboxEvent)
        : entityManagerOrRepo;

    const outboxEntry = outboxRepo.create({
      event_id: envelope.eventId,
      tenant_id: envelope.tenantId,
      event_type: envelope.eventType,
      event_version: envelope.eventVersion || 1,
      aggregate_type: envelope.aggregate?.type || 'unknown',
      aggregate_id: envelope.aggregate?.id || 'unknown',
      correlation_id: envelope.correlationId,
      actor: envelope.actor,
      source_service: envelope.source?.service || 'hrms-service',
      payload: envelope.payload,
      status: OutboxStatus.PENDING,
      available_at: new Date(),
    });

    const savedOutbox = await outboxRepo.save(outboxEntry);

    // Attempt direct dispatch
    try {
      const published = await this.publish(topic, envelope);
      if (published) {
        savedOutbox.status = OutboxStatus.PUBLISHED;
        savedOutbox.published_at = new Date();
        await outboxRepo.save(savedOutbox);
      }
    } catch (err: any) {
      this.logger.warn(
        `[EventBus] Direct outbox publish failed, queued for retry: ${err.message}`
      );
    }

    return savedOutbox;
  }
}
