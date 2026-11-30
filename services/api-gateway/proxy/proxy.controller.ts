import { All, Controller, Req, Res, Next, Logger } from '@nestjs/common';
import { ProxyService } from './proxy.service';

@Controller()
export class ProxyController {
  private readonly logger = new Logger(ProxyController.name);

  constructor(private readonly proxy: ProxyService) {}

  private serviceRoutes = [
    { path: '/api/employee', target: 'http://hrms_employee_service:3001' },
    { path: '/api/department', target: 'http://hrms_employee_service:3001/department' },
    { path: '/api/employee-profile/face', target: 'http://hrms_attendance_service:3002/face' },
    { path: '/api/attendance', target: 'http://hrms_attendance_service:3002' },
    { path: '/api/auth', target: 'http://hrms_auth_service:3003' },
    { path: '/api/shift', target: 'http://hrms_shift_service:3009' },
    { path: '/api/payroll', target: 'http://hrms_payroll_service:3005' },
    { path: '/api/payslips', target: 'http://hrms_payroll_service:3005/payslips' },
    { path: '/api/leave', target: 'http://hrms_leave_service:3004' },
    { path: '/api/tenant', target: 'http://hrms_tenant_service:3010' },
    { path: '/api/asset', target: 'http://hrms_asset_service:3013' },
    { path: '/api/recruitment', target: 'http://hrms_recruitment_service:3006' },
    { path: '/api/exit-management', target: 'http://hrms_exit_service:3012' },
    { path: '/api/onboarding', target: 'http://hrms_exit_service:3012/onboarding' },
    { path: '/api/offboarding', target: 'http://hrms_exit_service:3012/offboarding' },
    { path: '/api/ticket', target: 'http://hrms_ticket_service:3011' },
    { path: '/api/helpdesk', target: 'http://hrms_ticket_service:3011' },
    { path: '/api/notification', target: 'http://hrms_notification_service:3008' },
    { path: '/api/notifications', target: 'http://hrms_notification_service:3008' },
    { path: '/api/webhooks', target: 'http://hrms_notification_service:3008/webhooks' },
    { path: '/api/payment', target: 'http://hrms_payment_service:3014' },
  ];

  // Whitelist of platform-only routes that do NOT require tenant context
  private platformRoutes = [
    '/api/tenant',
    '/api/tenant/create',
    '/api/tenant/stats',
    '/api/auth/platform',
    '/api/payment/webhook',
    '/api/payment/platform',
    '/health',
    '/api/health',
  ];


