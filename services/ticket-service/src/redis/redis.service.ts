import { Injectable } from "@nestjs/common";

@Injectable()
export class RedisService {
  private cache = new Map<string, { value: any; expiresAt?: number }>();

  async set(key: string, value: any, ttl?: number) {
    const expiresAt = ttl ? Date.now() + ttl * 1000 : undefined;
    this.cache.set(key, { value, expiresAt });
  }

  async get<T>(key: string): Promise<T | null> {
    const item = this.cache.get(key);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return item.value as T;
  }

  async delete(key: string) {
    this.cache.delete(key);
  }
}