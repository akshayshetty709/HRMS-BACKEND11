import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";
import { RedisService } from "../../redis/redis.service";

@Injectable()
export class SubscriptionClientService {
  private readonly logger = new Logger(SubscriptionClientService.name);
  private readonly authServiceUrl =
    process.env.AUTH_SERVICE_URL || "http://hrms_auth_service:3003";

  constructor(private cacheService: RedisService) {}

  async getSubscription(tenantId: string) {
    console.log("Tenant Id", tenantId)
    const cacheKey = `subscription:${tenantId}`;
    try {
      const cached = await this.cacheService.get(cacheKey);
      if (cached) return cached;

      const response = await axios.get(
        `${this.authServiceUrl}/platform/subscription/${tenantId}`,
        { timeout: 5000 }
      );
      const data = response?.data?.data || response?.data;
      if (data) {
        await this.cacheService.set(cacheKey, data, 60 * 5);
      }
      return data;
    } catch (error: any) {
      this.logger.warn(
        `Could not retrieve subscription for ${tenantId}: ${error.message}`
      );
      return null;
    }
  }

  async getActiveSubscription(tenantId: string) {
    const cacheKey = `subscription:active:${tenantId}`;
    try {
      const cached = await this.cacheService.get(cacheKey);
      if (cached) return cached;

      const response = await axios.get(
        `${this.authServiceUrl}/subscription/active/${tenantId}`,
        { timeout: 5000 }
      );
      const data = response?.data?.data || response?.data;
      if (data) {
        await this.cacheService.set(cacheKey, data, 60 * 5);
      }
      return data;
    } catch (error: any) {
      this.logger.warn(
        `Could not retrieve active subscription for ${tenantId}: ${error.message}`
      );
      return null;
    }
  }

  async incrementUsage(tenantId: string, featureCode: string) {
    try {
      const response = await axios.put(
        `${this.authServiceUrl}/subscription/increment/${tenantId}?featureCode=${featureCode}`,
        {},
        { timeout: 5000 }
      );
      return response?.data;
    } catch (error: any) {
      this.logger.warn(
        `Failed to increment usage for ${tenantId}/${featureCode}: ${error.message}`
      );
      return null;
    }
  }

  async checkLimit(tenantId: string, featureCode: string) {
    try {
      const response = await axios.get(
        `${this.authServiceUrl}/subscription/check-limit/${tenantId}?featureCode=${featureCode}`,
        { timeout: 5000 }
      );
      return response?.data;
    } catch (error: any) {
      this.logger.warn(
        `Failed to check limit for ${tenantId}/${featureCode}: ${error.message}`
      );
      return true; // Default allow if check service is unreachable to prevent blocking
    }
  }
}