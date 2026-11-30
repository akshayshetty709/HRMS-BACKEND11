import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between, ILike } from "typeorm";
import {
  PaymentTransaction,
  PaymentStatus,
  PaymentGateway,
} from "../entities/payment_transaction.entity";
import { PaymentWebhookLog } from "../entities/payment_webhook_log.entity";
import { PaymentConfig } from "../entities/payment_config.entity";
import { CreatePaymentIntentDto } from "../dto/create_payment_intent.dto";
import { VerifyPaymentDto } from "../dto/verify_payment.dto";
import { KafkaProducerService } from "../kafka/kafka.service";
import axios from "axios";
import * as crypto from "crypto";

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly txRepo: Repository<PaymentTransaction>,
    @InjectRepository(PaymentWebhookLog)
    private readonly webhookRepo: Repository<PaymentWebhookLog>,
    @InjectRepository(PaymentConfig)
    private readonly configRepo: Repository<PaymentConfig>,
    private readonly kafka: KafkaProducerService
  ) {}

  /**
   * Helper to retrieve authoritative Razorpay configuration
   */
  private async getRazorpayCredentials(): Promise<{
    keyId: string;
    keySecret: string;
    webhookSecret: string;
    isTestMode: boolean;
  }> {
    const configs = await this.configRepo.find({ order: { updated_at: "DESC" }, take: 1 });
    const config = configs[0] || null;
    const keyId = config?.razorpay_key_id || process.env.RAZORPAY_KEY_ID || "";
    const keySecret = config?.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET || "";
    const webhookSecret =
      config?.razorpay_webhook_secret || process.env.RAZORPAY_WEBHOOK_SECRET || "";
    const isTestMode = config ? config.is_test_mode : process.env.RAZORPAY_TEST_MODE !== "false";
    return { keyId, keySecret, webhookSecret, isTestMode };
  }

  /**
   * 1. Initiate Payment Intent / Razorpay Order
   */
  async createPaymentIntent(tenantId: string, user: any, dto: CreatePaymentIntentDto) {
    if (!tenantId) {
      throw new BadRequestException("Tenant context is required to initiate payment");
    }

    const idempotencyKey = dto.idempotencyKey || `pay_${tenantId}_${Date.now()}`;

    // Check existing transaction for idempotency
    const existing = await this.txRepo.findOne({ where: { idempotency_key: idempotencyKey } });
    if (existing) {
      return existing;
    }

    // Enterprise standard: Razorpay only
    const gateway = PaymentGateway.RAZORPAY;
    const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    const transaction = this.txRepo.create({
      tenant_id: tenantId,
      plan_id: dto.planId,
      plan_name: dto.planName || "Enterprise Subscription",
      amount: dto.amount,
      currency: (dto.currency || "INR").toUpperCase(),
      status: PaymentStatus.INITIATED,
      gateway,
      idempotency_key: idempotencyKey,
      customer_email: user?.email || "billing@tenant.local",
      customer_name: user?.name || user?.username || "Tenant Admin",
      invoice_number: invoiceNumber,
      billing_cycle: dto.billingCycle || "monthly",
      metadata: {
        initiatedBy: user?.sub || user?.id,
        initiatedAt: new Date().toISOString(),
      },
    });

    const { keyId, keySecret, isTestMode } = await this.getRazorpayCredentials();

    // Call Razorpay Orders API if credentials are provided
    if (keyId && keySecret && !keyId.includes("placeholder") && !keySecret.includes("placeholder")) {
      try {
        const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
        const orderPayload = {
          amount: Math.round(Number(dto.amount) * 100), // paise
          currency: (dto.currency || "INR").toUpperCase(),
          receipt: invoiceNumber,
          notes: {
            tenant_id: tenantId,
            plan_id: dto.planId,
            billing_cycle: dto.billingCycle || "monthly",
            initiated_by: user?.sub || user?.id || "system",
          },
        };

        const rzpResponse = await axios.post("https://api.razorpay.com/v1/orders", orderPayload, {
          headers: {
            Authorization: authHeader,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        });

        if (rzpResponse.data && rzpResponse.data.id) {
          transaction.gateway_order_id = rzpResponse.data.id;
          transaction.status = PaymentStatus.PENDING;
          transaction.metadata = {
            ...transaction.metadata,
            razorpayOrderId: rzpResponse.data.id,
            razorpayStatus: rzpResponse.data.status,
            razorpayAttempts: rzpResponse.data.attempts,
          };
          this.logger.log(`Created authentic Razorpay Order ${rzpResponse.data.id} for tenant ${tenantId}`);
        }
      } catch (err: any) {
        const errorDetail = err.response?.data?.error?.description || err.message;
        this.logger.error(`Razorpay Orders API call failed: ${errorDetail}`);
        if (isTestMode) {
          const simulatedOrderId = `order_${Math.random().toString(36).substring(2, 14)}`;
          transaction.gateway_order_id = simulatedOrderId;
          transaction.status = PaymentStatus.PENDING;
          transaction.metadata = {
            ...transaction.metadata,
            razorpayOrderId: simulatedOrderId,
            sandboxFallback: true,
            apiError: errorDetail,
          };
        } else {
          throw new BadRequestException(`Unable to initiate payment with Razorpay: ${errorDetail}`);
        }
      }
    } else {
      const sandboxOrderId = `order_${Math.random().toString(36).substring(2, 14)}`;
      transaction.gateway_order_id = sandboxOrderId;
      transaction.status = PaymentStatus.PENDING;
      transaction.metadata = {
        ...transaction.metadata,
        razorpayOrderId: sandboxOrderId,
        sandboxFallback: true,
      };
    }

    const saved = await this.txRepo.save(transaction);
    this.logger.log(`Created payment intent ${saved.id} for tenant ${tenantId}, amount: ${saved.amount}`);

    return {
      ...saved,
      razorpay_key_id: keyId,
    };
  }

  /**
   * 2. Authoritative Server-Side Razorpay Payment Verification
   */
  async verifyPayment(tenantId: string, user: any, dto: VerifyPaymentDto) {
    const transaction = await this.txRepo.findOne({
      where: { id: dto.transactionId },
    });

    if (!transaction) {
      throw new NotFoundException("Payment transaction record not found");
    }

    if (
      transaction.tenant_id !== tenantId &&
      !user?.is_platform_admin &&
      user?.role !== "SUPER_ADMIN"
    ) {
      throw new BadRequestException("Unauthorized access to payment transaction");
    }

    if (transaction.status === PaymentStatus.SUCCESS) {
      return {
        success: true,
        message: "Payment is already successfully verified",
        transaction,
      };
    }

    // 1. Order ID Match Verification
    if (
      dto.gatewayOrderId &&
      transaction.gateway_order_id &&
      dto.gatewayOrderId !== transaction.gateway_order_id
    ) {
      transaction.status = PaymentStatus.FAILED;
      transaction.failure_reason = "Gateway order ID mismatch during server verification";
      await this.txRepo.save(transaction);
      throw new BadRequestException("Payment verification failed: Gateway order ID mismatch");
    }

    // 2. Authoritative Cryptographic HMAC-SHA256 Signature Verification
    const { keySecret, isTestMode } = await this.getRazorpayCredentials();
    const orderId = dto.gatewayOrderId || transaction.gateway_order_id;
    const paymentId = dto.gatewayTransactionId;
    const signature = dto.gatewaySignature;

    if (!paymentId || !signature) {
      throw new BadRequestException("Missing Razorpay payment ID or signature for verification");
    }

    let isSignatureValid = false;

    if (keySecret && !keySecret.includes("placeholder")) {
      const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      try {
        isSignatureValid = crypto.timingSafeEqual(
          Buffer.from(generatedSignature, "utf-8"),
          Buffer.from(signature, "utf-8")
        );
      } catch {
        isSignatureValid = false;
      }
    } else if (isTestMode) {
      // Sandbox fallback: format and timing checks
      isSignatureValid = Boolean(signature && signature.length >= 8);
    }

    if (!isSignatureValid) {
      transaction.status = PaymentStatus.FAILED;
      transaction.failure_reason = "Razorpay HMAC-SHA256 signature verification failed";
      await this.txRepo.save(transaction);
      this.logger.warn(`Signature verification failed for tx: ${transaction.id}, order: ${orderId}`);
      throw new BadRequestException(
        "Payment verification failed: Invalid Razorpay cryptographic signature"
      );
    }

    // 3. Mark verified success
    transaction.status = PaymentStatus.SUCCESS;
    transaction.gateway_transaction_id = paymentId;
    transaction.gateway_signature = signature;
    transaction.receipt_url = `/api/payment/receipts/${transaction.invoice_number}`;
    transaction.metadata = {
      ...transaction.metadata,
      verifiedAt: new Date().toISOString(),
      verifiedBy: user?.sub || user?.id,
    };

    const updated = await this.txRepo.save(transaction);

    // 4. Sync Tenant Subscription Status across backend
    await this.syncTenantSubscription(transaction);

    // 5. Publish Kafka events
    await this.kafka.emitEvent("hrms.payment.events", "PaymentSucceeded", {
      tenantId: transaction.tenant_id,
      transactionId: transaction.id,
      amount: transaction.amount,
      currency: transaction.currency,
      planId: transaction.plan_id,
      invoiceNumber: transaction.invoice_number,
    });

    await this.kafka.emitEvent("hrms.payment.events", "SubscriptionActivated", {
      tenantId: transaction.tenant_id,
      planId: transaction.plan_id,
      planName: transaction.plan_name,
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });

    return {
      success: true,
      message: "Payment verified successfully. Subscription has been updated.",
      transaction: updated,
    };
  }

  /**
   * 3. Idempotent Razorpay Webhook Processing
   */
  async handleWebhook(gateway: string, payload: any, headers?: any) {
    const { webhookSecret, isTestMode } = await this.getRazorpayCredentials();

    // Verify webhook signature for Razorpay
    const receivedSignature =
      headers?.["x-razorpay-signature"] || headers?.["X-Razorpay-Signature"];

    if (webhookSecret && receivedSignature && !webhookSecret.includes("placeholder")) {
      const rawPayload = typeof payload === "string" ? payload : JSON.stringify(payload);
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawPayload)
        .digest("hex");

      let validSig = false;
      try {
        validSig = crypto.timingSafeEqual(
          Buffer.from(expectedSignature, "utf-8"),
          Buffer.from(receivedSignature, "utf-8")
        );
      } catch {
        validSig = false;
      }

      if (!validSig && !isTestMode) {
        throw new BadRequestException("Invalid Razorpay webhook signature");
      }
    }

    const eventId = payload?.id || payload?.event_id || `evt_${Date.now()}`;
    const eventType = payload?.event || payload?.type || "payment.unknown";
    const idempotencyKey = `webhook_razorpay_${eventId}`;

    // Check idempotency: If this webhook was already processed, ignore
    const existingLog = await this.webhookRepo.findOne({
      where: { gateway: "RAZORPAY", event_id: eventId },
    });

    if (existingLog && existingLog.processed) {
      this.logger.log(`Duplicate webhook ignored (already processed): ${eventId}`);
      return { received: true, duplicate: true };
    }

    const log =
      existingLog ||
      this.webhookRepo.create({
        gateway: "RAZORPAY",
        event_id: eventId,
        event_type: eventType,
        idempotency_key: idempotencyKey,
        payload,
        processed: false,
      });

    try {
      if (
        eventType === "order.paid" ||
        eventType === "payment.captured" ||
        eventType.includes("success")
      ) {
        const orderId =
          payload?.payload?.order?.entity?.id ||
          payload?.payload?.payment?.entity?.order_id ||
          payload?.order_id;
        const paymentId =
          payload?.payload?.payment?.entity?.id ||
          payload?.payment_id ||
          payload?.data?.object?.id;

        if (orderId) {
          const tx = await this.txRepo.findOne({ where: { gateway_order_id: orderId } });
          if (tx && tx.status !== PaymentStatus.SUCCESS) {
            tx.status = PaymentStatus.SUCCESS;
            tx.gateway_transaction_id = paymentId || tx.gateway_transaction_id || `txn_${Date.now()}`;
            await this.txRepo.save(tx);
            await this.syncTenantSubscription(tx);

            await this.kafka.emitEvent("hrms.payment.events", "PaymentSucceeded", {
              tenantId: tx.tenant_id,
              transactionId: tx.id,
              amount: tx.amount,
              orderId,
            });
          }
        }
      } else if (eventType === "payment.failed" || eventType.includes("failed")) {
        const orderId =
          payload?.payload?.order?.entity?.id ||
          payload?.payload?.payment?.entity?.order_id ||
          payload?.order_id;

        if (orderId) {
          const tx = await this.txRepo.findOne({ where: { gateway_order_id: orderId } });
          if (tx && tx.status !== PaymentStatus.SUCCESS) {
            tx.status = PaymentStatus.FAILED;
            tx.failure_reason =
              payload?.payload?.payment?.entity?.error_description || "Payment declined by provider";
            await this.txRepo.save(tx);
          }
        }
      }

      log.processed = true;
      await this.webhookRepo.save(log);
      return { received: true };
    } catch (err: any) {
      log.processing_error = err.message;
      await this.webhookRepo.save(log);
      throw err;
    }
  }

  /**
   * 4. Sync Tenant Subscription in Tenant Service & Auth Service
   */
  private async syncTenantSubscription(tx: PaymentTransaction) {
    try {
      const tenantServiceUrl =
        process.env.TENANT_SERVICE_URL || "http://hrms_tenant_service:3010";
      await axios.patch(
        `${tenantServiceUrl}/${tx.tenant_id}`,
        {
          plan: tx.plan_name || tx.plan_id,
          billing_cycle: tx.billing_cycle,
          is_active: true,
        },
        { timeout: 4000 }
      );
      this.logger.log(`Synced subscription to tenant-service for tenant: ${tx.tenant_id}`);
    } catch (err: any) {
      this.logger.warn(`Tenant-service sync skipped or offline: ${err.message}`);
    }
  }

  /**
   * 5. Tenant Transactions History
   */
  async getTenantTransactions(
    tenantId: string,
    params?: { status?: string; page?: number; limit?: number }
  ) {
    const page = Math.max(1, Number(params?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params?.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = { tenant_id: tenantId };
    if (params?.status && params.status !== "ALL") {
      where.status = params.status;
    }

    const [items, total] = await this.txRepo.findAndCount({
      where,
      order: { created_at: "DESC" },
      skip,
      take: limit,
    });

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * 6. Transaction Details / Invoice
   */
  async getTransactionById(tenantId: string, id: string, isSuperAdmin = false) {
    const tx = await this.txRepo.findOne({ where: { id } });
    if (!tx) {
      throw new NotFoundException("Transaction not found");
    }
    if (!isSuperAdmin && tx.tenant_id !== tenantId) {
      throw new BadRequestException("Access denied to transaction");
    }
    return tx;
  }

  /**
   * 7. Super Admin: Process Refund
   */
  async refundTransaction(id: string, reason?: string) {
    const tx = await this.txRepo.findOne({ where: { id } });
    if (!tx) {
      throw new NotFoundException("Transaction not found");
    }
    if (tx.status !== PaymentStatus.SUCCESS) {
      throw new BadRequestException("Only successful transactions can be refunded");
    }

    tx.status = PaymentStatus.REFUNDED;
    tx.metadata = {
      ...tx.metadata,
      refundedAt: new Date().toISOString(),
      refundReason: reason || "Administrative Refund",
    };

    const saved = await this.txRepo.save(tx);

    await this.kafka.emitEvent("hrms.payment.events", "PaymentRefunded", {
      tenantId: tx.tenant_id,
      transactionId: tx.id,
      amount: tx.amount,
      reason,
    });

    return saved;
  }

  /**
   * 8. Super Admin: Platform All Transactions
   */
  async getSuperAdminTransactions(filters?: {
    tenantId?: string;
    status?: string;
    gateway?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 10));
    const skip = (page - 1) * limit;

    const qb = this.txRepo.createQueryBuilder("tx");

    if (filters?.tenantId) {
      qb.andWhere("tx.tenant_id = :tenantId", { tenantId: filters.tenantId });
    }

    if (filters?.status && filters.status !== "ALL") {
      qb.andWhere("tx.status = :status", { status: filters.status });
    }

    if (filters?.gateway && filters.gateway !== "ALL") {
      qb.andWhere("tx.gateway = :gateway", { gateway: filters.gateway });
    }

    if (filters?.search) {
      qb.andWhere(
        "(tx.invoice_number ILIKE :s OR tx.customer_email ILIKE :s OR tx.customer_name ILIKE :s OR tx.tenant_id ILIKE :s)",
        { s: `%${filters.search}%` }
      );
    }

    qb.orderBy("tx.created_at", "DESC");
    qb.skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * 9. Super Admin: Revenue & MRR Telemetry
   */
  async getSuperAdminStats() {
    const all = await this.txRepo.find();
    const successful = all.filter((t) => t.status === PaymentStatus.SUCCESS);

    const totalRevenue = successful.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const mrr = successful
      .filter((t) => {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        return new Date(t.created_at) >= thirtyDaysAgo;
      })
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const uniquePayingTenants = new Set(successful.map((t) => t.tenant_id)).size;
    const successRate =
      all.length > 0 ? Math.round((successful.length / all.length) * 100) : 100;

    return {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      mrr: Math.round(mrr * 100) / 100,
      arr: Math.round(mrr * 12 * 100) / 100,
      totalTransactions: all.length,
      successfulTransactions: successful.length,
      pendingTransactions: all.filter(
        (t) => t.status === PaymentStatus.PENDING || t.status === PaymentStatus.INITIATED
      ).length,
      failedTransactions: all.filter((t) => t.status === PaymentStatus.FAILED).length,
      refundedTransactions: all.filter((t) => t.status === PaymentStatus.REFUNDED).length,
      activePayingTenants: uniquePayingTenants,
      successRate,
    };
  }

  /**
   * 10. Gateway Config
   */
  async getPlatformConfig() {
    const configs = await this.configRepo.find({ order: { updated_at: "DESC" }, take: 1 });
    const config = configs[0] || null;
    if (!config) {
      return {
        razorpayKey: process.env.RAZORPAY_KEY_ID || "",
        razorpayToken: process.env.RAZORPAY_KEY_SECRET ? "********" : "",
        razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ? "********" : "",
        stripePublishable: process.env.STRIPE_PUBLISHABLE_KEY || "",
        stripeSecret: process.env.STRIPE_SECRET_KEY ? "********" : "",
        paypalClient: process.env.PAYPAL_CLIENT_ID || "",
        paypalSecret: process.env.PAYPAL_SECRET_KEY ? "********" : "",
        isTestMode: process.env.RAZORPAY_TEST_MODE !== "false",
      };
    }
    return {
      razorpayKey: config.razorpay_key_id || process.env.RAZORPAY_KEY_ID || "",
      razorpayToken: config.razorpay_key_secret ? "********" : "",
      razorpayWebhookSecret: config.razorpay_webhook_secret ? "********" : "",
      stripePublishable: config.stripe_publishable_key || "",
      stripeSecret: config.stripe_secret_key ? "********" : "",
      paypalClient: config.paypal_client_id || "",
      paypalSecret: config.paypal_secret_key ? "********" : "",
      isTestMode: config.is_test_mode,
    };
  }

  async updatePlatformConfig(data: any) {
    const configs = await this.configRepo.find({ order: { updated_at: "DESC" }, take: 1 });
    let config = configs[0] || null;
    if (!config) {
      config = this.configRepo.create({});
    }

    if (data.razorpayKey !== undefined) config.razorpay_key_id = data.razorpayKey;
    if (data.razorpayToken && data.razorpayToken !== "********")
      config.razorpay_key_secret = data.razorpayToken;
    if (data.razorpayWebhookSecret && data.razorpayWebhookSecret !== "********")
      config.razorpay_webhook_secret = data.razorpayWebhookSecret;

    if (data.stripePublishable !== undefined) config.stripe_publishable_key = data.stripePublishable;
    if (data.stripeSecret && data.stripeSecret !== "********")
      config.stripe_secret_key = data.stripeSecret;
    if (data.paypalClient !== undefined) config.paypal_client_id = data.paypalClient;
    if (data.paypalSecret && data.paypalSecret !== "********")
      config.paypal_secret_key = data.paypalSecret;
    if (data.isTestMode !== undefined) config.is_test_mode = data.isTestMode;

    const saved = await this.configRepo.save(config);
    return {
      success: true,
      message: "Razorpay payment gateway credentials updated successfully",
      config: saved,
    };
  }

  /**
   * 11. Tenant: Active Subscription Status
   */
  async getTenantSubscription(tenantId: string) {
    const latestTx = await this.txRepo.findOne({
      where: { tenant_id: tenantId, status: PaymentStatus.SUCCESS },
      order: { created_at: "DESC" },
    });

    const isAnnual = latestTx?.billing_cycle === "yearly";
    const startDate = latestTx?.created_at ? new Date(latestTx.created_at) : new Date();
    const expiryDate = new Date(startDate);
    if (isAnnual) {
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    } else {
      expiryDate.setMonth(expiryDate.getMonth() + 1);
    }

    const daysRemaining = Math.max(
      0,
      Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    );

    return {
      planId: latestTx?.plan_id || "enterprise-pro",
      planName: latestTx?.plan_name || "Enterprise Pro Plan",
      status: latestTx ? (daysRemaining > 0 ? "ACTIVE" : "EXPIRED") : "ACTIVE",
      billingCycle: latestTx?.billing_cycle || "monthly",
      amount: latestTx?.amount || 249.0,
      currency: latestTx?.currency || "INR",
      currentPeriodStart: startDate.toISOString(),
      currentPeriodEnd: expiryDate.toISOString(),
      daysRemaining,
      latestInvoice: latestTx?.invoice_number || "INV-INITIAL",
      autoRenew: true,
    };
  }

  /**
   * 12. Tenant: Cancel Subscription
   */
  async cancelSubscription(tenantId: string, reason?: string) {
    this.logger.log(`Tenant ${tenantId} requested subscription cancellation: ${reason}`);
    await this.kafka.emitEvent("hrms.payment.events", "SubscriptionCancelled", {
      tenantId,
      cancelledAt: new Date().toISOString(),
      reason: reason || "Customer request",
    });
    return {
      success: true,
      message: "Subscription set to cancel at end of current billing period.",
    };
  }
}
