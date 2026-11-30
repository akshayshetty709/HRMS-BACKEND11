import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthController } from "./controllers/auth.controller";
import { RolePermissionController } from "./controllers/role.controllers";
import { ModuleController } from "./controllers/module.controller";
import { PlatformRole } from "./entities/roles&permission/role.entity";
import { PlatformPermission } from "./entities/roles&permission/platform-permission.entity";
import { PlatformRolePermission } from "./entities/roles&permission/platform-role-permission.entity";
import { PlatformUserRole } from "./entities/roles&permission/user.role.entity";
import { User } from "./entities/users/user.entity";
import { RefreshToken } from "./entities/token/refresh.token.entity";
import { EmployeeSnapShot } from "./employee-snapshot/employee.snapshot.entity";
import { PlatformModule } from "./entities/modules/platform-module.entity";
import { PlatformUser } from "./entities/users/platform-user.entity";
import { TenantMiddleware } from "../../common/middlewares/tenant.middleware";
import { RoleService } from "./services/role_permission/role.service";
import { PermissionService } from "./services/role_permission/permission.service";
import { UserRoleService } from "./services/role_permission/user.role.service";
import { AuthService } from "./services/users/auth.service";
import { ModuleService } from "./services/module/module.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PlatformUserRole,
      PlatformRole,
      PlatformPermission,
      PlatformRolePermission,
      User,
      RefreshToken,
      EmployeeSnapShot,
      PlatformModule,
      PlatformUser,
    ]),
  ],
  providers: [
    RoleService,
    PermissionService,
    UserRoleService,
    AuthService,
    ModuleService,
  ],
  controllers: [AuthController, RolePermissionController, ModuleController],
  exports: [
    RoleService,
    PermissionService,
    UserRoleService,
    AuthService,
    ModuleService,
  ],
})
export class PlatformUserModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes("*");
  }
}