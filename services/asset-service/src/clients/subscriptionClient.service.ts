import { Injectable } from "@nestjs/common";
import axios from "axios";
import { RedisService } from "src/redis/redis.service";

@Injectable()

export class SubscriptionClientService {
    constructor(
        private cacheService: RedisService
    ) { }

    async getSubscription(tenantId: string) {
        const cached = await this.cacheService.get(`subscription:${tenantId}`);

        if(cached) {
            console.log('Tenant data from REDIS Cache');
            return cached;
        }

        const response = await axios.get(`http://hrms_auth_service:3003/platform/subscription/${tenantId}`)
        console.log("Response Data : ", response.data)

        await this.cacheService.set(`subscription:${tenantId}`, response?.data?.data, 60 * 5)

        return response?.data?.data;
    }

    async getActiveSubscription(tenantId: string) {
        const cached = await this.cacheService.get(tenantId);

        if(cached) {
            console.log('Tenant data from REDIS Cache');
            return cached;
        }

        const response = await axios.get(`http://hrms_auth_service:3003/subscription/active/${tenantId}`)

        await this.cacheService.set(tenantId, response?.data, 60 * 5)

        return response?.data?.data;
    }

    async incrementUsage(tenantId: string, featureCode: string) {

        const response = await axios.put(`http://hrms_auth_service:3003/subscription/increment/${tenantId}?featureCode=${featureCode}`)

        return response?.data;
    }

    async checkLimit(tenantId: string, featureCode: string) {

        const response = await axios.get(`http://hrms_auth_service:3003/subscription/check-limit/${tenantId}?featureCode=${featureCode}`)

        return response?.data
    }

    async decrementUsage(tenantId: string, featureCode: string) {

        const response = await axios.put(`${process.env.SUBSCRIPTION_PORT}/decrement/${tenantId}?featureCode=${featureCode}`)

        return response?.data
    }
}