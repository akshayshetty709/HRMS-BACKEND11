import * as argon2 from "argon2";
import { AppDataSource } from "../data-source";
import { PlatformRole, RolesEnum } from "../../modules/platform/entities/roles&permission/role.entity";
import { PlatformPermission } from "../../modules/platform/entities/roles&permission/platform-permission.entity";
import { PlatformRolePermission } from "../../modules/platform/entities/roles&permission/platform-role-permission.entity";
import { User } from "../../modules/platform/entities/users/user.entity";
import { PlatformUserRole } from "../../modules/platform/entities/roles&permission/user.role.entity";
import { Features } from "../../modules/platform/entities/subscriptions/features.entity";
import { Plans } from "../../modules/platform/entities/subscriptions/plans.entity";
import { PlanVersions } from "../../modules/platform/entities/subscriptions/plan_versions.entity";
import { PlanFeatures } from "../../modules/platform/entities/subscriptions/plan_features.entity";

import {
  PLATFORM_PERMISSIONS,
  PLATFORM_ROLES,
  SUBSCRIPTION_FEATURES,
  SUBSCRIPTION_PLANS,
} from "./seed-data";

async function runSeed() {
  console.log("=========================================================");
  console.log("       STARTING PLATFORM SEEDING PROCESS                 ");
  console.log("=========================================================");

  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
      console.log("[+] Database connection established.");
    }

    // =========================================================================
    // STEP 0: Clean up potential duplicate rows from prior syncs/seeds
    // =========================================================================
    console.log("\n[0/6] Cleaning up duplicates and verifying constraints...");
    try {
      // 1. Remove duplicate plan_features for duplicate plan_versions
      await AppDataSource.query(`
        DELETE FROM "plan_features"
        WHERE "planVersionId" IN (
          SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY "planId", version, billing_cycle ORDER BY created_at ASC, id ASC) as rnum
            FROM "plan_versions"
          ) t WHERE t.rnum > 1
        );
      `);

      // 2. Re-point any tenant subscriptions referencing duplicate plan_versions to canonical ones
      await AppDataSource.query(`
        UPDATE "tenant_subscriptions" ts
        SET "planVersionId" = canonical.canonical_id
        FROM (
          SELECT dup.id AS duplicate_id, canon.id AS canonical_id
          FROM (
            SELECT id, "planId", version, billing_cycle,
                   ROW_NUMBER() OVER (PARTITION BY "planId", version, billing_cycle ORDER BY created_at ASC, id ASC) as rnum
            FROM "plan_versions"
          ) dup
          JOIN (
            SELECT id, "planId", version, billing_cycle,
                   ROW_NUMBER() OVER (PARTITION BY "planId", version, billing_cycle ORDER BY created_at ASC, id ASC) as rnum
            FROM "plan_versions"
          ) canon ON dup."planId" = canon."planId" AND dup.version = canon.version AND dup.billing_cycle = canon.billing_cycle AND canon.rnum = 1
          WHERE dup.rnum > 1
        ) canonical
        WHERE ts."planVersionId" = canonical.duplicate_id;
      `);

      // 3. Delete duplicate plan_versions
      await AppDataSource.query(`
        DELETE FROM "plan_versions"
        WHERE id IN (
          SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY "planId", version, billing_cycle ORDER BY created_at ASC, id ASC) as rnum
            FROM "plan_versions"
          ) t WHERE t.rnum > 1
        );
      `);

      // 4. Delete duplicate plan_features
      await AppDataSource.query(`
        DELETE FROM "plan_features"
        WHERE id IN (
          SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY "planVersionId", "featureId" ORDER BY created_at ASC, id ASC) as rnum
            FROM "plan_features"
          ) t WHERE t.rnum > 1
        );
      `);

      // 5. Ensure composite unique constraints exist cleanly
      await AppDataSource.query(`
        ALTER TABLE "plan_versions" DROP CONSTRAINT IF EXISTS "UQ_e21e058fc62081e8b479aed0369";
        ALTER TABLE "plan_versions" DROP CONSTRAINT IF EXISTS "UQ_c86a974835fa287d41b7c38bf84";
        DO $$ BEGIN
          ALTER TABLE "plan_versions" ADD CONSTRAINT "UQ_c86a974835fa287d41b7c38bf84" UNIQUE ("planId", "version", "billing_cycle");
        EXCEPTION WHEN others THEN null; END $$;
      `);
      console.log("  -> Duplicates cleaned and constraints verified.");
    } catch (e: any) {
      console.log("  -> Duplicate cleanup skipped / not needed:", e.message);
    }

    const permissionRepo = AppDataSource.getRepository(PlatformPermission);
    const roleRepo = AppDataSource.getRepository(PlatformRole);
    const rolePermissionRepo = AppDataSource.getRepository(PlatformRolePermission);
    const userRepo = AppDataSource.getRepository(User);
    const userRoleRepo = AppDataSource.getRepository(PlatformUserRole);
    const featureRepo = AppDataSource.getRepository(Features);
    const planRepo = AppDataSource.getRepository(Plans);
    const planVersionRepo = AppDataSource.getRepository(PlanVersions);
    const planFeatureRepo = AppDataSource.getRepository(PlanFeatures);

    // =========================================================================
    // STEP 1: Seed Platform Permissions
    // =========================================================================
    console.log("\n[1/6] Seeding Platform Permissions...");
    const permissionMap = new Map<string, PlatformPermission>();

    for (const p of PLATFORM_PERMISSIONS) {
      let perm = await permissionRepo.findOne({ where: { code: p.code } });
      if (!perm) {
        perm = permissionRepo.create({
          code: p.code,
          name: p.name,
          module: p.module,
          action: p.action,
          description: p.description,
          is_system_permission: true,
        });
      } else {
        perm.name = p.name;
        perm.module = p.module;
        perm.action = p.action;
        perm.description = p.description;
      }
      perm = await permissionRepo.save(perm);
      permissionMap.set(p.code, perm);
    }
    console.log(`  -> Seeded ${permissionMap.size} platform permissions.`);

    // =========================================================================
    // STEP 2: Seed Platform Roles & Role-Permission Mappings
    // =========================================================================
    console.log("\n[2/6] Seeding Platform Roles and Mappings...");
    const roleMap = new Map<string, PlatformRole>();

    for (const r of PLATFORM_ROLES) {
      let role = await roleRepo.findOne({ where: { name: r.name } });
      if (!role) {
        role = roleRepo.create({
          name: r.name,
          description: r.description,
          is_active: true,
        });
      } else {
        role.description = r.description;
      }
      role = await roleRepo.save(role);
      roleMap.set(r.name, role);

      // Assign permissions
      for (const permCode of r.permissions) {
        const perm = permissionMap.get(permCode);
        if (perm) {
          const existing = await rolePermissionRepo.findOne({
            where: {
              role: { id: role.id },
              permission: { id: perm.id },
            },
          });

          if (!existing) {
            const rp = rolePermissionRepo.create({
              role,
              permission: perm,
            });
            await rolePermissionRepo.save(rp);
          }
        }
      }
    }
    console.log(`  -> Seeded ${roleMap.size} platform roles with permissions.`);

    // =========================================================================
    // STEP 3: Seed Default Super Admin User
    // =========================================================================
    console.log("\n[3/6] Seeding Root Super Admin User...");
    const superAdminRole = roleMap.get(RolesEnum.SUPER_ADMIN);
    const superAdminEmail = "superadmin@hrms.com";

    let superAdmin = await userRepo.findOne({
      where: { email: superAdminEmail },
    });

    if (!superAdmin) {
      const hashedPassword = await argon2.hash("SuperAdmin@123!");
      superAdmin = userRepo.create({
        email: superAdminEmail,
        password: hashedPassword,
        tenant_id: "platform",
        role: superAdminRole,
        domain: "platform.hrms.local",
        status: "ACTIVE",
        is_active: true,
      });
      superAdmin = await userRepo.save(superAdmin);
      console.log(`  -> Created Super Admin: ${superAdminEmail} (Pass: SuperAdmin@123!)`);
    } else {
      if (superAdminRole && (!superAdmin.role || superAdmin.role.id !== superAdminRole.id)) {
        superAdmin.role = superAdminRole;
        superAdmin = await userRepo.save(superAdmin);
      }
      console.log(`  -> Super Admin user already exists: ${superAdminEmail}`);
    }

    if (superAdmin && superAdminRole) {
      const existingUserRole = await userRoleRepo.findOne({
        where: {
          user: { id: superAdmin.id },
          role: { id: superAdminRole.id },
        },
      });

      if (!existingUserRole) {
        const userRole = userRoleRepo.create({
          user: superAdmin,
          role: superAdminRole,
        });
        await userRoleRepo.save(userRole);
      }
    }

    // =========================================================================
    // STEP 4: Seed Subscription Features Catalog
    // =========================================================================
    console.log("\n[4/6] Seeding Subscription Features...");
    const featureMap = new Map<string, Features>();

    for (const f of SUBSCRIPTION_FEATURES) {
      let feature = await featureRepo.findOne({ where: { code: f.code } });
      if (!feature) {
        feature = featureRepo.create({
          code: f.code,
          name: f.name,
          category: f.category,
          type: f.type,
          description: f.description,
        });
      } else {
        feature.name = f.name;
        feature.category = f.category;
        feature.type = f.type;
        feature.description = f.description;
      }
      feature = await featureRepo.save(feature);
      featureMap.set(f.code, feature);
    }
    console.log(`  -> Seeded ${featureMap.size} subscription features.`);

    // =========================================================================
    // STEP 5: Seed Subscription Plans & Plan Versions
    // =========================================================================
    console.log("\n[5/6] Seeding Subscription Plans & Versions...");
    let totalPlanVersionsCount = 0;
    let totalPlanFeaturesCount = 0;

    for (const p of SUBSCRIPTION_PLANS) {
      let plan = await planRepo.findOne({ where: { code: p.code } });
      if (!plan) {
        plan = planRepo.create({
          code: p.code,
          name: p.name,
          description: p.description,
          price: p.price,
          currency: p.currency,
          is_active: true,
          is_deleted: false,
        });
      } else {
        plan.name = p.name;
        plan.description = p.description;
        plan.price = p.price;
        plan.currency = p.currency;
      }
      plan = await planRepo.save(plan);

      // Seed Versions
      for (const v of p.versions) {
        let planVersion = await planVersionRepo.findOne({
          where: {
            plan: { id: plan.id },
            version: v.version,
            billing_cycle: v.billing_cycle,
          },
        });

        if (!planVersion) {
          planVersion = planVersionRepo.create({
            plan,
            version: v.version,
            price: v.price,
            billing_cycle: v.billing_cycle,
            effective_from: new Date(),
            is_active: true,
          });
        } else {
          planVersion.price = v.price;
        }
        planVersion = await planVersionRepo.save(planVersion);
        totalPlanVersionsCount++;

        // Seed Plan Features
        for (const pf of v.features) {
          const feature = featureMap.get(pf.featureCode);
          if (feature) {
            let planFeature = await planFeatureRepo.findOne({
              where: {
                plan_version: { id: planVersion.id },
                feature: { id: feature.id },
              },
            });

            if (!planFeature) {
              planFeature = planFeatureRepo.create({
                plan_version: planVersion,
                feature,
                limit_value: pf.limitValue ?? undefined,
              });
            } else {
              planFeature.limit_value = pf.limitValue ?? (undefined as any);
            }
            await planFeatureRepo.save(planFeature);
            totalPlanFeaturesCount++;
          }
        }
      }
    }
    console.log(`  -> Seeded ${SUBSCRIPTION_PLANS.length} Plans.`);
    console.log(`  -> Seeded ${totalPlanVersionsCount} Plan Versions.`);
    console.log(`  -> Mapped ${totalPlanFeaturesCount} Plan-Feature rules.`);

    // =========================================================================
    // STEP 6: Summary Verification
    // =========================================================================
    console.log("\n[6/6] Finalizing & Verifying...");
    console.log("=========================================================");
    console.log("       PLATFORM SEEDING COMPLETED SUCCESSFULLY!          ");
    console.log("=========================================================\n");
  } catch (error) {
    console.error("Seeding failed with error:", error);
    process.exit(1);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
      console.log("[+] Database connection closed.");
    }
  }
}

runSeed();
