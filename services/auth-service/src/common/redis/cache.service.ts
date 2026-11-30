import { Injectable } from "@nestjs/common";
import { RedisService } from "./redis.service";

@Injectable()
export class cacheService {
  constructor(private readonly redisService: RedisService) {}

  async cacheUser(id: string, user: any, ttlSeconds: number = 300): Promise<void> {
    await this.redisService.set(`user:${id}`, user, ttlSeconds);
  }

  async getCachedUser(id: string): Promise<any> {
    return this.redisService.get(`user:${id}`);
  }

  // Alias for backward compatibility
  async getCachedUSer(id: string): Promise<any> {
    return this.getCachedUser(id);
  }

  async delCachedUser(id: string): Promise<void> {
    await this.redisService.del(`user:${id}`);
  }
}