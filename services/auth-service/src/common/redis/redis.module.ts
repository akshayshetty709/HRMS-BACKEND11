import { RedisModule } from "@nestjs-modules/ioredis";
import { Module } from "@nestjs/common";
import { RedisService } from "./redis.service";
import { cacheService } from "./cache.service";
import { RedisPubSub } from "./redis.pubsub";

@Module({
  imports: [
    RedisModule.forRootAsync({
      useFactory: () => ({
        type: "single",
        options: {
          host: process.env.REDIS_HOST || "hrms_redis",
          port: Number(process.env.REDIS_PORT) || 6379,
          lazyConnect: true,
        },
      }),
    }),
  ],
  providers: [RedisService, cacheService, RedisPubSub],
  exports: [RedisService, cacheService, RedisPubSub],
})
export class RedisClientModule {}