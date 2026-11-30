import {
  Body,
  HttpCode,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
  HttpException,
  Logger,
} from "@nestjs/common";
import type { Response } from "express";
import { TenantAuthService } from "../services/tenant/tenant-auth.service";
import {
  createTenantUserDto,
  TenantLoginDto,
  TenantRefreshTokenDto,
} from "../dto/create-tenant-user.dto";
import { createTenantRoleDto } from "../dto/role.dto";
import { AssignTenantRoleToUserDto } from "../dto/user.role.dto";
import { createTenantPermissionDto } from "../dto/permission.dto";
import { JwtAuthGuard } from "../../../common/guards/jwt_auth.guard";
import { TenantGuard } from "../../../common/guards/tenant.guard";
import { TenantLoginGuard } from "../../../common/guards/tenant_login.guard";
import { PermissionGuard } from "../../../common/guards/permission.guard";
import { Permission } from "../../../common/decorators/permission.decorator";
import { AssignedTenantPermissionToRoleDto } from "../dto/role.permission.dto";
import { TenantUser } from "../entities/tenant/tenant-user.entity";

@Controller("tenant")
export class TenantUserController {
  private readonly logger = new Logger(TenantUserController.name);

  constructor(private tenantUserService: TenantAuthService) {}

  @Post("create-user")
  async createTenantUser(@Body() dto: createTenantUserDto, @Req() req: any) {
    const dbName =
      dto.dbName ||
      req.dbName ||
      req.tenant?.database_name ||
      req.headers?.["x-tenant-db"] ||
      (req.headers?.["x-tenant"] as string);
    return this.tenantUserService.createTenantUser({ ...dto, dbName });
  }

  @HttpCode(200)
  // @UseGuards(TenantLoginGuard)
  @Post("login")
  async tenantLogin(
    @Body() body: TenantLoginDto,
    @Req() req: any,
    @Res() res: Response
  ) {
    const identifier = body.email || body.identifier || body.phone || body.employeeId || "";
    const explicitBodyTenant = (body as any).tenantCode || body.tenant_code;
    const requestedTenantCode = explicitBodyTenant || (req.headers?.["x-tenant"] as string);

    // 1. If explicit tenant DB is resolved from request header, attempt direct tenant login first
    if (req.dbName && !req.isDiscovery) {
      try {
        const result = await this.tenantUserService.tenantUserLogin(
          req.dbName,
          identifier,
          body.password,
          req.tenantId
        );

        if (result.data?.refreshToken) {
          res.cookie("refreshToken", result.data.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 30 * 24 * 60 * 60 * 1000,
          });
        }

        return res.status(200).json(result);
      } catch (err: any) {
        // If direct tenant login failed (e.g. wrong tenant header cached in browser, user belongs to different tenant, etc.),
        // gracefully fall back to discovery across all tenants
        this.logger.warn(`Direct tenant login failed for ${identifier} in ${req.dbName} (${err.message}). Falling back to discovery.`);
      }
    }

    // 2. Fall back to platform-wide discovery across tenants
    try {
      // NOTE: For discovery fallback, use explicitBodyTenant ONLY.
      // If the user did not explicitly enter a tenant code in the login form, discovery must search across all tenants
      // rather than being constrained by an ambient/stale X-Tenant header or guessed tenant.
      const result = await this.tenantUserService.loginWithDiscovery(
        identifier,
        body.password,
        explicitBodyTenant
      );

      if ((result as any).data?.refreshToken) {
        res.cookie("refreshToken", (result as any).data.refreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 30 * 24 * 60 * 60 * 1000,
        });
      }

