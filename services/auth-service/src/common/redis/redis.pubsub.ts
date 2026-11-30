import { Injectable } from "@nestjs/common";
import Redis from "ioredis";

@Injectable()
export class RedisPubSub {
  private pub: Redis;
  private sub: Redis;

  constructor() {
    const host = process.env.REDIS_HOST || "localhost";
    const port = Number(process.env.REDIS_PORT) || 6379;

    this.pub = new Redis({
      host,
      port,
      lazyConnect: true,
    });

    this.sub = new Redis({
      host,
      port,
      lazyConnect: true,
    });

    this.sub.on("message", (channel, message) => {
      console.log(`Redis message on ${channel}: ${message}`);
    });
  }

  publish(channel: string, data: any) {
    this.pub.publish(channel, JSON.stringify(data));
  }

  subscribe(channel: string) {
    this.sub.subscribe(channel);
  }
}