  @All('*')
  async proxyAll(@Req() req: any, @Res() res: any, @Next() next: any) {
    if (req.path.startsWith('/api/bff')) {
      return next();
    }

    // Extract X-Tenant header case-insensitively or dynamically from host/query/body
    let rawTenant =
      req.headers['x-tenant'] ||
      req.headers['X-Tenant'] ||
      req.headers['X-TENANT'] ||
      req.headers['x-tenant-id'] ||
      req.headers['X-Tenant-Id'] ||
      req.headers['x-tenant-domain'] ||
      req.headers['x-tenant-code'] ||
      req.query?.tenant ||
      req.query?.domain ||
      req.query?.tenant_code ||
      req.body?.tenant ||
      req.body?.tenant_code ||
      req.body?.domain;

    // Check host, origin, and referer headers for subdomain (e.g. bloomtech.lvh.me:5173 -> bloomtech)
    if (!rawTenant) {
      const candidateHeaders = [
        req.headers['origin'],
        req.headers['referer'],
        req.headers['host'],
      ];

      for (const cand of candidateHeaders) {
        if (!cand || typeof cand !== 'string') continue;
        try {
          let host = cand;
          if (host.startsWith('http://') || host.startsWith('https://')) {
            host = new URL(cand).hostname;
          } else {
            host = host.split(':')[0];
          }
          host = host.toLowerCase().trim();

          if (host.endsWith('.lvh.me')) {
            const sub = host.replace('.lvh.me', '').trim();
            if (sub && !['www', 'app', 'api', 'admin', 'localhost'].includes(sub)) {
              rawTenant = sub;
              break;
            }
          }

          const parts = host.split('.');
          if (parts.length >= 3) {
            const sub = parts[0];
            if (!['www', 'app', 'api', 'admin', 'localhost'].includes(sub) && !/^\d+$/.test(sub)) {
              rawTenant = sub;
              break;
            }
          }
        } catch {
          // ignore
        }
      }
    }

    // Check email domain from body if logging in (e.g. user@acme.com -> acme)
    // NOTE: Only infer from email if path is NOT the centralized discovery login endpoint (/api/auth/tenant/login)
    // Centralized discovery finds the true tenant from platform_users without assuming email domain == tenant code
    if (!rawTenant && req.path !== '/api/auth/tenant/login' && req.body?.email && typeof req.body.email === 'string' && req.body.email.includes('@')) {
      const domain = req.body.email.split('@')[1]?.split('.')[0];
      if (domain && !['gmail', 'yahoo', 'outlook', 'hotmail', 'icloud'].includes(domain.toLowerCase())) {
        rawTenant = domain;
      }
    }

    const tenantCode = typeof rawTenant === 'string' ? rawTenant.trim().toLowerCase() : undefined;

    const route = this.serviceRoutes.find(
      (r) => req.path === r.path || req.path.startsWith(`${r.path}/`),
    );

    if (!route) {
      return res.status(404).json({ success: false, message: 'Route not found in gateway' });
    }

    // Extract tenantCode from JWT if present
    let derivedTenantCode = tenantCode;
    if (!derivedTenantCode && req.headers['authorization']) {
      try {
        const token = req.headers['authorization'].replace(/^Bearer\s+/i, '');
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
          derivedTenantCode = payload.tenantCode || payload.tenant_code || payload.tenantId || payload.tenant_id;
        }
      } catch (_) {}
    }

    // Check if this route is a platform / discovery route that does NOT require an X-Tenant header
    const isPlatformOnly =
      this.platformRoutes.some((p) => req.path === p || req.path.startsWith(`${p}/`)) ||
      req.path.startsWith('/api/tenant') ||
      req.path.startsWith('/api/auth/platform') ||
      req.path === '/api/auth/tenant/login' ||
      req.path === '/api/auth/tenant/select-tenant' ||
      req.path === '/api/auth/tenant/switch-tenant' ||
      req.path === '/api/auth/tenant/user-organizations';

    if (!isPlatformOnly && !derivedTenantCode) {
      this.logger.warn(`Missing X-Tenant header on path: ${req.path}`);
      return res.status(400).json({
        success: false,
        message: 'X-Tenant header is required',
      });
    }

    const finalTenantCode = derivedTenantCode ? String(derivedTenantCode).trim().toLowerCase() : undefined;

    if (finalTenantCode) {
      this.logger.log(`Forwarding request with Tenant Header: ${finalTenantCode} -> ${req.path}`);
    }

    const strippedPath = req.path.slice(route.path.length);
    const targetURL = `${route.target}${strippedPath}`;
    const isBinaryPath = req.path.endsWith('/pdf') || req.path.includes('/download');

    try {
      const result = await this.proxy.forwardRequest(
        targetURL,
        req.method,
        req.body,
        {
          ...req.headers,
          ...(finalTenantCode ? { 'x-tenant': finalTenantCode, 'X-Tenant': finalTenantCode } : {}),
        },
        req.query,
        isBinaryPath ? 'arraybuffer' : undefined,
      );

      const contentType = result?.headers?.['content-type'] || 'application/json';
      const contentDisposition = result?.headers?.['content-disposition'];

      if (contentType.includes('application/pdf') || isBinaryPath) {
        res.set({
          'Content-Type': 'application/pdf',
          ...(contentDisposition ? { 'Content-Disposition': contentDisposition } : { 'Content-Disposition': 'inline' }),
        });
        return res.status(result?.status || 200).send(Buffer.from(result.data));
      }

      return res.status(result?.status).json(result.data);
    } catch (error: any) {
      return res.status(error.response?.status || 500).json(error.response?.data || error);
    }
  }
}
