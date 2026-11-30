import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
} from "@nestjs/common";
import type { Response } from "express";
import { JwtAuthGuard } from "../../../common/guards/jwt_auth.guard";
import { createUserDto, LoginUserDto, RefreshTokenDto } from "../dto/user/user.dto";
import { AuthService } from "../services/users/auth.service";
import { OtpService } from "../../tenant/services/tenant/otp.service";
import { UtilsService } from "../../../utils/utils";

@Controller("platform/user")
export class AuthController {
  constructor(private auth: AuthService, private otpService: OtpService, private utils: UtilsService) {}

  @Post("login")
  async login(@Body() body: LoginUserDto, @Res() res: Response) {
    const result = await this.auth.login(body.email, body.password);

    res.cookie("refreshToken", result.data.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    return res.json({
      success: true,
      message: result.message,
      accessToken: result.data.accessToken,
      refreshToken: result.data.refreshToken,
      user: result.user,
    });
  }

  @Post("signup")
  async signup(
    @Body() body: { email: string; password: string; phone?: string; role?: string },
    @Res() res: Response
  ) {
    const result = await this.auth.signupPlatformUser(body);

    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return res.json(result);
  }

  @Post("forgot-password")
  async forgotPassword(@Body("email") email: string) {
    return this.auth.forgotPassword(email);
  }

  @Post("verify-otp")
  async verifyOtp(@Body() body: { email: string; otp: string }) {
    return this.auth.verifyOtp(body.email, body.otp);
  }

  @Post("reset-password-otp")
  async resetPasswordWithOtp(
    @Body() body: { email: string; otp: string; newPassword: string }
  ) {
    return this.auth.resetPasswordWithOtp(body.email, body.otp, body.newPassword);
  }


  @Post("verify-session-otp")
  async verifySessionOtp(
    @Body() body: { challengeId: string; otp: string },
    @Res() res: Response
  ) {
    const { challenge, user } = await this.otpService.verifyChallenge({
      challengeId: body.challengeId,
      otp: body.otp,
    });

    const payload = this.utils.buildPlaformUserPayload(user);
    const tokens = await this.utils.generateTokens(user.id, payload);

    res.cookie("refreshToken", tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      success: true,
      message: "Session successfully restored",
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role?.name || "PLATFORM_SUPERADMIN",
      },
    });
  }

  @Post("resend-session-otp")
  async resendSessionOtp(@Body() body: { challengeId: string }) {
    const recovery = await this.otpService.resendOtp({
      challengeId: body.challengeId,
    });
    return {
      success: true,
      message: recovery.message,
      recovery,
    };
  }

  @Post("refresh")
  async refresh(
    @Body() body: RefreshTokenDto,
    @Req() req: any,
    @Res() res: Response
  ) {
    const token = body?.refreshToken || req.cookies?.refreshToken;
    if (!token) {
      throw new UnauthorizedException("Refresh token is required");
    }

    const result = await this.auth.refresh(token);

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

  @UseGuards(JwtAuthGuard)
  @Post("logout")
  async logout(@Req() req: any, @Res() res: Response) {
    const userId = req.user?.sub;
    const jti = req.user?.jti;

    const result = await this.auth.logout(userId, jti);

    res.clearCookie("refreshToken", { path: "/" });

    return res.json(result);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me")
  async getMe(@Req() req: any) {
    return this.auth.getUserProfile(req.user.sub);
  }

  @Get("")
  async getAllUsers(
    @Query("page") page?: number,
    @Query("limit") limit?: number,
    @Query("search") search?: string,
    @Query("status") status?: string,
    @Query("role") role?: string
  ) {
    return this.auth.getAllUsers({ page, limit, search, status, role });
  }

  @Get(":userId")
  async getUser(@Param("userId") userId: string) {
    return this.auth.getUserProfile(userId);
  }

  @Post("create-user")
  async createUser(@Body() dto: createUserDto) {
    return this.auth.createPlatformUser(dto);
  }

  @Patch(":userId")
  async updateUser(
    @Param("userId") userId: string,
    @Body() dto: { email?: string; phone?: string; role?: string; status?: string; is_active?: boolean }
  ) {
    return this.auth.updatePlatformUser(userId, dto);
  }

  @Patch(":userId/status")
  async toggleStatus(
    @Param("userId") userId: string,
    @Body("isActive") isActive: boolean
  ) {
    return this.auth.toggleUserStatus(userId, isActive);
  }

  @Post(":userId/reset-password")
  async resetPassword(
    @Param("userId") userId: string,
    @Body("password") password: string
  ) {
    return this.auth.resetUserPassword(userId, password);
  }

  @Delete(":userId")
  async deleteUser(@Param("userId") userId: string) {
    return this.auth.softDeleteUser(userId);
  }

  @Post(":userId/revoke-sessions")
  async revokeSessions(@Param("userId") userId: string) {
    return this.auth.revokeUserSessions(userId);
  }
}