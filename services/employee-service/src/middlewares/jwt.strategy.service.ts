import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ExtractJwt, Strategy } from "passport-jwt";
import { PassportStrategy } from "@nestjs/passport";
import { RedisService } from "../redis/redis.service";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private redis: RedisService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET || "hard-to-get-token-0987654321",
    });
  }

  async validate(payload: any) {
    if (!payload || !payload.sub) {
      throw new UnauthorizedException("Invalid token payload");
    }

    const jti = payload.jti;
    if (jti) {
      const isBlacklisted =
        (await this.redis.get(`blacklist:token:${jti}`)) ||
        (await this.redis.get(`blacklist:${jti}`)) ||
        (await this.redis.get(`Blacklist:${jti}`));

      if (isBlacklisted) {
        throw new UnauthorizedException("Token has been revoked");
      }
    }

    return payload;
  }
}