import { Injectable } from "@nestjs/common";
import { RedisService } from "./redis.service";

@Injectable()
export class CacheService {
    constructor(
        private readonly redis: RedisService
    ) { }

    async cacheEmployee(id: string, employee: any) {
        await this.redis.set(`emp: ${id}`, employee, 60 * 5)
    }

    async getEmployeeFromCache(id: string) {
        return this.redis.get(`emp: ${id}`);
    }

    async delEmployeeFromCahce(id: string) {
        return this.redis.del(`emp: ${id}`)
    }

    async getEmployeesPageKey(page: number, limit: number) {
        return `employee:page:${page}:limit:${limit}`;
    }

    async cacheAllEmployees(page: number, limit: number, data: any) {
        const key = this.getEmployeesPageKey(page, limit);
        await this.redis.set(key, data, 60 * 10)
    }

    async getAllEmployeesCache(page: number, limit: number) {
        const key = this.getEmployeesPageKey(page, limit);
        const result = await this.redis.get(key);
        return result
    }

    // async clearAllEmployeeCache() {
    //     const keys = await this.redis.scan("employee:page:*")
    //     if (keys.length) await this.redis.del(keys)
    // }

    async rateLimit(key: string, limit: number, seconds: number) {
        const count = await this.redis.get(`rl: ${key}`);

        if (!count) {
            await this.redis.set(`rl:${key}`, 1, seconds)
        }

        if (count >= limit) return false;

        await this.redis.set(`rl: ${key}`, parseInt(count) + 1, seconds);
        return true;
    }
}