      return res.status(200).json(result);
    } catch (err: any) {
      if (err instanceof HttpException) {
        throw err;
      }
      this.logger.error(`Tenant login error: ${err.message}`, err.stack);
      throw new UnauthorizedException(err.message || "Invalid email or password");
    }
  }


  @Post("verify-session-otp")
  async verifySessionOtp(
    @Body() body: { challengeId: string; otp: string },
    @Req() req: any,
    @Res() res: Response
  ) {
    const dbName =
      req.dbName ||
      req.tenant?.database_name ||
      req.headers["x-tenant-db"] ||
      (req.headers["x-tenant"] as string);

    const result = await this.tenantUserService.verifySessionOtp(
      body.challengeId,
      body.otp,
      dbName
    );

    res.cookie("refreshToken", result.data.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return res.json(result);
  }

  @Post("resend-session-otp")
  async resendSessionOtp(
    @Body() body: { challengeId: string },
    @Req() req: any
  ) {
    const dbName =
      req.dbName ||
      req.tenant?.database_name ||
      req.headers["x-tenant-db"] ||
      (req.headers["x-tenant"] as string);

    return this.tenantUserService.resendSessionOtp(body.challengeId, dbName);
  }

  @Post("resolve")
  async resolveTenant(@Body() body: { identifier?: string; tenant?: string; domain?: string; companyCode?: string }) {
    const identifier = body.identifier || body.tenant || body.domain || body.companyCode || "";
    return this.tenantUserService.resolveTenant(identifier);
  }

  @Post("refresh")
  async refresh(
    @Body() body: TenantRefreshTokenDto,
    @Req() req: any,
    @Res() res: Response
  ) {
    const token = body?.refreshToken || req.cookies?.refreshToken;
    const dbName =
      req.dbName ||
      req.tenant?.database_name ||
      req.headers["x-tenant-db"] ||
      (req.headers["x-tenant"] as string);

    if (!token) {
      throw new UnauthorizedException("Refresh token is required");
    }

    if (!dbName) {
      throw new UnauthorizedException("Tenant context required for token refresh");
    }

    const result = await this.tenantUserService.refreshTenantToken(token, dbName);

    res.cookie("refreshToken", result.data.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      success: true,
      message: result.message,
      accessToken: result.data.accessToken,
      refreshToken: result.data.refreshToken,
    });
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post("logout")
  async logout(@Req() req: any, @Res() res: Response) {
    const userId = req.user.sub;
    const jti = req.user.jti;
    const dbName = req.dbName || req.tenant?.database_name;

    const result = await this.tenantUserService.logout(userId, jti, dbName);
    res.clearCookie("refreshToken", { path: "/" });

    return res.json(result);
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("authorization")
  async getAuthorizationDetails(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.tenantUserService.getUserAuthorizationDetails(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("me")
  async getMe(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.tenantUserService.getUserProfile(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("profile")
  async getProfile(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.tenantUserService.getUserProfile(req.user.sub, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.create")
  @Post("role/seed")
  async seedRolesAndPermissions(@Req() req: any) {
    const dbName = req.dbName || req.tenant?.database_name;
    return this.tenantUserService.seedPermissionsAndRoles(dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.create")
  @Post("role/create")
  async roleCreate(@Req() req: any, @Body() dto: createTenantRoleDto) {
    return this.tenantUserService.createRole(req, dto);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.read")
  @Get("role")
  async getRole(@Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.findAllRoles(dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.read")
  @Get("role/:id")
  async getRoleById(@Param("id") id: string, @Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.findById(id, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.update")
  @Put("role/:id")
  async updateRole(
    @Param("id") id: string,
    @Body() dto: { name?: string; description?: string; is_active?: boolean },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.updateRole(id, dto, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.clone")
  @Post("role/:id/clone")
  async cloneRole(
    @Param("id") id: string,
    @Body() body: { name: string },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.cloneRole(id, body.name, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.read")
  @Get("role/:id/users")
  async getRoleUsers(@Param("id") id: string, @Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.getRoleUsers(id, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Put("role/:id/permissions")
  async updateRolePermissionsWithScopes(
    @Param("id") id: string,
    @Body() body: { permissions: Array<{ permissionId: string; scope?: string }> },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.updateRolePermissionsWithScopes(
      id,
      body.permissions || [],
      dbName
    );
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Post("role-permission/update")
  async updateRolePermission(
    @Req() req: any,
    @Body() dto: AssignedTenantPermissionToRoleDto
  ) {
    return this.tenantUserService.updateRolePermissions(req, dto);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.delete")
  @Delete("role/:id")
  async deleteRole(@Param("id") id: string, @Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.deleteRole(id, dbName);
  }

  // --- PERMISSIONS CATALOG ---

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.read")
  @Get("permission")
  async getPermission(@Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.findAllPermissions(dbName);
  }

  // --- USER OVERRIDES ---

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Post("user-override")
  async setUserOverride(
    @Body()
    dto: {
      userId: string;
      permissionId: string;
      effect: "ALLOW" | "DENY";
      scope?: string;
      reason?: string;
    },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.setUserOverride(dto, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Delete("user-override/:userId/:permissionId")
  async deleteUserOverride(
    @Param("userId") userId: string,
    @Param("permissionId") permissionId: string,
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.deleteUserOverride(userId, permissionId, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Get("user-override/:userId")
  async getUserOverrides(@Param("userId") userId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.getUserOverrides(userId, dbName);
  }

  // --- USER PERMISSIONS (INHERITED + DIRECT OVERRIDES) ---

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.read")
  @Get("user/:userId/permissions")
  async getUserPermissions(@Param("userId") userId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.getUserPermissions(userId, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Post("user/:userId/permissions")
  async updateUserPermissionsPost(
    @Param("userId") userId: string,
    @Body() body: { permissions: string[] },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    const perms = Array.isArray(body) ? body : body?.permissions || [];
    return this.tenantUserService.updateUserPermissions(userId, perms, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("permission.manage")
  @Put("user/:userId/permissions")
  async updateUserPermissionsPut(
    @Param("userId") userId: string,
    @Body() body: { permissions: string[] },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    const perms = Array.isArray(body) ? body : body?.permissions || [];
    return this.tenantUserService.updateUserPermissions(userId, perms, dbName);
  }

  // --- USER ROLES ---

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.assign")
  @Post("user-role/create")
  async userRoleCreateDirect(
    @Req() req: any,
    @Body() dto: AssignTenantRoleToUserDto
  ) {
    const dbName = req.tenant?.database_name || req.dbName;
    return this.tenantUserService.assignRole(dto, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.assign")
  @Post("user-role/create/:tenantId")
  async userRoleCreate(
    @Req() req: any,
    @Body() dto: AssignTenantRoleToUserDto,
    @Param("tenantId") tenantId: string
  ) {
    const dbName = req.tenant?.database_name || tenantId;
    return this.tenantUserService.assignRole(dto, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.read")
  @Get("user/:userId/roles")
  async getUserRoles(@Param("userId") userId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.getUserRoles(userId, dbName);
  }

  @UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard)
  @Permission("role.assign")
  @Delete("user/:userId/role/:roleId")
  async unassignRole(
    @Param("userId") userId: string,
    @Param("roleId") roleId: string,
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name;
    return this.tenantUserService.unassignRole(userId, roleId, dbName);
  }

  // --- PRODUCT TOUR ENDPOINTS ---

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("product-tours")
  async getAllProductTours(@Req() req: any) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const tours = await this.tenantUserService.getAllProductToursProgress(userId, tenantId, dbName);
    return { success: true, data: tours };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get("product-tours/:tourId")
  async getProductTour(@Param("tourId") tourId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const progress = await this.tenantUserService.getProductTourProgress(userId, tenantId, tourId, dbName);
    return { success: true, data: progress };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post("product-tours/:tourId/start")
  async startProductTour(
    @Param("tourId") tourId: string,
    @Body() body: { version?: string },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const progress = await this.tenantUserService.startProductTour(
      userId,
      tenantId,
      tourId,
      body?.version || "v1.0.0",
      dbName
    );
    return { success: true, data: progress };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Patch("product-tours/:tourId/progress")
  async updateProductTourProgress(
    @Param("tourId") tourId: string,
    @Body() body: { currentStep: number },
    @Req() req: any
  ) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const progress = await this.tenantUserService.updateProductTourStep(
      userId,
      tenantId,
      tourId,
      body?.currentStep ?? 0,
      dbName
    );
    return { success: true, data: progress };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post("product-tours/:tourId/complete")
  async completeProductTour(@Param("tourId") tourId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const progress = await this.tenantUserService.completeProductTour(userId, tenantId, tourId, dbName);
    return { success: true, data: progress };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post("product-tours/:tourId/skip")
  async skipProductTour(@Param("tourId") tourId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const progress = await this.tenantUserService.skipProductTour(userId, tenantId, tourId, dbName);
    return { success: true, data: progress };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post("product-tours/:tourId/restart")
  async restartProductTour(@Param("tourId") tourId: string, @Req() req: any) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const progress = await this.tenantUserService.restartProductTour(userId, tenantId, tourId, dbName);
    return { success: true, data: progress };
  }

  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post("product-tours/reset-all")
  async resetAllProductTours(@Req() req: any) {
    const dbName = req.tenant?.database_name || req.dbName;
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const tenantId = req.tenant?.id || req.user?.tenant_id || req.user?.tenantId;
    const result = await this.tenantUserService.resetAllProductTours(userId, tenantId, dbName);
    return result;
  }

  @HttpCode(200)
  @Post("select-tenant")
  async selectTenant(@Body() body: { selectionToken: string; tenantId: string }) {
    return this.tenantUserService.selectTenant(body.selectionToken, body.tenantId);
  }

  @HttpCode(200)
  @Post("select-organization")
  async selectOrganization(@Body() body: { selectionToken: string; tenantId: string }) {
    return this.tenantUserService.selectTenant(body.selectionToken, body.tenantId);
  }

  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Post("switch-tenant")
  async switchTenant(@Body() body: { tenantId: string }, @Req() req: any) {
    const userId = req.user?.sub || req.user?.userId || req.user?.id;
    const currentDbName = req.tenant?.database_name || req.dbName || "postgres";
    return this.tenantUserService.switchTenant(userId, body.tenantId, currentDbName);
  }

  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Get("user-organizations")
  async getUserOrganizations(@Req() req: any) {
    const userIdentifier = req.user?.email || req.user?.sub || req.user?.userId || req.user?.id;
    const orgs = await this.tenantUserService.getUserOrganizations(userIdentifier);
    return {
      success: true,
      data: orgs,
    };
  }
}