import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { TenantController } from "src/controllers/tenant.controller";
import { Tenants } from "src/entities/tenant.entity";
import { TenantAuditLog } from "src/entities/tenant_audit_log.entity";
import { TenantBilling } from "src/entities/tenant_billing.entity";
import { TenantBranding } from "src/entities/tenant_branding.entity";
import { TenantDatabaseConfig } from "src/entities/tenant_db_config.entity";
import { TenantFeature } from "src/entities/tenant_feature.entity";
import { TenantPlan } from "src/entities/tenant_plan.entity";
import { TenantPlanLimit } from "src/entities/tenant_plan_limit.entity";
import { TenantSecurityConfig } from "src/entities/tenant_security_config.entity";
import { TenantSSOConfig } from "src/entities/tenant_sso.entity";
import { TenantSubscriptions } from "src/entities/tenant_subscriptions.entity";
import { KafkaModule } from "src/kafka/kafka.module";
import { TenantDbCreationService } from "src/services/tenant_db.service";
import { TenantMigrationService } from "src/services/tenant_migration.service";
import { TenantProvisioningService } from "src/services/tenant_provisioning.service";

@Module({
    imports: [
        TypeOrmModule.forFeature([TenantAuditLog, TenantBilling, TenantBranding, TenantDatabaseConfig, TenantFeature, TenantPlan, TenantPlanLimit, TenantSSOConfig, TenantSecurityConfig, TenantSubscriptions, Tenants]),
        KafkaModule
    ],
    providers: [TenantMigrationService, TenantDbCreationService, TenantProvisioningService],
    controllers: [TenantController],
    exports: [TenantDbCreationService, TenantProvisioningService, TenantMigrationService]
})

export class TenantModule {}