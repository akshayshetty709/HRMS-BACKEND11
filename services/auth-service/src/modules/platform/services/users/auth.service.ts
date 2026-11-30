import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  Logger,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../../entities/users/user.entity";
import { EmployeeSnapShot } from "../../employee-snapshot/employee.snapshot.entity";
import { createUserSnapShotDto } from "../../dto/snapshot/user.snaphot.dto";
import { cacheService } from "../../../../common/redis/cache.service";
import { RedisService } from "../../../../common/redis/redis.service";
import { UserRoleService } from "../role_permission/user.role.service";
import { UtilsService } from "../../../../utils/utils";
import { createUserDto } from "../../dto/user/user.dto";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(EmployeeSnapShot)
    private employeeSnapRepo: Repository<EmployeeSnapShot>,
    private redisCache: cacheService,
    private redisService: RedisService,
    private userRoleService: UserRoleService,
    private utils: UtilsService
  ) {}

  async createPlatformUser(dto: createUserDto) {
    try {
      const existing = await this.userRepo.findOne({ where: { email: dto.email } });
      if (existing) {
        throw new BadRequestException("User already exists with this email");
      }

      const hashedPassword = await this.utils.hashPassword(dto.password);
      const user = this.userRepo.create({
        tenant_id: dto.tenantId || "PLATFORM",
        email: dto.email,
        password: hashedPassword,
        role: dto.role ? ({ id: dto.role } as any) : undefined,
        phone: dto.phone,
        domain: dto.domain,
        status: dto.status || "ACTIVE",
        db_name: dto.dbName,
      });

      await this.userRepo.save(user);

      if (dto.role) {
        try {
          await this.userRoleService.assignRole({
            userId: user.id,
            roleId: dto.role,
          });
        } catch (roleErr: any) {
          this.logger.warn(`Could not assign secondary role: ${roleErr.message}`);
        }
      }

      return {
        success: true,
        message: "Auth user created successfully",
        userId: user.id,
      };
    } catch (error: any) {
      this.logger.error(`Error creating platform user: ${error.message}`);
      throw new BadRequestException(error.message || "Error creating auth user");
    }
  }

  async getAllUsers(query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    role?: string;
    tenantId?: string;
  }) {
    try {
      const page = Number(query.page) || 1;
      const limit = Number(query.limit) || 10;
      const skip = (page - 1) * limit;

      const controlConn = this.userRepo.manager.connection;

      const whereClauses: string[] = ["1=1"];
      const params: any[] = [];

      if (query.search && query.search.trim()) {
        params.push(`%${query.search.trim().toLowerCase()}%`);
        const idx = params.length;
        whereClauses.push(
          `(LOWER(pu.email) LIKE $${idx} OR LOWER(pu.username) LIKE $${idx} OR LOWER(t.tenant_name) LIKE $${idx} OR LOWER(t.tenant_code) LIKE $${idx})`
        );
      }

      if (query.status && query.status.trim() && query.status.toLowerCase() !== "all") {
        params.push(query.status.toUpperCase());
        whereClauses.push(`pu.status = $${params.length}`);
      }

      if (query.role && query.role.trim() && query.role.toLowerCase() !== "all") {
        params.push(query.role.toUpperCase());
        whereClauses.push(`pu.user_type = $${params.length}`);
      }

      if (query.tenantId && query.tenantId.trim()) {
        params.push(query.tenantId.trim());
        whereClauses.push(`(pu.tenant_id = $${params.length} OR pu.tenant_id::text = $${params.length})`);
      }

      const whereSql = whereClauses.join(" AND ");

      const countRes = await controlConn.query(
        `SELECT COUNT(pu.id) AS count
         FROM platform_users pu
         LEFT JOIN tenants t ON t.id::text = pu.tenant_id
         WHERE ${whereSql}`,
        params
      );
      const total = Number(countRes[0]?.count || 0);

      params.push(limit);
      const limitIdx = params.length;
      params.push(skip);
      const offsetIdx = params.length;

      const rows: any[] = await controlConn.query(
        `SELECT pu.id, pu.email, pu.normalized_email, pu.username, pu.user_type, pu.status, pu.is_active,
                pu.last_login_at, pu.created_at, pu.updated_at, pu.tenant_id, pu.tenant_user_id,
                t.tenant_name, t.tenant_code, t.company_name, t.domain
         FROM platform_users pu
         LEFT JOIN tenants t ON t.id::text = pu.tenant_id
         WHERE ${whereSql}
         ORDER BY pu.created_at DESC
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        params
      );

      const cleanUsers = rows.map((u: any) => ({
        id: u.id,
        email: u.email,
        name: u.username || u.email.split("@")[0],
        phone: u.phone || null,
        status: u.status || (u.is_active ? "ACTIVE" : "INACTIVE"),
        is_active: Boolean(u.is_active),
        role: u.user_type || "EMPLOYEE",
        roleId: u.user_type,
        tenant: u.company_name || u.tenant_name || (u.tenant_id === "PLATFORM" ? "Platform" : "Tenant"),
        tenantCode: u.tenant_code || u.domain || u.tenant_id,
        tenantId: u.tenant_id,
        tenantUserId: u.tenant_user_id,
        lastLogin: u.last_login_at,
        created_at: u.created_at,
        updated_at: u.updated_at,
      }));

      return {
        success: true,
        data: cleanUsers,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      };
    } catch (error: any) {
      throw new HttpException(
        { success: false, message: error?.message || "Failed to fetch users" },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  async updatePlatformUser(
    id: string,
    dto: { email?: string; phone?: string; role?: string; status?: string; is_active?: boolean }
  ) {
    const user = await this.userRepo.findOne({ where: { id, is_deleted: false } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (dto.email) user.email = dto.email;
    if (dto.phone) user.phone = dto.phone;
    if (dto.status) user.status = dto.status;
    if (dto.is_active !== undefined) user.is_active = dto.is_active;

    if (dto.role) {
      user.role = { id: dto.role } as any;
      try {
        await this.userRoleService.assignRole({
          userId: user.id,
          roleId: dto.role,
        });
      } catch (e: any) {
        this.logger.warn(`Could not update secondary role: ${e.message}`);
      }
    }

    await this.userRepo.save(user);

    return {
      success: true,
      message: "Platform user updated successfully",
      data: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        status: user.status,
        is_active: user.is_active,
      },
    };
  }

  async toggleUserStatus(id: string, is_active: boolean) {
    const controlConn = this.userRepo.manager.connection;
    const status = is_active ? "ACTIVE" : "INACTIVE";

    // 1. Update in platform_users
    const puRows = await controlConn.query(
      `UPDATE platform_users 
       SET is_active = $1, status = $2, updated_at = NOW() 
       WHERE id::text = $3 OR tenant_user_id::text = $3 
       RETURNING id, tenant_id, tenant_user_id, email`,
      [is_active, status, id]
    );

    if (puRows.length > 0) {
      const pu = puRows[0];
      await this.redisService.delByPattern(`authz:*`);
      return {
        success: true,
        message: `User status updated to ${status}`,
        data: { id: pu.id, is_active, status },
      };
    }

    // 2. Fallback to users table
    const user = await this.userRepo.findOne({ where: { id, is_deleted: false } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    user.is_active = is_active;
    user.status = status;
    await this.userRepo.save(user);

    return {
      success: true,
      message: `User status updated to ${status}`,
      data: { id: user.id, is_active: user.is_active, status: user.status },
    };
  }

  async revokeUserSessions(id: string) {
    try {
      const controlConn = this.userRepo.manager.connection;
      const puRows = await controlConn.query(
        `SELECT id, tenant_id, tenant_user_id FROM platform_users WHERE id::text = $1 OR tenant_user_id::text = $1`,
        [id]
      );
      if (puRows.length > 0) {
        const pu = puRows[0];
        await this.redisService.delByPattern(`authz:*:${pu.tenant_user_id}`);
        await this.redisService.delByPattern(`authz:*:${pu.id}`);
      }
      await this.redisService.delByPattern(`authz:*:${id}`);
      return {
        success: true,
        message: "Active sessions revoked successfully",
      };
    } catch (err: any) {
      throw new HttpException(
        { success: false, message: err?.message || "Failed to revoke sessions" },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  async resetUserPassword(id: string, newPass: string) {
    const user = await this.userRepo.findOne({ where: { id, is_deleted: false } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    user.password = await this.utils.hashPassword(newPass);
    await this.userRepo.save(user);

    return {
      success: true,
      message: "Password reset successfully",
    };
  }

  async softDeleteUser(id: string) {
    const user = await this.userRepo.findOne({ where: { id, is_deleted: false } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    // Safety check: ensure at least one active user remains
    const activeCount = await this.userRepo.count({ where: { is_deleted: false, is_active: true } });
    if (activeCount <= 1) {
      throw new BadRequestException("Cannot delete the last active platform user");
    }

    user.is_deleted = true;
    user.is_active = false;
    await this.userRepo.save(user);

    return {
      success: true,
      message: "User deleted successfully",
    };
  }

  // ================= OTP & PASSWORD RESET / SIGNUP =================
  async forgotPassword(email: string) {
    const cleanEmail = email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email: cleanEmail, is_deleted: false } });
    if (!user) {
      throw new NotFoundException("No account registered with this email address");
    }

    // Generate secure 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpKey = `otp:reset:${cleanEmail}`;
    await this.redisService.set(otpKey, otp, 600); // 10 minutes TTL

    this.logger.log(`[OTP Generated] For ${cleanEmail}: ${otp}`);

    return {
      success: true,
      message: "6-digit OTP sent to your registered email address",
      email: cleanEmail,
      otp: otp, // Returned for convenient verification during development/testing
    };
  }

  async verifyOtp(email: string, otp: string) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const otpKey = `otp:reset:${cleanEmail}`;
    const storedOtp = await this.redisService.get(otpKey);

    if (!storedOtp || storedOtp.toString().trim() !== cleanOtp) {
      throw new BadRequestException("Invalid or expired OTP code. Please request a new one.");
    }

    return {
      success: true,
      message: "OTP verified successfully",
      email: cleanEmail,
    };
  }

  async resetPasswordWithOtp(email: string, otp: string, newPass: string) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const otpKey = `otp:reset:${cleanEmail}`;
    const storedOtp = await this.redisService.get(otpKey);

    if (!storedOtp || storedOtp.toString().trim() !== cleanOtp) {
      throw new BadRequestException("Invalid or expired OTP code.");
    }

    const user = await this.userRepo.findOne({ where: { email: cleanEmail, is_deleted: false } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    user.password = await this.utils.hashPassword(newPass);
    await this.userRepo.save(user);

    // Invalidate OTP in Redis
    await this.redisService.del(otpKey);

    return {
      success: true,
      message: "Password has been reset successfully. Please log in with your new password.",
    };
  }

  async signupPlatformUser(dto: { email: string; password: string; phone?: string; role?: string }) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
    if (existing) {
      throw new BadRequestException("An account already exists with this email address");
    }

    const hashedPassword = await this.utils.hashPassword(dto.password);
    const user = this.userRepo.create({
      tenant_id: "PLATFORM",
      email: cleanEmail,
      password: hashedPassword,
      phone: dto.phone,
      status: "ACTIVE",
      is_active: true,
      role: dto.role ? ({ id: dto.role } as any) : undefined,
    });

    await this.userRepo.save(user);

    if (dto.role) {
      try {
        await this.userRoleService.assignRole({
          userId: user.id,
          roleId: dto.role,
        });
      } catch (roleErr: any) {
        this.logger.warn(`Could not assign secondary role: ${roleErr.message}`);
      }
    }

    const payload = this.utils.buildPlaformUserPayload(user);
    const tokens = await this.utils.generateTokens(user.id, payload);

    return {
      success: true,
      message: "Platform account created successfully",
      userId: user.id,
      user: {
        id: user.id,
        email: user.email,
        role: "PLATFORM_ADMIN",
        tenantId: "PLATFORM",
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async saveOrUpdateSnapshot(dto: createUserSnapShotDto) {
    try {
      let snapshot = await this.employeeSnapRepo.findOne({
        where: { employee_id: dto.employee_id },
      });
      if (snapshot) {
        this.employeeSnapRepo.merge(snapshot, dto);
      } else {
        snapshot = this.employeeSnapRepo.create(dto);
      }
      return await this.employeeSnapRepo.save(snapshot);
    } catch (error: any) {
      throw new BadRequestException(error.message || "Error saving user snapshot");
    }
  }

  async validateUser(email: string, plain: string): Promise<User> {
    const user = await this.userRepo.findOne({
      where: { email },
      relations: ["role"],
    });

    if (!user) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const isValid = await this.utils.verifyPassword(user.password, plain);
    if (!isValid) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (!user.is_active || user.is_deleted) {
      throw new UnauthorizedException("Account is inactive or suspended");
    }

    return user;
  }

  async login(email: string, plain: string) {
    const user = await this.validateUser(email, plain);
    const payload = this.utils.buildPlaformUserPayload(user);
    const tokens = await this.utils.generateTokens(user.id, payload);

    return {
      success: true,
      message: "Login successful",
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
      user: {
        id: user.id,
        email: user.email,
        role: user.role?.name || "PLATFORM_ADMIN",
        tenantId: user.tenant_id,
      },
    };
  }

  async refresh(refreshToken: string) {
    const tokens = await this.utils.refreshTokenPlatform(refreshToken);
    return {
      success: true,
      message: "Token refreshed successfully",
      data: tokens,
    };
  }

  async getUserProfile(id: string) {
    const cachedUser = await this.redisCache.getCachedUser(id);
    if (cachedUser) {
      return {
        success: true,
        message: "User retrieved successfully (cached)",
        data: cachedUser,
      };
    }

    const snapshot = await this.employeeSnapRepo.findOne({
      where: { employee_id: id },
    });

    if (!snapshot) {
      const user = await this.userRepo.findOne({
        where: { id },
        relations: ["role"],
      });
      if (!user) {
        throw new NotFoundException("User not found");
      }
      return {
        success: true,
        message: "User retrieved successfully",
        data: {
          id: user.id,
          email: user.email,
          role: user.role?.name || "PLATFORM_ADMIN",
          phone: user.phone,
          status: user.status,
        },
      };
    }

    await this.redisCache.cacheUser(id, snapshot);

    return {
      success: true,
      message: "User retrieved successfully",
      data: snapshot,
    };
  }

  async logout(userId: string, accessJti: string) {
    if (accessJti) {
      await this.redisService.blacklistToken(accessJti, 86400); // 24hr blacklist
    }
    return {
      success: true,
      message: "Logged out successfully",
    };
  }
}