import { Injectable } from "@nestjs/common";
import Redis from "ioredis";
import RedisLib from "ioredis"

@Injectable()
export class RedisPubSub {
    private pub: Redis;
    private sub: Redis;

    constructor(){
        this.pub = new RedisLib({
            host: process.env.REDIS_HOST || 'hrms_redis',
            port: Number(process.env.REDIS_PORT) || 6379
        });

        this.sub = new RedisLib({
            host: process.env.REDIS_HOST || 'hrms_redis',
            port: Number(process.env.REDIS_PORT) || 6379
        });

        this.sub.on('message', (channel, message) => {
            console.log(`Redis message on ${channel}:`, message)
        })
    }
    
    publish(channel: string, data: any){
        this.pub.publish(channel, JSON.stringify(data));
    }

    subscribe(channel: string){
        this.sub.subscribe(channel)
    }
}