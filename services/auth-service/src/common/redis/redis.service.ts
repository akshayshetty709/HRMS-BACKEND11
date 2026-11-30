import { InjectRedis } from "@nestjs-modules/ioredis";
import { Injectable, Logger } from "@nestjs/common";
import Redis from "ioredis";

@Injectable()
export class RedisService {
  private readonly logger = new Logger(RedisService.name);
  private readonly memoryCache = new Map<string, { value: string; expiresAt: number }>();

  constructor(@InjectRedis() private readonly redis: Redis) {
    if (this.redis) {
      this.redis.on("error", () => {});
    }
  }

  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    const storedValue = typeof value === "string" ? value : JSON.stringify(value);
    const expiresAt = ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : Infinity;
    this.memoryCache.set(key, { value: storedValue, expiresAt });

    try {
      if (this.redis && this.redis.status === "ready") {
        if (ttlSeconds && ttlSeconds > 0) {
          await this.redis.set(key, storedValue, "EX", ttlSeconds);
        } else {
          await this.redis.set(key, storedValue);
        }
      }
    } catch (_) {}
  }

  async get<T = any>(key: string): Promise<T | null> {
    const cached = this.memoryCache.get(key);
    if (cached) {
      if (cached.expiresAt > Date.now()) {
        try {
          return JSON.parse(cached.value) as T;
        } catch {
          return cached.value as unknown as T;
        }
      } else {
        this.memoryCache.delete(key);
      }
    }

    try {
      if (this.redis && this.redis.status === "ready") {
        const val = await this.redis.get(key);
        if (!val) return null;
        try {
          return JSON.parse(val) as T;
        } catch {
          return val as unknown as T;
        }
      }
    } catch (_) {}

    return null;
  }

  async del(key: string): Promise<void> {
    this.memoryCache.delete(key);
    try {
      if (this.redis && this.redis.status === "ready") {
        await this.redis.del(key);
      }
    } catch (_) {}
  }

  async blacklistToken(jti: string, ttlSeconds: number = 86400): Promise<void> {
    if (!jti) return;
    const key = `blacklist:token:${jti}`;
    await this.set(key, "1", ttlSeconds);
  }

  async isTokenBlacklisted(jti: string): Promise<boolean> {
    if (!jti) return false;
    const key = `blacklist:token:${jti}`;
    const exists = await this.get(key);
    return !!exists;
  }

  async delByPattern(pattern: string): Promise<void> {
    const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
    for (const k of this.memoryCache.keys()) {
      if (regex.test(k)) this.memoryCache.delete(k);
    }
    try {
      if (this.redis && this.redis.status === "ready") {
        let cursor = "0";
        do {
          const [nextCursor, keys] = await this.redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
          cursor = nextCursor;
          if (keys.length > 0) await this.redis.del(...keys);
        } while (cursor !== "0");
      }
    } catch (_) {}
  }

  async invalidateTenantAuth(dbName: string, userId?: string): Promise<void> {
    if (userId) {
      await this.del(`authz:${dbName}:${userId}`);
    } else {
      await this.delByPattern(`authz:${dbName}:*`);
    }
  }
}
