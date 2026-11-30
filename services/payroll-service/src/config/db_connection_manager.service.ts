import { Injectable, Logger, OnModuleDestroy, BeforeApplicationShutdown } from '@nestjs/common';
import { DataSource } from 'typeorm';
import axios from 'axios';
import { EmployeePayrollDetails } from '../Entities/employee_payroll_details.entity';
import { PayrollAttendanceSnapshot } from '../Entities/payroll_attendance_snapshot.entity';
import { PayrollComponents } from '../Entities/payroll_components.entity';
import { PayrollEntries } from '../Entities/payroll_entries.entity';
import { PayrollComponentsEntry } from '../Entities/payroll_entry_components.entity';
import { PayrollLock } from '../Entities/payroll.lock.entity';
import { PayrollRuns } from '../Entities/payroll.runs.entity';
import { SalaryStructures } from '../Entities/salary_structures.entity';
import { SalaryStructureComponents } from '../Entities/salary_structute_components.entity';
import { EmployeeSalary } from '../Entities/employee_salary.entity';
import { PayrollLoans } from '../Entities/payroll_loans.entity';
import { PayrollLoanRepayments } from '../Entities/payroll_loan_repayments.entity';
import { PayrollReimbursements } from '../Entities/payroll_reimbursements.entity';
import { PayrollContracts } from '../Entities/payroll_contracts.entity';
import { PayrollIncomeTax } from '../Entities/payroll_income_tax.entity';
import { PayrollConfiguration } from '../Entities/payroll_configuration.entity';
import { PayrollAuditLogs } from '../Entities/payroll_audit_logs.entity';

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
  private resolvedTenantDbs: Map<string, string> = new Map();
  private cleanupInterval?: NodeJS.Timeout;

  private totalCreated = 0;
  private totalDestroyed = 0;
  private totalLruEvictions = 0;
  private totalIdleCleanups = 0;
  private totalFailures = 0;

  private readonly entities = [
    EmployeePayrollDetails,
    PayrollAttendanceSnapshot,
    PayrollComponents,
    PayrollEntries,
    PayrollComponentsEntry,
    PayrollLock,
    PayrollRuns,
    SalaryStructures,
    SalaryStructureComponents,
    EmployeeSalary,
    PayrollLoans,
    PayrollLoanRepayments,
    PayrollReimbursements,
    PayrollContracts,
    PayrollIncomeTax,
    PayrollConfiguration,
    PayrollAuditLogs,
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

  async resolveDatabaseName(tenantIdOrDbName?: string): Promise<string> {
    if (!tenantIdOrDbName || typeof tenantIdOrDbName !== 'string' || tenantIdOrDbName.trim().length === 0) {
      return process.env.PG_DB || 'postgres';
    }

    const input = tenantIdOrDbName.trim();

    if (input.startsWith('tenant_') || input.startsWith('hrms_') || input === 'postgres') {
      return input;
    }

    if (this.resolvedTenantDbs.has(input)) {
      return this.resolvedTenantDbs.get(input)!;
    }

    // Query tenant service REST endpoint
    try {
      const tenantServiceUrl = process.env.TENANT_SERVICE_URL || 'http://hrms_tenant_service:3010';
      const res = await axios.get(`${tenantServiceUrl}/${input}`, { timeout: 3000 });
      const dbName = res.data?.data?.database_name || res.data?.database_name;
      if (dbName) {
        this.resolvedTenantDbs.set(input, dbName);
        return dbName;
      }
    } catch {
      // Fallback
    }

    return process.env.PG_DB || 'postgres';
  }

  async getConnection(tenantIdOrDbName?: string): Promise<DataSource> {
    const targetDb = await this.resolveDatabaseName(tenantIdOrDbName);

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
          type: 'postgres',
          host: process.env.PG_HOST || 'aws-0-ap-south-1.pooler.supabase.com',
          port: Number(process.env.PG_PORT) || 5432,
          username: process.env.PG_USER || 'postgres.rpobqsvvmvktjxiimzfo',
          password: process.env.PG_PASS || 'hrms_pg',
          ssl:
            process.env.PG_SSL === 'true' ||
            Boolean(process.env.PG_HOST?.includes('supabase')) ||
            !process.env.PG_HOST ||
            process.env.PG_HOST === 'aws-0-ap-south-1.pooler.supabase.com'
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

  async withConnection<T>(tenantIdOrDbName: string, operation: (dataSource: DataSource) => Promise<T>): Promise<T> {
    const ds = await this.getConnection(tenantIdOrDbName);
    const targetDb = await this.resolveDatabaseName(tenantIdOrDbName);
    try {
      return await operation(ds);
    } finally {
      this.releaseConnection(targetDb);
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
