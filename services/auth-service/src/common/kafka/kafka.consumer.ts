import { Injectable, OnModuleInit, Logger } from "@nestjs/common";
import { Kafka, Consumer } from "kafkajs";
import { AuthService } from "../../modules/platform/services/users/auth.service";
import { TenantAuthService } from "../../modules/tenant/services/tenant/tenant-auth.service";
import { SubscriptionService } from "../../modules/platform/services/subscription/subscription.service";
import { TenantRole } from "../../modules/tenant/entities/tenant/tenant-role.entity";

@Injectable()
export class EmployeeEventConsumer implements OnModuleInit {
  private readonly logger = new Logger(EmployeeEventConsumer.name);
  private consumer: Consumer;

  constructor(
    private tenantAuthService: TenantAuthService,
    private platformAuthService: AuthService,
    private subscriptionService: SubscriptionService
  ) {
    const brokers = (process.env.KAFKA_BROKERS || "localhost:9092").split(",");
    const kafka = new Kafka({
      clientId: "auth-service",
      brokers,
    });

    this.consumer = kafka.consumer({
      groupId: "auth-service-group",
    });
  }

  async onModuleInit() {
    try {
      await this.consumer.connect();
      this.logger.log("Connected to Kafka successfully");

      await this.consumer.subscribe({
        topics: ["employee.events", "tenant.events"],
        fromBeginning: false,
      });

      await this.consumer.run({
        eachMessage: async ({ topic, message }: any) => {
          try {
            if (!message.value) return;
            const event = JSON.parse(message.value.toString());
            this.logger.log(`Processing event from topic: ${topic}`);

            switch (topic) {
              case "employee.events":
                await this.handleEmployeeEvent(event);
                break;
              case "tenant.events":
                await this.handleTenantEvent(event);
                break;
            }
          } catch (error: any) {
            this.logger.error(
              `Error processing message from ${topic}: ${error?.message}`,
              error.stack
            );
          }
        },
      });
    } catch (error: any) {
      this.logger.warn(`Kafka connection deferred: ${error?.message}`);
    }
  }

  async handleEmployeeEvent(event: any) {
    if (!event || !event.payload) return;
    const tenantId = event.tenantId || event.payload.tenantId;

    switch (event.eventType) {
      case "EMPLOYEE_CREATED":
        await this.tenantAuthService.createTenantUser({
          userId: event.payload.userId,
          email: event.payload.email,
          role: event.payload.role,
          password: event.payload.password,
          phone: event.payload.phone,
          tenantId,
          firstName: event.payload.firstName,
          lastName: event.payload.lastName,
          designation: event.payload.designation,
          department: event.payload.department,
          employeeId: event.payload.employeeId,
          dbName: event.payload.dbName || event.dbName,
        });
        break;

      case "EMPLOYEE_UPDATED":
      case "EMPLOYEE_EMAIL_CHANGED":
        await this.tenantAuthService.updateTenantUserSync(
          tenantId,
          event.payload.oldEmail || event.payload.email || event.payload.userId,
          {
            email: event.payload.email,
            username:
              event.payload.firstName && event.payload.lastName
                ? `${event.payload.firstName} ${event.payload.lastName}`.trim()
                : undefined,
            status: event.payload.status,
            is_active:
              typeof event.payload.isActive === "boolean" ? event.payload.isActive : undefined,
          }
        );
        break;

      case "EMPLOYEE_DEACTIVATED":
      case "EMPLOYEE_TERMINATED":
        await this.tenantAuthService.deactivateTenantUserSync(
          tenantId,
          event.payload.email || event.payload.userId || event.payload.employeeId,
          "INACTIVE"
        );
        break;

      case "EMPLOYEE_OFFBOARDED":
        await this.tenantAuthService.deactivateTenantUserSync(
          tenantId,
          event.payload.email || event.payload.userId || event.payload.employeeId,
          "OFFBOARDED"
        );
        break;
    }
  }

  async handleTenantEvent(event: any) {
    if (event.eventType === "TENANT_CREATED" && event.payload) {
      this.logger.log(`Handling TENANT_CREATED event for tenant ${event.payload.tenantId} (${event.payload.companyName})`);

      // 1. Create Platform User
      const platformResult = await this.platformAuthService.createPlatformUser({
        tenantId: event.payload.tenantId,
        email: event.payload.email,
        status: event.payload.status,
        domain: event.payload.domain,
        password: event.payload.password,
        role: event.payload.role,
        dbName: event.payload.dbName,
      });

      // 2. Automatically save subscription details in tenant_subscriptions table via Kafka event
      try {
        await this.subscriptionService.provisionTenantSubscriptionFromEvent({
          tenantId: event.payload.tenantId,
          plan: event.payload.plan,
          billingCycle: event.payload.billingCycle,
          licenses: event.payload.licenses,
          enabledModules: event.payload.enabledModules,
        });
        this.logger.log(`Automatically provisioned subscription for tenant ${event.payload.tenantId}`);
      } catch (subErr: any) {
        this.logger.error(
          `Failed to auto-provision subscription from Kafka event: ${subErr?.message}`,
          subErr?.stack
        );
      }

      // 3. Seed the tenant database permissions and roles
      await this.tenantAuthService.seedTenantPermissionsAndRoles(
        event.payload.dbName,
        event.payload.tenantId
      );

      // Create the Tenant Owner user inside the tenant's database
      const connection =
        await this.tenantAuthService.connectionManager.getConnection(
          event.payload.dbName
        );
      const roleRepo = connection.getRepository(TenantRole);
      const ownerRole = await roleRepo.findOne({
        where: { code: "TENANT_OWNER" },
      });

      if (ownerRole && platformResult?.userId) {
        await this.tenantAuthService.createTenantUser({
          userId: platformResult.userId,
          email: event.payload.email,
          role: ownerRole.id,
          password: event.payload.password,
          phone: event.payload.phone,
          firstName: event.payload.companyName,
          lastName: "Owner",
          designation: "Tenant Owner",
          department: "Administration",
          employeeId: "EMP-001",
          tenantId: event.payload.tenantId,
          dbName: event.payload.dbName,
        });
      }
    } else if (event.eventType === "TENANT_DEACTIVATED" && event.payload) {
      this.logger.log(`Handling TENANT_DEACTIVATED event for tenant ${event.payload.tenantId}`);
      try {
        const controlConn = await this.tenantAuthService.connectionManager.getConnection("postgres");
        await controlConn.query(
          `UPDATE platform_users SET is_active = false, status = 'INACTIVE', updated_at = NOW() WHERE tenant_id = $1 OR tenant_id::text = $1`,
          [event.payload.tenantId]
        );
        await this.tenantAuthService.redisService.invalidateTenantAuth(event.payload.dbName || "postgres");
      } catch (err: any) {
        this.logger.error(`Failed to handle TENANT_DEACTIVATED: ${err.message}`);
      }
    }
  }
}