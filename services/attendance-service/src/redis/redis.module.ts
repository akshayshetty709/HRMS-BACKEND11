import { RedisModule } from "@nestjs-modules/ioredis";
import { Module } from "@nestjs/common";
import { RedisService } from "./redis.service";
import { cacheService } from "./cache.service";
import { RedisPubSub } from "./redis.pubsub";

@Module({
    imports: [
        RedisModule.forRootAsync({
            useFactory: () => {
                const host = process.env.REDIS_HOST || 'hrms_redis';
                const port = parseInt(process.env.REDIS_PORT || '6379', 10) || 6379;
                return {
                    type: 'single',
                    options: {
                        host,
                        port,
                        retryStrategy: (times) => Math.min(times * 100, 2000),
                    },
                };
            },
        }),
    ],
    providers: [RedisService, cacheService, RedisPubSub],
    exports: [RedisService, cacheService, RedisPubSub],
})
export class RedisClientModule {}