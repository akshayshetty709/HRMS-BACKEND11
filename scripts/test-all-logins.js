/**
 * Automated Test Runner for HRMS Logins
 * Tests:
 * 1. Super Admin Login
 * 2. Shared DB Tenant Logins (Owner, HR, Employee)
 * 3. Dedicated DB Tenant Logins (Owner, HR, Employee)
 * 4. Existing Tenants (Vikas Tech, Siva Tech)
 */

const http = require('http');

const GATEWAY_URL = process.env.GATEWAY_URL || 'http://localhost:3000';

function postRequest(path, payload, headers = {}) {
  return new Promise((resolve) => {
    const dataString = JSON.stringify(payload);
    const parsedUrl = new URL(path, GATEWAY_URL);

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || 3000,
      path: parsedUrl.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(dataString),
        ...headers,
      },
      timeout: 10000,
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          resolve({ status: res.statusCode, data: json, raw: body });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body, data: null });
        }
      });
    });

    req.on('error', (err) => {
      resolve({ status: 0, error: err.message, data: null });
    });

    req.write(dataString);
    req.end();
  });
}

function decodeJwt(token) {
  if (!token) return {};
  try {
    const parts = token.split('.');
    if (parts.length === 3) {
      return JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
    }
  } catch (_) {}
  return {};
}

async function runTests() {
  console.log('========================================================================================');
  console.log('                 HRMS END-TO-END LOGIN AUTOMATED TEST SUITE                             ');
  console.log('========================================================================================');
  console.log(`Target Gateway: ${GATEWAY_URL}\n`);

  const testAccounts = [
    // Platform Super Admin
    {
      type: 'PLATFORM',
      scope: 'Super Admin',
      tenantCode: 'PLATFORM',
      domain: 'platform',
      dbStrategy: 'GLOBAL',
      role: 'SUPER_ADMIN',
      email: 'superadmin@hrms.com',
      password: 'SuperAdmin@123!',
      path: '/api/auth/platform/user/login',
    },
    // Shared Tenant (SHARED01)
    {
      type: 'TENANT',
      scope: 'Shared DB Tenant',
      tenantCode: 'SHARED01',
      domain: 'sharedtech',
      dbStrategy: 'SHARED (postgres)',
      role: 'TENANT_OWNER',
      email: 'owner@sharedtech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Shared DB Tenant',
      tenantCode: 'SHARED01',
      domain: 'sharedtech',
      dbStrategy: 'SHARED (postgres)',
      role: 'HR_MANAGER',
      email: 'hr@sharedtech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Shared DB Tenant',
      tenantCode: 'SHARED01',
      domain: 'sharedtech',
      dbStrategy: 'SHARED (postgres)',
      role: 'EMPLOYEE',
      email: 'employee@sharedtech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    // Dedicated Tenant (DEDICATED01)
    {
      type: 'TENANT',
      scope: 'Dedicated DB Tenant',
      tenantCode: 'DEDICATED01',
      domain: 'dedicatedtech',
      dbStrategy: 'DEDICATED (tenant_dedicated01)',
      role: 'TENANT_OWNER',
      email: 'owner@dedicatedtech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Dedicated DB Tenant',
      tenantCode: 'DEDICATED01',
      domain: 'dedicatedtech',
      dbStrategy: 'DEDICATED (tenant_dedicated01)',
      role: 'HR_MANAGER',
      email: 'hr@dedicatedtech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Dedicated DB Tenant',
      tenantCode: 'DEDICATED01',
      domain: 'dedicatedtech',
      dbStrategy: 'DEDICATED (tenant_dedicated01)',
      role: 'EMPLOYEE',
      email: 'employee@dedicatedtech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    // Vikas Tech (SHARED)
    {
      type: 'TENANT',
      scope: 'Vikas Tech (Shared)',
      tenantCode: 'VIKAS001',
      domain: 'vikashtech',
      dbStrategy: 'SHARED (postgres)',
      role: 'TENANT_OWNER',
      email: 'info@vikash.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Vikas Tech (Shared)',
      tenantCode: 'VIKAS001',
      domain: 'vikashtech',
      dbStrategy: 'SHARED (postgres)',
      role: 'HR_MANAGER',
      email: 'hr@vikash.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Vikas Tech (Shared)',
      tenantCode: 'VIKAS001',
      domain: 'vikashtech',
      dbStrategy: 'SHARED (postgres)',
      role: 'EMPLOYEE',
      email: 'employee@vikash.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    // Siva Tech (DEDICATED)
    {
      type: 'TENANT',
      scope: 'Siva Tech (Dedicated)',
      tenantCode: 'SIVATECH0001',
      domain: 'sivatech',
      dbStrategy: 'DEDICATED (tenant_sivatech0001)',
      role: 'TENANT_OWNER',
      email: 'siva@gmail.com',
      password: 'Shiva@1313',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Siva Tech (Dedicated)',
      tenantCode: 'SIVATECH0001',
      domain: 'sivatech',
      dbStrategy: 'DEDICATED (tenant_sivatech0001)',
      role: 'HR_MANAGER',
      email: 'hr@sivatech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
    {
      type: 'TENANT',
      scope: 'Siva Tech (Dedicated)',
      tenantCode: 'SIVATECH0001',
      domain: 'sivatech',
      dbStrategy: 'DEDICATED (tenant_sivatech0001)',
      role: 'EMPLOYEE',
      email: 'employee@sivatech.com',
      password: 'Password@123',
      path: '/api/auth/tenant/login',
    },
  ];

  let passed = 0;
  let failed = 0;

  for (const acct of testAccounts) {
    const payload = {
      email: acct.email,
      identifier: acct.email,
      password: acct.password,
    };

    // Test central discovery login (without headers)
    const res = await postRequest(acct.path, payload);
    const token = res.data?.accessToken || res.data?.data?.accessToken;
    const jwtPayload = decodeJwt(token);

    const isSuccess = (res.status === 200 || res.status === 201) && res.data?.success && token;
    const roleMatched = acct.type === 'PLATFORM' 
      ? (jwtPayload.role === acct.role)
      : (jwtPayload.role === acct.role || res.data?.data?.role === acct.role);

    if (isSuccess && roleMatched) {
      console.log(`[PASS ${res.status}] ${acct.role.padEnd(13)} | ${acct.email.padEnd(25)} | Tenant: ${acct.tenantCode.padEnd(12)} | Mode: ${acct.dbStrategy}`);
      passed++;
    } else {
      console.error(`[FAIL ${res.status}] ${acct.role.padEnd(13)} | ${acct.email.padEnd(25)} | Reason: ${res.data?.message || res.error || 'JWT role mismatch'}`);
      failed++;
    }
  }

  console.log('\n----------------------------------------------------------------------------------------');
  console.log(`TEST SUMMARY: Total: ${testAccounts.length} | Passed: ${passed} | Failed: ${failed}`);
  console.log('----------------------------------------------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('[!] Test suite crashed:', err);
  process.exit(1);
});
