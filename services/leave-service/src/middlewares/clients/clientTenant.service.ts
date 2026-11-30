import { Injectable } from "@nestjs/common";
import axios from "axios";
import { RedisService } from "../../redis/redis.service";

@Injectable()
export class ClientTenantService {
    
    constructor(
        private cacheService: RedisService
    ) { }

    async getTenantConfig(tenantId: string) {
        try {
            const cachedConfig = await this.cacheService.get(tenantId);
            if (cachedConfig) {
                return cachedConfig;
            }
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId);
            const url = isUuid
                ? `http://hrms_tenant_service:3010/${tenantId}`
                : `http://hrms_tenant_service:3010/domain/${tenantId}`;
            const response = await axios.get(url, { timeout: 5000 });

            if (response?.data) {
                await this.cacheService.set(tenantId, response.data, 60 * 5);
            }

            return response?.data;
        } catch (error) {
            return null;
        }
    }

    async getTenantWithDomain(domain: string) {
        try {
            const cachedConfig = await this.cacheService.get(domain);
            if (cachedConfig) {
                return cachedConfig;
            }
            const response = await axios.get(`http://hrms_tenant_service:3010/domain/${domain}`, { timeout: 5000 });

            if (response?.data) {
                await this.cacheService.set(domain, response.data, 60 * 5);
            }

            return response?.data;
        } catch (error) {
            return null;
        }
    }
}
