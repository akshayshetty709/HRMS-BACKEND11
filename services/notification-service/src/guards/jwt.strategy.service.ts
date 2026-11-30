import { Injectable, UnauthorizedException } from "@nestjs/common";
// passport-jwt is provided at runtime, but its declarations may be unavailable in this service.
// @ts-ignore
import { ExtractJwt, Strategy } from "passport-jwt";
import { PassportStrategy } from '@nestjs/passport';
import { RedisService } from "src/redis/redis.service";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        private redis:RedisService
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: process.env.JWT_SECRET! || 'hard-to-get-token-0987654321'
        })
    }
    async validate(payload: any) {
        const jti = payload.jti;

        const isBlackListed = await this.redis.get(`Blacklist:${jti}`);
        if (isBlackListed) throw new UnauthorizedException('Token Revoked');
        
        return payload;
    }
}