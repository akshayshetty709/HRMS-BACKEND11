import { Injectable } from "@nestjs/common";
import axios from "axios";
import { RedisService } from "../redis/redis.service";

@Injectable()
export class SubscriptionClientService {
  constructor(private cacheService: RedisService) {}

  async getSubscription(tenantId: string) {
    const cached = await this.cacheService.get(`subscription:${tenantId}`);
    if (cached) {
      return cached;
    }

    try {
      const response = await axios.get(`http://hrms_auth_service:3003/platform/subscription/${tenantId}`, { timeout: 5000 });
      if (response?.data?.data) {
        await this.cacheService.set(`subscription:${tenantId}`, response.data.data, 60 * 5);
      }
      return response?.data?.data;
    } catch (err: any) {
      console.warn(`[SubscriptionClient] Failed to fetch subscription for ${tenantId}: ${err.message}`);
      return null;
    }
  }

  async getActiveSubscription(tenantId: string) {
    const cached = await this.cacheService.get(`active_sub:${tenantId}`);
    if (cached) {
      return cached;
    }

    try {
      const response = await axios.get(`http://hrms_auth_service:3003/subscription/active/${tenantId}`, { timeout: 5000 });
      if (response?.data) {
        await this.cacheService.set(`active_sub:${tenantId}`, response.data, 60 * 5);
      }
      return response?.data?.data || response?.data;
    } catch (err: any) {
      console.warn(`[SubscriptionClient] Failed to fetch active subscription for ${tenantId}: ${err.message}`);
      return null;
    }
  }

  async checkLimit(tenantId: string, featureCode: string) {
    try {
      const response = await axios.get(`http://hrms_auth_service:3003/subscription/check-limit/${tenantId}?featureCode=${featureCode}`, { timeout: 5000 });
      return response?.data?.allowed ?? true;
    } catch (err) {
      return true; // fail-open for resilience
    }
  }

  async incrementUsage(tenantId: string, featureCode: string) {
    try {
      const response = await axios.put(`http://hrms_auth_service:3003/subscription/increment/${tenantId}?featureCode=${featureCode}`, {}, { timeout: 5000 });
      return response?.data;
    } catch (err) {
      return null;
    }
  }

  async decrementUsage(tenantId: string, featureCode: string) {
    try {
      const response = await axios.put(`http://hrms_auth_service:3003/subscription/decrement/${tenantId}?featureCode=${featureCode}`, {}, { timeout: 5000 });
      return response?.data;
    } catch (err) {
      return null;
    }
  }
}
