import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { UtilsService } from "../utils/utils";
import { OtpService } from "../modules/tenant/services/tenant/otp.service";
import { ConnectionManagerService } from "../config/db_connection_manager.service";
import { ClientTenantService } from "./clients/clientTenant.service";
import { RedisClientModule } from "./redis/redis.module";
import { RefreshToken } from "../modules/platform/entities/token/refresh.token.entity";
import { User } from "../modules/platform/entities/users/user.entity";
import { JwtStrategy } from "../modules/platform/services/users/jwt.strategy.service";
import { JwtAuthGuard } from "./guards/jwt_auth.guard";
import { TenantGuard } from "./guards/tenant.guard";
import { TenantLoginGuard } from "./guards/tenant_login.guard";
import { PermissionGuard } from "./guards/permission.guard";
import { TenantMiddleware } from "./middlewares/tenant.middleware";

@Global()
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: "jwt" }),
    JwtModule.register({
      secret: process.env.JWT_SECRET || "hard-to-get-token-0987654321",
      signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as any },
    }),
    TypeOrmModule.forFeature([RefreshToken, User]),
    RedisClientModule,
  ],
  providers: [
    UtilsService,
    OtpService,
    ConnectionManagerService,
    ClientTenantService,
    JwtStrategy,
    JwtAuthGuard,
    TenantGuard,
    TenantLoginGuard,
    PermissionGuard,
    TenantMiddleware,
  ],
  exports: [
    PassportModule,
    OtpService,
    JwtModule,
    TypeOrmModule,
    RedisClientModule,
    UtilsService,
    ConnectionManagerService,
    ClientTenantService,
    JwtStrategy,
    JwtAuthGuard,
    TenantGuard,
    TenantLoginGuard,
    PermissionGuard,
    TenantMiddleware,
  ],
})
export class CommonModule {}