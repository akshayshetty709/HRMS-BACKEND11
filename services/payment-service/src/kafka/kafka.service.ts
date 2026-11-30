import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { Kafka, Producer } from "kafkajs";

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  constructor() {
    const brokers = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
    this.kafka = new Kafka({
      clientId: "payment-service",
      brokers,
    });
    this.producer = this.kafka.producer();
  }

  async onModuleInit() {
    try {
      await this.producer.connect();
      this.isConnected = true;
      this.logger.log("Connected to Kafka producer successfully");
    } catch (err: any) {
      this.logger.warn(`Kafka producer connection skipped/failed: ${err.message}`);
    }
  }

  async onModuleDestroy() {
    if (this.isConnected) {
      await this.producer.disconnect();
    }
  }

  async emitEvent(topic: string, eventType: string, payload: any) {
    if (!this.isConnected) {
      this.logger.log(`[Simulated Event] ${topic} -> ${eventType}: ${JSON.stringify(payload)}`);
      return;
    }

    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key: payload.tenantId || payload.tenant_id || "global",
            value: JSON.stringify({
              eventType,
              timestamp: new Date().toISOString(),
              data: payload,
            }),
          },
        ],
      });
      this.logger.log(`Published event ${eventType} to ${topic}`);
    } catch (err: any) {
      this.logger.error(`Failed to publish event ${eventType}: ${err.message}`);
    }
  }
}
