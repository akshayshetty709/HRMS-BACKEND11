import { Injectable, Logger } from "@nestjs/common";
import { RedisService } from "./redis.service";

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(private readonly redis: RedisService) {}

  async cacheEmployee(dbName: string, id: string, employee: any) {
    try {
      await this.redis.set(`emp:${dbName}:${id}`, employee, 60 * 5);
    } catch (e: any) {
      this.logger.warn(`Redis set error: ${e.message}`);
    }
  }

  async getEmployeeFromCache(dbName: string, id: string) {
    try {
      return await this.redis.get(`emp:${dbName}:${id}`);
    } catch {
      return null;
    }
  }

  async delEmployeeFromCache(dbName: string, id: string) {
    try {
      await this.redis.del(`emp:${dbName}:${id}`);
    } catch (e: any) {
      this.logger.warn(`Redis del error: ${e.message}`);
    }
  }

  async cacheAllEmployees(
    dbName: string,
    page: number,
    limit: number,
    data: any
  ) {
    try {
      const key = `emp:${dbName}:page:${page}:limit:${limit}`;
      await this.redis.set(key, data, 60 * 5);
    } catch (e: any) {
      this.logger.warn(`Redis set error: ${e.message}`);
    }
  }

  async getAllEmployeesCache(dbName: string, page: number, limit: number) {
    try {
      const key = `emp:${dbName}:page:${page}:limit:${limit}`;
      return await this.redis.get(key);
    } catch {
      return null;
    }
  }

  async invalidateEmployeeCache(dbName: string, id?: string) {
    try {
      if (id) {
        await this.delEmployeeFromCache(dbName, id);
      }
      // Invalidate list cache keys
      for (let p = 1; p <= 10; p++) {
        for (const l of [5, 10, 20, 50]) {
          await this.redis.del(`emp:${dbName}:page:${p}:limit:${l}`);
        }
      }
    } catch (e: any) {
      this.logger.warn(`Failed to invalidate employee cache: ${e.message}`);
    }
  }
}