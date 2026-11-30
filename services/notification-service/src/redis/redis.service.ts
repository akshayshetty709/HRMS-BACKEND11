import { InjectRedis } from "@nestjs-modules/ioredis";
import { Injectable } from "@nestjs/common";
import Redis from "ioredis";

@Injectable()

export class RedisService {
    constructor(
        @InjectRedis() private readonly redis: Redis
    ) { }

    async set(key: string | any, value: any, ttl: number) {
        const storedValue = typeof value === 'string' ? value : JSON.stringify(value);
        if (ttl) {
            return this.redis.set(key, storedValue, 'EX', ttl)
        }

        return this.redis.set(key, storedValue)
    }

    async get(key: string | any) {
        const val = await this.redis.get(key);
        return val ? JSON.parse(val) : null
    }

    async del(key: string | any) {
        return this.redis.del(key);
    }

    // async scan(pattern: string, count = 100) {
    //     let cursor = '0'
    //     let keys: string[] = [];

    //     do {
    //         const [nextCursor, result] = await this.redis.scan(
    //             cursor,
    //             'MATCH',
    //             pattern,
    //             'COUNT',
    //             count
    //         )
    //     } while (cursor !== '0')

    //     return keys;
    // }
}