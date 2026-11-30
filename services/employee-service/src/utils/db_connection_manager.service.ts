import { Injectable, Logger, OnModuleDestroy, BeforeApplicationShutdown } from "@nestjs/common";
import { DataSource } from "typeorm";
import { Employee } from "../entities/employee/employee.entity";
import { EmploymentDetails } from "../entities/employee/employee-employement.entity";
import { EmployeeContract } from "../entities/employee/employee-contract.entity";
import { EmployeeBankDetails } from "../entities/employee/employee-bankinfo.entity";
import { EmployeeStatutoryDetails } from "../entities/employee/employee-statutory.entity";
import { EmployeeAddress } from "../entities/employee/employee-address.entity";
import { EmployeeContact } from "../entities/employee/employee-contact.entity";
import { EmployeeDocument } from "../entities/employee/employee-document.entity";
import { Department } from "../entities/employee/department.entity";
import { Designation } from "../entities/employee/designation.entity";
import { EmployeeReferral } from "../entities/employee/employee-referral.entity";
import { Policy } from "../entities/employee/policy.entity";
import { DisciplinaryAction } from "../entities/employee/disciplinary-action.entity";
import { DisciplinaryActionType } from "../entities/employee/disciplinary-action-type.entity";

export interface ManagedTenantConnection {
  dataSource: DataSource;
  databaseName: string;
  activeRequests: number;
  lastUsedAt: number;
  createdAt: number;
  isInitializing: boolean;
}

@Injectable()
export class ConnectionManagerService implements OnModuleDestroy, BeforeApplicationShutdown {
  private readonly logger = new Logger(ConnectionManagerService.name);
  private connections: Map<string, ManagedTenantConnection> = new Map();
  private pendingConnections: Map<string, Promise<DataSource>> = new Map();
  private cleanupInterval?: NodeJS.Timeout;

  private totalCreated = 0;
  private totalDestroyed = 0;
  private totalLruEvictions = 0;
  private totalIdleCleanups = 0;
  private totalFailures = 0;

  private readonly entities = [
    Employee,
    EmploymentDetails,
    EmployeeContract,
    EmployeeBankDetails,
    EmployeeStatutoryDetails,
    EmployeeAddress,
    EmployeeContact,
    EmployeeDocument,
    Department,
    Designation,
    EmployeeReferral,
    Policy,
    DisciplinaryAction,
    DisciplinaryActionType,
  ];

  constructor() {
    this.startPeriodicIdleCleanup();
  }

  private getMaxActiveConnections(): number {
    return Number(process.env.MAX_ACTIVE_TENANT_CONNECTIONS) || 5;
  }

  private getIdleTimeoutMs(): number {
    return Number(process.env.TENANT_CONNECTION_IDLE_TIMEOUT) || 300000;
  }

  async getConnection(dbName?: string): Promise<DataSource> {
    const targetDb =
      dbName && typeof dbName === "string" && dbName.trim().length > 0
        ? dbName.trim()
        : process.env.PG_DB || "postgres";

    // 1. Check existing initialized connection
    const existing = this.connections.get(targetDb);
    if (existing && existing.dataSource && existing.dataSource.isInitialized) {
      existing.lastUsedAt = Date.now();
      existing.activeRequests++;
      return existing.dataSource;
    }

    // 2. If connection exists but destroyed, remove from map
    if (existing && (!existing.dataSource || !existing.dataSource.isInitialized)) {
      this.connections.delete(targetDb);
    }

    // 3. Check if initialization is already in flight
    if (this.pendingConnections.has(targetDb)) {
      const pendingPromise = this.pendingConnections.get(targetDb)!;
      const ds = await pendingPromise;
      const conn = this.connections.get(targetDb);
      if (conn) {
        conn.lastUsedAt = Date.now();
        conn.activeRequests++;
      }
      return ds;
    }

    // 4. Initialize connection with single-flight promise (set synchronously before any await)
    const initPromise = (async () => {
      try {
        await this.ensureCapacity();
        this.logger.log(`Initializing managed tenant connection for DB: ${targetDb}`);

        const poolMax = Number(process.env.DB_POOL_MAX) || 3;
        const poolMin = Number(process.env.DB_POOL_MIN) || 0;
        const idleTimeout = Number(process.env.DB_IDLE_TIMEOUT) || 30000;
        const connTimeout = Number(process.env.DB_CONNECTION_TIMEOUT) || 10000;

        const dataSource = new DataSource({
          type: "postgres",
          host: process.env.PG_HOST || "aws-0-ap-south-1.pooler.supabase.com",
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || "postgres.rpobqsvvmvktjxiimzfo",
          password: process.env.PG_PASS || "hrms_pg",
          ssl:
            process.env.PG_SSL === "true" ||
            Boolean(process.env.PG_HOST?.includes("supabase")) ||
            !process.env.PG_HOST ||
            process.env.PG_HOST === "aws-0-ap-south-1.pooler.supabase.com"
              ? { rejectUnauthorized: false }
              : false,
          database: targetDb,
          entities: this.entities,
          synchronize: false,
          migrationsRun: false,
          extra: {
            max: poolMax,
            min: poolMin,
            idleTimeoutMillis: idleTimeout,
            connectionTimeoutMillis: connTimeout,
          },
        });

        await dataSource.initialize();
        this.totalCreated++;

        const managed: ManagedTenantConnection = {
          dataSource,
          databaseName: targetDb,
          activeRequests: 1,
          lastUsedAt: Date.now(),
          createdAt: Date.now(),
          isInitializing: false,
        };

        this.connections.set(targetDb, managed);
        this.logger.log(`Managed tenant connection established for DB: ${targetDb}`);
        return dataSource;
      } catch (error: any) {
        this.totalFailures++;
        this.logger.error(
          `Failed to initialize managed connection for DB ${targetDb}: ${error.message}`,
          error.stack
        );
        throw error;
      } finally {
        this.pendingConnections.delete(targetDb);
      }
    })();

    this.pendingConnections.set(targetDb, initPromise);
    return initPromise;
  }

