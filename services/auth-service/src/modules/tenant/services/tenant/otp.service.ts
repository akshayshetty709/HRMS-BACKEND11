import {
  Injectable,
  Logger,
  BadRequestException,
  UnauthorizedException,
} from "@nestjs/common";
import { randomBytes, randomInt, createHash } from "crypto";
import { ConnectionManagerService } from "../../../../config/db_connection_manager.service";
import { OtpChallenge } from "../../entities/tenant/otp-challenge.entity";
import { TenantUser } from "../../entities/tenant/tenant-user.entity";
import { IsNull } from "typeorm";
import { User } from "../../../platform/entities/users/user.entity";

export interface OtpChallengeResult {
  challengeId: string;
  maskedEmail: string;
  expiresIn: number;
  resendCooldown: number;
  message: string;
}

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(private connectionManager: ConnectionManagerService) {}

  private getOtpLength(): number {
    return Number(process.env.OTP_LENGTH) || 6;
  }

  private getOtpExpiryMinutes(): number {
    return Number(process.env.OTP_EXPIRY_MINUTES) || 10;
  }

  private getMaxAttempts(): number {
    return Number(process.env.OTP_MAX_ATTEMPTS) || 5;
  }

  private getResendCooldownSeconds(): number {
    return Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60;
  }

  private hashOtp(otp: string): string {
    return createHash("sha256").update(otp.trim()).digest("hex");
  }

  private maskEmail(email: string): string {
    if (!email || !email.includes("@")) return "***@***.com";
    const [local, domain] = email.split("@");
    if (local.length <= 2) {
      return `${local.charAt(0)}***@${domain}`;
    }
    const visible = local.charAt(0) + "***" + local.charAt(local.length - 1);
    return `${visible}@${domain}`;
  }

  /**
   * Generates a cryptographically random numeric OTP
   */
  private generateRandomOtp(length: number = 6): string {
    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;
    return String(randomInt(min, max + 1));
  }

  /**
   * Dispatches OTP email event to notification service / SMTP
   */
  private async dispatchOtpEmail(
    email: string,
    otp: string,
    expiryMinutes: number,
    tenantId?: string,
    recipientName?: string
  ): Promise<void> {
    try {
      this.logger.log(
        `[OTP Dispatch] Sending verification OTP to ${this.maskEmail(email)} (Expires in ${expiryMinutes}m)`
      );

      // Call notification service HTTP API or Kafka event
      const notificationPayload = {
        eventName: "auth.session_recovery_otp",
        tenantId: tenantId || "default",
        recipients: [email],
        subject: "Security Verification Code — HRMS Session Recovery",
        template: "otp_verification",
        data: {
          recipientName: recipientName || "Team Member",
          otpCode: otp,
          expiryMinutes: expiryMinutes,
          securityNotice:
            "If you did not request this code, your account may be compromised. Please contact your system administrator immediately.",
        },
      };

      // Best effort HTTP dispatch to notification service container
      fetch("http://hrms_notification_service:3008/api/notification/send-service-data", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant": tenantId || "default",
        },
        body: JSON.stringify({
          type: "EMAIL",
          to: email,
          subject: "Your HRMS Session Verification Code",
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
              <div style="margin-bottom: 24px; text-align: center;">
                <h2 style="color: #0f172a; margin: 0 0 8px 0; font-size: 22px; font-weight: 700;">HRMS Enterprise Portal</h2>
                <p style="color: #64748b; margin: 0; font-size: 14px;">Session Recovery & Identity Verification</p>
              </div>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
                <p style="color: #475569; font-size: 14px; margin: 0 0 16px 0;">Use the verification code below to restore your authenticated session:</p>
                <div style="letter-spacing: 8px; font-size: 32px; font-weight: 800; color: #E1533E; font-family: monospace; background: #ffffff; padding: 14px 24px; border-radius: 8px; border: 1px dashed #cbd5e1; display: inline-block;">
                  ${otp}
                </div>
                <p style="color: #94a3b8; font-size: 12px; margin: 16px 0 0 0;">This code expires in ${expiryMinutes} minutes. Never share this code with anyone.</p>
              </div>
              <p style="color: #64748b; font-size: 13px; line-height: 1.6; margin: 0;">If you did not attempt to access HRMS, please ignore this email or notify your security administrator.</p>
            </div>
          `,
        }),
      }).catch((e) => {
        this.logger.warn(`Direct notification dispatch deferred: ${e.message}`);
      });
    } catch (err: any) {
      this.logger.error(`Error dispatching OTP email: ${err.message}`);
    }
  }

  /**
   * Creates a new secure OTP Challenge for session recovery
   */
  async createChallenge(params: {
    userId: string;
    tenantId: string;
    email: string;
    dbName?: string;
    scope?: string;
    recipientName?: string;
  }): Promise<OtpChallengeResult> {
    const { userId, tenantId, email, dbName, scope = "REFRESH_TOKEN_RECOVERY", recipientName } = params;
    const connection = await this.connectionManager.getConnection(dbName);
    const otpRepo = connection.getRepository(OtpChallenge);

    const length = this.getOtpLength();
    const expiryMinutes = this.getOtpExpiryMinutes();
    const maxAttempts = this.getMaxAttempts();
    const resendCooldown = this.getResendCooldownSeconds();

    // 1. Invalidate any previous unconsumed challenges for this user/tenant
    await otpRepo.update(
      { user_id: userId, tenant_id: tenantId, consumed_at: IsNull() },
      { consumed_at: new Date() }
    ).catch(() => {});

    // 2. Generate secure numeric OTP & Hash
    const rawOtp = this.generateRandomOtp(length);
    const otpHash = this.hashOtp(rawOtp);
    const challengeId = randomBytes(16).toString("hex");

    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
    const resendAvailableAt = new Date(Date.now() + resendCooldown * 1000);

    // 3. Persist Challenge
    const challenge = otpRepo.create({
      challenge_id: challengeId,
      user_id: userId,
      tenant_id: tenantId,
      email: email,
      otp_hash: otpHash,
      attempts: 0,
      max_attempts: maxAttempts,
      expires_at: expiresAt,
      resend_available_at: resendAvailableAt,
      consumed_at: null,
      scope: scope,
    });

    await otpRepo.save(challenge);

    // 4. Send OTP email via configured email infrastructure
    await this.dispatchOtpEmail(email, rawOtp, expiryMinutes, tenantId, recipientName);

    return {
      challengeId,
      maskedEmail: this.maskEmail(email),
      expiresIn: expiryMinutes * 60,
      resendCooldown: resendCooldown,
      message: `A 6-digit verification code was sent to ${this.maskEmail(email)}`,
    };
  }

  /**
   * Verifies an OTP challenge submission
   */
  async verifyChallenge(params: {
    challengeId: string;
    otp: string;
    dbName?: string;
  }): Promise<{ challenge: OtpChallenge; user: any }> {
    const { challengeId, otp, dbName } = params;
    if (!challengeId || !otp) {
      throw new BadRequestException("Challenge ID and OTP are required");
    }

    const connection = await this.connectionManager.getConnection(dbName);
    const otpRepo = connection.getRepository(OtpChallenge);

    const challenge = await otpRepo.findOne({
      where: { challenge_id: challengeId },
    });

    if (!challenge) {
      throw new UnauthorizedException("Invalid or expired verification challenge. Please log in again.");
    }

    if (challenge.consumed_at) {
      throw new UnauthorizedException("This verification code has already been used. Please request a new one.");
    }

    const now = new Date();
    if (challenge.expires_at < now) {
      throw new UnauthorizedException("Verification code has expired. Please request a new code.");
    }

    if (challenge.attempts >= challenge.max_attempts) {
      challenge.consumed_at = now;
      await otpRepo.save(challenge);
      throw new UnauthorizedException("Maximum verification attempts exceeded. Please log in again.");
    }

    const submittedHash = this.hashOtp(otp);
    if (submittedHash !== challenge.otp_hash) {
      challenge.attempts += 1;
      await otpRepo.save(challenge);
      const remaining = challenge.max_attempts - challenge.attempts;
      throw new UnauthorizedException(
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
      );
    }

    // Mark challenge consumed
    challenge.consumed_at = now;
    await otpRepo.save(challenge);

    // Lookup user entity
    let user: any = null;
    if (challenge.scope === "PLATFORM_RECOVERY") {
      const userRepo = connection.getRepository(User);
      user = await userRepo.findOne({
        where: { id: challenge.user_id },
        relations: ["role"],
      });
    } else {
      const userRepo = connection.getRepository(TenantUser);
      user = await userRepo.findOne({
        where: { id: challenge.user_id },
        relations: [
          "role",
          "role.permissions",
          "role.permissions.permission",
        ],
      });
    }

    if (!user || !user.is_active || user.is_deleted) {
      throw new UnauthorizedException("User account is inactive or disabled");
    }

    return { challenge, user };
  }

  /**
   * Resends OTP for an active challenge with cooldown enforcement
   */
  async resendOtp(params: {
    challengeId: string;
    dbName?: string;
  }): Promise<OtpChallengeResult> {
    const { challengeId, dbName } = params;
    const connection = await this.connectionManager.getConnection(dbName);
    const otpRepo = connection.getRepository(OtpChallenge);

    const challenge = await otpRepo.findOne({
      where: { challenge_id: challengeId },
    });

    if (!challenge || challenge.consumed_at) {
      throw new BadRequestException("Active challenge not found. Please log in again.");
    }

    const now = new Date();
    if (challenge.resend_available_at && challenge.resend_available_at > now) {
      const waitSeconds = Math.ceil((challenge.resend_available_at.getTime() - now.getTime()) / 1000);
      throw new BadRequestException(`Please wait ${waitSeconds} seconds before requesting another code.`);
    }

    const length = this.getOtpLength();
    const expiryMinutes = this.getOtpExpiryMinutes();
    const resendCooldown = this.getResendCooldownSeconds();

    const rawOtp = this.generateRandomOtp(length);
    challenge.otp_hash = this.hashOtp(rawOtp);
    challenge.expires_at = new Date(Date.now() + expiryMinutes * 60 * 1000);
    challenge.resend_available_at = new Date(Date.now() + resendCooldown * 1000);
    challenge.attempts = 0;

    await otpRepo.save(challenge);

    await this.dispatchOtpEmail(challenge.email, rawOtp, expiryMinutes, challenge.tenant_id);

    return {
      challengeId: challenge.challenge_id,
      maskedEmail: this.maskEmail(challenge.email),
      expiresIn: expiryMinutes * 60,
      resendCooldown: resendCooldown,
      message: `A new verification code was sent to ${this.maskEmail(challenge.email)}`,
    };
  }
}
