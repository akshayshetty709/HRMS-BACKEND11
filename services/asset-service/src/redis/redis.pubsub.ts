import { Injectable } from "@nestjs/common";
import Redis from "ioredis";
import RedisLib from "ioredis";

@Injectable()

export class RedisPubSub {
    private pub: Redis
    private sub: Redis

    constructor(){
        this.pub = new RedisLib({
            host: process.env.REDIS_HOST,
            port: Number(process.env.REDIS_PORT)
        });
        
        this.sub = new RedisLib({
            host: process.env.REDIS_HOST,
            port: Number(process.env.REDIS_PORT)
        });

        this.sub.on('message', (channel, message) => {
            console.log(`Redis message on ${channel}: ${message}`)
        })
    }

    publish(channel: string, data: any){
        this.pub.publish(channel, JSON.stringify(data))
    };

    subscribe(channel: string){
        this.sub.subscribe(channel)
    }
}