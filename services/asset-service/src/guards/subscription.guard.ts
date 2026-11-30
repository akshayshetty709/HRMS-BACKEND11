import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { SubscriptionClientService } from "src/clients/subscriptionClient.service";
import { FEATURE_KEY } from "src/decorators/feature.decorator";

@Injectable()
export class SubscriptionGuard implements CanActivate {

    constructor(
        private subClient: SubscriptionClientService,
        private reflector: Reflector
    ) { }

    async canActivate(context: ExecutionContext) {

        const req = context.switchToHttp().getRequest();
        const tenantId = req.user?.tenantId;

        if (!tenantId) {
            throw new ForbiddenException('Tenant not found in token');
        }

        const requiredFeature = this.reflector.get<string>(
            FEATURE_KEY,
            context.getHandler()
        );

        if (!requiredFeature) return true;

        console.log('ReqFEAT :', requiredFeature)

        const subscription = await this.subClient.getSubscription(tenantId);

        const featureValue = subscription.result?.features?.[requiredFeature];
        console.log('featureValue', featureValue)

        const featureEnabled =  featureValue === true || typeof featureValue === 'number' || featureValue === null;

        if (!featureEnabled) {
            throw new ForbiddenException('Feature not included in plan');
        }

        if (typeof featureValue === 'number') {
            const limitCheck = await this.subClient.checkLimit(
                tenantId,
                requiredFeature
            );

            console.log("LimitCheck", limitCheck)

            if (!limitCheck) {
                throw new ForbiddenException(`${requiredFeature} feature limit exceeded`);
            }
        }

        return true;
    }
}