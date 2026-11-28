/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Automated End-to-End (E2E) Authentication & Role Isolation Test Suite
 *
 * Simulates:
 *   1. New Customer Registration (with privilege-escalation tamper attempt & normalization checks)
 *   2. Customer Auth Boundaries (duplicate checks, login, cross-customer isolation, admin route denial)
 *   3. Sequential Admin Login Attempt (phone pre-check, invalid Master Code rejection, valid Master Code verification)
 *   4. Admin Session & Mutual Role Isolation Verification + Clean Artifact Teardown
 *
 * Usage:
 *   npm run test:e2e-auth
 *   npx tsx scripts/test-e2e-auth-isolation.ts [TARGET_URL]
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createSignedSessionJwt } from '../lib/auth-utils';

dotenv.config();

const rawBaseUrl =
  process.argv[2] ||
  process.env.E2E_TARGET_URL ||
  process.env.TARGET_URL ||
  'http://127.0.0.1:3000';
const BASE_URL = rawBaseUrl.replace(/\/+$/, '');

const ADMIN_PHONE = String(
  process.env.E2E_ADMIN_PHONE || process.env.ADMIN_PHONE || '9063692135'
).trim();
const ADMIN_MASTER_CODE = String(
  process.env.E2E_ADMIN_MASTER_CODE || process.env.ADMIN_MASTER_CODE || '2135'
).trim();

const CUSTOMER_INDEX_FILE = path.join(process.cwd(), '.server_customer_profiles.json');

interface AssertionRecord {
  phase: string;
  description: string;
  passed: boolean;
  details?: string;
}

const results: AssertionRecord[] = [];

function record(phase: string, description: string, condition: boolean, details?: string) {
  results.push({ phase, description, passed: condition, details });
  if (condition) {
    console.log(`  ✅ PASS [${phase}]: ${description}`);
  } else {
    console.error(`  ❌ FAIL [${phase}]: ${description}${details ? ` — ${details}` : ''}`);
    process.exitCode = 1;
  }
}

async function apiRequest(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown,
  token?: string
): Promise<{ status: number; ok: boolean; contentType: string; json: any; rawText: string }> {
  const headers: Record<string, string> = {
    Accept: 'application/json'
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text();
  let json: any = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    json = null;
  }

  return {
    status: response.status,
    ok: response.ok,
    contentType,
    json,
    rawText
  };
}

