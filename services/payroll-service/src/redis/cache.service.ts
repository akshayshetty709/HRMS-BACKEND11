import { Injectable } from "@nestjs/common";
import { RedisService } from "./redis.service";

@Injectable()

export class cacheService {
    constructor(
        private readonly redisService: RedisService
    ) {}

    async cacheUser (id: string, user: any){
        return this.redisService.set(`user:${id}`, user, 60 * 5 )
    }

    async getCachedUSer(id: string){
        return this.redisService.get(`user:${id}`);
    }

    async delCachedUser (id: string) {
        return this.redisService.del(`user:${id}`);
    }
}