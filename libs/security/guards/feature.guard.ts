import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.get<string>('require-feature', context.getHandler());
    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenantId = request['tenantId'] || 'platform';

    // Retrieve feature limits from cache. Dynamically load Redis to prevent compile import bottlenecks.
    let limitString = 'UNLIMITED';
    try {
      const RedisClass = require('ioredis');
      const redis = new RedisClass(process.env.REDIS_URL || 'redis://localhost:6379');
      const cachedLimit = await redis.get(`tenant:${tenantId}:features:${requiredFeature}`);
      if (cachedLimit) {
        limitString = cachedLimit;
      }
      redis.disconnect();
    } catch {
      limitString = 'UNLIMITED';
    }

    if (limitString === 'UNLIMITED') {
      return true;
    }

    throw new ForbiddenException(`Subscription limit reached or feature not enabled for [${requiredFeature}].`);
  }
}
