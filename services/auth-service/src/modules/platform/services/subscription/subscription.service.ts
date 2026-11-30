import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { AttachFeaturesToPlanVersionDto } from "src/modules/platform/dto/subscription/attach_features_to_plan_version.dto";
import { CreateFeatureDto } from "src/modules/platform/dto/subscription/create_feature.dto";
import { CreatePlanDto } from "src/modules/platform/dto/subscription/create_plan.dto";
import { CreatePlanVersionDto } from "src/modules/platform/dto/subscription/create_plan_version.dto";
import { CreateSubscriptionDto } from "src/modules/platform/dto/subscription/create_subscription.dto";
import { Features } from "src/modules/platform/entities/subscriptions/features.entity";
import { PlanFeatures } from "src/modules/platform/entities/subscriptions/plan_features.entity";
import { PlanVersions } from "src/modules/platform/entities/subscriptions/plan_versions.entity";
import { Plans } from "src/modules/platform/entities/subscriptions/plans.entity";
import { SubscriptionUsage } from "src/modules/platform/entities/subscriptions/subscription_usage.entity";
import { TenantSubscriptions } from "src/modules/platform/entities/subscriptions/tenant_subscription.entity";
import { RedisService } from "src/common/redis/redis.service";
import { DataSource, LessThan, Repository } from "typeorm";

@Injectable()
export class SubscriptionService {
    private readonly logger = new Logger(SubscriptionService.name);

    constructor(
        @InjectRepository(Plans) private planRepo: Repository<Plans>,
        @InjectRepository(Features) private featureRepo: Repository<Features>,
        @InjectRepository(PlanVersions) private planVersionRepo: Repository<PlanVersions>,
        @InjectRepository(PlanFeatures) private planFeatureRepo: Repository<PlanFeatures>,
        @InjectRepository(SubscriptionUsage) private usageRepo: Repository<SubscriptionUsage>,
        @InjectRepository(TenantSubscriptions) private subscriptionRepo: Repository<TenantSubscriptions>,
        private datasource: DataSource,
        private cacheService: RedisService
    ) { }

