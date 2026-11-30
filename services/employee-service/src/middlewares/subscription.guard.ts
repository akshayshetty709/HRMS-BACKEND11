import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger } from "@nestjs/common";
import { SubscriptionClientService } from "./clients/subscriptionClient.service";
import { Reflector } from "@nestjs/core";
import { FEATURE_KEY } from "./decorators/feature.decorator";

@Injectable()
export class SubscriptionGuard implements CanActivate {
    private readonly logger = new Logger(SubscriptionGuard.name);

    constructor(
        private subClient: SubscriptionClientService,
        private reflector: Reflector
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest();
        const tenantId = req.user?.tenantId || req.headers?.['x-tenant-id'] || req.headers?.['x-tenant'];

        const requiredFeature = this.reflector.get<string>(
            FEATURE_KEY,
            context.getHandler()
        );

        if (!requiredFeature) return true;

        if (!tenantId) {
            return true;
        }

        try {
            const subscription = await this.subClient.getSubscription(tenantId);
            if (!subscription) {
                // If subscription service is unreachable or not yet populated, fail open to avoid breaking essential employee operations
                return true;
            }

            const featureValue = subscription?.result?.features?.[requiredFeature] ?? subscription?.features?.[requiredFeature];
            if (featureValue === undefined || featureValue === null) {
                return true;
            }

            const featureEnabled = featureValue === true || typeof featureValue === 'number';
            if (!featureEnabled) {
                throw new ForbiddenException('Feature not included in plan');
            }

            if (typeof featureValue === 'number') {
                const limitCheck = await this.subClient.checkLimit(
                    tenantId,
                    requiredFeature
                );

                if (!limitCheck) {
                    throw new ForbiddenException(`${requiredFeature} feature limit exceeded`);
                }
            }

            return true;
        } catch (error: any) {
            if (error instanceof ForbiddenException) {
                throw error;
            }
            this.logger.warn(`Subscription check bypassed due to transient error: ${error.message}`);
            return true;
        }
    }
}