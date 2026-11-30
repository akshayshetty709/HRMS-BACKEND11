import { Injectable, UnauthorizedException, Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import * as argon2 from "argon2";
import { randomBytes, createHash } from "crypto";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { RefreshToken } from "../modules/platform/entities/token/refresh.token.entity";
import { User } from "../modules/platform/entities/users/user.entity";
import { TenantRefreshToken } from "../modules/tenant/entities/tenant/tenant-refresh-token.entity";
import { TenantUser } from "../modules/tenant/entities/tenant/tenant-user.entity";
import { Repository } from "typeorm";
import { OtpService } from "../modules/tenant/services/tenant/otp.service";
import { HttpException, HttpStatus } from "@nestjs/common";

@Injectable()
export class UtilsService {
  private readonly logger = new Logger(UtilsService.name);

  constructor(
    @InjectRepository(RefreshToken)
    private refreshRepo: Repository<RefreshToken>,
    private jwt: JwtService,
    private connectionManager: ConnectionManagerService,
    private otpService: OtpService
  ) {}

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  async verifyPassword(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  generateTempPassword(length: number = 12): string {
    const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const lower = "abcdefghijklmnopqrstuvwxyz";
    const digits = "0123456789";
    const symbols = "!@#$%^&*";
    const allChars = upper + lower + digits + symbols;

    const password = [
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      digits[Math.floor(Math.random() * digits.length)],
      symbols[Math.floor(Math.random() * symbols.length)],
    ];

    for (let i = password.length; i < length; i++) {
      password.push(allChars[Math.floor(Math.random() * allChars.length)]);
    }

    return password.sort(() => Math.random() - 0.5).join("");
  }

  createSelectionToken(data: { identifier: string; tenantIds: string[] }): string {
    return this.jwt.sign(
      {
        sub: data.identifier,
        tenantIds: data.tenantIds,
        type: 'TENANT_SELECTION',
      },
      { expiresIn: '5m' }
    );
  }

  verifySelectionToken(token: string): { sub?: string; identifier?: string; tenantIds: string[] } {
    try {
      const decoded = this.jwt.verify(token);
      if (decoded.type !== 'TENANT_SELECTION') {
        throw new UnauthorizedException('Invalid selection token type');
      }
      return {
        identifier: decoded.sub || decoded.identifier,
        tenantIds: decoded.tenantIds || [],
      };
    } catch (e: any) {
      throw new UnauthorizedException('Invalid or expired selection token: ' + e.message);
    }
  }

  hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  async generateTokens(
    userId: string,
    payload: any,
    dbName?: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const jwtSecret = process.env.JWT_SECRET || "hard-to-get-token-0987654321";
    const accessToken = this.jwt.sign(payload, {
      secret: jwtSecret,
      expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as any,
    });

    const rawRefreshToken = randomBytes(48).toString("hex");
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    if (payload.scope === "PLATFORM") {
      await this.refreshRepo.save({
        user: { id: userId } as any,
        scope: "PLATFORM",
        tokenHash,
        expiresAt,
        revoked: false,
      });
    } else {
      if (!dbName) {
        throw new Error("dbName is required to generate tenant refresh token");
      }
      const connection = await this.connectionManager.getConnection(dbName);
      const tenantRefreshRepo = connection.getRepository(TenantRefreshToken);

      await tenantRefreshRepo.save({
        user: { id: userId } as any,
        scope: "TENANT",
        tokenHash,
        expiresAt,
        revoked: false,
      });
    }

    return { accessToken, refreshToken: rawRefreshToken };
  }

  async refreshTokenPlatform(
    rawRefreshToken: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException("Refresh token is required");
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const matchedToken = await this.refreshRepo.findOne({
      where: { tokenHash, revoked: false },
      relations: ["user", "user.role"],
    });

    if (!matchedToken) {
      throw new UnauthorizedException("Invalid or revoked refresh token");
    }

    if (matchedToken.expiresAt && matchedToken.expiresAt < new Date()) {
      matchedToken.revoked = true;
      await this.refreshRepo.save(matchedToken);

      const recovery = await this.otpService.createChallenge({
        userId: matchedToken.user.id,
        tenantId: "platform",
        email: matchedToken.user.email,
        scope: "PLATFORM_RECOVERY",
        recipientName: matchedToken.user.email,
      });

      throw new HttpException(
        {
          success: false,
          statusCode: 401,
          code: "REFRESH_TOKEN_EXPIRED_OTP_REQUIRED",
          message: "Your session has expired. A verification code has been sent to your registered email.",
          recovery,
        },
        HttpStatus.UNAUTHORIZED
      );
    }

    if (!matchedToken.user || !matchedToken.user.is_active || matchedToken.user.is_deleted) {
      throw new UnauthorizedException("User account is inactive or disabled");
    }

    // Invalidate old token (Token Rotation)
    matchedToken.revoked = true;
    await this.refreshRepo.save(matchedToken);

    const payload = this.buildPlaformUserPayload(matchedToken.user);
    return await this.generateTokens(matchedToken.user.id, payload);
  }

  buildPlaformUserPayload(user: User) {
    const roleName = user.role?.name || "PLATFORM_USER";
    return {
      sub: user.id,
      type: "platform",
      tenantId: user.tenant_id,
      email: user.email,
      role: roleName,
      scope: "PLATFORM",
      jti: randomBytes(16).toString("hex"),
    };
  }

  async refreshTokenTenant(
    rawRefreshToken: string,
    dbName: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!rawRefreshToken || !dbName) {
      throw new UnauthorizedException("Refresh token and tenant context are required");
    }

    const connection = await this.connectionManager.getConnection(dbName);
    const tenantRefreshRepo = connection.getRepository(TenantRefreshToken);
    const tokenHash = this.hashToken(rawRefreshToken);

    const matchedToken = await tenantRefreshRepo.findOne({
      where: { tokenHash, revoked: false },
      relations: [
        "user",
        "user.role",
        "user.role.permissions",
        "user.role.permissions.permission",
      ],
    });

    if (!matchedToken) {
      throw new UnauthorizedException("Invalid or revoked refresh token");
    }

    if (matchedToken.expiresAt && matchedToken.expiresAt < new Date()) {
      matchedToken.revoked = true;
      await tenantRefreshRepo.save(matchedToken);

      const recovery = await this.otpService.createChallenge({
        userId: matchedToken.user.id,
        tenantId: matchedToken.user.tenant_id || dbName,
        email: matchedToken.user.email,
        dbName,
        scope: "REFRESH_TOKEN_RECOVERY",
        recipientName: matchedToken.user.first_name ? `${matchedToken.user.first_name} ${matchedToken.user.last_name || ""}`.trim() : matchedToken.user.email,
      });

      throw new HttpException(
        {
          success: false,
          statusCode: 401,
          code: "REFRESH_TOKEN_EXPIRED_OTP_REQUIRED",
          message: "Your session has expired. A verification code has been sent to your registered email.",
          recovery,
        },
        HttpStatus.UNAUTHORIZED
      );
    }

    if (!matchedToken.user || !matchedToken.user.is_active || matchedToken.user.is_deleted) {
      throw new UnauthorizedException("Tenant user account is inactive or deleted");
    }

    // Invalidate old token (Token Rotation)
    matchedToken.revoked = true;
    await tenantRefreshRepo.save(matchedToken);

    const payload = this.buildTenantUserPayload(matchedToken.user);
    return await this.generateTokens(matchedToken.user.id, payload, dbName);
  }

  buildTenantUserPayload(tenant: TenantUser, customPermissions?: string[]) {
    try {
      const roleCode =
        tenant.role?.code || (typeof tenant.role === "string" ? tenant.role : "EMPLOYEE");
      const rolePermissions =
        tenant.role?.permissions
          ?.map((p) => p.permission?.code || p.permission?.name)
          .filter((c): c is string => !!c) || [];

      const mergedPermissions = customPermissions
        ? Array.from(new Set([...rolePermissions, ...customPermissions]))
        : rolePermissions;

      return {
        sub: tenant.id,
        email: tenant.email,
        type: "tenant",
        role: roleCode,
        tenantId: tenant.tenant_id,
        userId: tenant.user_id,
        scope: "TENANT",
        permissions: mergedPermissions,
        jti: randomBytes(16).toString("hex"),
      };
    } catch (error: any) {
      this.logger.error(`Error building tenant user payload: ${error.message}`);
      return {
        sub: tenant.id,
        email: tenant.email,
        type: "tenant",
        role: "EMPLOYEE",
        tenantId: tenant.tenant_id,
        userId: tenant.user_id,
        scope: "TENANT",
        permissions: customPermissions || [],
        jti: randomBytes(16).toString("hex"),
      };
    }
  }
}