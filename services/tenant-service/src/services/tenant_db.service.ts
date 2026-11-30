import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";

@Injectable()
export class TenantDbCreationService {
    private readonly logger = new Logger(TenantDbCreationService.name);

    constructor(private dataSource: DataSource) {}

    async createDatabase (dbName: string) {
        if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
            throw new BadRequestException('Invalid Database Name');
        }

        const templateDb = process.env.TENANT_TEMPLATE_DB || 'tenant_hrms_02';
        let clonedFromTemplate = false;

        try {
            // 1. Terminate any active connections to template db
            await this.dataSource.query(`
                SELECT pg_terminate_backend(pid) 
                FROM pg_stat_activity 
                WHERE datname = $1 AND pid <> pg_backend_pid();
            `, [templateDb]);

            // 2. Clone dedicated tenant database using template
            await this.dataSource.query(`CREATE DATABASE ${dbName} TEMPLATE ${templateDb}`);
            this.logger.log(`New tenant database ${dbName} was created successfully from template ${templateDb}`);
            clonedFromTemplate = true;
        } catch (err: any) {
            this.logger.warn(`Failed to create database with template ${templateDb}: ${err.message}. Falling back to default.`);
            await this.dataSource.query(`CREATE DATABASE ${dbName}`);
        }

        if (clonedFromTemplate) {
            // Clean template user/employee records so the tenant starts fresh
            try {
                const tenantDs = new DataSource({
                    type: "postgres",
                    host: process.env.PG_HOST || "aws-0-ap-south-1.pooler.supabase.com",
                    port: Number(process.env.PG_PORT) || 5432,
                    username: process.env.PG_USER || "postgres.rpobqsvvmvktjxiimzfo",
                    password: process.env.PG_PASS || "Yoho@HRMS2026",
                    database: dbName,
                    ssl: { rejectUnauthorized: false },
                });
                await tenantDs.initialize();
                await tenantDs.query(`
                    TRUNCATE TABLE tenant_users, tenant_user_roles, tenant_user_permissions, tenant_refresh_tokens, employees CASCADE;
                `);
                await tenantDs.destroy();
                this.logger.log(`Cleaned template user records in ${dbName}`);
            } catch (cleanErr: any) {
                this.logger.warn(`Could not clean template data in ${dbName}: ${cleanErr.message}`);
            }
        }
    }
}