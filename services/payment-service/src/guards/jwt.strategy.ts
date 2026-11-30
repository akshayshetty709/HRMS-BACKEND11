import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ExtractJwt, Strategy } from "passport-jwt";
import { PassportStrategy } from "@nestjs/passport";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET || "hard-to-get-token-0987654321",
    });
  }

  async validate(payload: any) {
    if (!payload) {
      throw new UnauthorizedException("Invalid authentication token");
    }
    return payload;
  }
}
