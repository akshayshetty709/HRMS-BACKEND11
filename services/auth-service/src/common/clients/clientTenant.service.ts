import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";
import { RedisService } from "../redis/redis.service";
import { ConnectionManagerService } from "../../config/db_connection_manager.service";

@Injectable()
export class ClientTenantService {
  private readonly logger = new Logger(ClientTenantService.name);
  private readonly baseUrl =
    process.env.TENANT_SERVICE_URL

  constructor(
    private cacheService: RedisService,
    private connectionManager: ConnectionManagerService
  ) {}

  async getTenantConfig(tenantId: string) {
    if (!tenantId) return null;
    const cleanId = String(tenantId).trim().toLowerCase();

    try {
      const cachedConfig = await this.cacheService.get(cleanId);
      if (cachedConfig) {
        return cachedConfig;
      }

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);
      const url = isUuid
        ? `${this.baseUrl}/${cleanId}`
        : `${this.baseUrl}/domain/${cleanId}`;

      try {
        const response = await axios.get(url, { timeout: 1000 });
        if (response?.data) {
          const data = response.data.data || response.data;
          await this.cacheService.set(cleanId, data, 300);
          return data;
        }
      } catch (_) {}

      // Fallback: Query control database directly
      const controlConn = await this.connectionManager.getConnection("postgres");
      const rows = await controlConn.query(
        isUuid
          ? `SELECT * FROM tenants WHERE id = $1 AND is_active = true LIMIT 1`
          : `SELECT * FROM tenants WHERE (LOWER(tenant_code) = $1 OR LOWER(domain) = $1) AND is_active = true LIMIT 1`,
        [cleanId]
      );

      if (rows.length > 0) {
        const tenant = rows[0];
        await this.cacheService.set(cleanId, tenant, 300);
        return tenant;
      }
      return null;
    } catch (error: any) {
      this.logger.warn(`Failed to fetch tenant config for ${tenantId}: ${error.message}`);
      return null;
    }
  }

  async getTenantWithDomain(domain: string) {
    return this.getTenantConfig(domain);
  }
}