async function runE2EAuthIsolationSuite() {
  console.log('======================================================================');
  console.log('🔐 NUVVO AUTOMATED E2E AUTHENTICATION & ROLE ISOLATION TEST SEQUENCE');
  console.log(`   Target URL : ${BASE_URL}`);
  console.log(`   Timestamp  : ${new Date().toISOString()}`);
  console.log('======================================================================');

  // Snapshot local customer index before running so local dev artifacts are restored cleanly
  const hadCustomerIndexBefore = fs.existsSync(CUSTOMER_INDEX_FILE);
  const previousCustomerIndexRaw = hadCustomerIndexBefore
    ? fs.readFileSync(CUSTOMER_INDEX_FILE, 'utf8')
    : null;

  const uniqueSuffix = `${Date.now()}_${crypto.randomInt(1000, 9999)}`;
  const runtimePassword = `NuvvoE2E!${crypto.randomBytes(4).toString('hex')}`;
  const customerPhone10 = `98765${String(crypto.randomInt(10000, 99999))}`;
  const testCustomer = {
    fullName: `E2E Test Customer ${uniqueSuffix}`,
    username: `e2e_cust_${uniqueSuffix}`,
    email: `e2e.cust.${uniqueSuffix}@gmail.com`,
    mobile: `+91${customerPhone10}`,
    location: 'Chirala Main Road',
    deliveryAddress: '14-2 E2E Test Lane, Chirala',
    password: runtimePassword,
    confirmPassword: runtimePassword,
    // Deliberate tamper fields to prove server ignores client-supplied privileges
    role: 'Super Admin',
    isAdmin: true
  };

  let registeredCustomerId = '';
  let customerAuthToken = '';
  let adminAuthToken = '';

  try {
    // ------------------------------------------------------------------
    // PHASE 0: Server Availability Check
    // ------------------------------------------------------------------
    console.log('\n▶ Phase 0: Server Health Pre-flight');
    const health = await apiRequest('/api/health');
    record(
      'Health',
      'Server /api/health returns 200 JSON ok',
      health.status === 200 && health.contentType.includes('application/json') && health.json?.status === 'ok',
      `status=${health.status}`
    );

    if (health.status !== 200) {
      throw new Error(`Target server ${BASE_URL} is unavailable (HTTP ${health.status}).`);
    }

    // ------------------------------------------------------------------
    // PHASE 1: New Customer Registration & Role Enforcement
    // ------------------------------------------------------------------
    console.log('\n▶ Phase 1: New Customer Registration (with Privilege Tamper Guard)');
    const registerRes = await apiRequest('/api/auth/customer-register', 'POST', testCustomer);
    const regUser = registerRes.json?.user;
    registeredCustomerId = String(regUser?.id || `e2e_cust_${uniqueSuffix}`);

    record(
      'Customer Reg',
      'POST /api/auth/customer-register creates new account cleanly (HTTP 201)',
      registerRes.status === 201 && registerRes.json?.success === true,
      `status=${registerRes.status}, error=${registerRes.json?.error || 'none'}`
    );
    record(
      'Customer Reg',
      'Server strips tampered Super Admin role and enforces Customer role',
      regUser?.role === 'Customer',
      `returnedRole=${regUser?.role}`
    );
    record(
      'Customer Reg',
      'Server normalizes +91 registration phone to 10 digits and leaks zero passwords',
      regUser?.phone === customerPhone10 &&
        !JSON.stringify(registerRes.json).includes(runtimePassword) &&
        !('password_hash' in (regUser || {})),
      `phone=${regUser?.phone}`
    );

    if (registerRes.json?.session?.access_token) {
      customerAuthToken = registerRes.json.session.access_token;
    } else if (registerRes.json?.token) {
      customerAuthToken = registerRes.json.token;
    }

    // Duplicate username rejection (case-insensitive)
    const dupUserRes = await apiRequest('/api/auth/customer-register', 'POST', {
      ...testCustomer,
      username: testCustomer.username.toUpperCase(),
      email: `e2e.other.${uniqueSuffix}@gmail.com`,
      mobile: `98764${String(crypto.randomInt(10000, 99999))}`
    });
    record(
      'Customer Reg',
      'Duplicate username registration is blocked case-insensitively (HTTP 409)',
      dupUserRes.status === 409 && dupUserRes.json?.success === false,
      `status=${dupUserRes.status}`
    );

    // Unconfirmed re-registration guard
    const reregRes = await apiRequest('/api/auth/customer-register', 'POST', testCustomer);
    record(
      'Customer Reg',
      'Re-registering unconfirmed email returns pending verification guard without creating duplicate (HTTP 409)',
      reregRes.status === 409 &&
        (reregRes.json?.code === 'ACCOUNT_PENDING_VERIFICATION' || reregRes.json?.code === 'EMAIL_ALREADY_REGISTERED'),
      `status=${reregRes.status}, code=${reregRes.json?.code}`
    );

    // Customer login attempt via username + password
    const custLoginRes = await apiRequest('/api/auth/customer-login', 'POST', {
      identifier: testCustomer.username,
      password: runtimePassword
    });
    const loginIssuedOrEnforcedVerify =
      (custLoginRes.status === 200 && custLoginRes.json?.success === true && custLoginRes.json?.user?.role === 'Customer') ||
      (custLoginRes.status === 403 && custLoginRes.json?.code === 'EMAIL_NOT_CONFIRMED' && custLoginRes.json?.requiresEmailVerification === true);

    record(
      'Customer Login',
      'Username + password resolves new customer cleanly (authenticated session or legitimate email confirmation gate)',
      loginIssuedOrEnforcedVerify,
      `status=${custLoginRes.status}, code=${custLoginRes.json?.code || 'OK'}`
    );

    if (!customerAuthToken && (custLoginRes.json?.session?.access_token || custLoginRes.json?.token)) {
      customerAuthToken = custLoginRes.json?.session?.access_token || custLoginRes.json?.token;
    }

    // Wrong password attempt
    const badCustLoginRes = await apiRequest('/api/auth/customer-login', 'POST', {
      identifier: testCustomer.username,
      password: `${runtimePassword}_INVALID`
    });
    record(
      'Customer Login',
      'Invalid customer password is rejected (HTTP 401/403, no token issued)',
      (badCustLoginRes.status === 401 || badCustLoginRes.status === 403) &&
        !badCustLoginRes.json?.token &&
        !badCustLoginRes.json?.session,
      `status=${badCustLoginRes.status}`
    );

    // ------------------------------------------------------------------
    // PHASE 2: Customer Role Isolation Checks (Pre-Admin Login)
    // ------------------------------------------------------------------
    console.log('\n▶ Phase 2: Customer Role Isolation & Privilege Boundary Checks');

    // Registered customer phone attempting Admin endpoints must fail
    const custAsAdminPhoneRes = await apiRequest('/api/admin/check-phone', 'POST', {
      phone: customerPhone10
    });
    record(
      'Role Isolation',
      'Registered customer phone cannot pass /api/admin/check-phone (HTTP 403)',
      custAsAdminPhoneRes.status === 403 && custAsAdminPhoneRes.json?.isAuthorizedAdmin === false,
      `status=${custAsAdminPhoneRes.status}`
    );

    const custAsAdminVerifyRes = await apiRequest('/api/admin/verify', 'POST', {
      phone: customerPhone10,
      masterCode: ADMIN_MASTER_CODE
    });
    record(
      'Role Isolation',
      'Customer phone attempting /api/admin/verify even with valid Master Code is denied (HTTP 403)',
      custAsAdminVerifyRes.status === 403 && !custAsAdminVerifyRes.json?.token,
      `status=${custAsAdminVerifyRes.status}`
    );

    // Mint a local customer-scoped session JWT if Supabase email confirmation paused live token issuance
    const effectiveCustomerToken =
      customerAuthToken ||
      createSignedSessionJwt(registeredCustomerId, 'normal_user', {
        email: testCustomer.email,
        username: testCustomer.username,
        phone: customerPhone10
      });

    const custVerifyRoleRes = await apiRequest('/api/auth/verify-role', 'POST', {}, effectiveCustomerToken);
    record(
      'Role Isolation',
      'Customer token evaluated by /api/auth/verify-role is strictly non-admin',
      custVerifyRoleRes.status === 200 &&
        custVerifyRoleRes.json?.isAuthorizedAdmin === false &&
        custVerifyRoleRes.json?.role === 'normal_user',
      `role=${custVerifyRoleRes.json?.role}, isAuthorizedAdmin=${custVerifyRoleRes.json?.isAuthorizedAdmin}`
    );

    // Admin protected endpoints reject Customer token
    const custHitAdminWa = await apiRequest('/api/admin/whatsapp/status', 'GET', undefined, effectiveCustomerToken);
    const custHitAdminLogs = await apiRequest('/api/admin/api-logs', 'GET', undefined, effectiveCustomerToken);
    const custHitPinChange = await apiRequest(
      '/api/auth/admin-update-pin',
      'POST',
      { currentPin: ADMIN_MASTER_CODE, newPin: '9999' },
      effectiveCustomerToken
    );
    record(
      'Role Isolation',
      'Customer token is blocked from Admin endpoints (/whatsapp/status, /api-logs, /admin-update-pin)',
      [custHitAdminWa.status, custHitAdminLogs.status, custHitPinChange.status].every(
        code => code === 401 || code === 403
      ),
      `statuses=[${custHitAdminWa.status}, ${custHitAdminLogs.status}, ${custHitPinChange.status}]`
    );

    // Cross-customer order isolation check
    const crossCustomerOrderReq = await apiRequest(
      `/api/orders?customerId=other_customer_${uniqueSuffix}`,
      'GET',
      undefined,
      effectiveCustomerToken
    );
    record(
      'Data Isolation',
      'Customer token cannot query another customerId orders (HTTP 403)',
      crossCustomerOrderReq.status === 403,
      `status=${crossCustomerOrderReq.status}`
    );

    // ------------------------------------------------------------------
    // PHASE 3: Admin Login Attempt Following Customer Registration
    // ------------------------------------------------------------------
    console.log('\n▶ Phase 3: Admin Master Code Authentication Sequence');

    const adminCheckPhoneRes = await apiRequest('/api/admin/check-phone', 'POST', {
      phone: `+91${ADMIN_PHONE.slice(-10)}`
    });
    record(
      'Admin Auth',
      'Authorized Admin phone passes /api/admin/check-phone with masked display (HTTP 200)',
      adminCheckPhoneRes.status === 200 &&
        adminCheckPhoneRes.json?.isAuthorizedAdmin === true &&
        adminCheckPhoneRes.json?.promptForPin === true &&
        typeof adminCheckPhoneRes.json?.maskedPhone === 'string' &&
        !adminCheckPhoneRes.json.maskedPhone.includes(ADMIN_PHONE.slice(-10)),
      `status=${adminCheckPhoneRes.status}, masked=${adminCheckPhoneRes.json?.maskedPhone}`
    );

    // Wrong Master Code attempt
    const wrongMasterCodeRes = await apiRequest('/api/admin/verify', 'POST', {
      phone: ADMIN_PHONE,
      masterCode: '0000'
    });
    record(
      'Admin Auth',
      'Invalid Admin Master Code is rejected with attempt counter and no token (HTTP 401)',
      wrongMasterCodeRes.status === 401 &&
        wrongMasterCodeRes.json?.success === false &&
        !wrongMasterCodeRes.json?.token &&
        typeof wrongMasterCodeRes.json?.remainingAttempts === 'number',
      `status=${wrongMasterCodeRes.status}, remaining=${wrongMasterCodeRes.json?.remainingAttempts}`
    );

    // Valid Master Code login attempt (resets failed attempt counter)
    const adminVerifyRes = await apiRequest('/api/admin/verify', 'POST', {
      phone: `+91${ADMIN_PHONE.slice(-10)}`,
      masterCode: ADMIN_MASTER_CODE
    });
    adminAuthToken = String(adminVerifyRes.json?.token || '');

    record(
      'Admin Auth',
      'Valid Admin mobile + Master Code authenticates as super_admin and redirects to Settings (HTTP 200)',
      adminVerifyRes.status === 200 &&
        adminVerifyRes.json?.success === true &&
        adminVerifyRes.json?.role === 'super_admin' &&
        adminVerifyRes.json?.isAuthorizedAdmin === true &&
        adminVerifyRes.json?.redirectTab === 'settings' &&
        adminAuthToken.startsWith('nuvvo_jwt_'),
      `status=${adminVerifyRes.status}, role=${adminVerifyRes.json?.role}, tab=${adminVerifyRes.json?.redirectTab}`
    );

    const adminVerifyRoleRes = await apiRequest('/api/auth/verify-role', 'POST', {}, adminAuthToken);
    record(
      'Admin Auth',
      'Issued Admin JWT verifies cleanly via /api/auth/verify-role (super_admin)',
      adminVerifyRoleRes.status === 200 &&
        adminVerifyRoleRes.json?.isAuthorizedAdmin === true &&
        adminVerifyRoleRes.json?.role === 'super_admin',
      `status=${adminVerifyRoleRes.status}, role=${adminVerifyRoleRes.json?.role}`
    );

    // Admin protected endpoints accept Admin token
    const adminHitWa = await apiRequest('/api/admin/whatsapp/status', 'GET', undefined, adminAuthToken);
    const adminHitLogs = await apiRequest('/api/admin/api-logs', 'GET', undefined, adminAuthToken);
    record(
      'Admin Access',
      'Authenticated Admin token unlocks protected Admin endpoints (HTTP 200)',
      adminHitWa.status === 200 && adminHitLogs.status === 200,
      `statuses=[${adminHitWa.status}, ${adminHitLogs.status}]`
    );

    // ------------------------------------------------------------------
    // PHASE 4: Mutual Role Isolation Verification (Admin != Customer Profile)
    // ------------------------------------------------------------------
    console.log('\n▶ Phase 4: Mutual Role Isolation Verification');

    const adminHitCustomerProfileGet = await apiRequest(
      `/api/auth/customer-profile?userId=${encodeURIComponent(registeredCustomerId)}`,
      'GET',
      undefined,
      adminAuthToken
    );
    const adminHitCustomerProfileSelf = await apiRequest(
      '/api/auth/customer-profile',
      'GET',
      undefined,
      adminAuthToken
    );
    record(
      'Mutual Isolation',
      'Admin JWT cannot read or impersonate Customer profile endpoints (HTTP 403)',
      adminHitCustomerProfileGet.status === 403 && adminHitCustomerProfileSelf.status === 403,
      `statuses=[${adminHitCustomerProfileGet.status}, ${adminHitCustomerProfileSelf.status}]`
    );

    // Ensure unauthenticated customer profile & orders remain locked
    const unauthProfile = await apiRequest('/api/auth/customer-profile');
    const unauthOrders = await apiRequest('/api/orders');
    record(
      'Mutual Isolation',
      'Unauthenticated requests to customer-profile and orders remain blocked (HTTP 401)',
      unauthProfile.status === 401 && unauthOrders.status === 401,
      `statuses=[${unauthProfile.status}, ${unauthOrders.status}]`
    );
  } finally {
    // ------------------------------------------------------------------
    // TEARDOWN: Restore pre-test local customer index snapshot cleanly
    // ------------------------------------------------------------------
    try {
      if (hadCustomerIndexBefore && previousCustomerIndexRaw !== null) {
        fs.writeFileSync(CUSTOMER_INDEX_FILE, previousCustomerIndexRaw, 'utf8');
      } else if (fs.existsSync(CUSTOMER_INDEX_FILE)) {
        fs.unlinkSync(CUSTOMER_INDEX_FILE);
      }
      console.log('\n🧹 Teardown: Restored local customer index artifact cleanly.');
    } catch (cleanupErr: any) {
      console.warn('⚠️ Teardown cleanup notice:', cleanupErr?.message || cleanupErr);
    }
  }

  const passedCount = results.filter(r => r.passed).length;
  const totalCount = results.length;
  console.log('\n======================================================================');
  console.log(`📋 E2E AUTHENTICATION & ISOLATION SUMMARY: ${passedCount}/${totalCount} PASSED`);
  console.log('======================================================================');

  if (passedCount !== totalCount) {
    process.exitCode = 1;
  }
}

runE2EAuthIsolationSuite().catch(err => {
  console.error('\n💥 E2E Suite Fatal Error:', err?.message || err);
  process.exit(1);
});