  releaseConnection(dbName: string): void {
    if (!dbName) return;
    const targetDb = dbName.trim();
    const conn = this.connections.get(targetDb);
    if (conn) {
      conn.activeRequests = Math.max(0, conn.activeRequests - 1);
      conn.lastUsedAt = Date.now();
    }
  }

  async withConnection<T>(dbName: string, operation: (dataSource: DataSource) => Promise<T>): Promise<T> {
    const ds = await this.getConnection(dbName);
    try {
      return await operation(ds);
    } finally {
      this.releaseConnection(dbName);
    }
  }

  private async ensureCapacity(): Promise<void> {
    const maxActive = this.getMaxActiveConnections();
    if (this.connections.size < maxActive) return;

    this.logger.warn(
      `Tenant connection limit reached (${this.connections.size}/${maxActive}). Attempting LRU eviction...`
    );

    let oldestDb: string | null = null;
    let oldestTime = Infinity;

    for (const [dbName, conn] of this.connections.entries()) {
      if (conn.activeRequests === 0 && conn.lastUsedAt < oldestTime) {
        oldestTime = conn.lastUsedAt;
        oldestDb = dbName;
      }
    }

    if (oldestDb) {
      this.logger.log(`LRU evicting idle tenant connection: ${oldestDb}`);
      await this.closeConnection(oldestDb);
      this.totalLruEvictions++;
    } else {
      this.logger.warn(`All ${this.connections.size} tenant connections are actively handling requests.`);
    }
  }

  private startPeriodicIdleCleanup(): void {
    const intervalMs = 60000;
    this.cleanupInterval = setInterval(async () => {
      const idleTimeout = this.getIdleTimeoutMs();
      const now = Date.now();

      for (const [dbName, conn] of this.connections.entries()) {
        if (conn.activeRequests === 0 && now - conn.lastUsedAt > idleTimeout) {
          this.logger.log(`Cleaning up idle tenant connection: ${dbName} (idle for ${Math.round((now - conn.lastUsedAt) / 1000)}s)`);
          await this.closeConnection(dbName);
          this.totalIdleCleanups++;
        }
      }
    }, intervalMs);
  }

  async closeConnection(dbName: string): Promise<void> {
    if (!dbName) return;
    const targetDb = dbName.trim();
    const conn = this.connections.get(targetDb);
    if (conn) {
      this.connections.delete(targetDb);
      if (conn.dataSource && conn.dataSource.isInitialized) {
        try {
          await conn.dataSource.destroy();
          this.totalDestroyed++;
          this.logger.log(`Closed tenant connection for DB: ${targetDb}`);
        } catch (err: any) {
          this.logger.warn(`Error closing tenant connection for DB ${targetDb}: ${err.message}`);
        }
      }
    }
  }

  getMetrics() {
    return {
      activeConnections: this.connections.size,
      pendingInitializations: this.pendingConnections.size,
      maxActiveConnections: this.getMaxActiveConnections(),
      totalCreated: this.totalCreated,
      totalDestroyed: this.totalDestroyed,
      totalLruEvictions: this.totalLruEvictions,
      totalIdleCleanups: this.totalIdleCleanups,
      totalFailures: this.totalFailures,
    };
  }

  beforeApplicationShutdown() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = undefined;
    }
  }

  async onModuleDestroy() {
    this.beforeApplicationShutdown();
    this.logger.log("Closing all managed tenant connections on shutdown...");
    const closePromises = Array.from(this.connections.keys()).map((dbName) => this.closeConnection(dbName));
    await Promise.allSettled(closePromises);
    this.connections.clear();
    this.pendingConnections.clear();
  }
}