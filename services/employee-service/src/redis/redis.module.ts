import { RedisModule } from '@nestjs-modules/ioredis';
import { Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { RedisService } from './redis.service';
import { RedisPubSub } from './redis.pubsub';

@Module({
  imports: [
    RedisModule.forRoot({
      type: 'single',
      options: {
        host: process.env.REDIS_HOST || 'hrms_redis',
        port: Number(process.env.REDIS_PORT) || 6379,
      },
    }),
  ],
  providers: [CacheService, RedisService, RedisPubSub],
  exports: [CacheService, RedisService, RedisPubSub],
})
export class RedisClientModule {}
