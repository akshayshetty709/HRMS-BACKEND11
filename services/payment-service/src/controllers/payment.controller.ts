import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  BadRequestException,
  Headers,
} from "@nestjs/common";
import { PaymentService } from "../services/payment.service";
import { CreatePaymentIntentDto } from "../dto/create_payment_intent.dto";
import { VerifyPaymentDto } from "../dto/verify_payment.dto";
import { JwtAuthGuard } from "../guards/jwt-auth.guard";

@Controller()
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  private resolveTenant(req: any): string {
    const raw =
      req.headers?.["x-tenant"] ||
      req.headers?.["X-Tenant"] ||
      req.headers?.["x-tenant-id"] ||
      req.headers?.["X-Tenant-Id"] ||
      req.user?.tenantId ||
      req.user?.tenant_id ||
      req.user?.tenantCode ||
      req.user?.tenant_code ||
      req.query?.tenant;

    if (!raw) {
      throw new BadRequestException("Tenant context is required for payment operations");
    }
    return String(raw).trim().toLowerCase();
  }

  // =========================================================================
  // 1. TENANT PAYMENT INTENT & VERIFICATION
  // =========================================================================

  @UseGuards(JwtAuthGuard)
  @Post(["intent", "payment/intent"])
  async createIntent(@Req() req: any, @Body() dto: CreatePaymentIntentDto) {
    const tenantId = this.resolveTenant(req);
    return this.paymentService.createPaymentIntent(tenantId, req.user, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(["verify", "payment/verify"])
  async verifyPayment(@Req() req: any, @Body() dto: VerifyPaymentDto) {
    const tenantId = this.resolveTenant(req);
    return this.paymentService.verifyPayment(tenantId, req.user, dto);
  }

  // =========================================================================
  // 2. TENANT SUBSCRIPTION & TRANSACTION HISTORY
  // =========================================================================

  @UseGuards(JwtAuthGuard)
  @Get(["transactions", "payment/transactions"])
  async getTransactions(
    @Req() req: any,
    @Query("status") status?: string,
    @Query("page") page?: number,
    @Query("limit") limit?: number
  ) {
    const tenantId = this.resolveTenant(req);
    return this.paymentService.getTenantTransactions(tenantId, { status, page, limit });
  }

  @UseGuards(JwtAuthGuard)
  @Get(["transactions/:id", "payment/transactions/:id"])
  async getTransactionById(@Req() req: any, @Param("id") id: string) {
    const tenantId = this.resolveTenant(req);
    return this.paymentService.getTransactionById(tenantId, id, req.user?.role === "SUPER_ADMIN");
  }

  @UseGuards(JwtAuthGuard)
  @Get(["subscription", "payment/subscription"])
  async getSubscription(@Req() req: any) {
    const tenantId = this.resolveTenant(req);
    return this.paymentService.getTenantSubscription(tenantId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(["subscription/cancel", "payment/subscription/cancel"])
  async cancelSubscription(@Req() req: any, @Body() body: { reason?: string }) {
    const tenantId = this.resolveTenant(req);
    return this.paymentService.cancelSubscription(tenantId, body?.reason);
  }

  // =========================================================================
  // 3. SUPER ADMIN / PLATFORM APIS
  // =========================================================================

  @UseGuards(JwtAuthGuard)
  @Get(["platform/transactions", "payment/platform/transactions"])
  async getSuperAdminTransactions(
    @Query("tenantId") tenantId?: string,
    @Query("status") status?: string,
    @Query("gateway") gateway?: string,
    @Query("search") search?: string,
    @Query("page") page?: number,
    @Query("limit") limit?: number
  ) {
    return this.paymentService.getSuperAdminTransactions({
      tenantId,
      status,
      gateway,
      search,
      page,
      limit,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get(["platform/stats", "payment/platform/stats"])
  async getSuperAdminStats() {
    return this.paymentService.getSuperAdminStats();
  }

  @UseGuards(JwtAuthGuard)
  @Post(["platform/refund/:id", "payment/platform/refund/:id"])
  async refundTransaction(@Param("id") id: string, @Body() body: { reason?: string }) {
    return this.paymentService.refundTransaction(id, body?.reason);
  }

  @UseGuards(JwtAuthGuard)
  @Get(["platform/config", "payment/platform/config"])
  async getPlatformConfig() {
    return this.paymentService.getPlatformConfig();
  }

  @UseGuards(JwtAuthGuard)
  @Put(["platform/config", "payment/platform/config"])
  async updatePlatformConfig(@Body() body: any) {
    return this.paymentService.updatePlatformConfig(body);
  }

  // =========================================================================
  // 4. WEBHOOKS (Public / Gateway Signatures)
  // =========================================================================

  @Post(["webhook/:gateway", "payment/webhook/:gateway"])
  async handleWebhook(
    @Param("gateway") gateway: string,
    @Body() payload: any,
    @Headers() headers: any
  ) {
    return this.paymentService.handleWebhook(gateway, payload, headers);
  }
}