    async createPlans(dto: CreatePlanDto) {
        try {
            const existingPlan = await this.planRepo.findOne({ where: { code: dto.code } });

            if (existingPlan) {
                throw new BadRequestException('Already exists in this plan');
            };

            const plan = this.planRepo.create({
                code: dto.code,
                price: dto.price,
                currency: dto.currency
            });

            await this.planRepo.save(plan);

            return {
                success: true,
                message: 'Plan created successfully'
            }
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error in plan creation' },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    async createFeatures(dto: CreateFeatureDto) {
        try {
            const existingFeature = await this.featureRepo.findOne({ where: { code: dto.code } });

            if (existingFeature) {
                throw new BadRequestException('Already exists in this feature');
            };

            const feature = this.featureRepo.create({
                code: dto.code,
                type: dto.type,
                description: dto.description
            })

            await this.featureRepo.save(feature);

            return {
                success: true,
                message: 'Feature created successfully'
            }
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error in feature creation' },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    };

    async createPlanVersion(planId: string, dto: CreatePlanVersionDto) {
        try {
            const plan = await this.planRepo.findOne({ where: { id: planId } });

            if (!plan) {
                throw new NotFoundException('Plan not found');
            };

            const existingPlanVersion = await this.planVersionRepo.findOne({ where: { plan: { id: planId } } });

            if (existingPlanVersion) {
                throw new BadRequestException('Already exists plan in this version')
            }

            const version = this.planVersionRepo.create({
                plan: { id: planId },
                price: dto.price,
                version: dto.version,
                billing_cycle: dto.billingCycle,
                effective_from: dto.effectiveFrom,
            });

            await this.planVersionRepo.save(version);

            return {
                success: true,
                message: "Plan version created successfully"
            }
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || "Error in plan version creation" },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    async attachFeaturesToPlanVersion(dto: AttachFeaturesToPlanVersionDto) {
        try {
            const planVersion = await this.planVersionRepo.findOne({ where: { id: dto.planVersionId } })

            if (!planVersion) {
                throw new BadRequestException('Plan version not found');
            }

            for (const f of dto.features) {
                const feature = await this.featureRepo.findOne({ where: { id: f.featureId } })

                if (!feature) {
                    throw new BadRequestException('Feature not found');
                }

                const exists = await this.planFeatureRepo.findOne({
                    where: {
                        plan_version: { id: planVersion.id },
                        feature: { id: feature.id }
                    }
                });

                if (exists) continue;

                const mapping = this.planFeatureRepo.create({
                    plan_version: planVersion,
                    feature,
                    limit_value: f.limitValue ?? null
                });

                await this.planFeatureRepo.save(mapping);
            };

            return {
                success: true,
                message: 'Features attached successfully'
            }
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error in attach features' },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    async createSubscription(dto: CreateSubscriptionDto) {
        try {
            return this.datasource.transaction(async (manager) => {
                const existingActive = await manager.findOne(TenantSubscriptions, {
                    where: {
                        tenant_id: dto.tenantId,
                        status: 'ACTIVE'
                    }
                })

                if (existingActive) {
                    throw new BadRequestException('Tenant already has an active subscription');
                };

                const planVersion = await manager.findOne(PlanVersions, {
                    where: {
                        id: dto.planVersionId,
                    },
                    relations: ['features', 'features.feature']
                });

                if (!planVersion) {
                    throw new BadRequestException('Plan version not found');
                }

                const startDate = new Date();
                const endDate = new Date(startDate);

                if (planVersion.billing_cycle === 'MONTHLY') {
                    endDate.setMonth(endDate.getMonth() + 1);
                } else {
                    endDate.setFullYear(endDate.getFullYear() + 1);
                }

                const subscription = manager.create(TenantSubscriptions, {
                    tenant_id: dto.tenantId,
                    plan_version: planVersion,
                    start_date: startDate,
                    end_date: endDate,
                    status: dto.trial ? 'TRIAL' : 'ACTIVE'
                });

                await manager.save(subscription);

                for (const pf of planVersion.features) {
                    await manager.save(
                        manager.create(SubscriptionUsage, {
                            tenant_id: dto.tenantId,
                            feature_code: pf.feature.code,
                            used_value: 0
                        })
                    )
                };

                return {
                    success: true,
                    message: 'Subscription created successfully',
                    data: subscription
                }
            });
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    };

    async updateSubscription (dto: CreateSubscriptionDto) {
        try {
            return this.datasource.transaction(async (manager) => {
                const existingActive = await manager.findOne(TenantSubscriptions, {
                    where: {
                        tenant_id: dto.tenantId,
                        status: 'ACTIVE'
                    }
                })

                const planVersion = await manager.findOne(PlanVersions, {
                    where: {
                        id: dto.planVersionId,
                    },
                    relations: ['features', 'features.feature']
                });

                if (!planVersion) {
                    throw new BadRequestException('Plan version not found');
                }

                const startDate = new Date();
                const endDate = new Date(startDate);

                if (planVersion.billing_cycle === 'MONTHLY') {
                    endDate.setMonth(endDate.getMonth() + 1);
                } else {
                    endDate.setFullYear(endDate.getFullYear() + 1);
                }

                const subscription = manager.create(TenantSubscriptions, {
                    tenant_id: dto.tenantId,
                    plan_version: planVersion,
                    start_date: startDate,
                    end_date: endDate,
                    status: dto.trial ? 'TRIAL' : 'ACTIVE'
                });

                await manager.save(subscription);

                for (const pf of planVersion.features) {
                    await manager.save(
                        manager.create(SubscriptionUsage, {
                            tenant_id: dto.tenantId,
                            feature_code: pf.feature.code,
                            used_value: 0
                        })
                    )
                };

                return {
                    success: true,
                    message: 'Subscription created successfully',
                    data: subscription
                }
            });
        } catch (error) {
            
        }
    }

    async getTenantSubcription(tenantId: string) {
        try {
            const cacheKey = `subscription:${tenantId}`;

            const cached = await this.cacheService.get(cacheKey);

            if (cached) {
                return {
                    success: true,
                    message: 'Tenant subscription fetch successfully (Redis)',
                    data: cached
                }
            };

            const subscription = await this.subscriptionRepo.findOne({
                where: { tenant_id: tenantId },
                relations: ['plan_version', 'plan_version.features']
            });

            if (!subscription) {
                throw new ForbiddenException('No active subscriptions');
            }

            const features = {};

            subscription.plan_version.features.forEach(f => {
                features[f.feature.code] = f.feature.type === 'BOOLEAN' ? true : f.limit_value
            });

            const result = {
                status: subscription.status,
                features
            }

            await this.cacheService.set(cacheKey, { subscription, result }, 300);

            return {
                success: true,
                messgae: 'Tenant subscription fetch successfully',
                data: { subscription, result }
            }
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    async incrementUsage(tenantId: string, featureCode: string) {
        console.log('Tenant Id ', tenantId, 'Feat', featureCode)
        const usage = await this.usageRepo.findOne({
            where: { tenant_id: tenantId, feature_code: featureCode }
        });

        if (!usage) {
            throw new BadRequestException('Feature not available for tenant');
        }

        usage.used_value += 1;

        await this.usageRepo.save(usage);

        return true;
    }

    async decrementUsage(tenantId: string, req: any) {
        const featureCode = req.featureCode;

        const usage = await this.usageRepo.findOne({
            where: { tenant_id: tenantId, feature_code: featureCode }
        });

        if (!usage) {
            throw new BadRequestException('Feature not available for tenant');
        }

        usage.used_value -= 1;

        await this.usageRepo.save(usage)

        return usage;
    }

    async upgradeSubscription(req: any, newPlanVersionId: string) {
        try {
            const tenantId = req.tenant.id;
    
            return this.datasource.transaction(
                async (manager) => {
                    const current = await manager.findOne(TenantSubscriptions, {
                        where: { tenant_id: tenantId, status: 'ACTIVE' },
                        relations: ['plan_version']
                    });

                    if (!current) {
                        throw new BadRequestException('No active subscription');
                    }

                    if (current.plan_version.id === newPlanVersionId) {
                        throw new BadRequestException('Already on this plan');
                    }

                    current.status = 'CANCELLED';
                    await manager.save(current);

                    const newSub = await this.updateSubscription({
                        tenantId,
                        planVersionId: newPlanVersionId,
                        trial: false
                    });

                    await this.cacheService.del(`subscription:${tenantId}`);

                    return {
                        success: true,
                        message: "Subscription upgraded successfully",
                        data: newSub
                    }
                }
            )
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    };

    async downgradeSubscription(req: any, newPlanVersionId: string) {
        try {
            const tenantId = req.tenant.id;

            const newPlan = await this.planVersionRepo.findOne({
                where: { id: newPlanVersionId },
                relations: ['features', 'features.feature']
            });

            if (!newPlan) {
                throw new BadRequestException('Plan version not found')
            }

            for (const pf of newPlan?.features) {
                if (!pf.limit_value) continue;

                const usage = await this.usageRepo.findOne({
                    where: {
                        tenant_id: tenantId,
                        feature_code: pf.feature.code
                    }
                })

                if (usage && usage.used_value > pf.limit_value) {
                    throw new BadRequestException(`Cannot downgrade. Usage exceeds limit for ${pf.feature.code}`)
                }
            }

            return this.upgradeSubscription(req, newPlanVersionId)
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    @Cron('0 0 * * *')
    async handleExpiredSubscriptions() {
        const today = new Date();

        const expiredSubs = await this.subscriptionRepo.find({
            where: {
                end_date: LessThan(today),
                status: 'ACTIVE'
            },
        })

        for (const sub of expiredSubs) {
            sub.status = 'EXPIRED';

            await this.subscriptionRepo.save(sub);

            await this.cacheService.del(`subscription:${sub.tenant_id}`)
        }
    };

    async getActiveSubscription(tenantId: string) {
        try {
            const activeSubscription = await this.subscriptionRepo.findOne({
                where: { tenant_id: tenantId, status: 'ACTIVE' },
                relations: ['plan_version', 'plan_version.features' ]
            });

            if (!activeSubscription) {
                throw new BadRequestException('No active subscriptions');
            }

            return {
                success: true,
                message: "Active subscription fetch successfully",
                data: activeSubscription
            }
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message },
                HttpStatus.INTERNAL_SERVER_ERROR
            )
        }
    }

    async checkLimit(tenantId: string, featureCode: string, incrementBy: number = 1) {

        const subscription = await this.getActiveSubscription(tenantId);

        const planFeature = subscription.data?.plan_version?.features.find(
            f => f.feature.code === featureCode
        );

        if (!planFeature) {
            throw new ForbiddenException('Feature not included this plan');
        };

        if (planFeature.limit_value === null) return true;

        let usage = await this.usageRepo.findOne({
            where: { tenant_id: tenantId, feature_code: featureCode }
        });

        if (!usage) {
            usage = this.usageRepo.create({
                tenant_id: tenantId,
                feature_code: featureCode,
                used_value: 0,
                reset_at: new Date()
            });

            await this.usageRepo.save(usage);
        }

        if (usage.used_value + incrementBy > planFeature.limit_value) {
            throw new ForbiddenException(`${featureCode} limit exceeded from auth`);
        }

        return true;
    }

    async getAllPlans() {
        try {
            const plans = await this.planRepo.find({
                where: { is_deleted: false },
                relations: ['versions', 'versions.features', 'versions.features.feature'],
                order: { price: 'ASC' }
            });
            return {
                success: true,
                data: plans
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error fetching plans' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async getPlanById(id: string) {
        try {
            const plan = await this.planRepo.findOne({
                where: { id, is_deleted: false },
                relations: ['versions', 'versions.features', 'versions.features.feature']
            });
            if (!plan) throw new NotFoundException('Plan not found');
            return {
                success: true,
                data: plan
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error fetching plan' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async getAllFeatures() {
        try {
            const features = await this.featureRepo.find({
                order: { category: 'ASC', code: 'ASC' }
            });
            return {
                success: true,
                data: features
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error fetching features' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async getFeatureById(id: string) {
        try {
            const feature = await this.featureRepo.findOne({ where: { id } });
            if (!feature) throw new NotFoundException('Feature not found');
            return {
                success: true,
                data: feature
            };
        } catch (error: any) {
            throw new HttpException(
                { success: false, message: error?.message || 'Error fetching feature' },
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }

    async updatePlan(id: string, dto: { name?: string; price?: number; currency?: string; description?: string; is_active?: boolean }) {
        const plan = await this.planRepo.findOne({ where: { id, is_deleted: false } });
        if (!plan) throw new NotFoundException('Plan not found');

        if (dto.name !== undefined) plan.name = dto.name;
        if (dto.price !== undefined) plan.price = dto.price;
        if (dto.currency !== undefined) plan.currency = dto.currency;
        if (dto.description !== undefined) plan.description = dto.description;
        if (dto.is_active !== undefined) plan.is_active = dto.is_active;

        await this.planRepo.save(plan);
        return {
            success: true,
            message: 'Plan updated successfully',
            data: plan
        };
    }

    async deletePlan(id: string) {
        const plan = await this.planRepo.findOne({ where: { id, is_deleted: false } });
        if (!plan) throw new NotFoundException('Plan not found');

        plan.is_deleted = true;
        plan.is_active = false;
        await this.planRepo.save(plan);

        return {
            success: true,
            message: 'Plan deleted successfully'
        };
    }

    async updateFeature(id: string, dto: { name?: string; description?: string; category?: string; type?: "BOOLEAN" | "LIMIT" }) {
        const feature = await this.featureRepo.findOne({ where: { id } });
        if (!feature) throw new NotFoundException('Feature not found');

        if (dto.name !== undefined) feature.name = dto.name;
        if (dto.description !== undefined) feature.description = dto.description;
        if (dto.category !== undefined) feature.category = dto.category;
        if (dto.type !== undefined) feature.type = dto.type;

        await this.featureRepo.save(feature);
        return {
            success: true,
            message: 'Feature updated successfully',
            data: feature
        };
    }

    async deleteFeature(id: string) {
        const feature = await this.featureRepo.findOne({ where: { id } });
        if (!feature) throw new NotFoundException('Feature not found');

        await this.featureRepo.remove(feature);
        return {
            success: true,
            message: 'Feature deleted successfully'
        };
    }

    /**
     * Automatically save subscription details in tenant_subscriptions table when tenant is created via Kafka event
     */
    async provisionTenantSubscriptionFromEvent(payload: {
        tenantId: string;
        plan?: string;
        billingCycle?: string;
        licenses?: number;
        enabledModules?: string[];
    }) {
        const { tenantId, plan = "Trial", billingCycle = "monthly", licenses = 50, enabledModules = [] } = payload;
        this.logger.log(`Provisioning subscription for tenant: ${tenantId} | Plan: ${plan} | Billing: ${billingCycle}`);

        // Check if subscription already exists
        const existingSub = await this.subscriptionRepo.findOne({
            where: { tenant_id: tenantId },
            relations: ['plan_version', 'plan_version.features']
        });
        if (existingSub) {
            this.logger.log(`Tenant ${tenantId} already has subscription ${existingSub.id}`);
            return existingSub;
        }

        // Normalize plan code
        const rawPlan = (plan || "Trial").trim().toUpperCase();
        let planCode = "TRIAL";
        if (rawPlan.includes("PRO")) planCode = "PROFESSIONAL";
        else if (rawPlan.includes("ENTERPRISE")) planCode = "ENTERPRISE";
        else if (rawPlan.includes("STARTER") || rawPlan.includes("BASIC")) planCode = "STARTER";
        else if (rawPlan.includes("TRIAL")) planCode = "TRIAL";
        else planCode = rawPlan;

        // 1. Find or create Plan
        let dbPlan = await this.planRepo.findOne({ where: { code: planCode } });
        if (!dbPlan) {
            const newPlan = this.planRepo.create({
                code: planCode,
                price: planCode === "TRIAL" ? 0 : 99,
                currency: "USD"
            });
            dbPlan = await this.planRepo.save(newPlan);
        }

        // 2. Find or create PlanVersion
        const cycle: "MONTHLY" | "YEARLY" = (billingCycle || "monthly").toUpperCase() === "YEARLY" ? "YEARLY" : "MONTHLY";
        let planVersion = await this.planVersionRepo.findOne({
            where: { plan: { id: dbPlan.id }, billing_cycle: cycle },
            relations: ['features', 'features.feature']
        });

        if (!planVersion) {
            planVersion = await this.planVersionRepo.findOne({
                where: { plan: { id: dbPlan.id } },
                relations: ['features', 'features.feature']
            });
        }

        if (!planVersion) {
            const newVersion = this.planVersionRepo.create({
                plan: dbPlan,
                version: 1,
                billing_cycle: cycle,
                price: dbPlan.price,
                is_active: true
            });
            planVersion = await this.planVersionRepo.save(newVersion);
        }

        // 3. Ensure essential features are attached to plan version
        const defaultFeatures: Array<{ code: string; type: "BOOLEAN" | "LIMIT"; limitValue: number | null }> = [
            { code: "MAX_EMPLOYEES", type: "LIMIT", limitValue: licenses || 50 },
            { code: "EMPLOYEE_MANAGEMENT", type: "BOOLEAN", limitValue: 1 },
            { code: "DEPARTMENT_MANAGEMENT", type: "BOOLEAN", limitValue: 1 },
            { code: "ATTENDANCE_TRACKING", type: "BOOLEAN", limitValue: 1 },
            { code: "LEAVE_MANAGEMENT", type: "BOOLEAN", limitValue: 1 },
            { code: "PAYROLL_MANAGEMENT", type: "BOOLEAN", limitValue: 1 },
            { code: "ASSET_MANAGEMENT", type: "BOOLEAN", limitValue: 1 },
            { code: "TICKET_HELPDESK", type: "BOOLEAN", limitValue: 1 },
            { code: "ANALYTICS_REPORTS", type: "BOOLEAN", limitValue: 1 },
            { code: "AUDIT_LOGS", type: "BOOLEAN", limitValue: 1 },
        ];

        if (planVersion) {
            for (const feat of defaultFeatures) {
                let dbFeature = await this.featureRepo.findOne({ where: { code: feat.code } });
                if (!dbFeature) {
                    const newFeat = this.featureRepo.create({
                        code: feat.code,
                        type: feat.type,
                        description: `${feat.code} feature`
                    });
                    dbFeature = await this.featureRepo.save(newFeat);
                }

                const mappingExists = await this.planFeatureRepo.findOne({
                    where: {
                        plan_version: { id: planVersion.id },
                        feature: { id: dbFeature.id }
                    }
                });

                if (!mappingExists) {
                    const mapping = this.planFeatureRepo.create({
                        plan_version: planVersion,
                        feature: dbFeature,
                        limit_value: feat.limitValue as any
                    });
                    await this.planFeatureRepo.save(mapping);
                }
            }

            // Reload plan version with features
            const reloaded = await this.planVersionRepo.findOne({
                where: { id: planVersion.id },
                relations: ['features', 'features.feature']
            });
            if (reloaded) {
                planVersion = reloaded;
            }
        }

        // 4. Calculate start & end dates
        const startDate = new Date();
        const endDate = new Date(startDate);
        if (planCode === "TRIAL") {
            endDate.setDate(endDate.getDate() + 30);
        } else if (cycle === "MONTHLY") {
            endDate.setMonth(endDate.getMonth() + 1);
        } else {
            endDate.setFullYear(endDate.getFullYear() + 1);
        }

        const isTrial = planCode === "TRIAL" || (plan || "").toLowerCase().includes("trial");

        // 5. Save Tenant Subscription
        const newSub = this.subscriptionRepo.create({
            tenant_id: tenantId,
            plan_version: planVersion!,
            start_date: startDate,
            end_date: endDate,
            status: isTrial ? "TRIAL" : "ACTIVE"
        });
        const subscription = await this.subscriptionRepo.save(newSub);

        // 6. Initialize usage tracking
        if (planVersion?.features) {
            for (const pf of planVersion.features) {
                const existingUsage = await this.usageRepo.findOne({
                    where: { tenant_id: tenantId, feature_code: pf.feature.code }
                });
                if (!existingUsage) {
                    const newUsage = this.usageRepo.create({
                        tenant_id: tenantId,
                        feature_code: pf.feature.code,
                        used_value: 0
                    });
                    await this.usageRepo.save(newUsage);
                }
            }
        }

        // 7. Populate Redis Cache for instant cross-service recognition
        const featuresMap: Record<string, any> = {};
        planVersion?.features?.forEach(f => {
            featuresMap[f.feature.code] = f.feature.type === 'BOOLEAN' ? true : f.limit_value;
        });

        const cachePayload = {
            subscription,
            result: {
                status: subscription.status,
                features: featuresMap
            }
        };

        await this.cacheService.set(`subscription:${tenantId}`, cachePayload, 600);
        await this.cacheService.set(`subscription:active:${tenantId}`, cachePayload, 600);

        this.logger.log(`Tenant subscription ${subscription.id} successfully created and cached for tenant ${tenantId}`);
        return subscription;
    }
}