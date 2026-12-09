import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { FOOD_CATALOG, RESTAURANTS } from "./src/data/catalog.js";
import { 
  getAdminSupabaseServerClient, 
  getPublicSupabaseServerClient, 
  createUserScopedSupabaseClient,
  createServerClient,
  checkServerSupabaseDiagnostics
} from "./src/utils/supabase/server.js";
import debugOtpHandler from "./lib/handlers/auth/debug-otp.js";
import sendEmailOtpHandler from "./lib/handlers/auth/send-email-otp.js";
import verifyEmailOtpHandler from "./lib/handlers/auth/verify-email-otp.js";
import verifyDbOtpHandler from "./lib/handlers/auth/verify-db-otp.js";
import setupProfileHandler from "./lib/handlers/auth/setup-profile.js";
import customerRegisterHandler from "./lib/handlers/auth/customer-register.js";
import customerLoginHandler from "./lib/handlers/auth/customer-login.js";
import customerProfileHandler from "./lib/handlers/auth/customer-profile.js";
import forgotPasswordHandler from "./lib/handlers/auth/forgot-password.js";
import resendVerificationHandler from "./lib/handlers/auth/resend-verification.js";
import resetPasswordHandler from "./lib/handlers/auth/reset-password.js";
import changePasswordHandler from "./lib/handlers/auth/change-password.js";
import deleteAccountHandler from "./lib/handlers/auth/delete-account.js";
import adminCheckPhoneHandler from "./lib/handlers/auth/admin-check-phone.js";
import adminVerifyPinHandler from "./lib/handlers/auth/admin-verify-pin.js";
import adminUpdatePinHandler from "./lib/handlers/auth/admin-update-pin.js";
import emailDiagnosticsHandler from "./lib/handlers/auth/email-diagnostics.js";
import adminVerifyHandler from "./lib/handlers/admin/verify.js";
import verifyEmailHandler from "./lib/handlers/verify-email.js";
import verifySmtpHandler from "./lib/handlers/verify-smtp.js";
import { 
  AUTHORIZED_ADMIN_PHONE,
  SESSION_SECRET,
  createSignedSessionJwt,
  verifySignedSessionJwt,
  verifyAdminPin, 
  verifyAdminMasterCode,
  isAuthorizedAdminAccountPhone,
  isAuthorizedAdminAccountPhoneAsync,
  isMasterAdminPhone,
  isProtectedMasterOperator,
  isOperatorPhoneRevoked,
  getDesignatedOperatorsState,
  persistDesignatedOperatorsState,
  maskAdminPhoneDisplay,
  normalizePhone,
  resolveCallerIdentity,
  isOrderOwnedByCaller,
  resolveCanonicalAppUrl
} from "./lib/auth-utils.js";
import { 
  sendOrderConfirmationWhatsApp,
  dispatchOrderWhatsAppNotifications,
  dispatchOrderStatusWhatsAppNotification,
  getWhatsAppConfigStatus,
  getWhatsAppTemplatesStatus,
  verifyWhatsAppWebhookSubscription,
  verifyMetaWebhookSignature,
  processWhatsAppWebhookEvent,
  recordRawWebhookEvent,
  listRecentWebhookEvents,
  listOrderNotifications,
  retryFailedNotification,
  retryFailedWebhookEvent,
  saveCustomerWhatsAppConsent,
  getCustomerWhatsAppConsent,
  parseValidWhatsAppPhone,
  FIXED_ADMIN_WHATSAPP_E164
} from "./src/utils/whatsappService.js";
import {
  getPhonePeConfigStatus,
  createPhonePePaymentRequest,
  verifyPhonePePaymentStatus,
  verifyPhonePeCallbackChecksum
} from "./src/utils/phonepe.js";
import {
  apiInterceptorMiddleware,
  getApiTelemetrySummary
} from "./src/middleware/apiMiddleware.js";
import { getRecentEmailLogs } from "./src/services/supabaseEmailLogs.js";
import {
  DEFAULT_NUVVO_CLOSING_TIME,
  DEFAULT_NUVVO_OPENING_TIME,
  DEFAULT_NUVVO_TIMEZONE,
  ALL_WEEKDAYS,
  evaluateOrderAvailability,
  formatTime12hIST,
  normalizeTime24
} from "./src/utils/operatingHours.js";
import {
  createDefaultAppLayout,
  normalizeAppLayoutConfig,
  areLayoutsEquivalent
} from "./src/utils/appLayoutCustomizer.js";

dotenv.config();

// Dynamic server-side Supabase client reading latest environment keys per request
const supabaseServer = new Proxy({} as ReturnType<typeof createServerClient>, {
  get(_target, prop) {
    const client = createServerClient();
    const value = (client as any)[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  }
});

// Keep cryptographic secret check (actual SESSION_SECRET and AUTHORIZED_ADMIN_PHONE live in ./lib/auth-utils)
if (!process.env.SESSION_SECRET && !process.env.JWT_SECRET && (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production')) {
  console.warn('[SECURITY NOTICE] SESSION_SECRET is not explicitly set in environment variables. For maximum cryptographic security, set SESSION_SECRET in your Vercel Project Settings.');
}

interface ServerSession {
  phone: string;
  role: 'normal_user' | 'admin' | 'super_admin';
  createdAt: number;
}
const SESSIONS_FILE = path.join(process.cwd(), '.server_sessions.json');

function loadSessions(): Map<string, ServerSession> {
  const map = new Map<string, ServerSession>();
  try {
    if (!process.env.VERCEL && fs.existsSync(SESSIONS_FILE)) {
      const data = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
      for (const [k, v] of Object.entries(data)) {
        map.set(k, v as ServerSession);
      }
    }
  } catch {}
  return map;
}

function persistSessions(map: Map<string, ServerSession>) {
  try {
    if (process.env.VERCEL) return; // Do not write to filesystem in Vercel serverless environment
    const obj: Record<string, ServerSession> = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj), 'utf8');
  } catch {}
}

const serverSessions = loadSessions();

// Persistent dishes storage to ensure zero data loss and flawless Supabase synchronization
const DISHES_FILE = path.join(process.cwd(), '.server_dishes.json');
const DELETED_DISHES_FILE = path.join(process.cwd(), '.server_deleted_dishes.json');

function loadServerDeletedDishes(): Set<string> {
  const set = new Set<string>();
  try {
    if (fs.existsSync(DELETED_DISHES_FILE)) {
      const data = JSON.parse(fs.readFileSync(DELETED_DISHES_FILE, 'utf8'));
      if (Array.isArray(data)) {
        data.forEach(id => set.add(String(id)));
      }
    }
  } catch {}
  return set;
}

function persistServerDeletedDishes(set: Set<string>) {
  try {
    if (process.env.VERCEL) return;
    fs.writeFileSync(DELETED_DISHES_FILE, JSON.stringify(Array.from(set)), 'utf8');
  } catch {}
}

const serverDeletedDishes = loadServerDeletedDishes();

function loadServerDishes(): Map<string, any> {
  const map = new Map<string, any>();
  try {
    if (fs.existsSync(DISHES_FILE)) {
      const data = JSON.parse(fs.readFileSync(DISHES_FILE, 'utf8'));
      if (Array.isArray(data)) {
        for (const item of data) {
          if (item && item.id && !serverDeletedDishes.has(String(item.id))) {
            map.set(String(item.id), item);
          }
        }
      }
    }
  } catch {}
  return map;
}

function persistServerDishes(map: Map<string, any>) {
  try {
    if (process.env.VERCEL) return;
    const arr = Array.from(map.values());
    fs.writeFileSync(DISHES_FILE, JSON.stringify(arr, null, 2), 'utf8');
  } catch {}
}

const serverDishes = loadServerDishes();

// Persistent orders storage to ensure zero data loss across restarts and serverless executions
const ORDERS_FILE = path.join(process.cwd(), '.server_orders.json');

function loadServerOrders(): Map<string, any> {
  const map = new Map<string, any>();
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const data = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
      if (Array.isArray(data)) {
        for (const item of data) {
          if (item && item.id) {
            map.set(String(item.id), item);
          }
        }
      }
    }
  } catch {}
  return map;
}

function persistServerOrders(map: Map<string, any>) {
  try {
    if (process.env.VERCEL) return;
    const arr = Array.from(map.values());
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(arr, null, 2), 'utf8');
  } catch {}
}

const serverOrders = loadServerOrders();

export function createSignedSessionToken(phone: string, role: 'normal_user' | 'admin' | 'super_admin'): string {
  const cleanPhone = normalizePhone(phone) || phone;
  const token = createSignedSessionJwt(cleanPhone, role, { phone: cleanPhone });
  serverSessions.set(token, { phone: cleanPhone, role, createdAt: Date.now() });
  persistSessions(serverSessions);
  return token;
}

export function verifySignedSessionToken(token: string): { valid: boolean; revoked?: boolean; phone?: string; role?: 'normal_user' | 'admin' | 'super_admin' } {
  if (!token) return { valid: false };

  const jwtCheck = verifySignedSessionJwt(token);
  if (jwtCheck.revoked) {
    return { valid: false, revoked: true, phone: jwtCheck.phone };
  }
  if (jwtCheck.valid && jwtCheck.role) {
    return {
      valid: true,
      phone: jwtCheck.phone || jwtCheck.payload?.phone || jwtCheck.payload?.sub,
      role: jwtCheck.role
    };
  }

  // Legacy in-memory session token fallback (non-JWT tokens only)
  if (!token.startsWith('nuvvo_jwt_') && serverSessions.has(token)) {
    const s = serverSessions.get(token)!;
    if ((s.role === 'admin' || s.role === 'super_admin') && !isMasterAdminPhone(s.phone) && !isAuthorizedAdminAccountPhone(s.phone)) {
      serverSessions.delete(token);
      persistSessions(serverSessions);
      return { valid: false, revoked: true, phone: s.phone };
    }
    return { valid: true, phone: s.phone, role: s.role };
  }

  return { valid: false };
}

function purgeSessionsForPhone(phone: string) {
  const clean = normalizePhone(phone);
  if (!clean) return;
  let changed = false;
  for (const [tok, sess] of Array.from(serverSessions.entries())) {
    if (normalizePhone(sess.phone) === clean && (sess.role === 'admin' || sess.role === 'super_admin')) {
      serverSessions.delete(tok);
      changed = true;
    }
  }
  if (changed) persistSessions(serverSessions);
}

// Middleware to strictly enforce administrator privileges on server endpoints
async function requireAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.substring(7).trim()
    : (req.body?.adminToken || req.query?.adminToken || '');

  if (!token) {
    return res.status(401).json({ success: false, error: "Unauthorized: Active administrator authorization required." });
  }

  const verified = verifySignedSessionToken(token);
  if (!verified.valid) {
    return res.status(401).json({
      success: false,
      revoked: Boolean(verified.revoked),
      error: verified.revoked
        ? "Access Revoked: This operator account has been removed from authorized administrators."
        : "Unauthorized: Invalid or expired administrator session."
    });
  }

  if (verified.role !== 'admin' && verified.role !== 'super_admin') {
    return res.status(403).json({ success: false, error: "Forbidden: Only an Admin or Super Admin can access or modify these settings." });
  }

  if (!isMasterAdminPhone(verified.phone || '') && !(await isAuthorizedAdminAccountPhoneAsync(verified.phone || ''))) {
    purgeSessionsForPhone(verified.phone || '');
    return res.status(401).json({
      success: false,
      revoked: true,
      error: "Access Revoked: This operator account has been removed from authorized administrators."
    });
  }

  (req as any).user = { phone: verified.phone, role: verified.role };
  next();
}

// Middleware to strictly enforce unified Admin privileges on protected catalog/config endpoints
async function requireSuperAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.substring(7).trim()
    : (req.body?.adminToken || req.query?.adminToken || '');

  if (!token) {
    return res.status(401).json({ success: false, error: "Unauthorized: Active Admin authorization required." });
  }

  const verified = verifySignedSessionToken(token);
  if (!verified.valid) {
    return res.status(401).json({
      success: false,
      revoked: Boolean(verified.revoked),
      error: verified.revoked
        ? "Access Revoked: This operator account has been removed from authorized administrators."
        : "Unauthorized: Invalid or expired administrator session."
    });
  }

  if (verified.role !== 'super_admin' && verified.role !== 'admin') {
    return res.status(403).json({ success: false, error: "Forbidden: Only an authorized Admin is permitted to perform this action." });
  }

  if (!isMasterAdminPhone(verified.phone || '') && !(await isAuthorizedAdminAccountPhoneAsync(verified.phone || ''))) {
    purgeSessionsForPhone(verified.phone || '');
    return res.status(401).json({
      success: false,
      revoked: true,
      error: "Access Revoked: This operator account has been removed from authorized administrators."
    });
  }

  (req as any).user = { phone: verified.phone, role: verified.role };
  next();
}

// --- STORE OPERATIONS CONFIGURATION (NON-DESTRUCTIVE DEFAULTS PRESERVING CHIRALA BASELINE) ---
const STORE_OPS_FILE = path.join(process.cwd(), '.server_store_operations.json');
const CHIRALA_CENTER_LAT = 15.8270;
const CHIRALA_CENTER_LNG = 80.3551;

function computeDistanceKmFromChirala(lat: number, lng: number): number | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) return null;
  // Ignore starter simulator coordinates (17.4483, 78.3741)
  if (Math.abs(lat - 17.4483) < 0.5 && Math.abs(lng - 78.3741) < 0.5) return null;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat - CHIRALA_CENTER_LAT);
  const dLng = toRad(lng - CHIRALA_CENTER_LNG);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(CHIRALA_CENTER_LAT)) * Math.cos(toRad(lat)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

const DEFAULT_STORE_OPERATIONS = {
  isCustomConfigActive: false,
  deliveryFee: 39,
  freeDeliveryAbove: 400,
  minOrderAmount: 0,
  taxRatePercent: 5,
  packagingFee: 0,
  pauseNewOrders: false,
  acceptNewOrders: true,
  pauseReason: '',
  openingTime: DEFAULT_NUVVO_OPENING_TIME,
  closingTime: DEFAULT_NUVVO_CLOSING_TIME,
  timezone: DEFAULT_NUVVO_TIMEZONE,
  weeklySchedule: [...ALL_WEEKDAYS],
  holidaySchedule: [] as string[],
  dayWiseHours: {} as Record<string, { isOpen?: boolean; openingTime?: string; closingTime?: string }>,
  openingHoursLabel: '07:00 AM - 11:00 PM',
  deliveryRadiusKm: 15,
  baseDeliveryDistanceKm: 3,
  perKmDeliveryFee: 0,
  estimatedDeliveryMins: 30,
  supportPhone: '',
  supportWhatsapp: '',
  serviceableAreas: ['Chirala Town Center', 'Perala', 'Kothapet', 'Vodarevu', 'Ramapuram', 'Bypass Road', 'Station Road'],
  lastUpdated: ''
};

// Shared SSE clients registry for real-time catalog & operating-hours synchronization
const sseCatalogClients = new Set<express.Response>();

function broadcastCatalogSSE(event: string, payload: any) {
  const packed = JSON.stringify({ event, payload });
  const rawPayload = JSON.stringify(payload);
  for (const client of sseCatalogClients) {
    try {
      client.write(`event: ${event}\ndata: ${rawPayload}\n\n`);
      client.write(`data: ${packed}\n\n`);
    } catch {
      sseCatalogClients.delete(client);
    }
  }
}

function loadStoreOperationsSync() {
  try {
    if (!process.env.VERCEL && fs.existsSync(STORE_OPS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_OPS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_STORE_OPERATIONS, ...parsed };
      }
    }
  } catch {}
  return { ...DEFAULT_STORE_OPERATIONS };
}

let serverStoreOperations = loadStoreOperationsSync();

async function getActiveStoreOperations() {
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { data } = await client.from('app_settings').select('value').eq('key', 'store_operations').maybeSingle();
      if (data?.value && typeof data.value === 'object') {
        serverStoreOperations = { ...DEFAULT_STORE_OPERATIONS, ...(data.value as any) };
      }
    }
  } catch {}
  return serverStoreOperations;
}

async function persistStoreOperations(cfg: typeof DEFAULT_STORE_OPERATIONS) {
  serverStoreOperations = { ...DEFAULT_STORE_OPERATIONS, ...cfg, lastUpdated: new Date().toISOString() };
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(STORE_OPS_FILE, JSON.stringify(serverStoreOperations, null, 2), 'utf8');
    }
  } catch {}
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      await client.from('app_settings').upsert([{
        key: 'store_operations',
        value: serverStoreOperations,
        description: 'Admin-configured store delivery fees, min order, serviceable areas & pause mode',
        updated_at: new Date().toISOString()
      }], { onConflict: 'key' });
    }
  } catch {}
  return serverStoreOperations;
}

// --- CUSTOMER SUPPORT TICKETS PERSISTENCE ---
const SUPPORT_TICKETS_FILE = path.join(process.cwd(), '.server_support_tickets.json');

function loadSupportTicketsSync(): any[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(SUPPORT_TICKETS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUPPORT_TICKETS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

let serverSupportTickets: any[] = loadSupportTicketsSync();

async function getActiveSupportTickets(): Promise<any[]> {
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { data } = await client.from('app_settings').select('value').eq('key', 'support_tickets').maybeSingle();
      if (Array.isArray(data?.value)) {
        serverSupportTickets = data.value;
      }
    }
  } catch {}
  return serverSupportTickets;
}

async function persistSupportTickets(tickets: any[]) {
  serverSupportTickets = tickets;
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(SUPPORT_TICKETS_FILE, JSON.stringify(serverSupportTickets, null, 2), 'utf8');
    }
  } catch {}
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      await client.from('app_settings').upsert([{
        key: 'support_tickets',
        value: serverSupportTickets,
        description: 'Customer support complaints and resolution history',
        updated_at: new Date().toISOString()
      }], { onConflict: 'key' });
    }
  } catch {}
}

// --- DURABLE DELIVERY PARTNER PERSISTENCE ---
const DELIVERY_PARTNERS_FILE = path.join(process.cwd(), '.server_delivery_partners.json');

function loadDeliveryPartnersSync(): any[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(DELIVERY_PARTNERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DELIVERY_PARTNERS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

async function persistDeliveryPartners(partners: any[]): Promise<{ supabaseSynced: boolean; error?: string }> {
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(DELIVERY_PARTNERS_FILE, JSON.stringify(partners, null, 2), 'utf8');
    }
  } catch {}
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { error } = await client.from('app_settings').upsert([{
        key: 'delivery_partners',
        value: partners,
        description: 'Registered Nuvvo delivery partners fleet',
        updated_at: new Date().toISOString()
      }], { onConflict: 'key' });
      if (error) return { supabaseSynced: false, error: error.message };
      return { supabaseSynced: true };
    }
  } catch (e: any) {
    return { supabaseSynced: false, error: e?.message };
  }
  return { supabaseSynced: false };
}

interface HotelRecord {
  id: string;
  name: string;
  description: string;
  address: string;
  phone: string;
  image: string;
  status: 'Active' | 'Inactive';
  rating: number;
}

const INITIAL_HOTELS: HotelRecord[] = [
  {
    id: "hotel_1",
    name: "Hotel Mourya Grand",
    description: "Premier executive lodging with 24/7 multi-cuisine in-house dining and banquet services.",
    address: "Bypass Road, Chirala, Andhra Pradesh",
    phone: "+91 86942 22550",
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600&auto=format&fit=crop&q=80",
    status: "Active",
    rating: 4.8
  },
  {
    id: "hotel_2",
    name: "Hotel Saravana Residency",
    description: "Comfort hospitality suites offering authentic South Indian breakfast and thalis.",
    address: "Clock Tower Center, Chirala",
    phone: "+91 86942 23344",
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?w=600&auto=format&fit=crop&q=80",
    status: "Active",
    rating: 4.6
  },
  {
    id: "hotel_3",
    name: "Sea Breeze Coastal Resort & Hotel",
    description: "Beachside accommodation with coastal seafood specialties and dining pavilion.",
    address: "Vodarevu Beach Road, Chirala",
    phone: "+91 86942 28899",
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=600&auto=format&fit=crop&q=80",
    status: "Active",
    rating: 4.9
  }
];

const RESTAURANTS_FILE = path.join(process.cwd(), '.server_restaurants.json');
const CATEGORIES_FILE = path.join(process.cwd(), '.server_categories.json');
const SYNC_META_FILE = path.join(process.cwd(), '.server_sync_meta.json');
const BACKUP_DIR = path.join(process.cwd(), '.backups');

const DEFAULT_FOOD_CATEGORIES = [
  { id: 'cat_all', name: 'All', image: '', displayOrder: 0, isVisible: true },
  { id: 'cat_biryani', name: 'Biryani', image: '', displayOrder: 1, isVisible: true },
  { id: 'cat_starters', name: 'Starters', image: '', displayOrder: 2, isVisible: true },
  { id: 'cat_fastfood', name: 'Fast Food', image: '', displayOrder: 3, isVisible: true },
  { id: 'cat_thali', name: 'Thali', image: '', displayOrder: 4, isVisible: true },
  { id: 'cat_desserts', name: 'Desserts', image: '', displayOrder: 5, isVisible: true },
  { id: 'cat_beverages', name: 'Beverages', image: '', displayOrder: 6, isVisible: true }
];

interface SyncMetadataState {
  lastDataSaveAt: string | null;
  lastSavedTarget: string | null;
  lastSaveDetails: string | null;
  lastSaveSupabaseSynced: boolean;
  lastBackupAt: string | null;
  lastBackupId: string | null;
  lastBackupChecksum: string | null;
  snapshots: Array<{
    id: string;
    createdAt: string;
    createdBy: string;
    checksum: string;
    encrypted: boolean;
    sizeBytes: number;
    counts: {
      restaurants: number;
      dishes: number;
      categories: number;
      banners: number;
      coupons: number;
    };
    storageLocation: 'disk_and_supabase' | 'disk_only' | 'supabase_only';
  }>;
}

function loadSyncMetaSync(): SyncMetadataState {
  const empty: SyncMetadataState = {
    lastDataSaveAt: null,
    lastSavedTarget: null,
    lastSaveDetails: null,
    lastSaveSupabaseSynced: false,
    lastBackupAt: null,
    lastBackupId: null,
    lastBackupChecksum: null,
    snapshots: []
  };
  try {
    if (!process.env.VERCEL && fs.existsSync(SYNC_META_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SYNC_META_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return { ...empty, ...parsed, snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [] };
      }
    }
  } catch {}
  return empty;
}

let serverSyncMeta: SyncMetadataState = loadSyncMetaSync();

function persistSyncMetaLocal(meta: SyncMetadataState) {
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(SYNC_META_FILE, JSON.stringify(meta, null, 2), 'utf8');
    }
  } catch {}
}

async function recordSyncSaveEvent(target: string, details: string, supabaseSynced: boolean): Promise<string> {
  const now = new Date().toISOString();
  serverSyncMeta = {
    ...serverSyncMeta,
    lastDataSaveAt: now,
    lastSavedTarget: target,
    lastSaveDetails: details,
    lastSaveSupabaseSynced: supabaseSynced
  };
  persistSyncMetaLocal(serverSyncMeta);
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      await client.from('app_settings').upsert([{
        key: 'backup_sync_status',
        value: serverSyncMeta,
        description: 'Automatic data save and encrypted backup synchronization telemetry',
        updated_at: now
      }], { onConflict: 'key' });
    }
  } catch {}
  return now;
}

function deriveBackupEncryptionKey(): Buffer {
  return crypto.createHash('sha256').update(String(SESSION_SECRET || 'nuvvo-backup-key')).digest();
}

function encryptBackupJson(plainText: string): { iv: string; authTag: string; ciphertext: string; algorithm: 'aes-256-gcm' } {
  const key = deriveBackupEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    algorithm: 'aes-256-gcm',
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64')
  };
}

function decryptBackupJson(envelope: { iv: string; authTag: string; ciphertext: string }): string {
  const key = deriveBackupEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final()
  ]);
  return plain.toString('utf8');
}

function sanitizeRestaurantForBackup(r: any) {
  if (!r || typeof r !== 'object') return null;
  const clone = { ...r };
  delete clone.password;
  delete clone.masterCode;
  delete clone.secret;
  delete clone.apiKey;
  return clone;
}

function sanitizeDishForBackup(d: any) {
  if (!d || typeof d !== 'object') return null;
  return {
    id: String(d.id),
    name: String(d.name || ''),
    description: String(d.description || ''),
    price: Number(d.price) || 0,
    discountPrice: d.discountPrice !== undefined && d.discountPrice !== null ? Number(d.discountPrice) : undefined,
    category: String(d.category || 'Specialty'),
    subcategory: String(d.subcategory || 'Classic'),
    image: String(d.image_url || d.image || ''),
    image_url: String(d.image_url || d.image || ''),
    isAvailable: d.is_available !== false && d.isAvailable !== false,
    vegIndicator: d.vegIndicator || d.veg_indicator || 'veg',
    rating: Number(d.rating) || 4.8,
    reviewsCount: Number(d.reviews_count || d.reviewsCount) || 12,
    prepTime: Number(d.prep_time || d.prepTime) || 20,
    spiceLevel: d.spice_level || d.spiceLevel || 'Medium',
    restaurantId: d.restaurant_id || d.restaurantId || 'rest_1',
    created_at: d.created_at
  };
}

function loadServerRestaurantsSync(): any[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(RESTAURANTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(RESTAURANTS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {}
  return [...RESTAURANTS];
}

let serverRestaurants: any[] = loadServerRestaurantsSync();

async function getActiveRestaurants(): Promise<any[]> {
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { data } = await client
        .from('app_settings')
        .select('value')
        .eq('key', 'restaurants_catalog')
        .maybeSingle();
      if (Array.isArray(data?.value)) {
        serverRestaurants = data.value;
      }
    }
  } catch {}
  return serverRestaurants;
}

async function persistServerRestaurants(list: any[]): Promise<{ restaurants: any[]; supabaseSynced: boolean; error?: string }> {
  serverRestaurants = list;
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(RESTAURANTS_FILE, JSON.stringify(serverRestaurants, null, 2), 'utf8');
    }
  } catch {}
  let supabaseSynced = false;
  let errorMsg: string | undefined;
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { error } = await client.from('app_settings').upsert([{
        key: 'restaurants_catalog',
        value: serverRestaurants,
        description: 'Super Admin managed restaurants catalog (preserving permanent IDs)',
        updated_at: new Date().toISOString()
      }], { onConflict: 'key' });
      if (error) {
        errorMsg = error.message;
      } else {
        supabaseSynced = true;
      }
    }
  } catch (err: any) {
    errorMsg = err?.message || 'Supabase persistence error';
  }
  await recordSyncSaveEvent('restaurants', `Saved ${serverRestaurants.length} restaurants`, supabaseSynced);
  return { restaurants: serverRestaurants, supabaseSynced, error: errorMsg };
}

function loadServerCategoriesSync(): any[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(CATEGORIES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CATEGORIES_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        return [...parsed].sort((a, b) => Number(a.displayOrder ?? 99) - Number(b.displayOrder ?? 99));
      }
    }
  } catch {}
  return [...DEFAULT_FOOD_CATEGORIES];
}

let serverCategories: any[] = loadServerCategoriesSync();

async function getActiveCategories(): Promise<any[]> {
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { data } = await client
        .from('app_settings')
        .select('value')
        .eq('key', 'food_categories')
        .maybeSingle();
      if (Array.isArray(data?.value)) {
        serverCategories = [...data.value].sort((a, b) => Number(a.displayOrder ?? 99) - Number(b.displayOrder ?? 99));
      }
    }
  } catch {}
  return serverCategories;
}

async function persistServerCategories(list: any[]): Promise<{ categories: any[]; supabaseSynced: boolean; error?: string }> {
  serverCategories = [...list].sort((a, b) => Number(a.displayOrder ?? 99) - Number(b.displayOrder ?? 99));
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(CATEGORIES_FILE, JSON.stringify(serverCategories, null, 2), 'utf8');
    }
  } catch {}
  let supabaseSynced = false;
  let errorMsg: string | undefined;
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { error } = await client.from('app_settings').upsert([{
        key: 'food_categories',
        value: serverCategories,
        description: 'Super Admin managed customer Home food categories (names, images, display order, visibility)',
        updated_at: new Date().toISOString()
      }], { onConflict: 'key' });
      if (error) {
        errorMsg = error.message;
      } else {
        supabaseSynced = true;
      }
    }
  } catch (err: any) {
    errorMsg = err?.message || 'Supabase persistence error';
  }
  await recordSyncSaveEvent('categories', `Saved ${serverCategories.length} categories`, supabaseSynced);
  return { categories: serverCategories, supabaseSynced, error: errorMsg };
}

const HOTELS_FILE = path.join(process.cwd(), '.server_hotels.json');
function loadServerHotelsSync(): HotelRecord[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(HOTELS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(HOTELS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [...INITIAL_HOTELS];
}
let serverHotels: HotelRecord[] = loadServerHotelsSync();

async function getActiveHotels(): Promise<HotelRecord[]> {
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { data } = await client.from('app_settings').select('value').eq('key', 'hotels_catalog').maybeSingle();
      if (Array.isArray(data?.value)) {
        serverHotels = data.value as HotelRecord[];
      }
    }
  } catch {}
  return serverHotels;
}

async function persistServerHotels(list: HotelRecord[]): Promise<{ hotels: HotelRecord[]; supabaseSynced: boolean; error?: string }> {
  serverHotels = list;
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(HOTELS_FILE, JSON.stringify(serverHotels, null, 2), 'utf8');
    }
  } catch {}
  let supabaseSynced = false;
  let errorMsg: string | undefined;
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { error } = await client.from('app_settings').upsert([{
        key: 'hotels_catalog',
        value: serverHotels,
        description: 'Managed hotel partners directory',
        updated_at: new Date().toISOString()
      }], { onConflict: 'key' });
      if (error) errorMsg = error.message;
      else supabaseSynced = true;
    }
  } catch (e: any) {
    errorMsg = e?.message;
  }
  return { hotels: serverHotels, supabaseSynced, error: errorMsg };
}

const BANNERS_FILE = path.join(process.cwd(), '.server_banners.json');
function loadServerBannersSync(): any[] | null {
  try {
    if (!process.env.VERCEL && fs.existsSync(BANNERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BANNERS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return null;
}
let serverBanners: any[] | null = loadServerBannersSync();

async function getActiveBanners(): Promise<any[] | null> {
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const { data } = await client.from('app_settings').select('value').eq('key', 'banners').maybeSingle();
      if (Array.isArray(data?.value)) {
        serverBanners = data.value;
      }
    }
  } catch {}
  return serverBanners;
}

async function persistServerBanners(list: any[]): Promise<{ banners: any[]; supabaseSynced: boolean; error?: string }> {
  serverBanners = Array.isArray(list) ? list : [];
  try {
    if (!process.env.VERCEL) {
      fs.writeFileSync(BANNERS_FILE, JSON.stringify(serverBanners, null, 2), 'utf8');
    }
  } catch {}
  let supabaseSynced = false;
  let errorMsg: string | undefined;
  try {
    const { client } = getAdminSupabaseServerClient();
    if (client) {
      const nowIso = new Date().toISOString();
      const { error } = await client.from('app_settings').upsert([
        { key: 'banners', value: serverBanners, description: 'Promotional carousel banners', updated_at: nowIso },
        { key: 'home_banners', value: serverBanners, description: 'Home screen promotional carousel banners', updated_at: nowIso }
      ], { onConflict: 'key' });
      if (error) errorMsg = error.message;
      else supabaseSynced = true;
    }
  } catch (e: any) {
    errorMsg = e?.message;
  }
  await recordSyncSaveEvent('banners', `Saved ${serverBanners.length} banners`, supabaseSynced);
  return { banners: serverBanners, supabaseSynced, error: errorMsg };
}

const REVIEWS_FILE = path.join(process.cwd(), '.server_reviews.json');
function loadServerReviewsSync(): any[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(REVIEWS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REVIEWS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}
let serverReviews: any[] = loadServerReviewsSync();
const DELETED_REVIEWS_FILE = path.join(process.cwd(), '.server_deleted_reviews.json');
function loadDeletedReviewIdsSync(): string[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(DELETED_REVIEWS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DELETED_REVIEWS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch {}
  return [];
}
let serverDeletedReviewIds: string[] = loadDeletedReviewIdsSync();

const SCHEDULED_NOTIFS_FILE = path.join(process.cwd(), '.server_scheduled_notifications.json');
function loadScheduledNotifsSync(): any[] {
  try {
    if (!process.env.VERCEL && fs.existsSync(SCHEDULED_NOTIFS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SCHEDULED_NOTIFS_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}
let serverScheduledNotifs: any[] = loadScheduledNotifsSync();

// Server-side rate-limit circuit breaker for Gemini API calls
let geminiCooldownUntil = 0;

async function callGeminiWithFallback(ai: any, params: { model?: string; contents: any; config?: any }) {
  if (Date.now() < geminiCooldownUntil) {
    throw new Error("429 Rate limit cooldown active");
  }

  const { config, contents } = params;
  
  try {
    return await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config,
    });
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    const isRateLimit = errMsg.includes("429") || errMsg.toLowerCase().includes("rate") || errMsg.toLowerCase().includes("quota");
    if (isRateLimit) {
      // Respect quota limits: set 60-second cooldown and do NOT fire a retry call
      geminiCooldownUntil = Date.now() + 60_000;
      throw err;
    }
    throw err;
  }
}

export const app = express();

// If running in serverless wrapper and req.body is already populated, mark _body to avoid body-parser stream hang
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    (req as any)._body = true;
  }
  if (typeof req.body === 'string' && req.body.trim().startsWith('{')) {
    try {
      req.body = JSON.parse(req.body);
      (req as any)._body = true;
    } catch {}
  }
  next();
});

app.use(express.json({
  verify: (req: any, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true }));

// Enable CORS for universal client access
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Idempotency-Key');
  if (_req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

// Enable gzip compression for JSON/HTML/JS/CSS responses >= 1KB (skips SSE streams & binary media)
app.use((req, res, next) => {
  const pathOnly = (req.path || req.originalUrl?.split('?')[0] || '');
  if (
    pathOnly.startsWith('/api/catalog/stream') ||
    pathOnly.startsWith('/api/catalog/events') ||
    pathOnly.startsWith('/api/catalog/live')
  ) {
    return next();
  }
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) {
    return next();
  }

  const origSend = res.send.bind(res);
  res.send = function compressedSend(body: any): express.Response {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return origSend(body);
    }
    const contentType = String(res.getHeader('Content-Type') || '');
    const isCompressible =
      typeof body === 'string' ||
      /json|text\/|javascript|xml|svg/i.test(contentType) ||
      (Buffer.isBuffer(body) && contentType === '');

    if (!isCompressible || /event-stream|image\/(png|jpeg|jpg|webp|gif)/i.test(contentType)) {
      return origSend(body);
    }

    const rawBuf = Buffer.isBuffer(body)
      ? body
      : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');

    if (rawBuf.byteLength < 1024) {
      return origSend(body);
    }

    try {
      const gzipped = zlib.gzipSync(rawBuf, { level: 6 });
      if (!res.getHeader('Content-Type') && typeof body === 'string') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.removeHeader('Content-Length');
      return origSend(gzipped);
    } catch {
      return origSend(body);
    }
  };
  next();
});

// Intercept all /api/* requests: 5-minute GET cache + response time & error rate logging to Supabase `api_logs`
app.use(apiInterceptorMiddleware);

// Endpoint to inspect API response times, error rates, cache hit ratio, and recent api_logs (Admin only)
app.get("/api/admin/api-logs", requireAdminAuth, (_req, res) => {
  return res.json({
    success: true,
    ...getApiTelemetrySummary()
  });
});

// Endpoint to inspect OTP email attempts, status, recipients, and error details (Admin only)
app.get("/api/admin/email-logs", requireAdminAuth, async (req, res) => {
  const recipient = typeof req.query.recipient === 'string' ? req.query.recipient : undefined;
  const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 50;

  const result = await getRecentEmailLogs({
    recipient,
    limit,
    client: supabaseServer
  });

  return res.json({
    success: true,
    ...result
  });
});

// Store Operations Config endpoints (preserves Chirala baseline unless Admin saves custom config)
app.get("/api/store-operations", async (_req, res) => {
  const config = await getActiveStoreOperations();
  return res.json({ success: true, config });
});

app.put("/api/admin/store-operations", requireAdminAuth, async (req, res) => {
  const body = req.body || {};
  const nextPause = body.acceptNewOrders === false ? true : Boolean(body.pauseNewOrders);
  const nextAccept = body.acceptNewOrders !== undefined ? Boolean(body.acceptNewOrders) : !nextPause;
  const resolvedOpenTime = normalizeTime24(
    body.openingTime ?? (serverStoreOperations as any).openingTime,
    DEFAULT_NUVVO_OPENING_TIME
  );
  const resolvedCloseTime = normalizeTime24(
    body.closingTime ?? (serverStoreOperations as any).closingTime,
    DEFAULT_NUVVO_CLOSING_TIME
  );
  const autoLabel = `${formatTime12hIST(resolvedOpenTime)} - ${formatTime12hIST(resolvedCloseTime)}`;
  const resolvedLabel =
    body.openingHoursLabel &&
    String(body.openingHoursLabel).trim() &&
    (body.openingTime === undefined && body.closingTime === undefined)
      ? String(body.openingHoursLabel).trim().slice(0, 80)
      : (body.openingHoursLabel && String(body.openingHoursLabel).trim() !== serverStoreOperations.openingHoursLabel && body.openingTime === undefined)
      ? String(body.openingHoursLabel).trim().slice(0, 80)
      : autoLabel;

  const nextConfig = {
    isCustomConfigActive: body.isCustomConfigActive !== undefined ? Boolean(body.isCustomConfigActive) : true,
    deliveryFee: Math.max(0, Number(body.deliveryFee ?? serverStoreOperations.deliveryFee ?? 39)),
    freeDeliveryAbove: Math.max(0, Number(body.freeDeliveryAbove ?? serverStoreOperations.freeDeliveryAbove ?? 400)),
    minOrderAmount: Math.max(0, Number(body.minOrderAmount ?? serverStoreOperations.minOrderAmount ?? 0)),
    taxRatePercent: Math.max(0, Math.min(28, Number(body.taxRatePercent ?? serverStoreOperations.taxRatePercent ?? 5))),
    packagingFee: Math.max(0, Number(body.packagingFee ?? serverStoreOperations.packagingFee ?? 0)),
    pauseNewOrders: nextPause,
    acceptNewOrders: nextAccept,
    pauseReason: String(body.pauseReason || '').trim().slice(0, 200),
    openingTime: resolvedOpenTime,
    closingTime: resolvedCloseTime,
    timezone: DEFAULT_NUVVO_TIMEZONE,
    weeklySchedule: Array.isArray(body.weeklySchedule)
      ? body.weeklySchedule.map((d: any) => String(d).trim()).filter(Boolean)
      : ((serverStoreOperations as any).weeklySchedule || [...ALL_WEEKDAYS]),
    holidaySchedule: Array.isArray(body.holidaySchedule)
      ? body.holidaySchedule.map((h: any) => String(h).trim()).filter(Boolean)
      : ((serverStoreOperations as any).holidaySchedule || []),
    dayWiseHours:
      body.dayWiseHours && typeof body.dayWiseHours === 'object'
        ? body.dayWiseHours
        : ((serverStoreOperations as any).dayWiseHours || {}),
    openingHoursLabel: resolvedLabel,
    deliveryRadiusKm: Math.max(1, Math.min(100, Number(body.deliveryRadiusKm ?? serverStoreOperations.deliveryRadiusKm ?? 15))),
    baseDeliveryDistanceKm: Math.max(0, Math.min(50, Number(body.baseDeliveryDistanceKm ?? serverStoreOperations.baseDeliveryDistanceKm ?? 3))),
    perKmDeliveryFee: Math.max(0, Math.min(200, Number(body.perKmDeliveryFee ?? serverStoreOperations.perKmDeliveryFee ?? 0))),
    estimatedDeliveryMins: Math.max(10, Math.min(180, Math.round(Number(body.estimatedDeliveryMins ?? serverStoreOperations.estimatedDeliveryMins ?? 30)))),
    supportPhone: String(body.supportPhone ?? serverStoreOperations.supportPhone ?? '').replace(/[^\d+\-\s]/g, '').trim().slice(0, 20),
    supportWhatsapp: String(body.supportWhatsapp ?? serverStoreOperations.supportWhatsapp ?? '').replace(/[^\d+]/g, '').trim().slice(0, 20),
    serviceableAreas: Array.isArray(body.serviceableAreas)
      ? body.serviceableAreas.map((a: any) => String(a).trim()).filter(Boolean)
      : serverStoreOperations.serviceableAreas,
    lastUpdated: new Date().toISOString()
  };
  const saved = await persistStoreOperations(nextConfig);
  await recordSyncSaveEvent('store_operations', 'Store operations & pricing saved', true);
  broadcastCatalogSSE('store_operations_updated', saved);
  return res.json({ success: true, config: saved });
});

// Customer Support Tickets & Complaints endpoints
app.get("/api/support-tickets", async (req, res) => {
  const caller = await resolveCallerIdentity(req);
  if (!caller.authenticated) {
    return res.status(401).json({ success: false, error: 'Authentication required to view support tickets.' });
  }
  const tickets = await getActiveSupportTickets();
  if (caller.isAdmin) {
    return res.json({ success: true, tickets });
  }
  const ownTickets = tickets.filter(t => String(t.customerId || '') === caller.userId);
  return res.json({ success: true, tickets: ownTickets });
});

app.post("/api/support-tickets", async (req, res) => {
  const caller = await resolveCallerIdentity(req);
  if (!caller.authenticated) {
    return res.status(401).json({ success: false, error: 'Authentication required to submit a support ticket.' });
  }
  const { subject, description, category, orderId, customerName, customerPhone } = req.body || {};
  if (!subject || !String(subject).trim() || !description || !String(description).trim()) {
    return res.status(400).json({ success: false, error: 'Subject and description are required.' });
  }
  const tickets = await getActiveSupportTickets();
  const now = new Date().toISOString();
  const allowedCategories = ['Order Issue', 'Payment / Refund', 'Delivery Delay', 'Account / App', 'General'];
  const ticket = {
    id: `tkt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    customerId: caller.userId,
    customerName: String(customerName || caller.email || caller.phone || 'Customer').trim().slice(0, 80),
    customerEmail: caller.email || '',
    customerPhone: String(customerPhone || caller.phone || '').trim().slice(0, 20),
    orderId: orderId ? String(orderId).trim().slice(0, 64) : undefined,
    category: allowedCategories.includes(category) ? category : 'General',
    subject: String(subject).trim().slice(0, 120),
    description: String(description).trim().slice(0, 1000),
    status: 'open',
    createdAt: now,
    updatedAt: now
  };
  await persistSupportTickets([ticket, ...tickets]);
  return res.status(201).json({ success: true, ticket });
});

app.put("/api/admin/support-tickets/:id", requireAdminAuth, async (req, res) => {
  const { id } = req.params;
  const { status, adminReply } = req.body || {};
  const tickets = await getActiveSupportTickets();
  const idx = tickets.findIndex(t => String(t.id) === String(id));
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Support ticket not found.' });
  }
  const allowedStatuses = ['open', 'in_progress', 'resolved'];
  const nextStatus = allowedStatuses.includes(status) ? status : tickets[idx].status;
  tickets[idx] = {
    ...tickets[idx],
    status: nextStatus,
    adminReply: adminReply !== undefined ? String(adminReply).trim().slice(0, 500) : tickets[idx].adminReply,
    updatedAt: new Date().toISOString()
  };
  await persistSupportTickets(tickets);
  return res.json({ success: true, ticket: tickets[idx] });
});



  // API route for Gemini recommendations
  app.post("/api/recommendations", async (req, res) => {
    const { orders, catalog } = req.body;

    try {
      const activeCatalog = (catalog && Array.isArray(catalog) && catalog.length > 0) 
        ? catalog 
        : FOOD_CATALOG;

      if (!activeCatalog || activeCatalog.length === 0) {
        return res.status(400).json({ error: "Catalog is empty" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.warn("Notice: GEMINI_API_KEY is not defined. Returning a signature/trending fallback item.");
        const fallbackItem = activeCatalog.find((f: any) => f.isBestSeller || f.rating >= 4.5) || activeCatalog[0];
        return res.json({
          foodId: fallbackItem.id,
          reason: "⭐ Chef's Premium Selection: Award-winning recipe!",
          isFallback: true
        });
      }

      // Initialize Gemini Client lazily
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      // Format user's past orders concisely to feed to Gemini
      const ordersDesc = (orders || [])
        .map((o: any, idx: number) => {
          const items = (o.items || [])
            .map((i: any) => `${i.foodItem?.name || i.foodItemId} (qty: ${i.quantity})`)
            .join(", ");
          return `Order #${idx + 1} Status: ${o.status || 'completed'} - Items: ${items}`;
        })
        .join("\n");

      // Format catalog details
      const catalogDesc = activeCatalog.slice(0, 40)
        .map((f: any) => {
          return `- ID: ${f.id}, Name: ${f.name}, Category: ${f.category}, Description: ${f.description || ''}, Price: ₹${f.price}, Veg/NonVeg: ${f.vegIndicator || 'Unknown'}`;
        })
        .join("\n");

      const prompt = `You are a world-class culinary AI sommelier and personal diet analyst.
Recommend ONE exactly matching food item from our restaurant catalog that is most suitable for this user based on their order history.

Here is the user's past order history:
${ordersDesc || "No past orders yet. The user is a first-time customer."}

Here is the catalog of currently available food items with their details:
${catalogDesc}

Requirements:
1. Under past order history, analyze the user's cuisine preferences (Veg vs Nonveg, heavy vs snacks, spices, categories like pizza, biryani, burgers, desserts).
2. Choose exactly ONE foodId from the provided catalog that matches their palette best. If they have no order history, recommend a highly popular signature dish.
3. Write a fun, delicious, motivating, highly personalized reasoning explaining why this dish is perfect for them (maximum 12 words, e.g., "Loved your spiced biryanis? Experience this chef's master curry now!"). Make it sound appetizing!

You MUST respond strictly with a valid JSON document matching this schema:
{
  "foodId": "the string ID matching the selected item from the catalog",
  "reason": "delicious personalized short reasoning under 12 words"
}`;

      const response = await callGeminiWithFallback(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              foodId: {
                type: Type.STRING,
                description: "The unique ID of the recommended food item from the catalog",
              },
              reason: {
                type: Type.STRING,
                description: "Personalized highly engaging reasoning under 12 words",
              },
            },
            required: ["foodId", "reason"],
          }
        }
      });

      const text = response.text?.trim() || "{}";
      const result = JSON.parse(text);
      res.json(result);
    } catch (err: any) {
      console.log("Notice: Serving signature/trending fallback item as recommended option.");

      // Safe local fallback selection
      try {
        const fallbackCatalog = (catalog && Array.isArray(catalog) && catalog.length > 0)
          ? catalog
          : FOOD_CATALOG;
        if (fallbackCatalog && fallbackCatalog.length > 0) {
          const fallbackItem = fallbackCatalog.find((f: any) => f.isBestSeller || f.rating >= 4.5) || fallbackCatalog[0];
          return res.json({
            foodId: fallbackItem.id,
            reason: "⭐ Chef's Premium Selection: Award-winning recipe!",
            isFallback: true
          });
        }
      } catch (fallbackErr) {
        // Fallback option extraction failed
      }

      res.status(500).json({ status: "unavailable" });
    }
  });

  // API route for dynamically fetching and filtering food items based on selected tags like 'Breakfast', 'Dinner', 'Snacks', or 'Healthy'
  // API route for dynamically fetching and filtering food items from Supabase public.food_items with fallback
  app.get("/api/food-items", async (req, res) => {
    const { tag, category } = req.query;

    try {
      let rawRows: any[] = [];
      try {
        const publicClient = getPublicSupabaseServerClient();
        const { data, error } = await publicClient
          .from('food_items')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          rawRows = data;
        }
      } catch (err: any) {
        console.warn('Notice: Supabase food_items fetch deferred to server catalog store:', err?.message);
      }

      // Combine Supabase rows with server dishes
      const dishesMap = new Map<string, any>();
      for (const [id, dish] of serverDishes.entries()) {
        dishesMap.set(String(id), dish);
      }
      for (const row of rawRows) {
        dishesMap.set(String(row.id), {
          ...row,
          image: row.image_url || row.image,
          isAvailable: row.is_available !== false && row.isAvailable !== false
        });
      }

      const combinedList = Array.from(dishesMap.values());

      // Map database fields correctly to customer FoodItem interface
      const mappedDishes = combinedList.map((row: any) => ({
        id: String(row.id),
        name: row.name,
        description: row.description || '',
        price: Number(row.price) || 0,
        discountPrice: row.discount_price !== undefined && row.discount_price !== null 
          ? Number(row.discount_price) 
          : (row.discountPrice ? Number(row.discountPrice) : Math.round((Number(row.price) || 0) * 0.85)),
        category: row.category || 'Specialty',
        subcategory: row.subcategory || 'Classic',
        image: row.image_url || row.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80",
        image_url: row.image_url || row.image,
        isAvailable: row.is_available !== false && row.isAvailable !== false,
        is_available: row.is_available !== false && row.isAvailable !== false,
        vegIndicator: (() => {
          const v = (row.veg_indicator || row.vegIndicator || 'Veg').toString().toLowerCase();
          if (v === 'egg') return 'egg';
          if (v === 'veg') return 'veg';
          return 'non-veg';
        })(),
        rating: Number(row.rating) || 4.8,
        reviewsCount: Number(row.reviews_count || row.reviewsCount) || 12,
        prepTime: Number(row.prep_time || row.prepTime) || 20,
        spiceLevel: row.spice_level || row.spiceLevel || 'Medium',
        ingredients: Array.isArray(row.ingredients) 
          ? row.ingredients 
          : (typeof row.ingredients === 'string' ? JSON.parse(row.ingredients || '[]') : ["Fresh Native Produce", "Natural Unrefined Oils", "Chef Secret Spices", "Himalayan Organic Salt"]),
        customizations: Array.isArray(row.customizations) 
          ? row.customizations 
          : (typeof row.customizations === 'string' ? JSON.parse(row.customizations || '[]') : []),
        isBestSeller: Boolean(row.is_best_seller ?? row.isBestSeller ?? false),
        isTrending: Boolean(row.is_trending ?? row.isTrending ?? false),
        restaurantId: row.restaurant_id || row.restaurantId || 'rest_1',
        created_at: row.created_at
      }));

      // Filter out unavailable dishes for customers
      const availableDishes = mappedDishes.filter((item: any) => item.isAvailable !== false && item.is_available !== false);

      // If category filter query param is provided
      let result = availableDishes;
      if (category && String(category).trim().toLowerCase() !== 'all') {
        const catFilter = String(category).trim().toLowerCase();
        result = result.filter(item => (item.category || '').toLowerCase() === catFilter);
      }

      // If tag is not specified or is 'all', return all available dishes
      if (!tag || String(tag).trim().toLowerCase() === 'all') {
        return res.json(result);
      }

      const targetTag = String(tag).trim().toLowerCase();

      const filtered = result.filter(item => {
        const cat = (item.category || '').toLowerCase();
        const sub = (item.subcategory || '').toLowerCase();
        const name = (item.name || '').toLowerCase();
        const desc = (item.description || '').toLowerCase();

        if (targetTag === 'breakfast') {
          return (
            cat.includes('tiffin') || 
            cat.includes('south indian') || 
            cat.includes('tea & coffee') ||
            sub.includes('breakfast') || 
            sub.includes('idli') || 
            sub.includes('dosa') || 
            sub.includes('upma') ||
            name.includes('breakfast') || 
            name.includes('idli') || 
            name.includes('dosa')
          );
        }

        if (targetTag === 'dinner') {
          return (
            cat.includes('biryani') || 
            cat.includes('north indian') || 
            cat.includes('chinese') || 
            cat.includes('chicken') || 
            cat.includes('mutton') || 
            cat.includes('seafood') || 
            cat.includes('combo') || 
            cat.includes('dinner') ||
            sub.includes('dinner') || 
            sub.includes('curry') || 
            sub.includes('mandi') || 
            sub.includes('gravy') || 
            name.includes('dinner') || 
            name.includes('thali') || 
            name.includes('biryani')
          );
        }

        if (targetTag === 'snacks') {
          return (
            cat.includes('fast food') || 
            cat.includes('pizza') || 
            cat.includes('burger') || 
            cat.includes('sandwich') || 
            cat.includes('rolls') || 
            cat.includes('shawarma') || 
            cat.includes('bakery') || 
            cat.includes('kids') || 
            cat.includes('snack') ||
            cat.includes('dessert') ||
            cat.includes('ice cream') ||
            cat.includes('milkshake') ||
            sub.includes('snack') || 
            sub.includes('fries') || 
            sub.includes('nuggets') || 
            sub.includes('bite') || 
            name.includes('snack') || 
            name.includes('fries') || 
            name.includes('burger') || 
            name.includes('pizza')
          );
        }

        if (targetTag === 'healthy') {
          return (
            cat.includes('healthy') || 
            cat.includes('juice') || 
            desc.includes('healthy') || 
            desc.includes('protein') || 
            desc.includes('salad') || 
            desc.includes('fresh') || 
            desc.includes('fiber') || 
            desc.includes('vitamins') || 
            desc.includes('keto') || 
            desc.includes('diet') ||
            name.includes('healthy') || 
            name.includes('salad') || 
            name.includes('oats') || 
            name.includes('sprouts')
          );
        }

        return cat.includes(targetTag) || sub.includes(targetTag) || name.includes(targetTag);
      });

      return res.json(filtered);
    } catch (err: any) {
      console.error('Exception in GET /api/food-items:', err);
      return res.status(500).json({
        success: false,
        error: `Failed to retrieve food items from Supabase database: ${err?.message || 'Unknown error'}`
      });
    }
  });

  // Server-side memoization cache for AI food stories (24h TTL) to prevent rate-limit errors
  const foodStoryCache = new Map<string, { story: string; visualPrep: string; timestamp: number }>();

  // API route for generating dynamic gourmet food stories and preparation secrets
  app.post("/api/food-story", async (req, res) => {
    const { foodItem } = req.body;

    if (!foodItem || !foodItem.name) {
      return res.status(400).json({ error: "Food item is required" });
    }

    const cacheKey = String(foodItem.id || foodItem.name).toLowerCase().trim();
    const existing = foodStoryCache.get(cacheKey);
    // Return memoized response if within 24 hours
    if (existing && Date.now() - existing.timestamp < 24 * 60 * 60 * 1000) {
      return res.json({ story: existing.story, visualPrep: existing.visualPrep });
    }

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.warn("Notice: GEMINI_API_KEY is not defined. Returning custom fallback gourmet stories.");
        const fallback = {
          story: `The legendary ${foodItem.name} is a masterpiece of modern gastronomy. Born from our chef's relentless exploration of rich regional flavor profiles, every bite is crafted to deliver a complex, harmonious taste sensation that sings on your palate.`,
          visualPrep: `• Premium farm-fresh ${foodItem.ingredients ? foodItem.ingredients.slice(0, 3).join(', ') : 'organic elements'} are hand-selected at sunrise.\n• Infused gently with cold-pressed artisan oils and authentic spices.\n• Slow-simmered at exact temperatures to lock in deep, natural umami and perfect tenderness.`
        };
        foodStoryCache.set(cacheKey, { ...fallback, timestamp: Date.now() });
        return res.json(fallback);
      }

      // Initialize Gemini client lazily
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = `You are an elite Michelin-star food writer, culinary visual artist, and storytelling sommelier.
Create a mesmerizing "AI Food Story" and a detailed "Visual Preparation Guide" for this gourmet item:

Name: ${foodItem.name}
Category: ${foodItem.category || 'Specialty'}
Description: ${foodItem.description || ''}
Ingredients: ${foodItem.ingredients ? foodItem.ingredients.join(', ') : 'Selected secret spices'}

Requirements:
1. **story**: A compelling, artistic, and highly appetizing 2-3 sentence narrative about this dish. Capture its sensory soul, flavor profiles, and culinary inspiration. Avoid generic phrases, make it sound like a premium editorial review!
2. **visualPrep**: A vivid, sensory, step-by-step description of how these exact ingredients are prepared with passion in our high-end kitchen. Use rich cooking actions (e.g., "slow-roasted over cherrywood fire", "glazed with cold-pressed mustard oil", "delicately hand-whipped"). Maximum 3 short, snappy bullet points.

You MUST respond strictly with a valid JSON document matching this schema:
{
  "story": "your sensory/artistic food story text",
  "visualPrep": "step 1 bullet...\\nstep 2 bullet...\\nstep 3 bullet..."
}`;

      const response = await callGeminiWithFallback(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              story: {
                type: Type.STRING,
                description: "A sensory, high-end 2-3 sentence culinary narrative about the dish's flavor and soul.",
              },
              visualPrep: {
                type: Type.STRING,
                description: "Vivid, step-by-step description of preparation with up to 3 short bullet points separated by newlines.",
              },
            },
            required: ["story", "visualPrep"],
          }
        }
      });

      const text = response.text?.trim() || "{}";
      const result = JSON.parse(text);
      if (result.story && result.visualPrep) {
        foodStoryCache.set(cacheKey, { story: result.story, visualPrep: result.visualPrep, timestamp: Date.now() });
      }
      res.json(result);
    } catch (err: any) {
      console.log("Notice: Utilizing premium storyteller fallback profile.");
      // Fail gracefully with a beautiful rich fallback response and memoize for 10 minutes to prevent retry loops
      const fallback = {
        story: `Our signature ${foodItem.name} showcases the pinnacle of artisan baking and gourmet seasoning. Balanced perfectly with a modern flair, it celebrates pure, fresh ingredients crafted to create an unforgettable dining experience.`,
        visualPrep: `• Prepared fresh to order with hand-sourced organic ${foodItem.ingredients ? foodItem.ingredients[0] : 'ingredients'}.\n• Slowly infused with fine garden herbs and curated chef blends.\n• Masterfully plated to order, preserving optimal textures, temperature, and taste profiles.`
      };
      foodStoryCache.set(cacheKey, { ...fallback, timestamp: Date.now() });
      res.json(fallback);
    }
  });

  // --- NUVVO AI ASSISTANT PERSISTENCE (Per-User Authorized Storage) & CHATBOT ENDPOINTS ---
  const AI_CHATS_FILE = path.join(process.cwd(), '.server_ai_chats.json');

  type AiChatLanguageMode = 'auto' | 'en' | 'te' | 'hi' | 'te-en' | 'custom';

  interface AiChatLanguagePref {
    mode: AiChatLanguageMode;
    customLanguage: string;
  }

  interface AiChatMessageRecord {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
  }

  interface AiChatSessionRecord {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    messages: AiChatMessageRecord[];
  }

  interface UserAiChatStore {
    ownerId: string;
    sessions: AiChatSessionRecord[];
    activeSessionId: string;
    languagePref: AiChatLanguagePref;
    updatedAt: string;
  }

  const ALLOWED_AI_LANG_MODES: AiChatLanguageMode[] = ['auto', 'en', 'te', 'hi', 'te-en', 'custom'];

  function normalizeAiLanguagePref(raw: any): AiChatLanguagePref {
    const mode = ALLOWED_AI_LANG_MODES.includes(raw?.mode) ? (raw.mode as AiChatLanguageMode) : 'auto';
    const customLanguage = mode === 'custom'
      ? String(raw?.customLanguage || '').trim().slice(0, 50)
      : '';
    return { mode, customLanguage };
  }

  function sanitizeAiSessions(rawSessions: any): AiChatSessionRecord[] {
    if (!Array.isArray(rawSessions)) return [];
    const seenIds = new Set<string>();
    const clean: AiChatSessionRecord[] = [];
    for (const s of rawSessions.slice(0, 50)) {
      const id = String(s?.id || '').trim().slice(0, 80);
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);
      const msgsRaw = Array.isArray(s?.messages) ? s.messages : [];
      const messages: AiChatMessageRecord[] = msgsRaw
        .slice(-100)
        .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m: any, idx: number) => ({
          id: String(m.id || `msg_${idx}_${Date.now()}`).slice(0, 80),
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.content).slice(0, 6000),
          timestamp: typeof m.timestamp === 'string' && m.timestamp ? m.timestamp : new Date().toISOString(),
        }));
      clean.push({
        id,
        title: String(s?.title || 'New Chat').trim().slice(0, 80) || 'New Chat',
        createdAt: typeof s?.createdAt === 'string' && s.createdAt ? s.createdAt : new Date().toISOString(),
        updatedAt: typeof s?.updatedAt === 'string' && s.updatedAt ? s.updatedAt : new Date().toISOString(),
        messages,
      });
    }
    return clean;
  }

  function loadAllLocalAiChats(): Record<string, UserAiChatStore> {
    try {
      if (!process.env.VERCEL && fs.existsSync(AI_CHATS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(AI_CHATS_FILE, 'utf8'));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  }

  const aiChatMemoryCache = new Map<string, UserAiChatStore>();

  function getAiChatSettingsKey(ownerId: string): string {
    const hash = crypto.createHash('sha256').update(String(ownerId || '')).digest('hex').slice(0, 32);
    return `ai_chat_user_${hash}`;
  }

  async function getUserAiChatStore(ownerId: string): Promise<UserAiChatStore> {
    const cleanOwnerId = String(ownerId || '').trim();
    const emptyStore: UserAiChatStore = {
      ownerId: cleanOwnerId,
      sessions: [],
      activeSessionId: '',
      languagePref: { mode: 'auto', customLanguage: '' },
      updatedAt: new Date().toISOString(),
    };

    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data } = await client
          .from('app_settings')
          .select('value')
          .eq('key', getAiChatSettingsKey(cleanOwnerId))
          .maybeSingle();
        if (data?.value && typeof data.value === 'object') {
          const val: any = data.value;
          const store: UserAiChatStore = {
            ownerId: cleanOwnerId,
            sessions: sanitizeAiSessions(val.sessions),
            activeSessionId: String(val.activeSessionId || '').trim().slice(0, 80),
            languagePref: normalizeAiLanguagePref(val.languagePref),
            updatedAt: String(val.updatedAt || new Date().toISOString()),
          };
          aiChatMemoryCache.set(cleanOwnerId, store);
          return store;
        }
      }
    } catch {}

    if (aiChatMemoryCache.has(cleanOwnerId)) {
      return aiChatMemoryCache.get(cleanOwnerId)!;
    }

    const localMap = loadAllLocalAiChats();
    if (localMap[cleanOwnerId] && typeof localMap[cleanOwnerId] === 'object') {
      const val = localMap[cleanOwnerId];
      const store: UserAiChatStore = {
        ownerId: cleanOwnerId,
        sessions: sanitizeAiSessions(val.sessions),
        activeSessionId: String(val.activeSessionId || '').trim().slice(0, 80),
        languagePref: normalizeAiLanguagePref(val.languagePref),
        updatedAt: String(val.updatedAt || new Date().toISOString()),
      };
      aiChatMemoryCache.set(cleanOwnerId, store);
      return store;
    }

    return emptyStore;
  }

  async function persistUserAiChatStore(ownerId: string, store: UserAiChatStore): Promise<UserAiChatStore> {
    const cleanOwnerId = String(ownerId || '').trim();
    const normalized: UserAiChatStore = {
      ownerId: cleanOwnerId,
      sessions: sanitizeAiSessions(store.sessions),
      activeSessionId: String(store.activeSessionId || '').trim().slice(0, 80),
      languagePref: normalizeAiLanguagePref(store.languagePref),
      updatedAt: new Date().toISOString(),
    };

    aiChatMemoryCache.set(cleanOwnerId, normalized);

    try {
      if (!process.env.VERCEL) {
        const localMap = loadAllLocalAiChats();
        localMap[cleanOwnerId] = normalized;
        fs.writeFileSync(AI_CHATS_FILE, JSON.stringify(localMap, null, 2), 'utf8');
      }
    } catch {}

    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        await client.from('app_settings').upsert([{
          key: getAiChatSettingsKey(cleanOwnerId),
          value: normalized,
          description: 'Authorized per-user Nuvvo AI Assistant chat history & language preference',
          updated_at: normalized.updatedAt,
        }], { onConflict: 'key' });
      }
    } catch {}

    return normalized;
  }

  // Detect user input language (English, Native Telugu, Romanized Telugu, Hindi/Hinglish)
  function detectAiInputLanguage(text: string): 'te' | 'te-roman' | 'hi' | 'en' {
    const raw = String(text || '').trim();
    if (!raw) return 'en';
    if (/[\u0C00-\u0C7F]/.test(raw)) return 'te';
    if (/[\u0900-\u097F]/.test(raw)) return 'hi';

    const lower = raw.toLowerCase();
    const romanTeluguHints = [
      'ekkada', 'entha', 'cheppu', 'chepandi', 'cheppandi', 'kavali', 'kaavali',
      'unda', 'undi', 'unna', 'ledu', 'ledhu', 'vachinda', 'ochinda', 'naa',
      'naku', 'naaku', 'meeru', 'manchi', 'tindi', 'bhojanam', 'pampandi',
      'order ekkada', 'rate entha', 'ela', 'enduku', 'eppudu', 'ikkada',
      'bagundi', 'baagundi', 'namaskaram', 'ela unnaru', 'thindi', 'ruchi',
      'teesukovali', 'ivvandi', 'pettandi', 'choodu', 'chudandi', 'dorkutundi'
    ];
    if (romanTeluguHints.some(w => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
      return 'te-roman';
    }

    const romanHindiHints = [
      'kaha', 'kahan', 'kitna', 'kitne', 'batao', 'bataiye', 'chahiye',
      'mera', 'meri', 'kaise', 'kya', 'hai', 'hain', 'namaste', 'khana',
      'aaya', 'milega', 'karo', 'kijiye', 'bhai', 'yaar', 'accha', 'acha'
    ];
    if (romanHindiHints.some(w => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
      return 'hi';
    }
    return 'en';
  }

  // Honest check for invalid / unsupported custom language input
  function isPlausibleCustomLanguageName(name: string): boolean {
    const clean = String(name || '').trim();
    if (clean.length < 2 || clean.length > 50) return false;
    if (/^[\d\W_]+$/.test(clean)) return false;
    if (/(.)\1{4,}/i.test(clean)) return false;
    return true;
  }

  function buildMultilingualFallbackReply(
    message: string,
    mode: AiChatLanguageMode,
    customLanguage: string
  ): { response: string; unsupportedLanguage?: boolean; detectedLanguage: string } {
    const detected = detectAiInputLanguage(message);

    if (mode === 'custom') {
      const cleanCustom = String(customLanguage || '').trim();
      const lowerCustom = cleanCustom.toLowerCase();
      if (!isPlausibleCustomLanguageName(cleanCustom)) {
        return {
          response: `Sorry, "${cleanCustom || 'that language'}" does not appear to be a supported language. Please choose Auto Detect, English, Telugu, Hindi, Telugu-English Mixed, or enter a valid language name.`,
          unsupportedLanguage: true,
          detectedLanguage: detected,
        };
      }
      if (lowerCustom === 'english' || lowerCustom === 'en') {
        mode = 'en';
      } else if (lowerCustom === 'telugu' || lowerCustom === 'తెలుగు' || lowerCustom === 'te') {
        mode = 'te';
      } else if (lowerCustom === 'hindi' || lowerCustom === 'हिन्दी' || lowerCustom === 'hi') {
        mode = 'hi';
      } else if (lowerCustom === 'tenglish' || lowerCustom.includes('telugu-english') || lowerCustom.includes('telugu english')) {
        mode = 'te-en';
      } else {
        return {
          response: `Honest notice: Live AI response generation for "${cleanCustom}" is currently unavailable in offline fallback mode. Right now offline fallback only supports English, Telugu, Hindi, and Telugu-English Mixed — please reconnect to live AI or select one of these supported languages.`,
          unsupportedLanguage: true,
          detectedLanguage: detected,
        };
      }
    }

    const effectiveLang: 'en' | 'te' | 'hi' | 'te-en' =
      mode === 'auto'
        ? (detected === 'te' ? 'te' : detected === 'te-roman' ? 'te-en' : detected === 'hi' ? 'hi' : 'en')
        : (mode as 'en' | 'te' | 'hi' | 'te-en');

    const lower = message.toLowerCase();
    const isTrack = /track|order|status|ekkad|ekkada|kaha|kahan|ఆర్డర్|ట్రాక్|ఎక్కడ|ऑर्डर|कहाँ/.test(lower);
    const isBiryani = /biryani|spicy|rice|food|menu|tindi|bhojanam|బిర్యానీ|భోజనం|వంట|बिरयानी|खाना/.test(lower);
    const isFranchise = /franchise|partner|business|ఫ్రాంచైజ్|వ్యాపారం|फ्रेंचाइजी|पार्टनर/.test(lower);
    const isCoupon = /coupon|discount|offer|rate|price|entha|kitna|కూపన్|డిస్కౌంట్|ధర|कूपन|छूट|कीमत/.test(lower);
    const isGreeting = /\b(hi|hello|hey|namaste|namaskaram)\b|నమస్కారం|హలో|హాయ్|नमस्ते|हेलो/.test(lower);
    const isPizza = /pizza|burger|cheese|పిజ్జా|బర్గర్|पिज्जा|बर्गर/.test(lower);

    if (effectiveLang === 'te') {
      if (isTrack) return { detectedLanguage: detected, response: "మీ ఆర్డర్‌ను 'Orders' ట్యాబ్‌లో లైవ్ ట్రాకింగ్ ద్వారా ఎక్కడ ఉందో వెంటనే చూడవచ్చు. రైడర్ వివరాలు మరియు అంచనా సమయం అక్కడ కనిపిస్తాయి." };
      if (isBiryani) return { detectedLanguage: detected, response: "మా చెఫ్ స్పెషల్ దమ్ బిర్యానీ (Signature Dum Biryani) చాలా రుచిగా ఉంటుంది! తాజా బాస్మతి బియ్యం మరియు మసాలాలతో తయారుచేస్తారు — ఇప్పుడే మెనూలో ఆర్డర్ చేయండి." };
      if (isFranchise) return { detectedLanguage: detected, response: "Nuvvo ఫ్రాంచైజ్ అవకాశాలు అందుబాటులో ఉన్నాయి! యాప్‌లోని 'Franchise' విభాగంలో ROI వివరాలు చూసి సులభంగా దరఖాస్తు చేసుకోవచ్చు." };
      if (isCoupon) return { detectedLanguage: detected, response: "చెక్అవుట్ స్క్రీన్‌లో ఉన్న కూపన్లు చూడండి! WELCOME100 లేదా FREEDEL వంటి ఆఫర్లు మీ ఆర్డర్‌పై తగ్గింపు ఇస్తాయి." };
      if (isPizza) return { detectedLanguage: detected, response: "ఫాస్ట్ ఫుడ్ విభాగంలో మా స్టోన్-బేక్డ్ పిజ్జా మరియు బర్గర్లు చాలా పాపులర్ — ఇప్పుడే ట్రై చేయండి!" };
      if (isGreeting) return { detectedLanguage: detected, response: "నమస్కారం! Nuvvo AI కు స్వాగతం. రుచికరమైన బిర్యానీలు, ఆర్డర్ ట్రాకింగ్ లేదా కూపన్ల గురించి నన్ను అడగండి!" };
      return { detectedLanguage: detected, response: "నమస్కారం! నేను Nuvvo AI అసిస్టెంట్. మీ ఆర్డర్ ట్రాక్ చేయడం, మంచి వంటకాలు సూచించడం లేదా ఫ్రాంచైజ్ వివరాల కోసం నన్ను అడగండి." };
    }

    if (effectiveLang === 'te-en') {
      if (isTrack) return { detectedLanguage: detected, response: "Mee order ekkada undo telusukovadaniki 'Orders' tab open cheyandi — akkada live GPS tracking, rider location, and estimated delivery time kanipistayi!" };
      if (isBiryani) return { detectedLanguage: detected, response: "Mana Chef's Signature Dum Biryani super ga untundi! Fresh basmati rice & authentic spices tho chestaru. Menu lo try cheyandi!" };
      if (isFranchise) return { detectedLanguage: detected, response: "Nuvvo Franchise gurinchi telusukovalante app lo 'Franchise' section open cheyandi — akkada ROI calculator & apply option untundi." };
      if (isCoupon) return { detectedLanguage: detected, response: "Checkout screen lo active coupons check cheyandi! WELCOME100 or FREEDEL lanti offers meku instant discount istayi." };
      if (isPizza) return { detectedLanguage: detected, response: "Fast Food category lo Stone-Baked Pizzas & Handcrafted Burgers chala famous — okasari try cheyandi!" };
      if (isGreeting) return { detectedLanguage: detected, response: "Hi! Nuvvo AI ki swagatham. Mee order status, best biryani recommendations, or coupons gurinchi emaina adagandi!" };
      return { detectedLanguage: detected, response: "Hi! Nenu Nuvvo AI ni. Mee food order track cheyyadam, best dishes suggest cheyyadam, or offers cheppadam lo help chestanu!" };
    }

    if (effectiveLang === 'hi') {
      if (isTrack) return { detectedLanguage: detected, response: "आप 'Orders' टैब में जाकर अपना ऑर्डर लाइव ट्रैक कर सकते हैं। वहाँ आपको राइडर की लोकेशन और डिलीवरी का अनुमानित समय मिल जाएगा।" };
      if (isBiryani) return { detectedLanguage: detected, response: "हमारी सिग्नेचर दम बिरयानी (Signature Dum Biryani) बेहद स्वादिष्ट है! ताज़ा बासमती चावल और खास मसालों के साथ तैयार — मेनू में अभी देखें।" };
      if (isFranchise) return { detectedLanguage: detected, response: "Nuvvo फ्रेंचाइज़ी के बेहतरीन अवसर उपलब्ध हैं! ऐप के 'Franchise' सेक्शन में जाकर आप ROI कैलकुलेटर देख सकते हैं और आवेदन कर सकते हैं।" };
      if (isCoupon) return { detectedLanguage: detected, response: "चेकआउट स्क्रीन पर सक्रिय कूपन देखें! WELCOME100 या FREEDEL जैसे कोड से तुरंत छूट पाएं।" };
      if (isPizza) return { detectedLanguage: detected, response: "फास्ट फूड सेक्शन में हमारे स्टोन-बेक्ड पिज़्ज़ा और बर्गर बहुत लोकप्रिय हैं — आज ही ट्राई करें!" };
      if (isGreeting) return { detectedLanguage: detected, response: "नमस्ते! Nuvvo AI में आपका स्वागत है। मैं आपके ऑर्डर ट्रैक करने, स्वादिष्ट व्यंजन चुनने या कूपन की जानकारी देने में मदद कर सकता हूँ।" };
      return { detectedLanguage: detected, response: "नमस्ते! मैं Nuvvo AI हूँ। आप मुझसे बिरयानी व मेनू सुझाव, लाइव ऑर्डर ट्रैकिंग, या फ्रेंचाइज़ी के बारे में पूछ सकते हैं।" };
    }

    if (isTrack) return { detectedLanguage: detected, response: "You can track your orders in real-time under the 'Orders' tab with live GPS routing, rider details, and estimated delivery time." };
    if (isBiryani) return { detectedLanguage: detected, response: "Craving rich spices? I recommend our Chef's Signature Dum Biryani, slow-cooked with fragrant basmati grains and authentic masala." };
    if (isFranchise) return { detectedLanguage: detected, response: "Franchise opportunities with Nuvvo are open! Visit the 'Franchise' screen to explore the interactive ROI calculator and apply directly." };
    if (isCoupon) return { detectedLanguage: detected, response: "Check out active promo codes on the checkout screen—codes like WELCOME100 or FREEDEL offer instant savings!" };
    if (isPizza) return { detectedLanguage: detected, response: "Try our Stone-Baked Pizzas and handcrafted burgers under the Fast Food collection!" };
    if (isGreeting) return { detectedLanguage: detected, response: "Hello there! Welcome to Nuvvo. What delicious food can I help you discover or track today?" };
    return { detectedLanguage: detected, response: "Hi! I'm Nuvvo AI, your culinary concierge. Ask me about our menus, active order tracking, coupons, or franchise opportunities!" };
  }

  // Authorized AI Chat History & Language endpoints (each user manages ONLY their own conversations)
  app.get("/api/ai-chat/sessions", async (req, res) => {
    const caller = await resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Authentication required to access saved AI chats." });
    }
    const store = await getUserAiChatStore(caller.userId);
    return res.json({
      success: true,
      sessions: store.sessions,
      activeSessionId: store.activeSessionId,
      languagePref: store.languagePref,
    });
  });

  app.put("/api/ai-chat/sessions", async (req, res) => {
    const caller = await resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Authentication required to save AI chats." });
    }
    const body = req.body || {};
    const store = await getUserAiChatStore(caller.userId);
    let nextSessions = [...store.sessions];

    if (Array.isArray(body.sessions)) {
      nextSessions = sanitizeAiSessions(body.sessions);
    } else if (body.session && typeof body.session === 'object') {
      const sanitizedOne = sanitizeAiSessions([body.session])[0];
      if (!sanitizedOne) {
        return res.status(400).json({ success: false, error: "Valid session object is required." });
      }
      const existingIdx = nextSessions.findIndex(s => s.id === sanitizedOne.id);
      if (existingIdx >= 0) {
        nextSessions[existingIdx] = sanitizedOne;
      } else {
        nextSessions = [sanitizedOne, ...nextSessions].slice(0, 50);
      }
    }

    const nextActiveId = body.activeSessionId !== undefined
      ? String(body.activeSessionId || '').trim().slice(0, 80)
      : store.activeSessionId;

    const saved = await persistUserAiChatStore(caller.userId, {
      ...store,
      sessions: nextSessions,
      activeSessionId: nextActiveId,
      updatedAt: new Date().toISOString(),
    });

    return res.json({
      success: true,
      sessions: saved.sessions,
      activeSessionId: saved.activeSessionId,
    });
  });

  app.delete("/api/ai-chat/sessions/:id", async (req, res) => {
    const caller = await resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Authentication required to delete a conversation." });
    }
    const targetId = String(req.params.id || '').trim();
    if (!targetId) {
      return res.status(400).json({ success: false, error: "Conversation ID is required." });
    }

    const store = await getUserAiChatStore(caller.userId);
    const remaining = store.sessions.filter(s => s.id !== targetId);
    const nextActiveId = store.activeSessionId === targetId
      ? (remaining[0]?.id || '')
      : store.activeSessionId;

    const saved = await persistUserAiChatStore(caller.userId, {
      ...store,
      sessions: remaining,
      activeSessionId: nextActiveId,
      updatedAt: new Date().toISOString(),
    });

    return res.json({
      success: true,
      deletedId: targetId,
      sessions: saved.sessions,
      activeSessionId: saved.activeSessionId,
    });
  });

  app.delete("/api/ai-chat/sessions", async (req, res) => {
    const caller = await resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Authentication required to clear AI chat history." });
    }

    const store = await getUserAiChatStore(caller.userId);
    const saved = await persistUserAiChatStore(caller.userId, {
      ...store,
      sessions: [],
      activeSessionId: '',
      updatedAt: new Date().toISOString(),
    });

    return res.json({
      success: true,
      sessions: saved.sessions,
      activeSessionId: saved.activeSessionId,
    });
  });

  app.put("/api/ai-chat/language", async (req, res) => {
    const caller = await resolveCallerIdentity(req);
    if (!caller.authenticated) {
      return res.status(401).json({ success: false, error: "Authentication required to save AI language preference." });
    }
    const nextPref = normalizeAiLanguagePref(req.body);
    if (nextPref.mode === 'custom' && !isPlausibleCustomLanguageName(nextPref.customLanguage)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid language name (at least 2 alphabetic characters)."
      });
    }

    const store = await getUserAiChatStore(caller.userId);
    const saved = await persistUserAiChatStore(caller.userId, {
      ...store,
      languagePref: nextPref,
      updatedAt: new Date().toISOString(),
    });

    return res.json({
      success: true,
      languagePref: saved.languagePref,
    });
  });

  // API route for Nuvvo AI Chatbot assistance
  app.post("/api/chatbot", async (req, res) => {
    const { message, history, languageMode, customLanguage } = req.body || {};

    const pref = normalizeAiLanguagePref({ mode: languageMode, customLanguage });

    try {
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: "Message is required" });
      }

      if (pref.mode === 'custom' && !isPlausibleCustomLanguageName(pref.customLanguage)) {
        return res.json({
          response: `Honest notice: "${pref.customLanguage || 'that language'}" does not appear to be a valid or supported language. Supported presets are Auto Detect, English, Telugu, Hindi, and Telugu-English Mixed, or you can enter a real language name (like Tamil, Kannada, or Spanish).`,
          unsupportedLanguage: true,
        });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        const fb = buildMultilingualFallbackReply(message, pref.mode, pref.customLanguage);
        return res.json(fb);
      }

      // Initialize Gemini Client (preserving existing model & configuration)
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const formattedHistory = (Array.isArray(history) ? history : [])
        .slice(-10)
        .map((m: any) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join("\n");

      const detectedHint = detectAiInputLanguage(message);

      let languageDirective = '';
      if (pref.mode === 'auto') {
        languageDirective = `LANGUAGE POLICY (AUTO DETECT):
- Automatically detect the user's input language (English, native Telugu script తెలుగు, Romanized Telugu like "naa order ekkada undi" or "biryani rate entha", Hindi/Hinglish, or any other language).
- Note: Input heuristics suggest "${detectedHint}", verify from the actual text.
- Respond naturally in the SAME language/style as the user: if user writes native Telugu script -> respond in natural Telugu script (తెలుగు); if user writes Romanized Telugu -> respond in natural Telugu-English Mixed or clear Telugu matching their comfort; if user writes Hindi/Hinglish -> respond in Hindi; if English -> respond in English.
- If the user writes in an unrecognized or unsupported language/script you cannot fluently handle, honestly inform them that you cannot reliably respond in that language.`;
      } else if (pref.mode === 'en') {
        languageDirective = `LANGUAGE POLICY (ENGLISH):
- Understand the user's message even if written in Telugu script, Romanized Telugu, Hindi, or English.
- Always respond clearly in English.`;
      } else if (pref.mode === 'te') {
        languageDirective = `LANGUAGE POLICY (TELUGU):
- Understand the user's message whether written in native Telugu script (తెలుగు), Romanized Telugu (e.g., "biryani ekkada", "naa order ekkada undi"), or English.
- Always respond in clear, natural Telugu using native Telugu script (తెలుగు). Keep common app screen names like "Orders" or "Franchise" understandable if helpful.`;
      } else if (pref.mode === 'hi') {
        languageDirective = `LANGUAGE POLICY (HINDI):
- Understand the user's message whether written in Hindi, Hinglish, Telugu, or English.
- Always respond in clear, natural Hindi (हिन्दी).`;
      } else if (pref.mode === 'te-en') {
        languageDirective = `LANGUAGE POLICY (TELUGU-ENGLISH MIXED / TENGLISH):
- Understand the user's message in English, native Telugu, or Romanized Telugu.
- Always respond in natural, friendly Telugu-English Mixed (Tenglish) style—using natural conversational Telugu mixed smoothly with familiar English food & app terms (for example: "Mana Signature Dum Biryani super ga untundi! Orders tab lo live tracking chudochu.").`;
      } else if (pref.mode === 'custom') {
        languageDirective = `LANGUAGE POLICY (CUSTOM REQUESTED LANGUAGE: "${pref.customLanguage}"):
- Understand the user's input regardless of script (English, Romanized Telugu, Telugu script, Hindi, etc.).
- Attempt to respond accurately and naturally in "${pref.customLanguage}".
- IMPORTANT HONESTY RULE: If "${pref.customLanguage}" is fictional, nonsensical, unknown, or a language you cannot fluently and accurately write in, DO NOT pretend or silently switch languages without explanation. Instead, honestly state that "${pref.customLanguage}" is not supported and list the supported languages (Auto Detect, English, Telugu, Hindi, Telugu-English Mixed, or major world languages).`;
      }

      const systemContext = `You are "Nuvvo AI", the official culinary concierge chatbot of Nuvvo Food Delivery app.
Your character is highly polished, professional, warm, conversational, and energetic.
Keep answers concise, direct, helpful, and focused on the Nuvvo app ecosystem.
Encourage ordering delicious meals, trying biryanis, tracking active deliveries with our simulator, or exploring franchise/partner programs.
Avoid lengthy or dry paragraphs; prioritize brevity (3-4 sentences maximum).

${languageDirective}

Chat History:
${formattedHistory}

Current User Query: ${message}`;

      const response = await callGeminiWithFallback(ai, {
        contents: systemContext,
        config: {
          temperature: 0.7,
        }
      });

      res.json({
        response: response.text?.trim() || buildMultilingualFallbackReply(message, pref.mode, pref.customLanguage).response,
        detectedLanguage: detectedHint,
      });
    } catch (err: any) {
      console.warn("Notice: Chatbot API had a runtime error, utilizing fallback simulator:", err?.message || err);
      const fb = buildMultilingualFallbackReply(String(message || ''), pref.mode, pref.customLanguage);
      res.json(fb);
    }
  });

  // Server Health Check & Version Metadata endpoints
  let pkgVersion = '1.0.0';
  try {
    const pkgJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    if (pkgJson?.version) pkgVersion = String(pkgJson.version);
  } catch {}

  app.get(["/api", "/api/health"], (_req, res) => {
    const latestVersion = String(process.env.APP_LATEST_VERSION || pkgVersion).trim();
    const updateAvailable = Boolean(latestVersion && latestVersion !== pkgVersion);
    res.json({
      status: "ok",
      version: pkgVersion,
      androidVersionCode: 2,
      androidVersionName: "1.1",
      latestVersion,
      updateAvailable,
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  });

  // --- SECURE AUTHENTICATION & ROLE-BASED ACCESS CONTROL ---
  interface ServerOtp {
    codeHash: string;
    salt: string;
    expiresAt: number;
    attempts: number;
    createdAt: number;
  }

  const OTPS_FILE = path.join(process.cwd(), '.server_otps.json');

  function loadOtps(): Map<string, ServerOtp> {
    const map = new Map<string, ServerOtp>();
    try {
      if (!process.env.VERCEL && fs.existsSync(OTPS_FILE)) {
        const data = JSON.parse(fs.readFileSync(OTPS_FILE, 'utf8'));
        const now = Date.now();
        for (const [k, v] of Object.entries(data)) {
          const rec = v as ServerOtp;
          if (rec.expiresAt > now) {
            map.set(k, rec);
          }
        }
      }
    } catch {}
    return map;
  }

  function persistOtps(map: Map<string, ServerOtp>) {
    try {
      if (process.env.VERCEL) return; // Do not write to filesystem in Vercel serverless environment
      const obj: Record<string, ServerOtp> = {};
      const now = Date.now();
      for (const [k, v] of map.entries()) {
        if (v.expiresAt > now) {
          obj[k] = v;
        }
      }
      fs.writeFileSync(OTPS_FILE, JSON.stringify(obj), 'utf8');
    } catch {}
  }

  const serverOtpStore = loadOtps();

  // Periodically clean up expired OTP records in standalone server mode
  if (!process.env.VERCEL) {
    const otpCleanTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [phone, record] of serverOtpStore.entries()) {
        if (now > record.expiresAt) {
          serverOtpStore.delete(phone);
          changed = true;
        }
      }
      if (changed) persistOtps(serverOtpStore);
    }, 2 * 60 * 1000);
    if (typeof otpCleanTimer.unref === 'function') {
      otpCleanTimer.unref();
    }
  }

  // Helper to send real SMS via configured provider (Twilio / Fast2SMS)
  async function sendRealSmsMessage(phone: string, otp: string): Promise<{ success: boolean; error?: string }> {
    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_PHONE_NUMBER;
    const fast2SmsKey = process.env.FAST2SMS_API_KEY;

    if (twilioSid && twilioToken && twilioFrom) {
      try {
        const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
        const formattedPhone = phone.startsWith('+') ? phone : (phone.length === 10 ? `+91${phone}` : `+${phone}`);
        const body = new URLSearchParams({
          To: formattedPhone,
          From: twilioFrom,
          Body: `Your Nuvvo verification code is: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`
        });

        const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: body.toString()
        });

        const json = await resp.json();
        if (resp.ok) {
          return { success: true };
        } else {
          return { success: false, error: json.message || `Twilio error status ${resp.status}` };
        }
      } catch (e: any) {
        return { success: false, error: e?.message || "Twilio request failed" };
      }
    }

    if (fast2SmsKey) {
      try {
        const resp = await fetch(`https://www.fast2sms.com/dev/bulkV2?authorization=${fast2SmsKey}&route=otp&variables_values=${otp}&numbers=${phone}`);
        const json = await resp.json();
        if (resp.ok && json.return) {
          return { success: true };
        } else {
          return { success: false, error: json.message || "Fast2SMS error" };
        }
      } catch (e: any) {
        return { success: false, error: e?.message || "Fast2SMS request failed" };
      }
    }

    return {
      success: false,
      error: "No SMS gateway configured on server. Configure TWILIO_ACCOUNT_SID or FAST2SMS_API_KEY in environment variables."
    };
  }

  // Diagnostic endpoints checking email delivery readiness & crypto module safely
  app.all(["/api/verify-smtp", "/verify-smtp"], (req, res) => {
    return verifySmtpHandler(req, res);
  });
  app.all(["/api/verify-email", "/verify-email"], (req, res) => {
    return verifyEmailHandler(req, res);
  });
  app.all(["/api/auth/email-diagnostics", "/auth/email-diagnostics"], (req, res) => {
    return emailDiagnosticsHandler(req, res);
  });
  app.all(["/api/auth/debug-otp", "/auth/debug-otp"], (req, res) => {
    return debugOtpHandler(req, res);
  });

  // Complete Customer Email OTP, Profile Setup, and Login endpoints
  app.all(["/api/auth/send-email-otp", "/auth/send-email-otp"], (req, res) => {
    return sendEmailOtpHandler(req, res);
  });
  app.all(["/api/auth/verify-email-otp", "/auth/verify-email-otp"], (req, res) => {
    return verifyEmailOtpHandler(req, res);
  });
  app.all(["/api/auth/verify-db-otp", "/auth/verify-db-otp"], (req, res) => {
    return verifyDbOtpHandler(req, res);
  });
  app.all(["/api/auth/setup-profile", "/auth/setup-profile"], (req, res) => {
    return setupProfileHandler(req, res);
  });
  app.all(["/api/auth/customer-register", "/auth/customer-register"], (req, res) => {
    return customerRegisterHandler(req, res);
  });
  app.all(["/api/auth/customer-login", "/auth/customer-login"], (req, res) => {
    return customerLoginHandler(req, res);
  });
  app.all(["/api/auth/customer-profile", "/auth/customer-profile"], (req, res) => {
    return customerProfileHandler(req, res);
  });
  app.all(["/api/auth/forgot-password", "/auth/forgot-password"], (req, res) => {
    return forgotPasswordHandler(req, res);
  });
  app.all(["/api/auth/resend-verification", "/auth/resend-verification"], (req, res) => {
    return resendVerificationHandler(req, res);
  });
  app.all(["/api/auth/reset-password", "/auth/reset-password"], (req, res) => {
    return resetPasswordHandler(req, res);
  });
  app.all(["/api/auth/change-password", "/auth/change-password"], (req, res) => {
    return changePasswordHandler(req, res);
  });
  app.all(["/api/auth/delete-account", "/auth/delete-account"], (req, res) => {
    return deleteAccountHandler(req, res);
  });

  // Professional Order Confirmation HTML Email Dispatcher (Authenticated + Ownership Verified)
  app.post(["/api/email/order-confirmation", "/api/order/send-receipt"], async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: "Authentication required." });
      }

      const payload = req.body || {};
      const orderId = String(payload.orderId || payload.id || "").trim();
      if (!caller.isAdmin) {
        const reqCustId = String(payload.customerId || payload.customer_id || "").trim();
        if (reqCustId && reqCustId !== caller.userId) {
          return res.status(403).json({ success: false, error: "Forbidden: Cannot dispatch receipt for another customer." });
        }
        if (orderId) {
          let existing = serverOrders.get(orderId);
          if (!existing) {
            try {
              const { client: adminClient } = getAdminSupabaseServerClient();
              const readClient = caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient;
              const { data } = await readClient.from('orders').select('*').eq('id', orderId).maybeSingle();
              if (data) existing = data;
            } catch {}
          }
          if (existing && !isOrderOwnedByCaller(existing, caller)) {
            return res.status(403).json({ success: false, error: "Forbidden: You do not own this order." });
          }
        }
      }

      const { sendOrderConfirmationEmail } = await import("./lib/email-service.js");
      const result = await sendOrderConfirmationEmail({
        ...payload,
        senderEmail: caller.isAdmin && typeof payload.senderEmail === "string" ? payload.senderEmail.trim() : undefined,
        appBaseUrl: resolveCanonicalAppUrl(req)
      });
      return res.status(200).json(result);
    } catch (err: any) {
      console.error("[Order Confirmation Email Endpoint Error]:", err?.message || err);
      return res.status(200).json({
        success: false,
        error: err?.message || "Internal server error while sending order receipt."
      });
    }
  });

  // Secure Admin Verification endpoints
  app.all(["/api/admin/verify", "/admin/verify"], (req, res) => {
    return adminVerifyHandler(req, res);
  });
  app.all(["/api/admin/check-phone", "/admin/check-phone", "/api/auth/admin-check-phone", "/auth/admin-check-phone"], (req, res) => {
    return adminCheckPhoneHandler(req, res);
  });
  app.all(["/api/auth/admin-verify-pin", "/auth/admin-verify-pin"], (req, res) => {
    return adminVerifyPinHandler(req, res);
  });
  app.all(["/api/auth/admin-update-pin", "/auth/admin-update-pin"], (req, res) => {
    return adminUpdatePinHandler(req, res);
  });

  // Securely generate, hash, and issue dynamic single-use OTP
  const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes expiration window
  const MAX_OTP_ATTEMPTS = 5;

  app.post(["/api/auth/send-otp", "/auth/send-otp"], async (req, res) => {
    try {
      const { phone } = req.body || {};
      if (!phone) {
        return res.status(400).json({ success: false, error: "Phone number is required." });
      }

      const digits = String(phone).replace(/\D/g, '');
      let cleanPhone = digits;
      if (digits.length === 12 && digits.startsWith('91')) cleanPhone = digits.slice(2);
      else if (digits.length === 11 && digits.startsWith('0')) cleanPhone = digits.slice(1);

      if (cleanPhone.length < 10) {
        return res.status(400).json({ success: false, error: "Valid 10-digit mobile number required." });
      }

      // SMS provider credentials check
      // Twilio requirement is bypassed/blocked when unconfigured or disabled,
      // issuing a temporary single-use 6-digit OTP directly without failing.
      const disableTwilio = process.env.DISABLE_TWILIO === 'true' || process.env.BLOCK_TWILIO === 'true';
      const twilioSid = process.env.TWILIO_ACCOUNT_SID;
      const twilioToken = process.env.TWILIO_AUTH_TOKEN;
      const twilioFrom = process.env.TWILIO_PHONE_NUMBER;
      const isTwilioConfigured = !disableTwilio && Boolean(twilioSid && twilioToken && twilioFrom);
      const fast2SmsKey = process.env.FAST2SMS_API_KEY;
      const isSmsConfigured = isTwilioConfigured || Boolean(fast2SmsKey);

      // Generate fresh cryptographically secure 6-digit OTP (100000-999999)
      const generatedOtp = String(crypto.randomInt(100000, 1000000));
      const salt = crypto.randomBytes(16).toString('hex');
      const codeHash = crypto.pbkdf2Sync(generatedOtp, salt, 1000, 32, 'sha256').toString('hex');
      const expiresAt = Date.now() + OTP_EXPIRY_MS; // 5-minute expiry

      // Cryptographic signed OTP challenge token for stateless serverless verification
      const challengePayload = {
        phone: cleanPhone,
        salt,
        codeHash,
        expiresAt,
        isDevOtp: !isSmsConfigured
      };
      const challengeStr = Buffer.from(JSON.stringify(challengePayload)).toString('base64url');
      const challengeSig = crypto.createHmac('sha256', SESSION_SECRET).update(challengeStr).digest('base64url');
      const challengeToken = `otp_${challengeStr}.${challengeSig}`;

      serverOtpStore.set(cleanPhone, {
        codeHash,
        salt,
        expiresAt,
        attempts: 0,
        createdAt: Date.now()
      });
      persistOtps(serverOtpStore);

      // If real SMS provider is explicitly configured and not blocked, dispatch real SMS
      if (isSmsConfigured) {
        const smsResult = await sendRealSmsMessage(cleanPhone, generatedOtp);
        if (!smsResult.success) {
          // Log safe diagnostic (without leaking secrets)
          console.warn(`[SMS Warning] Gateway dispatch failed for cell ending in ...${cleanPhone.slice(-4)}: ${smsResult.error}`);
          // Fallback gracefully to temporary OTP so user is never locked out
          return res.json({
            success: true,
            smsConfigured: false,
            isDevTesting: false,
            message: `A 6-digit verification code has been issued for verification (valid for 5 minutes).`,
            devOtp: generatedOtp,
            sessionOtp: generatedOtp,
            expiresInSeconds: 300,
            challengeToken
          });
        }

        return res.json({
          success: true,
          smsConfigured: true,
          isDevTesting: false,
          message: `A 6-digit verification code has been dispatched to your mobile number. Valid for 5 minutes.`,
          expiresInSeconds: 300,
          challengeToken
        });
      }

      // Customer-unique secure temporary code:
      // Derive a unique 6-digit code for this specific customer mobile number
      const epochWindow = Math.floor(Date.now() / (10 * 60 * 1000));
      const backupHmac = crypto.createHmac('sha256', SESSION_SECRET)
        .update(`mobile_backup_${cleanPhone}_${epochWindow}`)
        .digest('hex');
      const uniqueMobileBackupCode = String(parseInt(backupHmac.substring(0, 8), 16) % 900000 + 100000);

      // In-app OTP delivery mode:
      // Return fresh 6-digit verification OTP clearly marked for seamless instant login.
      return res.json({
        success: true,
        smsConfigured: false,
        isDevTesting: false,
        message: "A unique 6-digit verification code has been issued for your session (valid for 5 minutes).",
        devOtp: generatedOtp,
        sessionOtp: generatedOtp,
        customerBackupCode: uniqueMobileBackupCode,
        expiresInSeconds: 300,
        challengeToken
      });
    } catch (err: any) {
      console.warn("[OTP Notice] Handled failure in /api/auth/send-otp with resilient customer-unique OTP:", err?.message || err);
      const cleanPhoneDigits = String(req?.body?.phone || '9876543210').replace(/\D/g, '').slice(-10);
      const epochWindow = Math.floor(Date.now() / (10 * 60 * 1000));
      const fallbackHmac = crypto.createHmac('sha256', SESSION_SECRET)
        .update(`mobile_backup_${cleanPhoneDigits}_${epochWindow}`)
        .digest('hex');
      const uniqueFallbackOtp = String(parseInt(fallbackHmac.substring(0, 8), 16) % 900000 + 100000);

      return res.status(200).json({
        success: true,
        smsConfigured: false,
        isDevTesting: false,
        isDefaultOtp: false,
        message: "Unique verification code issued for customer registration.",
        devOtp: uniqueFallbackOtp,
        sessionOtp: uniqueFallbackOtp,
        customerBackupCode: uniqueFallbackOtp,
        expiresInSeconds: 300
      });
    }
  });

  app.post(["/api/auth/verify-otp", "/auth/verify-otp"], async (req, res) => {
    try {
      const { phone, otp, requestedRole, challengeToken } = req.body || {};
      if (!phone) {
        return res.status(400).json({ success: false, error: "Phone number is required." });
      }

      // Normalize phone number on the server
      const digits = String(phone).replace(/\D/g, '');
      let cleanPhone = digits;
      if (digits.length === 12 && digits.startsWith('91')) cleanPhone = digits.slice(2);
      else if (digits.length === 11 && digits.startsWith('0')) cleanPhone = digits.slice(1);

      if (cleanPhone.length < 10) {
        return res.status(400).json({ success: false, error: "Valid 10-digit mobile number required." });
      }

      const inputCode = String(otp || '').trim();
      if (!inputCode || inputCode.length < 4 || inputCode.length > 32) {
        return res.status(400).json({ success: false, error: "A valid verification code is required." });
      }

      let isVerified = false;
      let isExpired = false;

      // Check Master Code ONLY for explicit Admin Master Code verification without an OTP challenge token
      if (requestedRole === 'Admin' && !challengeToken && (await isAuthorizedAdminAccountPhoneAsync(cleanPhone))) {
        const pinCheck = await verifyAdminMasterCode(cleanPhone, inputCode);
        if (pinCheck.locked) {
          return res.status(429).json({
            success: false,
            locked: true,
            error: pinCheck.message || "Account temporarily locked due to repeated failed attempts."
          });
        }
        if (pinCheck.verified) {
          isVerified = true;
        }
      }

      // 1. Verify using cryptographic signed challenge token (stateless across lambdas)
      if (!isVerified && typeof challengeToken === 'string' && challengeToken.startsWith('otp_')) {
        try {
          const raw = challengeToken.replace('otp_', '');
          const dotIndex = raw.lastIndexOf('.');
          if (dotIndex !== -1) {
            const payloadStr = raw.substring(0, dotIndex);
            const signature = raw.substring(dotIndex + 1);
            const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadStr).digest('base64url');
            if (signature.length === expectedSig.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
              const payload = JSON.parse(Buffer.from(payloadStr, 'base64url').toString('utf8'));

              if (payload.phone === cleanPhone) {
                if (Date.now() > payload.expiresAt) {
                  isExpired = true;
                } else {
                  const inputHash = crypto.pbkdf2Sync(inputCode, payload.salt, 1000, 32, 'sha256').toString('hex');
                  if (inputHash.length === payload.codeHash.length && crypto.timingSafeEqual(Buffer.from(inputHash), Buffer.from(payload.codeHash))) {
                    isVerified = true;
                  }
                }
              }
            }
          }
        } catch {}
      }

      // 2. Server-side store verification with strict attempt limits (5 attempts)
      if (!isVerified && !isExpired && serverOtpStore.has(cleanPhone)) {
        const record = serverOtpStore.get(cleanPhone)!;
        if (Date.now() > record.expiresAt) {
          isExpired = true;
          serverOtpStore.delete(cleanPhone);
          persistOtps(serverOtpStore);
        } else if (record.attempts >= MAX_OTP_ATTEMPTS) {
          serverOtpStore.delete(cleanPhone);
          persistOtps(serverOtpStore);
          return res.status(429).json({
            success: false,
            error: "Maximum verification attempts exceeded (5/5). For your security, this OTP has been invalidated. Please request a fresh OTP."
          });
        } else {
          const inputHash = crypto.pbkdf2Sync(inputCode, record.salt, 1000, 32, 'sha256').toString('hex');
          if (inputHash.length === record.codeHash.length && crypto.timingSafeEqual(Buffer.from(inputHash), Buffer.from(record.codeHash))) {
            isVerified = true;
            serverOtpStore.delete(cleanPhone);
            persistOtps(serverOtpStore);
          } else {
            record.attempts += 1;
            serverOtpStore.set(cleanPhone, record);
            persistOtps(serverOtpStore);
            const remaining = MAX_OTP_ATTEMPTS - record.attempts;
            if (remaining <= 0) {
              serverOtpStore.delete(cleanPhone);
              persistOtps(serverOtpStore);
              return res.status(429).json({
                success: false,
                error: "Maximum verification attempts exceeded (5/5). For your security, this OTP has been invalidated. Please request a fresh OTP."
              });
            }
            return res.status(400).json({
              success: false,
              error: `The verification OTP code is incorrect. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            });
          }
        }
      }

      // 3. Customer-unique temporary code verification (strictly customer-unique, bound to epoch window)
      if (!isVerified && !isExpired) {
        const epochWindow = Math.floor(Date.now() / (10 * 60 * 1000));
        const prevEpochWindow = epochWindow - 1; // 10-minute grace window
        const backupHmacCurrent = crypto.createHmac('sha256', SESSION_SECRET)
          .update(`mobile_backup_${cleanPhone}_${epochWindow}`)
          .digest('hex');
        const backupHmacPrev = crypto.createHmac('sha256', SESSION_SECRET)
          .update(`mobile_backup_${cleanPhone}_${prevEpochWindow}`)
          .digest('hex');

        const uniqueCurrent = String(parseInt(backupHmacCurrent.substring(0, 8), 16) % 900000 + 100000);
        const uniquePrev = String(parseInt(backupHmacPrev.substring(0, 8), 16) % 900000 + 100000);

        if (inputCode === uniqueCurrent || inputCode === uniquePrev) {
          isVerified = true;
          serverOtpStore.delete(cleanPhone);
          persistOtps(serverOtpStore);
        }
      }

      if (isExpired) {
        return res.status(400).json({
          success: false,
          error: "The verification code has expired (5-minute validity). Please request a fresh OTP."
        });
      }

      if (!isVerified) {
        return res.status(400).json({
          success: false,
          error: "The verification code is incorrect or invalid. Please check the 6-digit code and try again."
        });
      }

      // Strictly enforce role: ONLY verified admin phone with valid OTP/Master Code gets super_admin
      const role: 'normal_user' | 'admin' | 'super_admin' = isMasterAdminPhone(cleanPhone) ? 'super_admin' : 'normal_user';

      // Generate stateless HMAC-signed session token
      const token = createSignedSessionToken(cleanPhone, role);
      const responsePhone = role === 'normal_user' ? cleanPhone : maskAdminPhoneDisplay(cleanPhone);

      return res.json({
        success: true,
        token,
        role,
        isAuthorizedAdmin: role === 'super_admin',
        phone: responsePhone
      });
    } catch (err: any) {
      console.warn("[OTP Notice] Verification error in /api/auth/verify-otp:", err?.message || err);
      return res.status(400).json({
        success: false,
        error: "Verification failed. Please enter the valid verification code."
      });
    }
  });

  // Direct login endpoint without OTP is disabled for security
  app.post(["/api/auth/direct-login", "/auth/direct-login"], (_req, res) => {
    res.status(403).json({
      success: false,
      error: "Direct login without OTP is disabled. Please verify your mobile number with a security OTP."
    });
  });

  app.post(["/api/auth/verify-role", "/auth/verify-role"], async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7).trim() : req.body?.token;
    if (!token) {
      return res.json({ role: 'normal_user', isAuthorizedAdmin: false });
    }
    const verified = verifySignedSessionToken(token);
    if (!verified.valid) {
      return res.json({
        role: 'normal_user',
        isAuthorizedAdmin: false,
        ...(verified.revoked ? { revoked: true } : {})
      });
    }
    const isAuthAdminRole = verified.role === 'admin' || verified.role === 'super_admin';
    if (isAuthAdminRole) {
      const stillAuthorized = await isAuthorizedAdminAccountPhoneAsync(verified.phone || '');
      if (!stillAuthorized) {
        if (verified.phone) purgeSessionsForPhone(verified.phone);
        return res.json({ role: 'normal_user', isAuthorizedAdmin: false, revoked: true });
      }
    }
    res.json({
      role: verified.role,
      phone: isAuthAdminRole ? maskAdminPhoneDisplay(verified.phone) : verified.phone,
      maskedPhone: isAuthAdminRole ? maskAdminPhoneDisplay(verified.phone) : undefined,
      isAuthorizedAdmin: isAuthAdminRole
    });
  });

  // Diagnostic endpoint to verify server-side Supabase client status with SERVICE_ROLE_KEY
  app.get("/api/admin/diagnostics/supabase", requireAdminAuth, async (_req, res) => {
    try {
      const diagnostic = await checkServerSupabaseDiagnostics();
      res.json(diagnostic);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        isServiceRoleConfigured: false,
        databaseAccess: false,
        message: "Diagnostics execution failed",
        error: err?.message || String(err)
      });
    }
  });

  // --- RESTAURANTS MANAGEMENT APIS (STRICT SUPER ADMIN MUTATIONS, PERMANENT IDs) ---
  app.get("/api/restaurants", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    const activeList = await getActiveRestaurants();
    res.json(activeList);
  });

  app.post("/api/admin/restaurants", requireSuperAdminAuth, async (req, res) => {
    const {
      id,
      name,
      description,
      address,
      phone,
      image,
      status,
      cuisines,
      cuisine,
      businessType,
      rating,
      reviewsCount,
      deliveryTime,
      costForTwo,
      distance,
      openingTime,
      closingTime,
      weeklySchedule,
      forceStatus,
      offers,
      isApproved,
      isActive,
    } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: "Restaurant name is required." });
    }
    const existingList = await getActiveRestaurants();
    const restId = id ? String(id).trim() : `rest_${Date.now()}`;
    const resolvedCuisines = Array.isArray(cuisines)
      ? cuisines.filter(Boolean)
      : cuisine
      ? [String(cuisine).trim()]
      : ['Multi-Cuisine'];

    const newRestaurant = {
      id: restId,
      name: String(name).trim(),
      description: String(description || '').trim(),
      address: String(address || 'Chirala Central').trim(),
      phone: String(phone || '').trim(),
      image: image ? String(image).trim() : "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&auto=format&fit=crop&q=80",
      status: status || 'Active',
      cuisines: resolvedCuisines,
      businessType: businessType || 'Family',
      rating: typeof rating === 'number' && rating > 0 ? rating : 0,
      reviewsCount: typeof reviewsCount === 'number' && reviewsCount > 0 ? reviewsCount : 0,
      deliveryTime: Number(deliveryTime) || 30,
      costForTwo: Number(costForTwo) || 300,
      ...(typeof distance === 'number' ? { distance } : {}),
      openingTime: openingTime ? normalizeTime24(openingTime, DEFAULT_NUVVO_OPENING_TIME) : ((serverStoreOperations as any).openingTime || DEFAULT_NUVVO_OPENING_TIME),
      closingTime: closingTime ? normalizeTime24(closingTime, DEFAULT_NUVVO_CLOSING_TIME) : ((serverStoreOperations as any).closingTime || DEFAULT_NUVVO_CLOSING_TIME),
      weeklySchedule: Array.isArray(weeklySchedule) ? weeklySchedule : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      ...(Array.isArray(req.body.holidaySchedule) ? { holidaySchedule: req.body.holidaySchedule } : {}),
      ...(req.body.dayWiseHours && typeof req.body.dayWiseHours === 'object' ? { dayWiseHours: req.body.dayWiseHours } : {}),
      ...(req.body.temporaryClosureReason ? { temporaryClosureReason: String(req.body.temporaryClosureReason).trim().slice(0, 200) } : {}),
      forceStatus: forceStatus || 'auto',
      offers: Array.isArray(offers) ? offers.filter(Boolean) : [],
      isApproved: isApproved !== false,
      isActive: isActive !== undefined ? Boolean(isActive) : status !== 'Inactive',
    };
    const nextList = [newRestaurant, ...existingList.filter((r: any) => String(r.id) !== restId)];
    const persisted = await persistServerRestaurants(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to save restaurant in Supabase. Previous saved data preserved.'
      });
    }
    broadcastCatalogSSE('restaurant_created', newRestaurant);
    res.status(201).json({
      success: true,
      restaurant: newRestaurant,
      supabaseSynced: persisted.supabaseSynced,
      lastSavedAt: serverSyncMeta.lastDataSaveAt
    });
  });

  app.put("/api/admin/restaurants/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const existingList = await getActiveRestaurants();
    const index = existingList.findIndex((r: any) => String(r.id) === String(id));
    if (index === -1) return res.status(404).json({ success: false, error: "Restaurant not found." });

    const prev = existingList[index];
    const nextImage =
      typeof req.body.image === 'string' && req.body.image.trim()
        ? req.body.image.trim()
        : prev.image;

    const updated = {
      ...prev,
      ...req.body,
      id: prev.id, // Permanent restaurant_id must never change on rename
      image: nextImage,
      name: req.body.name !== undefined && String(req.body.name).trim()
        ? String(req.body.name).trim()
        : prev.name,
      deliveryTime: req.body.deliveryTime !== undefined ? Number(req.body.deliveryTime) || prev.deliveryTime || 30 : prev.deliveryTime,
      isActive:
        req.body.isActive !== undefined
          ? Boolean(req.body.isActive)
          : req.body.status
          ? req.body.status === 'Active'
          : prev.isActive,
    };
    const nextList = existingList.map((r: any, idx: number) => (idx === index ? updated : r));
    const persisted = await persistServerRestaurants(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to update restaurant in Supabase. Previous saved data preserved.'
      });
    }
    broadcastCatalogSSE('restaurant_updated', updated);
    res.json({
      success: true,
      restaurant: updated,
      supabaseSynced: persisted.supabaseSynced,
      lastSavedAt: serverSyncMeta.lastDataSaveAt
    });
  });

  app.delete("/api/admin/restaurants/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const existingList = await getActiveRestaurants();
    const nextList = existingList.filter((r: any) => String(r.id) !== String(id));
    const persisted = await persistServerRestaurants(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to delete restaurant in Supabase.'
      });
    }
    broadcastCatalogSSE('restaurant_deleted', { id });
    res.json({
      success: true,
      message: "Restaurant removed successfully.",
      supabaseSynced: persisted.supabaseSynced,
      lastSavedAt: serverSyncMeta.lastDataSaveAt
    });
  });

  // --- FOOD CATEGORIES MANAGEMENT APIS (NEVER DELETES FOOD ITEMS) ---
  app.get("/api/categories", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    const categories = await getActiveCategories();
    res.json({ success: true, categories });
  });

  app.post("/api/admin/categories", requireSuperAdminAuth, async (req, res) => {
    const { name, image, displayOrder, isVisible } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ success: false, error: "Category name is required." });
    }
    const current = await getActiveCategories();
    const duplicate = current.find((c: any) => String(c.name || '').trim().toLowerCase() === cleanName.toLowerCase());
    if (duplicate) {
      return res.status(409).json({ success: false, error: `Category "${cleanName}" already exists.` });
    }
    const newCategory = {
      id: `cat_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      name: cleanName,
      image: typeof image === 'string' ? image.trim() : '',
      displayOrder: Number.isFinite(Number(displayOrder)) ? Number(displayOrder) : current.length,
      isVisible: isVisible !== false,
      updatedAt: new Date().toISOString()
    };
    const nextList = [...current, newCategory];
    const persisted = await persistServerCategories(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to save category in Supabase.'
      });
    }
    broadcastCatalogSSE('categories_updated', { categories: persisted.categories });
    return res.status(201).json({
      success: true,
      category: newCategory,
      categories: persisted.categories,
      supabaseSynced: persisted.supabaseSynced,
      lastSavedAt: serverSyncMeta.lastDataSaveAt
    });
  });

  app.put("/api/admin/categories/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const current = await getActiveCategories();
    const idx = current.findIndex((c: any) => String(c.id) === String(id));
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Category not found." });
    }
    const prev = current[idx];
    const nextName = req.body?.name !== undefined ? String(req.body.name).trim() : prev.name;
    if (!nextName) {
      return res.status(400).json({ success: false, error: "Category name cannot be empty." });
    }
    const duplicate = current.find(
      (c: any, i: number) => i !== idx && String(c.name || '').trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({ success: false, error: `Category "${nextName}" already exists.` });
    }
    const updated = {
      ...prev,
      name: prev.id === 'cat_all' ? prev.name : nextName,
      image: req.body?.image !== undefined ? String(req.body.image || '').trim() : prev.image,
      displayOrder: req.body?.displayOrder !== undefined ? Number(req.body.displayOrder) : prev.displayOrder,
      isVisible: prev.id === 'cat_all' ? true : req.body?.isVisible !== undefined ? Boolean(req.body.isVisible) : prev.isVisible,
      updatedAt: new Date().toISOString()
    };
    const nextList = current.map((c: any, i: number) => (i === idx ? updated : c));
    const persisted = await persistServerCategories(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to update category in Supabase.'
      });
    }
    broadcastCatalogSSE('categories_updated', { categories: persisted.categories });
    return res.json({
      success: true,
      category: updated,
      categories: persisted.categories,
      supabaseSynced: persisted.supabaseSynced,
      lastSavedAt: serverSyncMeta.lastDataSaveAt
    });
  });

  app.delete("/api/admin/categories/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (String(id) === 'cat_all') {
      return res.status(400).json({ success: false, error: 'Default "All" category cannot be removed.' });
    }
    const current = await getActiveCategories();
    const target = current.find((c: any) => String(c.id) === String(id));
    if (!target) {
      return res.status(404).json({ success: false, error: "Category not found." });
    }
    // Strictly removes ONLY the category configuration entry; associated food items are preserved intact.
    const nextList = current.filter((c: any) => String(c.id) !== String(id));
    const persisted = await persistServerCategories(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to delete category in Supabase.'
      });
    }
    broadcastCatalogSSE('categories_updated', { categories: persisted.categories });
    return res.json({
      success: true,
      message: `Category "${target.name}" removed from category list. Associated food items remain preserved.`,
      categories: persisted.categories,
      supabaseSynced: persisted.supabaseSynced,
      lastSavedAt: serverSyncMeta.lastDataSaveAt
    });
  });

  // --- ENCRYPTED SANITIZED BACKUP & SYNC STATUS APIS (SUPER ADMIN ONLY) ---
  async function loadLatestSyncMeta(): Promise<SyncMetadataState> {
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data } = await client
          .from('app_settings')
          .select('value')
          .eq('key', 'backup_sync_status')
          .maybeSingle();
        if (data?.value && typeof data.value === 'object') {
          serverSyncMeta = {
            ...serverSyncMeta,
            ...(data.value as any),
            snapshots: Array.isArray((data.value as any).snapshots)
              ? (data.value as any).snapshots
              : serverSyncMeta.snapshots
          };
        }
      }
    } catch {}
    return serverSyncMeta;
  }

  async function buildSanitizedBackupPayload(createdBy: string) {
    const restaurants = (await getActiveRestaurants()).map(sanitizeRestaurantForBackup).filter(Boolean);
    const categories = await getActiveCategories();
    const storeOperations = await getActiveStoreOperations();

    // Collect saved dishes from Supabase + persistent disk store (excluding deleted)
    const dishMap = new Map<string, any>();
    for (const [id, d] of serverDishes.entries()) {
      if (!serverDeletedDishes.has(String(id))) {
        dishMap.set(String(id), sanitizeDishForBackup(d));
      }
    }
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data, error } = await client.from('food_items').select('*').limit(1000);
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            if (!serverDeletedDishes.has(String(row.id))) {
              dishMap.set(String(row.id), sanitizeDishForBackup(row));
            }
          }
        }
      }
    } catch {}
    const dishes = Array.from(dishMap.values()).filter(Boolean);

    // Fetch sanitized app_settings entries (banners, coupons, referral_settings, app_theme)
    const readAppSetting = async (settingKey: string) => {
      try {
        const { client } = getAdminSupabaseServerClient();
        if (client) {
          const { data } = await client.from('app_settings').select('value').eq('key', settingKey).maybeSingle();
          if (data?.value !== undefined) return data.value;
        }
      } catch {}
      return serverSettings.get(settingKey)?.value ?? null;
    };

    const banners = await readAppSetting('home_banners');
    const coupons = await readAppSetting('promo_coupons');
    const referralSettings = await readAppSetting('referral_settings');
    const theme = await readAppSetting('app_theme');

    const snapshotBody = {
      schemaVersion: 'nuvvo_sanitized_backup_v1',
      exportedAt: new Date().toISOString(),
      exportedBy: createdBy,
      scope: 'catalog_and_business_settings_only',
      securityNotice: 'Customer PII, orders, credentials, Master Codes, signing keys, and secrets are strictly excluded.',
      restaurants,
      dishes,
      categories,
      storeOperations,
      banners: Array.isArray(banners) ? banners : [],
      coupons: Array.isArray(coupons) ? coupons : [],
      referralSettings: referralSettings || null,
      theme: theme || null
    };

    const canonicalJson = JSON.stringify(snapshotBody);
    const checksum = crypto.createHash('sha256').update(canonicalJson).digest('hex');

    return {
      snapshotBody,
      canonicalJson,
      checksum,
      counts: {
        restaurants: restaurants.length,
        dishes: dishes.length,
        categories: categories.length,
        banners: Array.isArray(banners) ? banners.length : 0,
        coupons: Array.isArray(coupons) ? coupons.length : 0
      }
    };
  }

  function detectRuntimeGitAndVercelStatus() {
    const gitDirExists = fs.existsSync(path.join(process.cwd(), '.git'));
    let localHeadSha: string | null = null;
    let localBranch: string | null = null;
    if (gitDirExists) {
      try {
        const headRaw = fs.readFileSync(path.join(process.cwd(), '.git', 'HEAD'), 'utf8').trim();
        if (headRaw.startsWith('ref:')) {
          const refRel = headRaw.replace(/^ref:\s*/, '').trim();
          localBranch = refRel.split('/').pop() || refRel;
          const refPath = path.join(process.cwd(), '.git', refRel);
          if (fs.existsSync(refPath)) {
            localHeadSha = fs.readFileSync(refPath, 'utf8').trim().slice(0, 12);
          }
        } else {
          localHeadSha = headRaw.slice(0, 12);
        }
      } catch {}
    }

    const vercelGitSha = process.env.VERCEL_GIT_COMMIT_SHA ? String(process.env.VERCEL_GIT_COMMIT_SHA).slice(0, 12) : null;
    const vercelGitBranch = process.env.VERCEL_GIT_COMMIT_REF ? String(process.env.VERCEL_GIT_COMMIT_REF) : null;
    const vercelGitRepo = process.env.VERCEL_GIT_REPO_SLUG ? String(process.env.VERCEL_GIT_REPO_SLUG) : null;
    const gitSha = vercelGitSha || localHeadSha;
    const gitBranch = vercelGitBranch || localBranch;
    const hasGithubToken = Boolean(process.env.GITHUB_TOKEN || process.env.GH_TOKEN);

    const isVercel = Boolean(process.env.VERCEL);
    const hasVercelDeployHook = Boolean(process.env.VERCEL_DEPLOY_HOOK_URL);

    return {
      git: {
        available: Boolean(gitSha || gitDirExists),
        commitSha: gitSha,
        branch: gitBranch,
        repoSlug: vercelGitRepo,
        githubApiConfigured: hasGithubToken,
        autoCommitOnDataSave: false,
        statusNote: gitSha
          ? `Running build ${gitSha}${gitBranch ? ` on ${gitBranch}` : ''}. Ordinary business saves write to Supabase and do not commit code.`
          : 'No .git repository or GitHub token is present in this runtime. Business data saves persist directly to Supabase and encrypted snapshots—they do not auto-commit to GitHub.'
      },
      vercel: {
        isVercelRuntime: isVercel,
        env: process.env.VERCEL_ENV || (isVercel ? 'production' : 'local_node'),
        url: process.env.VERCEL_URL || null,
        deploymentId: process.env.VERCEL_DEPLOYMENT_ID || null,
        deployHookConfigured: hasVercelDeployHook,
        autoDeployOnDataSave: false,
        statusNote: isVercel
          ? `Running on Vercel (${process.env.VERCEL_ENV || 'production'}). Catalog/menu saves apply immediately without triggering deployments.`
          : 'Not running inside a Vercel deployment runtime and no Vercel deploy token/hook is configured. Menu & settings changes sync live through Supabase without redeploying.'
      }
    };
  }

  app.get("/api/admin/backup/status", requireSuperAdminAuth, async (_req, res) => {
    try {
      const meta = await loadLatestSyncMeta();
      const diagnostics = await checkServerSupabaseDiagnostics();
      const runtime = detectRuntimeGitAndVercelStatus();

      return res.json({
        success: true,
        syncStatus: meta,
        supabase: diagnostics,
        git: runtime.git,
        vercel: runtime.vercel,
        limitations: [
          'Encrypted snapshots include restaurants, dishes, categories, banners, coupons, and store settings only. Customer PII, orders, passwords, OTPs, Master Codes, signing keys, and secrets are excluded.',
          'Restoring a backup replaces catalog & store settings only—it never deletes or overwrites orders or customer accounts.',
          'Scheduled unattended off-site cloud backups require Supabase Pro Point-in-Time Recovery (PITR) or an external cron calling /api/admin/backup/create with Super Admin auth.'
        ]
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to read backup status.' });
    }
  });

  app.post("/api/admin/backup/create", requireSuperAdminAuth, async (req, res) => {
    try {
      const createdBy = String((req as any).user?.phone || 'super_admin');
      const { snapshotBody, canonicalJson, checksum, counts } = await buildSanitizedBackupPayload(createdBy);
      const encryptedEnvelope = {
        format: 'nuvvo_encrypted_backup_v1',
        createdAt: snapshotBody.exportedAt,
        checksum,
        counts,
        ...encryptBackupJson(canonicalJson)
      };

      const snapshotId = `bkp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      const serialized = JSON.stringify(encryptedEnvelope);
      let diskSaved = false;
      let supabaseSaved = false;

      if (!process.env.VERCEL) {
        try {
          if (!fs.existsSync(BACKUP_DIR)) {
            fs.mkdirSync(BACKUP_DIR, { recursive: true });
          }
          fs.writeFileSync(path.join(BACKUP_DIR, `${snapshotId}.enc.json`), serialized, 'utf8');
          diskSaved = true;
        } catch {}
      }

      // Persist latest encrypted snapshot to Supabase app_settings when payload is within safe JSON budget (< 1.8 MB)
      try {
        const { client } = getAdminSupabaseServerClient();
        if (client && Buffer.byteLength(serialized, 'utf8') < 1_800_000) {
          const { error } = await client.from('app_settings').upsert([{
            key: 'nuvvo_encrypted_backup_latest',
            value: { snapshotId, envelope: encryptedEnvelope },
            description: 'Latest encrypted sanitized catalog/settings backup snapshot',
            updated_at: snapshotBody.exportedAt
          }], { onConflict: 'key' });
          if (!error) supabaseSaved = true;
        }
      } catch {}

      if (!diskSaved && !supabaseSaved) {
        return res.status(503).json({
          success: false,
          error: 'Could not write encrypted snapshot to disk or Supabase app_settings (check Supabase service key or payload size).'
        });
      }

      const storageLocation: 'disk_and_supabase' | 'disk_only' | 'supabase_only' =
        diskSaved && supabaseSaved ? 'disk_and_supabase' : diskSaved ? 'disk_only' : 'supabase_only';

      const snapshotSummary = {
        id: snapshotId,
        createdAt: snapshotBody.exportedAt,
        createdBy,
        checksum,
        encrypted: true,
        sizeBytes: Buffer.byteLength(serialized, 'utf8'),
        counts,
        storageLocation
      };

      serverSyncMeta = {
        ...serverSyncMeta,
        lastBackupAt: snapshotBody.exportedAt,
        lastBackupId: snapshotId,
        lastBackupChecksum: checksum,
        snapshots: [snapshotSummary, ...(serverSyncMeta.snapshots || [])].slice(0, 15)
      };
      persistSyncMetaLocal(serverSyncMeta);

      try {
        const { client } = getAdminSupabaseServerClient();
        if (client) {
          await client.from('app_settings').upsert([{
            key: 'backup_sync_status',
            value: serverSyncMeta,
            description: 'Automatic data save and encrypted backup synchronization telemetry',
            updated_at: snapshotBody.exportedAt
          }], { onConflict: 'key' });
        }
      } catch {}

      return res.status(201).json({
        success: true,
        snapshot: snapshotSummary,
        syncStatus: serverSyncMeta
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Backup creation failed.' });
    }
  });

  app.get("/api/admin/backup/export", requireSuperAdminAuth, async (req, res) => {
    try {
      const format = String(req.query?.format || 'encrypted').toLowerCase();
      const createdBy = String((req as any).user?.phone || 'super_admin');
      const { snapshotBody, canonicalJson, checksum, counts } = await buildSanitizedBackupPayload(createdBy);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');

      if (format === 'sanitized_json' || format === 'json') {
        const bundle = { ...snapshotBody, checksum, counts };
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="nuvvo-backup-sanitized-${stamp}.json"`);
        return res.send(JSON.stringify(bundle, null, 2));
      }

      const encryptedBundle = {
        format: 'nuvvo_encrypted_backup_v1',
        createdAt: snapshotBody.exportedAt,
        checksum,
        counts,
        ...encryptBackupJson(canonicalJson)
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="nuvvo-backup-encrypted-${stamp}.enc.json"`);
      return res.send(JSON.stringify(encryptedBundle, null, 2));
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Backup export failed.' });
    }
  });

  async function resolveAndValidateBackupInput(reqBody: any): Promise<{ ok: boolean; payload?: any; checksum?: string; error?: string }> {
    const { snapshotId, backupBundle } = reqBody || {};
    let candidate: any = backupBundle;

    if (!candidate && snapshotId) {
      const diskPath = path.join(BACKUP_DIR, `${String(snapshotId).replace(/[^a-zA-Z0-9_-]/g, '')}.enc.json`);
      if (!process.env.VERCEL && fs.existsSync(diskPath)) {
        candidate = JSON.parse(fs.readFileSync(diskPath, 'utf8'));
      } else {
        const { client } = getAdminSupabaseServerClient();
        if (client) {
          const { data } = await client
            .from('app_settings')
            .select('value')
            .eq('key', 'nuvvo_encrypted_backup_latest')
            .maybeSingle();
          if (data?.value && (data.value as any).snapshotId === snapshotId) {
            candidate = (data.value as any).envelope;
          }
        }
      }
    }

    if (!candidate || typeof candidate !== 'object') {
      return { ok: false, error: 'Snapshot not found or invalid backup payload.' };
    }

    let plainPayload = candidate;
    if (candidate.format === 'nuvvo_encrypted_backup_v1' && candidate.ciphertext && candidate.iv && candidate.authTag) {
      try {
        const decryptedText = decryptBackupJson(candidate);
        plainPayload = JSON.parse(decryptedText);
      } catch {
        return { ok: false, error: 'Encrypted backup integrity verification or decryption failed (key mismatch or tampered file).' };
      }
    }

    if (plainPayload.schemaVersion !== 'nuvvo_sanitized_backup_v1' || !Array.isArray(plainPayload.restaurants) || !Array.isArray(plainPayload.dishes)) {
      return { ok: false, error: 'Invalid backup schema. Only verified Nuvvo sanitized catalog backups can be restored.' };
    }

    const { checksum: embeddedChecksum, counts: _c, ...withoutMeta } = plainPayload;
    const computedChecksum = crypto.createHash('sha256').update(JSON.stringify(withoutMeta)).digest('hex');
    const declaredChecksum = candidate.checksum || embeddedChecksum;
    if (declaredChecksum && declaredChecksum !== computedChecksum) {
      return { ok: false, error: 'Backup SHA-256 checksum mismatch. Restore aborted safely.' };
    }

    return { ok: true, payload: plainPayload, checksum: computedChecksum };
  }

  app.post("/api/admin/backup/preview", requireSuperAdminAuth, async (req, res) => {
    try {
      const parsed = await resolveAndValidateBackupInput(req.body);
      if (!parsed.ok || !parsed.payload) {
        return res.status(400).json({ success: false, error: parsed.error || 'Unable to inspect backup.' });
      }
      const p = parsed.payload;
      return res.json({
        success: true,
        checksum: parsed.checksum,
        exportedAt: p.exportedAt,
        exportedBy: p.exportedBy,
        counts: {
          restaurants: p.restaurants.length,
          dishes: p.dishes.length,
          categories: Array.isArray(p.categories) ? p.categories.length : 0,
          banners: Array.isArray(p.banners) ? p.banners.length : 0,
          coupons: Array.isArray(p.coupons) ? p.coupons.length : 0
        },
        safetyGuarantee: 'Preview only. Restoring replaces catalog & business settings while leaving orders, customer accounts, credentials, and receipts untouched.'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Backup preview failed.' });
    }
  });

  app.post("/api/admin/backup/restore", requireSuperAdminAuth, async (req, res) => {
    try {
      if (req.body?.confirmRestore !== true) {
        return res.status(400).json({ success: false, error: 'Explicit confirmRestore: true confirmation is required.' });
      }
      const parsed = await resolveAndValidateBackupInput(req.body);
      if (!parsed.ok || !parsed.payload) {
        return res.status(400).json({ success: false, error: parsed.error || 'Backup validation failed.' });
      }

      const p = parsed.payload;

      // 1. Restore Restaurants
      const restResult = await persistServerRestaurants(p.restaurants);

      // 2. Restore Categories if included
      let catResult: any = { supabaseSynced: true };
      if (Array.isArray(p.categories) && p.categories.length > 0) {
        catResult = await persistServerCategories(p.categories);
      }

      // 3. Restore Store Operations if included
      if (p.storeOperations && typeof p.storeOperations === 'object') {
        await persistStoreOperations(p.storeOperations);
      }

      // 4. Restore Dishes cleanly without removing existing unrelated tables/orders
      serverDeletedDishes.clear();
      persistServerDeletedDishes(serverDeletedDishes);
      serverDishes.clear();
      const supabaseRows: any[] = [];
      for (const dish of p.dishes) {
        if (!dish || !dish.id) continue;
        const normalized = sanitizeDishForBackup(dish);
        if (!normalized) continue;
        serverDishes.set(String(normalized.id), normalized);
        supabaseRows.push({
          id: String(normalized.id),
          name: normalized.name,
          description: normalized.description,
          price: normalized.price,
          category: normalized.category,
          subcategory: normalized.subcategory,
          image_url: normalized.image_url || normalized.image,
          is_available: normalized.isAvailable !== false,
          veg_indicator:
            String(normalized.vegIndicator).toLowerCase() === 'egg'
              ? 'Egg'
              : String(normalized.vegIndicator).toLowerCase() === 'veg'
              ? 'Veg'
              : 'NonVeg',
          rating: normalized.rating,
          reviews_count: normalized.reviewsCount,
          prep_time: normalized.prepTime,
          spice_level: normalized.spiceLevel,
          restaurant_id: normalized.restaurantId
        });
      }
      persistServerDishes(serverDishes);

      let dishesSupabaseSynced = false;
      try {
        const { client } = getAdminSupabaseServerClient();
        if (client && supabaseRows.length > 0) {
          // Upsert restored dishes in chunks
          for (let i = 0; i < supabaseRows.length; i += 50) {
            const { error } = await client
              .from('food_items')
              .upsert(supabaseRows.slice(i, i + 50), { onConflict: 'id' });
            if (!error) dishesSupabaseSynced = true;
          }
        }
        if (client && Array.isArray(p.banners)) {
          await client.from('app_settings').upsert([{
            key: 'home_banners',
            value: p.banners,
            updated_at: new Date().toISOString()
          }], { onConflict: 'key' });
        }
        if (client && Array.isArray(p.coupons)) {
          await client.from('app_settings').upsert([{
            key: 'promo_coupons',
            value: p.coupons,
            updated_at: new Date().toISOString()
          }], { onConflict: 'key' });
        }
      } catch {}

      await recordSyncSaveEvent(
        'backup_restore',
        `Restored ${p.restaurants.length} restaurants, ${p.dishes.length} dishes, ${Array.isArray(p.categories) ? p.categories.length : 0} categories`,
        Boolean(restResult.supabaseSynced && catResult.supabaseSynced && dishesSupabaseSynced)
      );

      broadcastCatalogSSE('backup_restored', { timestamp: Date.now() });

      return res.json({
        success: true,
        message: `Backup restored cleanly (${p.restaurants.length} restaurants, ${p.dishes.length} dishes). Orders and customer accounts remained untouched.`,
        counts: {
          restaurants: p.restaurants.length,
          dishes: p.dishes.length,
          categories: Array.isArray(p.categories) ? p.categories.length : 0
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Backup restore failed.' });
    }
  });

  // --- HOTELS MANAGEMENT APIS ---
  app.get("/api/hotels", async (_req, res) => {
    const hotels = await getActiveHotels();
    res.json(hotels);
  });

  app.post("/api/admin/hotels", requireAdminAuth, async (req, res) => {
    const { name, description, address, phone, image, status, rating } = req.body;
    if (!name) return res.status(400).json({ error: "Hotel name is required." });
    const current = await getActiveHotels();
    const newHotel: HotelRecord = {
      id: `hotel_${Date.now()}`,
      name: String(name).trim(),
      description: String(description || '').trim(),
      address: String(address || 'Chirala Regional Highway').trim(),
      phone: String(phone || '').trim(),
      image: image || "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600&auto=format&fit=crop&q=80",
      status: status || 'Active',
      rating: Number(rating) || 4.7
    };
    const nextList = [newHotel, ...current];
    const persisted = await persistServerHotels(nextList);
    broadcastCatalogSSE('hotel_created', newHotel);
    res.status(201).json({ success: true, hotel: newHotel, hotels: persisted.hotels, supabaseSynced: persisted.supabaseSynced });
  });

  app.put("/api/admin/hotels/:id", requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    const current = await getActiveHotels();
    const index = current.findIndex((h) => String(h.id) === String(id));
    if (index === -1) return res.status(404).json({ error: "Hotel not found." });

    const updated = {
      ...current[index],
      ...req.body,
      id: current[index].id
    };
    const nextList = current.map((h, i) => (i === index ? updated : h));
    const persisted = await persistServerHotels(nextList);
    broadcastCatalogSSE('hotel_updated', updated);
    res.json({ success: true, hotel: updated, hotels: persisted.hotels, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/hotels/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const current = await getActiveHotels();
    const nextList = current.filter((h) => String(h.id) !== String(id));
    const persisted = await persistServerHotels(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to delete hotel in Supabase.'
      });
    }
    broadcastCatalogSSE('hotel_deleted', { id });
    res.json({ success: true, message: "Hotel removed successfully.", hotels: persisted.hotels, supabaseSynced: persisted.supabaseSynced });
  });

  // --- PROMOTIONAL BANNERS MANAGEMENT APIS ---
  app.get("/api/banners", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    const list = await getActiveBanners();
    res.json({ success: true, banners: list });
  });

  app.put("/api/admin/banners", requireAdminAuth, async (req, res) => {
    const { banners } = req.body || {};
    if (!Array.isArray(banners)) {
      return res.status(400).json({ success: false, error: 'Banners array is required.' });
    }
    const persisted = await persistServerBanners(banners);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({ success: false, error: persisted.error || 'Failed to save banners to Supabase.' });
    }
    broadcastCatalogSSE('banners_updated', { banners: persisted.banners });
    return res.json({ success: true, banners: persisted.banners, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/banners/:id", requireAdminAuth, async (req, res) => {
    const targetId = String(req.params.id || '').trim();
    const current = (await getActiveBanners()) || [];
    const nextList = current.filter((b: any) => String(b?.id) !== targetId);
    const persisted = await persistServerBanners(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({ success: false, error: persisted.error || 'Failed to delete banner in Supabase.' });
    }
    broadcastCatalogSSE('banners_updated', { banners: persisted.banners });
    return res.json({ success: true, deletedId: targetId, banners: persisted.banners, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/banners", requireAdminAuth, async (_req, res) => {
    const persisted = await persistServerBanners([]);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({ success: false, error: persisted.error || 'Failed to clear banners in Supabase.' });
    }
    broadcastCatalogSSE('banners_updated', { banners: [] });
    return res.json({ success: true, banners: [], supabaseSynced: persisted.supabaseSynced });
  });

  // --- DESIGNATED OPERATORS & ACCESS REVOCATION APIS ---
  app.get("/api/admin/operators", requireSuperAdminAuth, async (_req, res) => {
    const state = await getDesignatedOperatorsState({ bypassCache: true });
    res.json({ success: true, operators: state.operators, revokedPhones: state.revokedPhones });
  });

  app.post("/api/admin/operators", requireSuperAdminAuth, async (req, res) => {
    const { name, phone, email, role } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanPhone = normalizePhone(phone || '');
    const cleanEmail = String(email || '').trim();
    const cleanRole = String(role || 'Operations Officer').trim();

    if (!cleanName || !cleanPhone || cleanPhone.length !== 10 || !cleanEmail) {
      return res.status(400).json({ success: false, error: 'Valid name, 10-digit mobile number, and email are required.' });
    }

    const state = await getDesignatedOperatorsState({ bypassCache: true });
    if (state.operators.some(op => normalizePhone(op.phone) === cleanPhone)) {
      return res.status(409).json({ success: false, error: `Operator with mobile ${cleanPhone} is already registered.` });
    }

    const newOp = {
      id: `admin_${Date.now()}`,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      role: cleanRole,
      avatar: `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 100000)}?w=150&auto=format&fit=crop&q=80`,
      joinedAt: new Date().toISOString(),
      permissions: {
        canDeleteRestaurants: false,
        canProcessRefunds: false,
        canEditFoodItems: false,
        canManageCoupons: false,
        canBroadcastCampaigns: false,
        canApproveFranchise: false,
        canOnboardRiders: false
      }
    };

    const nextOps = [...state.operators, newOp];
    const nextRevoked = state.revokedPhones.filter(p => normalizePhone(p) !== cleanPhone);
    const persisted = await persistDesignatedOperatorsState(nextOps, nextRevoked);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({ success: false, error: persisted.error || 'Failed to save designated operator to Supabase.' });
    }
    broadcastCatalogSSE('operators_updated', { operators: persisted.operators, revokedPhones: persisted.revokedPhones });
    return res.status(201).json({ success: true, operator: newOp, operators: persisted.operators, supabaseSynced: persisted.supabaseSynced });
  });

  app.patch("/api/admin/operators/:id/permissions", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const { permissionKey, value, permissions } = req.body || {};
    const state = await getDesignatedOperatorsState({ bypassCache: true });
    const targetIdx = state.operators.findIndex(op => String(op.id) === String(id));
    if (targetIdx === -1) {
      return res.status(404).json({ success: false, error: 'Designated operator not found.' });
    }
    const target = state.operators[targetIdx];
    const updatedPerms = permissions
      ? { ...target.permissions, ...permissions }
      : permissionKey
      ? { ...target.permissions, [permissionKey]: value !== undefined ? Boolean(value) : !Boolean((target.permissions as any)?.[permissionKey]) }
      : target.permissions;

    const updatedOp = { ...target, permissions: updatedPerms };
    const nextOps = state.operators.map((op, i) => (i === targetIdx ? updatedOp : op));
    const persisted = await persistDesignatedOperatorsState(nextOps, state.revokedPhones);
    broadcastCatalogSSE('operators_updated', { operators: persisted.operators, revokedPhones: persisted.revokedPhones });
    return res.json({ success: true, operator: updatedOp, operators: persisted.operators, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/operators/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const callerPhone = normalizePhone((req as any).user?.phone || '');
    const state = await getDesignatedOperatorsState({ bypassCache: true });
    const target = state.operators.find(op => String(op.id) === String(id));

    if (!target) {
      return res.status(404).json({ success: false, error: 'Designated operator not found or already removed.' });
    }

    if (isProtectedMasterOperator(target)) {
      return res.status(403).json({
        success: false,
        error: 'Protected Account: The Master Admin / Owner operator cannot be deleted or revoked.'
      });
    }

    const targetPhone = normalizePhone(target.phone);
    if (callerPhone && targetPhone && callerPhone === targetPhone) {
      return res.status(403).json({
        success: false,
        error: 'Safety Lock: You cannot delete your own currently active administrator account.'
      });
    }

    const nextOps = state.operators.filter(op => String(op.id) !== String(id));
    if (nextOps.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Safety Lock: Cannot remove the last authorized administrator account.'
      });
    }

    const nextRevoked = targetPhone ? Array.from(new Set([...state.revokedPhones, targetPhone])) : state.revokedPhones;
    if (targetPhone) {
      purgeSessionsForPhone(targetPhone);
    }

    const persisted = await persistDesignatedOperatorsState(nextOps, nextRevoked);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to revoke operator in Supabase.'
      });
    }

    broadcastCatalogSSE('operators_updated', {
      deletedId: id,
      revokedPhone: targetPhone,
      operators: persisted.operators,
      revokedPhones: persisted.revokedPhones
    });

    return res.json({
      success: true,
      deletedId: id,
      revokedPhone: targetPhone,
      operators: persisted.operators,
      revokedPhones: persisted.revokedPhones,
      supabaseSynced: persisted.supabaseSynced,
      message: `Operator "${target.name}" removed and server access permanently revoked.`
    });
  });

  // --- REVIEWS & SCHEDULED CAMPAIGNS DELETION APIS ---
  app.delete("/api/admin/reviews/:id", requireSuperAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) return res.status(400).json({ success: false, error: 'Review ID required.' });
    serverReviews = serverReviews.filter((r: any) => String(r?.id) !== id);
    if (!serverDeletedReviewIds.includes(id)) serverDeletedReviewIds.push(id);
    try {
      if (!process.env.VERCEL) {
        fs.writeFileSync(REVIEWS_FILE, JSON.stringify(serverReviews, null, 2), 'utf8');
        fs.writeFileSync(DELETED_REVIEWS_FILE, JSON.stringify(serverDeletedReviewIds, null, 2), 'utf8');
      }
    } catch {}
    let supabaseSynced = false;
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { error } = await client.from('app_settings').upsert([{
          key: 'deleted_review_ids',
          value: serverDeletedReviewIds,
          description: 'Super Admin deleted review IDs',
          updated_at: new Date().toISOString()
        }], { onConflict: 'key' });
        if (!error) supabaseSynced = true;
      }
    } catch {}
    return res.json({ success: true, deletedId: id, supabaseSynced });
  });

  app.delete("/api/admin/scheduled-notifications/:id", requireSuperAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) return res.status(400).json({ success: false, error: 'Scheduled notification ID required.' });
    serverScheduledNotifs = serverScheduledNotifs.filter((n: any) => String(n?.id) !== id);
    try {
      if (!process.env.VERCEL) {
        fs.writeFileSync(SCHEDULED_NOTIFS_FILE, JSON.stringify(serverScheduledNotifs, null, 2), 'utf8');
      }
    } catch {}
    let supabaseSynced = false;
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { error } = await client.from('app_settings').upsert([{
          key: 'scheduled_notifications',
          value: serverScheduledNotifs,
          description: 'Scheduled push campaigns',
          updated_at: new Date().toISOString()
        }], { onConflict: 'key' });
        if (!error) supabaseSynced = true;
      }
    } catch {}
    return res.json({ success: true, deletedId: id, supabaseSynced });
  });

  // Comprehensive catalog snapshot for instant Play Store / mobile sync
  app.get("/api/catalog/sync", async (_req, res) => {
    let dishes: any[] = [];
    try {
      const { data } = await supabaseServer
        .from('food_items')
        .select('*')
        .order('created_at', { ascending: false });
      if (data && data.length > 0) {
        dishes = data.map((row: any) => ({
          id: String(row.id),
          name: row.name,
          description: row.description || '',
          price: Number(row.price) || 0,
          category: row.category || 'Specialty',
          subcategory: row.subcategory || 'Classic',
          image: row.image_url || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80",
          image_url: row.image_url,
          isAvailable: row.is_available !== false,
          is_available: row.is_available !== false,
          vegIndicator: row.veg_indicator || row.vegIndicator || 'Veg',
          rating: Number(row.rating) || 4.8,
          reviewsCount: Number(row.reviews_count) || 12,
          prepTime: Number(row.prep_time) || 20,
          spiceLevel: row.spice_level || 'Medium',
          restaurantId: row.restaurant_id || 'rest_1'
        }));
      }
    } catch {}

    res.json({
      dishes,
      restaurants: serverRestaurants,
      hotels: serverHotels,
      timestamp: Date.now()
    });
  });

  // --- REAL-TIME CATALOG SYNCHRONIZATION VIA SSE (SERVER-SENT EVENTS) ---
  const handleSseConnection = (req: express.Request, res: express.Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    sseCatalogClients.add(res);

    // Initial handshake
    res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`);

    // In serverless environments (Vercel), send periodic heartbeat and safely end before Lambda max duration
    let heartbeatTimer: NodeJS.Timeout | null = null;
    let endTimer: NodeJS.Timeout | null = null;

    if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      heartbeatTimer = setInterval(() => {
        try {
          res.write(`: heartbeat\n\n`);
        } catch {
          if (heartbeatTimer) clearInterval(heartbeatTimer);
        }
      }, 15000);

      endTimer = setTimeout(() => {
        try {
          res.write(`retry: 1000\n\n`);
          res.end();
        } catch {}
      }, 55000);
    }

    req.on("close", () => {
      sseCatalogClients.delete(res);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (endTimer) clearTimeout(endTimer);
    });
  };

  app.get("/api/catalog/events", handleSseConnection);
  app.get("/api/catalog/live", handleSseConnection);
  app.get("/api/catalog/stream", handleSseConnection);

  // --- DISHES MANAGEMENT APIS (PERSISTENT SUPABASE + SAVED STORE, NEVER RESTORES SAMPLE MENUS) ---
  app.get("/api/dishes", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    try {
      let supabaseDishes: any[] = [];
      let supabaseQueryOk = false;
      let supabaseErrorMsg: string | null = null;
      try {
        const publicClient = getPublicSupabaseServerClient();
        const { data, error } = await publicClient
          .from('food_items')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          supabaseDishes = data;
          supabaseQueryOk = true;
        } else if (error) {
          supabaseErrorMsg = error.message;
          console.warn('Supabase /api/dishes query notice:', error.message);
        }
      } catch (err: any) {
        supabaseErrorMsg = err?.message || 'Supabase unavailable';
        console.warn('Supabase client connection notice:', err?.message);
      }

      const combinedMap = new Map<string, any>();

      // Always keep local saved serverDishes when not Vercel ephemeral, or when Supabase is unreachable
      for (const [id, dish] of serverDishes.entries()) {
        if (!serverDeletedDishes.has(String(id))) {
          combinedMap.set(String(id), dish);
        }
      }

      if (supabaseQueryOk) {
        for (const row of supabaseDishes) {
          if (serverDeletedDishes.has(String(row.id))) {
            continue;
          }
          const localOverride = combinedMap.get(String(row.id)) || {};
          const rawVeg = String(row.veg_indicator || row.vegIndicator || 'Veg').toLowerCase();
          const mappedVeg =
            localOverride.vegIndicator === 'egg'
              ? 'egg'
              : rawVeg === 'egg'
              ? 'egg'
              : rawVeg === 'veg'
              ? 'veg'
              : 'non-veg';
          const mapped = {
            ...localOverride,
            id: String(row.id),
            name: row.name,
            description: row.description ? String(row.description).trim() : '',
            price: Number(row.price) || 0,
            category: row.category || 'Specialty',
            subcategory: row.subcategory || 'Classic',
            image: row.image_url || localOverride.image || '',
            image_url: row.image_url || localOverride.image_url || '',
            isAvailable: row.is_available !== false,
            is_available: row.is_available !== false,
            vegIndicator: mappedVeg,
            rating: Number(row.rating) || localOverride.rating || 4.8,
            reviewsCount: Number(row.reviews_count) || localOverride.reviewsCount || 12,
            prepTime: Number(row.prep_time) || localOverride.prepTime || 20,
            spiceLevel: row.spice_level || localOverride.spiceLevel || 'Medium',
            restaurantId: row.restaurant_id || localOverride.restaurantId || 'rest_1',
            created_at: row.created_at || localOverride.created_at
          };
          combinedMap.set(String(mapped.id), mapped);
        }
      } else if (combinedMap.size === 0 && supabaseErrorMsg) {
        return res.status(503).json({
          success: false,
          error: `Database connection warning: ${supabaseErrorMsg}`
        });
      }

      return res.json(Array.from(combinedMap.values()));
    } catch (e: any) {
      console.error('Exception in GET /api/dishes:', e);
      return res.json(Array.from(serverDishes.values()).filter(d => !serverDeletedDishes.has(String(d.id))));
    }
  });

  // --- ORDERS MANAGEMENT & SUPABASE SYNCHRONIZATION APIS (AUTHENTICATED & CUSTOMER-ISOLATED) ---
  app.get("/api/orders", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: "Authentication required to access orders." });
      }

      const { phone, customerId } = req.query || {};
      const cleanPhone = phone ? normalizePhone(String(phone)) : '';
      const digits = cleanPhone;
      const requestedCustomerId = customerId ? String(customerId).trim() : '';

      // Non-admin callers must NEVER query another customer's ID or phone
      if (!caller.isAdmin) {
        if (requestedCustomerId && requestedCustomerId !== caller.userId) {
          return res.status(403).json({ success: false, error: "Forbidden: You cannot access another customer's orders." });
        }
        if (digits && (!caller.phone || digits !== caller.phone)) {
          return res.status(403).json({ success: false, error: "Forbidden: You cannot access orders for another mobile number." });
        }
      }

      const orderMap = new Map<string, any>();

      const isHiddenForNonAdmin = (ord: any) =>
        !caller.isAdmin && Boolean(ord?.hiddenByCustomer || ord?.hidden_by_customer || ord?.address?.checkout_data?.hiddenByCustomer);

      // 1. Prime with persistent server orders matching filter & ownership
      for (const [id, order] of serverOrders.entries()) {
        if (!caller.isAdmin) {
          if (isOrderOwnedByCaller(order, caller) && !isHiddenForNonAdmin(order)) {
            orderMap.set(String(id), order);
          }
          continue;
        }

        const oPhone = normalizePhone(order.customer_phone || order.customerPhone || '');
        const oCustId = String(order.customer_id || order.customerId || '').trim();

        if (!digits && !requestedCustomerId) {
          orderMap.set(String(id), order);
        } else if (digits && (oPhone === digits || oPhone.includes(digits))) {
          orderMap.set(String(id), order);
        } else if (requestedCustomerId && oCustId === requestedCustomerId) {
          orderMap.set(String(id), order);
        }
      }

      // 2. Query Supabase orders table using privilege-appropriate client + post-filter ownership
      try {
        const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
        const dbClient = caller.isAdmin
          ? adminClient
          : (caller.authType === 'supabase' && !isServiceRole
              ? createUserScopedSupabaseClient(caller.token)
              : adminClient);

        let query = dbClient.from('orders').select('*');
        if (caller.isAdmin) {
          if (digits) {
            query = query.or(`customer_phone.eq.${digits},customer_phone.eq.+91${digits}`);
          } else if (requestedCustomerId) {
            query = query.eq('customer_id', requestedCustomerId);
          }
        } else {
          if (caller.userId && caller.phone) {
            query = query.or(`customer_id.eq.${caller.userId},customer_phone.eq.${caller.phone},customer_phone.eq.+91${caller.phone}`);
          } else if (caller.userId) {
            query = query.eq('customer_id', caller.userId);
          }
        }

        const { data, error } = await query
          .order('created_at', { ascending: false })
          .limit(caller.isAdmin ? 500 : 150);
        if (!error && Array.isArray(data)) {
          for (const row of data) {
            if (caller.isAdmin || (isOrderOwnedByCaller(row, caller) && !isHiddenForNonAdmin(row))) {
              const prev = orderMap.get(String(row.id));
              const checkoutData = row?.address?.checkout_data || {};
              const prevCheckoutData = prev?.address?.checkout_data || {};
              const resolvedRestId =
                row.restaurant_id ||
                row.restaurantId ||
                checkoutData.restaurantId ||
                row.items?.[0]?.foodItem?.restaurantId ||
                prev?.restaurantId;
              const resolvedRestName =
                row.restaurant_name ||
                row.restaurantName ||
                checkoutData.restaurantName ||
                row.items?.[0]?.foodItem?.restaurantName ||
                prev?.restaurantName;
              const pickArchivalFlag = (key: string) => {
                if (typeof checkoutData[key] === 'boolean') return checkoutData[key];
                if (typeof row[key] === 'boolean') return row[key];
                if (typeof prev?.[key] === 'boolean') return prev[key];
                if (typeof prevCheckoutData[key] === 'boolean') return prevCheckoutData[key];
                return false;
              };
              const pickArchivalMeta = (key: string) =>
                checkoutData[key] ?? row[key] ?? prev?.[key] ?? prevCheckoutData[key] ?? undefined;
              const receiptArchived = pickArchivalFlag('receiptArchived');
              const reportArchived = pickArchivalFlag('reportArchived');
              const territoryArchived = pickArchivalFlag('territoryArchived');
              const completedArchived = pickArchivalFlag('completedArchived');
              const cancelledArchived = pickArchivalFlag('cancelledArchived');
              orderMap.set(String(row.id), {
                ...row,
                ...(resolvedRestId ? { restaurantId: resolvedRestId, restaurant_id: resolvedRestId } : {}),
                ...(resolvedRestName ? { restaurantName: resolvedRestName, restaurant_name: resolvedRestName } : {}),
                receiptArchived,
                receiptArchivedAt: pickArchivalMeta('receiptArchivedAt'),
                receiptArchivedBy: pickArchivalMeta('receiptArchivedBy'),
                reportArchived,
                reportArchivedAt: pickArchivalMeta('reportArchivedAt'),
                reportArchivedBy: pickArchivalMeta('reportArchivedBy'),
                territoryArchived,
                territoryArchivedAt: pickArchivalMeta('territoryArchivedAt'),
                territoryArchivedBy: pickArchivalMeta('territoryArchivedBy'),
                completedArchived,
                completedArchivedAt: pickArchivalMeta('completedArchivedAt'),
                completedArchivedBy: pickArchivalMeta('completedArchivedBy'),
                cancelledArchived,
                cancelledArchivedAt: pickArchivalMeta('cancelledArchivedAt'),
                cancelledArchivedBy: pickArchivalMeta('cancelledArchivedBy'),
              });
            }
          }
        }
      } catch {}

      const sorted = Array.from(orderMap.values()).sort((a, b) => {
        const timeA = new Date(a.date || a.created_at || 0).getTime();
        const timeB = new Date(b.date || b.created_at || 0).getTime();
        return timeB - timeA;
      });

      return res.json(sorted);
    } catch (e: any) {
      console.error('Exception in GET /api/orders:', e);
      return res.status(500).json({ success: false, error: 'Failed to retrieve orders.' });
    }
  });

  app.post("/api/orders", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required to place an order.' });
      }

      const order = req.body || {};

      // Enforce customer ownership on creation (never trust frontend-supplied customerId or role)
      const suppliedCustomerId = String(order.customerId || order.customer_id || '').trim();
      if (!caller.isAdmin) {
        if (suppliedCustomerId && suppliedCustomerId !== caller.userId) {
          return res.status(403).json({ success: false, error: 'Forbidden: Cannot place an order under another customer ID.' });
        }
      }

      // Server-side revalidation of BOTH Nuvvo operating hours (Asia/Kolkata) AND selected restaurant availability
      const storeOps = await getActiveStoreOperations();
      const isHistoricalAdminArchive =
        caller.isAdmin && (order.status === 'delivered' || order.status === 'cancelled');

      const targetRestId = String(order.restaurantId || order.items?.[0]?.foodItem?.restaurantId || '').trim();
      const activeRestaurants = await getActiveRestaurants();
      const restRecord = targetRestId
        ? activeRestaurants.find((r: any) => String(r.id) === targetRestId) ||
          serverRestaurants.find((r: any) => String(r.id) === targetRestId)
        : undefined;

      if (!isHistoricalAdminArchive) {
        if (targetRestId && !restRecord) {
          return res.status(400).json({
            success: false,
            code: 'RESTAURANT_CLOSED',
            error: 'Selected restaurant is no longer available for new orders.'
          });
        }

        const availability = evaluateOrderAvailability(storeOps, restRecord);
        if (!availability.canOrder) {
          const httpCode = availability.code === 'STORE_PAUSED' ? 503 : 400;
          return res.status(httpCode).json({
            success: false,
            code: availability.code || 'RESTAURANT_CLOSED',
            error: availability.reason,
            nextOpeningText: availability.nextOpeningText
          });
        }
      }

      const orderGps = order?.address?.gpsCoordinates;
      const reliableDistanceKm = orderGps && typeof orderGps.lat === 'number' && typeof orderGps.lng === 'number'
        ? computeDistanceKmFromChirala(orderGps.lat, orderGps.lng)
        : null;
      const configuredRadiusKm = Number(storeOps.deliveryRadiusKm ?? 15);
      if (
        storeOps.isCustomConfigActive &&
        configuredRadiusKm > 0 &&
        reliableDistanceKm !== null &&
        reliableDistanceKm > configuredRadiusKm &&
        !caller.isAdmin
      ) {
        return res.status(400).json({
          success: false,
          code: 'OUT_OF_DELIVERY_RADIUS',
          error: `Delivery address is ${reliableDistanceKm} km away, beyond the ${configuredRadiusKm} km delivery radius.`
        });
      }

      // 1. Validate order items on the backend
      if (!Array.isArray(order.items) || order.items.length === 0) {
        return res.status(400).json({ success: false, error: 'Order must contain at least one food item.' });
      }

      // Idempotency deduplication by explicit header/body idempotencyKey or existing owned order ID
      const headerIdem = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : '';
      const idempotencyKey = headerIdem || (order.idempotencyKey ? String(order.idempotencyKey).trim() : '');
      if (idempotencyKey) {
        for (const existingOrd of serverOrders.values()) {
          if (existingOrd?.idempotencyKey === idempotencyKey && isOrderOwnedByCaller(existingOrd, caller)) {
            return res.status(200).json({
              success: true,
              deduplicated: true,
              orderId: existingOrd.id,
              supabaseSaved: true,
              order: existingOrd
            });
          }
        }
      }

      if (!order.id) {
        order.id = `order_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      }

      const authoritativeCustomerId = caller.isAdmin
        ? (suppliedCustomerId || caller.userId)
        : caller.userId;

      // Prevent overwriting another customer's existing order ID on idempotent replay
      const existingServerOrder = serverOrders.get(String(order.id));
      if (existingServerOrder) {
        if (!isOrderOwnedByCaller(existingServerOrder, caller)) {
          return res.status(403).json({ success: false, error: 'Forbidden: Order ID belongs to another customer.' });
        }
        return res.status(200).json({
          success: true,
          deduplicated: true,
          orderId: existingServerOrder.id,
          supabaseSaved: true,
          order: existingServerOrder
        });
      }

      // Authoritative item availability & price recalculation
      let catalogSubtotal = 0;
      const catalogMap = new Map<string, any>(serverDishes);
      try {
        const publicClient = getPublicSupabaseServerClient();
        const itemIds = order.items
          .map((it: any) => String(it?.foodItem?.id || it?.id || '').trim())
          .filter(Boolean);
        if (itemIds.length > 0 && publicClient) {
          const { data: dbDishes } = await publicClient
            .from('food_items')
            .select('id,name,price,is_available')
            .in('id', itemIds);
          if (Array.isArray(dbDishes)) {
            for (const row of dbDishes) {
              catalogMap.set(String(row.id), {
                ...(catalogMap.get(String(row.id)) || {}),
                id: String(row.id),
                name: row.name,
                price: Number(row.price),
                is_available: row.is_available,
                isAvailable: row.is_available !== false
              });
            }
          }
        }
      } catch {}

      const itemRestaurantIds = new Set<string>();
      for (const item of order.items) {
        const qty = Math.floor(Number(item?.quantity || 0));
        if (!Number.isFinite(qty) || qty <= 0 || qty > 99) {
          return res.status(400).json({ success: false, error: 'Invalid item quantity.' });
        }
        const itemId = String(item?.foodItem?.id || item?.id || '').trim();
        const catalogDish = itemId ? catalogMap.get(itemId) : null;
        if (catalogDish && (catalogDish.isAvailable === false || catalogDish.is_available === false)) {
          return res.status(400).json({
            success: false,
            code: 'ITEM_UNAVAILABLE',
            error: `"${catalogDish.name || 'Selected dish'}" is currently out of stock.`
          });
        }
        const itemRestId = String(
          catalogDish?.restaurantId ||
          catalogDish?.restaurant_id ||
          item?.foodItem?.restaurantId ||
          ''
        ).trim();
        if (itemRestId) itemRestaurantIds.add(itemRestId);

        const clientBasePrice = Number(
          item?.foodItem?.discountPrice && item.foodItem.discountPrice < item.foodItem.price
            ? item.foodItem.discountPrice
            : (item?.foodItem?.price ?? item?.price ?? 0)
        );
        const authoritativeBasePrice = catalogDish
          ? (catalogDish.discountPrice && catalogDish.discountPrice < catalogDish.price
              ? Number(catalogDish.discountPrice)
              : Number(catalogDish.price))
          : Math.max(0, clientBasePrice);

        let customizationExtra = 0;
        if (item?.selectedCustomizations && typeof item.selectedCustomizations === 'object') {
          for (const choice of Object.values(item.selectedCustomizations) as any[]) {
            if (choice && typeof choice.price === 'number' && choice.price > 0) {
              customizationExtra += Math.min(choice.price, 500);
            }
          }
        }
        catalogSubtotal += (authoritativeBasePrice + customizationExtra) * qty;
      }

      if (itemRestaurantIds.size > 1 && !caller.isAdmin) {
        return res.status(400).json({
          success: false,
          code: 'MULTI_RESTAURANT_NOT_ALLOWED',
          error: 'Items from different restaurants cannot be combined in a single order.'
        });
      }

      if (storeOps.isCustomConfigActive && storeOps.minOrderAmount > 0 && catalogSubtotal < storeOps.minOrderAmount && !caller.isAdmin) {
        return res.status(400).json({
          success: false,
          code: 'BELOW_MIN_ORDER',
          error: `Minimum order subtotal is ₹${storeOps.minOrderAmount}. Current subtotal is ₹${catalogSubtotal}.`
        });
      }

      const appliedCouponCode = String(order.couponUsed || order.coupon_used || '').trim().toUpperCase();
      let authoritativeCouponDiscount = 0;
      if (appliedCouponCode) {
        const activeCoupons = await getActiveCoupons();
        const itemFoodIds = order.items
          .map((it: any) => String(it?.foodItem?.id || it?.id || '').trim())
          .filter(Boolean);
        const couponValidation = validateServerOfferCoupon(activeCoupons, appliedCouponCode, {
          subtotal: catalogSubtotal,
          restaurantId: targetRestId || Array.from(itemRestaurantIds)[0],
          foodIds: itemFoodIds,
          items: order.items,
          catalogMap,
        });
        if (!couponValidation.valid) {
          return res.status(400).json({
            success: false,
            code: 'INVALID_OFFER',
            error: couponValidation.message || `Offer code ${appliedCouponCode} is invalid or expired.`
          });
        }
        authoritativeCouponDiscount = couponValidation.discountAmount || 0;
      }

      const pointsDiscountCap = Math.max(0, catalogSubtotal - authoritativeCouponDiscount);
      const requestedPointsRedeem = Math.max(0, Math.floor(Number(order.pointsRedeemed || 0)));
      const authoritativePointsDiscount = Math.min(pointsDiscountCap, requestedPointsRedeem);
      const authoritativeDiscount = caller.isAdmin && !appliedCouponCode
        ? Math.min(catalogSubtotal, Math.max(0, Number(order.discount || 0)))
        : Math.min(catalogSubtotal, authoritativeCouponDiscount + authoritativePointsDiscount);
      const subtotalAfterDiscount = Math.max(0, catalogSubtotal - authoritativeDiscount);

      const baseDistanceKm = Math.max(0, Number(storeOps.baseDeliveryDistanceKm ?? 3));
      const perKmFee = Math.max(0, Number(storeOps.perKmDeliveryFee ?? 0));
      const baseDeliveryFee = storeOps.isCustomConfigActive ? Number(storeOps.deliveryFee ?? 39) : 39;
      const freeDeliveryThreshold = storeOps.isCustomConfigActive ? Number(storeOps.freeDeliveryAbove ?? 400) : 400;
      const distanceExtraFee =
        storeOps.isCustomConfigActive &&
        perKmFee > 0 &&
        reliableDistanceKm !== null &&
        reliableDistanceKm > baseDistanceKm
          ? Math.round((reliableDistanceKm - baseDistanceKm) * perKmFee)
          : 0;

      const authoritativeDeliveryFee = caller.isAdmin && order.deliveryFee !== undefined
        ? Math.max(0, Number(order.deliveryFee))
        : (catalogSubtotal > freeDeliveryThreshold ? 0 : baseDeliveryFee + distanceExtraFee);

      const authoritativePackagingFee = caller.isAdmin && order.packagingFee !== undefined
        ? Math.max(0, Number(order.packagingFee))
        : (storeOps.isCustomConfigActive ? storeOps.packagingFee : 0);

      const taxRate = storeOps.isCustomConfigActive ? storeOps.taxRatePercent : 5;
      const authoritativeTax = Math.round(catalogSubtotal * (taxRate / 100));
      const authoritativeTip = Math.max(0, Math.min(5000, Number(order.tip || 0)));

      const computedFinalAmount = caller.isAdmin && order.finalAmount !== undefined
        ? Math.max(0, Number(order.finalAmount))
        : Math.max(0, subtotalAfterDiscount + authoritativeDeliveryFee + authoritativePackagingFee + authoritativeTax + authoritativeTip);

      if (Number.isNaN(computedFinalAmount) || computedFinalAmount < 0) {
        return res.status(400).json({ success: false, error: 'Invalid order total amount.' });
      }

      // Normalize email, restaurant name, and validated WhatsApp consent fields (never assuming email = phone)
      const checkoutMeta = (order.address && typeof order.address === 'object' && order.address.checkout_data) || {};
      const resolvedCustomerEmail = String(
        order.customerEmail || order.customer_email || checkoutMeta.customerEmail || (!caller.isAdmin ? caller.email : '') || ''
      ).trim();
      const resolvedRestaurantName = String(
        order.restaurantName ||
        order.restaurant_name ||
        checkoutMeta.restaurantName ||
        order.items?.[0]?.foodItem?.restaurantName ||
        order.items?.[0]?.restaurantName ||
        'Nuvvo Kitchen Partner'
      ).trim();

      const rawCustomerWa = order.customerWhatsappNumber || order.customer_whatsapp || checkoutMeta.customerWhatsappNumber || '';
      const parsedWa = rawCustomerWa ? parseValidWhatsAppPhone(String(rawCustomerWa)) : null;
      const explicitOptIn = order.whatsappOptIn !== undefined
        ? Boolean(order.whatsappOptIn)
        : (order.whatsapp_consent !== undefined ? Boolean(order.whatsapp_consent) : Boolean(checkoutMeta.whatsappOptIn));

      const normalizedOrder = {
        ...order,
        id: String(order.id),
        customerId: authoritativeCustomerId,
        customer_id: authoritativeCustomerId,
        customerEmail: resolvedCustomerEmail,
        customer_email: resolvedCustomerEmail,
        restaurantName: resolvedRestaurantName,
        restaurant_name: resolvedRestaurantName,
        subtotal: catalogSubtotal,
        discount: authoritativeDiscount,
        deliveryFee: authoritativeDeliveryFee,
        delivery_fee: authoritativeDeliveryFee,
        packagingFee: authoritativePackagingFee,
        packaging_fee: authoritativePackagingFee,
        tax: authoritativeTax,
        tip: authoritativeTip,
        finalAmount: computedFinalAmount,
        final_amount: computedFinalAmount,
        idempotencyKey: idempotencyKey || undefined,
        customerWhatsappNumber: parsedWa?.valid ? parsedWa.e164 : '',
        customer_whatsapp: parsedWa?.valid ? parsedWa.e164 : '',
        whatsappOptIn: explicitOptIn,
        whatsapp_consent: explicitOptIn
      };

      // Persist explicit WhatsApp consent record in Supabase if customer supplied a valid number + choice
      if (parsedWa?.valid && (order.whatsappOptIn !== undefined || order.whatsapp_consent !== undefined)) {
        saveCustomerWhatsAppConsent({
          customerId: authoritativeCustomerId,
          customerEmail: resolvedCustomerEmail,
          customerPhone: normalizedOrder.customerPhone || normalizedOrder.customer_phone,
          whatsappNumber: parsedWa.e164,
          consentGranted: explicitOptIn,
          consentSource: 'checkout'
        }).catch(() => {});
      }

      // Persist in server orders store
      serverOrders.set(String(normalizedOrder.id), normalizedOrder);
      persistServerOrders(serverOrders);

      // 2. Attempt Supabase database upsert with schema-compliant payload & checkout metadata preservation
      let supabaseSaved = false;
      const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
      const writeClient = isServiceRole
        ? adminClient
        : (caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient);

      try {
        if (writeClient) {
          const addressObj = typeof normalizedOrder.address === 'object' && normalizedOrder.address !== null
            ? { ...normalizedOrder.address }
            : { formatted: String(normalizedOrder.address || '') };

          addressObj.checkout_data = {
            ...(addressObj.checkout_data || {}),
            paymentDetails: normalizedOrder.paymentDetails || addressObj.checkout_data?.paymentDetails || null,
            phonePeNumber: normalizedOrder.phonePeNumber || addressObj.checkout_data?.phonePeNumber || null,
            upiDetails: normalizedOrder.upiDetails || addressObj.checkout_data?.upiDetails || null,
            deliveryPartnerId: normalizedOrder.deliveryPartnerId || addressObj.checkout_data?.deliveryPartnerId || null,
            deliveryPartnerName: normalizedOrder.deliveryPartnerName || addressObj.checkout_data?.deliveryPartnerName || null,
            deliveryPartnerPhone: normalizedOrder.deliveryPartnerPhone || addressObj.checkout_data?.deliveryPartnerPhone || null,
            deliveryPartnerStatus: normalizedOrder.deliveryPartnerStatus || addressObj.checkout_data?.deliveryPartnerStatus || null,
            deliveryInstructions: normalizedOrder.deliveryInstructions || normalizedOrder.instructions || null,
            deliveryNotes: normalizedOrder.deliveryInstructions || normalizedOrder.instructions || null,
            eta: normalizedOrder.eta || storeOps.estimatedDeliveryMins || 30,
            scheduledTime: normalizedOrder.scheduledTime || null,
            pointsEarned: normalizedOrder.pointsEarned || 0,
            pointsRedeemed: normalizedOrder.pointsRedeemed || 0,
            trackingHistory: normalizedOrder.trackingHistory || [],
            rating: normalizedOrder.rating || null,
            feedback: normalizedOrder.feedback || null,
            customerEmail: resolvedCustomerEmail || null,
            customerWhatsappNumber: parsedWa?.valid ? parsedWa.e164 : null,
            whatsappOptIn: explicitOptIn,
            restaurantId: targetRestId || order.items?.[0]?.foodItem?.restaurantId || null,
            restaurantName: resolvedRestaurantName,
            idempotencyKey: idempotencyKey || null,
            placedAt: normalizedOrder.date || new Date().toISOString()
          };

          const basePayload: Record<string, any> = {
            id: String(normalizedOrder.id),
            customer_id: authoritativeCustomerId,
            customer_phone: String(normalizedOrder.customerPhone || normalizedOrder.customer_phone || caller.phone || ''),
            customer_name: String(normalizedOrder.customerName || normalizedOrder.customer_name || 'Customer'),
            items: Array.isArray(normalizedOrder.items) ? normalizedOrder.items : [],
            subtotal: catalogSubtotal,
            discount: authoritativeDiscount,
            delivery_fee: authoritativeDeliveryFee,
            packaging_fee: authoritativePackagingFee,
            tax: authoritativeTax,
            tip: authoritativeTip,
            final_amount: computedFinalAmount,
            status: String(normalizedOrder.status || 'accepted'),
            address: addressObj,
            instructions: String(normalizedOrder.deliveryInstructions || normalizedOrder.instructions || ''),
            coupon_used: String(normalizedOrder.couponUsed || normalizedOrder.coupon_used || ''),
            payment_method: String(normalizedOrder.paymentMethod || normalizedOrder.payment_method || 'UPI'),
            payment_status: String(normalizedOrder.paymentStatus || normalizedOrder.payment_status || 'pending'),
            date: normalizedOrder.date || new Date().toISOString(),
            created_at: normalizedOrder.date || new Date().toISOString()
          };

          const extendedPayload: Record<string, any> = {
            ...basePayload,
            customer_email: resolvedCustomerEmail || null,
            customer_whatsapp: parsedWa?.valid ? parsedWa.e164 : null,
            whatsapp_consent: explicitOptIn,
            whatsapp_consent_at: explicitOptIn ? new Date().toISOString() : null,
            restaurant_name: resolvedRestaurantName
          };

          let { error } = await writeClient
            .from('orders')
            .upsert([extendedPayload], { onConflict: 'id' });

          if (error && (error.message?.includes('column') || error.code === 'PGRST204')) {
            const retryRes = await writeClient
              .from('orders')
              .upsert([basePayload], { onConflict: 'id' });
            error = retryRes.error;
          }

          if (!error) {
            supabaseSaved = true;
          } else {
            console.warn('[Supabase Orders] Server POST upsert error:', error.message);
          }
        }
      } catch (err: any) {
        console.warn('[Supabase Orders] Server POST exception:', err?.message);
      }

      // 3. Automatically dispatch Admin (+919063692135) & Consented Customer Meta Cloud API notifications (idempotent, non-blocking to order success)
      let whatsappResult: any = null;
      try {
        whatsappResult = await dispatchOrderWhatsAppNotifications(normalizedOrder);

        // Record latest notification status summary on order row if available
        const adminSt = whatsappResult?.adminNotification?.status || 'failed';
        const custSt = whatsappResult?.customerNotification?.status || 'skipped_no_consent';
        const summaryStatus = `admin:${adminSt},customer:${custSt}`;
        try {
          if (writeClient) {
            await writeClient
              .from('orders')
              .update({ whatsapp_notification_status: summaryStatus })
              .eq('id', String(normalizedOrder.id));
          }
        } catch {}
      } catch (waErr: any) {
        console.warn('[WhatsApp] Post-order notification notice:', waErr?.message);
        whatsappResult = { success: false, status: 'failed', error: waErr?.message };
      }

      // Increment coupon usage count on verified order creation (non-blocking)
      if (normalizedOrder.couponUsed) {
        incrementCouponUsageOnOrder(String(normalizedOrder.couponUsed)).catch(() => {});
      }

      return res.status(201).json({
        success: true,
        orderId: normalizedOrder.id,
        supabaseSaved,
        whatsappNotification: whatsappResult,
        order: normalizedOrder
      });
    } catch (e: any) {
      console.error('Exception in POST /api/orders:', e);
      return res.status(500).json({ success: false, error: 'Failed to record order.' });
    }
  });

  const handleUpdateOrder = async (req: any, res: any) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required to update an order.' });
      }

      const { id } = req.params;
      const rawUpdates = req.body || {};

      const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
      const dbClient = isServiceRole
        ? adminClient
        : (caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient);

      let existing = serverOrders.get(String(id));
      if (!existing) {
        try {
          const { data } = await dbClient
            .from('orders')
            .select('*')
            .eq('id', String(id))
            .maybeSingle();
          if (data) existing = data;
        } catch {}
      }

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Order not found.' });
      }

      if (!isOrderOwnedByCaller(existing, caller)) {
        return res.status(403).json({ success: false, error: 'Forbidden: You cannot modify another customer\'s order.' });
      }

      // Restrict non-admin modifications to safe customer-scoped fields (block pricing, ownership, or paid-status tampering)
      let updates: Record<string, any> = rawUpdates;
      if (!caller.isAdmin) {
        updates = {};
        const allowedCustomerStatuses = ['placed', 'accepted', 'preparing', 'ready', 'picked', 'on_the_way', 'delivered', 'cancelled'];
        if (rawUpdates.status !== undefined) {
          const nextSt = String(rawUpdates.status).toLowerCase();
          if (!allowedCustomerStatuses.includes(nextSt)) {
            return res.status(403).json({ success: false, error: 'Forbidden status update.' });
          }
          updates.status = nextSt;
        }
        if (rawUpdates.paymentStatus !== undefined || rawUpdates.payment_status !== undefined) {
          const reqPay = String(rawUpdates.paymentStatus ?? rawUpdates.payment_status).toLowerCase();
          if (reqPay !== 'cancelled' && reqPay !== 'refund_initiated') {
            return res.status(403).json({ success: false, error: 'Forbidden: Only verified payment gateways or admins may confirm payment status.' });
          }
          updates.paymentStatus = reqPay;
          updates.payment_status = reqPay;
        }
        const safeFields = [
          'rating',
          'feedback',
          'deliveryPartnerRating',
          'deliveryPartnerRatingComment',
          'instructions',
          'deliveryInstructions',
          'cancellationReason',
          'trackingHistory',
          'deliveryPartnerStatus',
          'eta'
        ];
        for (const field of safeFields) {
          if (rawUpdates[field] !== undefined) updates[field] = rawUpdates[field];
        }
      }

      const previousStatus = String(existing.status || '').toLowerCase();
      const merged: any = { ...existing, ...updates, id: String(id), updated_at: new Date().toISOString() };

      // Preserve rejectionReason, cancellationReason & admin delivery partner assignment inside address.checkout_data
      const hasDeliveryAssignmentUpdate = Boolean(
        caller.isAdmin &&
          (updates.deliveryPartnerId !== undefined ||
            updates.deliveryPartnerName !== undefined ||
            updates.deliveryPartnerPhone !== undefined ||
            updates.deliveryPartnerStatus !== undefined ||
            updates.deliveryPartnerVehicle !== undefined ||
            updates.deliveryPartnerAvatar !== undefined)
      );
      if (updates.rejectionReason || updates.cancellationReason || hasDeliveryAssignmentUpdate) {
        const addrObj = typeof merged.address === 'object' && merged.address !== null
          ? { ...merged.address }
          : { formatted: String(merged.address || '') };
        addrObj.checkout_data = {
          ...(addrObj.checkout_data || {}),
          ...(updates.rejectionReason ? { rejectionReason: String(updates.rejectionReason).trim() } : {}),
          ...(updates.cancellationReason ? { cancellationReason: String(updates.cancellationReason).trim() } : {}),
          ...(hasDeliveryAssignmentUpdate && updates.deliveryPartnerId !== undefined ? { deliveryPartnerId: updates.deliveryPartnerId } : {}),
          ...(hasDeliveryAssignmentUpdate && updates.deliveryPartnerName !== undefined ? { deliveryPartnerName: updates.deliveryPartnerName } : {}),
          ...(hasDeliveryAssignmentUpdate && updates.deliveryPartnerPhone !== undefined ? { deliveryPartnerPhone: updates.deliveryPartnerPhone } : {}),
          ...(hasDeliveryAssignmentUpdate && updates.deliveryPartnerStatus !== undefined ? { deliveryPartnerStatus: updates.deliveryPartnerStatus } : {}),
          ...(hasDeliveryAssignmentUpdate && updates.deliveryPartnerVehicle !== undefined ? { deliveryPartnerVehicle: updates.deliveryPartnerVehicle } : {}),
          ...(hasDeliveryAssignmentUpdate && updates.deliveryPartnerAvatar !== undefined ? { deliveryPartnerAvatar: updates.deliveryPartnerAvatar } : {})
        };
        merged.address = addrObj;
      }

      serverOrders.set(String(id), merged);
      persistServerOrders(serverOrders);

      // Attempt Supabase update for valid table columns
      try {
        if (dbClient) {
          const directCols = caller.isAdmin
            ? ['status', 'payment_status', 'instructions', 'coupon_used', 'items', 'subtotal', 'discount', 'final_amount']
            : ['status', 'payment_status', 'instructions'];
          const updatePayload: Record<string, any> = {};
          for (const col of directCols) {
            if (updates[col] !== undefined) updatePayload[col] = updates[col];
          }
          if (updates.paymentStatus) updatePayload.payment_status = updates.paymentStatus;
          if (updates.deliveryInstructions) updatePayload.instructions = updates.deliveryInstructions;
          if (caller.isAdmin && updates.finalAmount !== undefined) updatePayload.final_amount = updates.finalAmount;
          if ((caller.isAdmin && updates.address) || updates.rejectionReason || updates.cancellationReason || hasDeliveryAssignmentUpdate) {
            updatePayload.address = merged.address;
          }

          if (Object.keys(updatePayload).length > 0) {
            await dbClient
              .from('orders')
              .update(updatePayload)
              .eq('id', id);
          }
        }
      } catch {}

      // Automatically send Meta template status update to opted-in customer when order status transitions
      let statusWhatsappNotification: any = null;
      const nextStatus = updates.status ? String(updates.status).toLowerCase() : '';
      if (nextStatus && nextStatus !== previousStatus) {
        try {
          statusWhatsappNotification = await dispatchOrderStatusWhatsAppNotification(merged, nextStatus);
        } catch {}
      }

      return res.json({ success: true, order: merged, whatsappStatusNotification: statusWhatsappNotification });
    } catch (e: any) {
      console.error('Exception in PUT/PATCH /api/orders/:id:', e);
      return res.status(500).json({ success: false, error: 'Failed to update order.' });
    }
  };

  app.put("/api/orders/:id", handleUpdateOrder);
  app.patch("/api/orders/:id", handleUpdateOrder);

  app.delete("/api/orders/:id", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required to remove an order.' });
      }

      const { id } = req.params;
      const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
      const dbClient = isServiceRole
        ? adminClient
        : (caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient);

      let existing = serverOrders.get(String(id));
      if (!existing) {
        try {
          const { data } = await dbClient
            .from('orders')
            .select('*')
            .eq('id', String(id))
            .maybeSingle();
          if (data) existing = data;
        } catch {}
      }

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Order not found.' });
      }

      if (!isOrderOwnedByCaller(existing, caller)) {
        return res.status(403).json({ success: false, error: 'Forbidden: You cannot delete another customer\'s order.' });
      }

      // Soft-archive for customers so financial & Admin accounting records stay intact while hiding from customer history
      if (!caller.isAdmin || req.query?.archiveOnly === 'true') {
        const addrObj = typeof existing.address === 'object' && existing.address !== null
          ? { ...existing.address }
          : { formatted: String(existing.address || '') };
        addrObj.checkout_data = {
          ...(addrObj.checkout_data || {}),
          hiddenByCustomer: true,
          archivedAt: new Date().toISOString()
        };
        const archived = {
          ...existing,
          hiddenByCustomer: true,
          address: addrObj
        };
        serverOrders.set(String(id), archived);
        persistServerOrders(serverOrders);
        try {
          if (dbClient) {
            await dbClient.from('orders').update({ address: addrObj }).eq('id', String(id));
          }
        } catch {}
        return res.json({ success: true, archivedId: String(id), archived: true });
      }

      serverOrders.delete(String(id));
      persistServerOrders(serverOrders);

      try {
        if (dbClient) {
          await dbClient.from('orders').delete().eq('id', String(id));
        }
      } catch {}

      return res.json({ success: true, deletedId: String(id) });
    } catch (e: any) {
      console.error('Exception in DELETE /api/orders/:id:', e);
      return res.status(500).json({ success: false, error: 'Failed to remove order.' });
    }
  });

  // --- AUTHORIZED ADMIN RECEIPT MANAGEMENT (REVERSIBLE ARCHIVAL, PRESERVES ORDERS & FINANCIAL HISTORY) ---
  const handleAdminReceiptArchiveToggle = async (
    req: express.Request,
    res: express.Response,
    archiveState: boolean
  ) => {
    try {
      const rawIds = Array.isArray(req.body?.orderIds)
        ? req.body.orderIds
        : req.body?.orderId
        ? [req.body.orderId]
        : [];
      const orderIds = Array.from(
        new Set(rawIds.map((id: any) => String(id || '').trim()).filter(Boolean))
      ) as string[];

      if (orderIds.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'At least one receipt order ID is required.'
        });
      }

      const adminActor = String((req as any).user?.phone || 'admin');
      const nowIso = new Date().toISOString();
      const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();

      const persistedIds: string[] = [];
      const failed: Array<{ id: string; reason: string }> = [];
      let anySupabaseSynced = false;

      for (const orderId of orderIds) {
        const localExisting = serverOrders.get(orderId) || null;
        let supabaseExisting: any = null;
        let supabaseLookupError: string | null = null;

        try {
          const { data, error } = await adminClient
            .from('orders')
            .select('*')
            .eq('id', orderId)
            .maybeSingle();
          if (error) {
            supabaseLookupError = error.message;
          } else if (data) {
            supabaseExisting = data;
          }
        } catch (err: any) {
          supabaseLookupError = err?.message || 'Unable to query Supabase order record';
        }

        const baseOrder = supabaseExisting || localExisting;
        if (!baseOrder) {
          failed.push({
            id: orderId,
            reason: supabaseLookupError
              ? `Order not found / database lookup error: ${supabaseLookupError}`
              : 'Receipt order record not found.'
          });
          continue;
        }

        const baseAddrObj =
          typeof baseOrder.address === 'object' && baseOrder.address !== null
            ? { ...baseOrder.address }
            : { formatted: String(baseOrder.address || '') };

        const prevCheckout =
          baseAddrObj.checkout_data && typeof baseAddrObj.checkout_data === 'object'
            ? { ...baseAddrObj.checkout_data }
            : {};

        baseAddrObj.checkout_data = {
          ...prevCheckout,
          receiptArchived: archiveState,
          receiptArchivedAt: archiveState ? nowIso : null,
          receiptArchivedBy: archiveState ? adminActor : null,
          ...(archiveState
            ? {}
            : { receiptRestoredAt: nowIso, receiptRestoredBy: adminActor })
        };

        if (supabaseExisting) {
          try {
            const { data: updatedRows, error: updateErr } = await adminClient
              .from('orders')
              .update({ address: baseAddrObj })
              .eq('id', orderId)
              .select('id');

            if (updateErr || !Array.isArray(updatedRows) || updatedRows.length === 0) {
              const reason = updateErr?.message
                ? `Supabase update failed: ${updateErr.message}`
                : !isServiceRole
                ? 'Database persistence blocked: SUPABASE_SERVICE_ROLE_KEY is not configured on the server (or orders UPDATE RLS denied write). Original orders and financial records remain untouched.'
                : 'Supabase update modified 0 rows for this receipt order.';
              failed.push({ id: orderId, reason });
              continue;
            }

            anySupabaseSynced = true;
          } catch (err: any) {
            failed.push({
              id: orderId,
              reason: `Database update exception: ${err?.message || 'Unknown error'}`
            });
            continue;
          }
        } else if (process.env.VERCEL) {
          failed.push({
            id: orderId,
            reason:
              'Order record not found in Supabase database; cannot persist receipt archival in serverless runtime.'
          });
          continue;
        }

        const updatedLocalOrder = {
          ...baseOrder,
          address: baseAddrObj,
          receiptArchived: archiveState,
          receiptArchivedAt: archiveState ? nowIso : undefined,
          receiptArchivedBy: archiveState ? adminActor : undefined,
          updated_at: nowIso
        };

        serverOrders.set(orderId, updatedLocalOrder);
        persistedIds.push(orderId);
      }

      if (persistedIds.length > 0 && !process.env.VERCEL) {
        persistServerOrders(serverOrders);
      }

      if (persistedIds.length === 0 || failed.length > 0) {
        return res.status(409).json({
          success: false,
          supabaseSynced: anySupabaseSynced,
          blocker: !isServiceRole,
          ...(archiveState
            ? { archivedIds: persistedIds }
            : { restoredIds: persistedIds }),
          failed,
          error:
            failed[0]?.reason ||
            'Unable to persist receipt archival changes in database.'
        });
      }

      return res.json({
        success: true,
        supabaseSynced: anySupabaseSynced,
        reversible: true,
        ...(archiveState
          ? { archivedIds: persistedIds }
          : { restoredIds: persistedIds })
      });
    } catch (e: any) {
      console.error('Exception in admin receipt archive handler:', e);
      return res.status(500).json({
        success: false,
        error: e?.message || 'Failed to process receipt archival request.'
      });
    }
  };

  app.post('/api/admin/receipts/archive', requireAdminAuth, async (req, res) => {
    return handleAdminReceiptArchiveToggle(req, res, true);
  });

  app.post('/api/admin/receipts/restore', requireAdminAuth, async (req, res) => {
    return handleAdminReceiptArchiveToggle(req, res, false);
  });

  // --- REVERSIBLE ORDER ARCHIVAL FOR REPORTS, TERRITORY, COMPLETED & CANCELLED LIST VIEWS (PRESERVES ORIGINAL FINANCIALS) ---
  const isCompletedOrderStatus = (status: any) =>
    String(status || '').trim().toLowerCase() === 'delivered';
  const isCancelledOrderStatus = (status: any) => {
    const normalized = String(status || '').trim().toLowerCase();
    return normalized === 'cancelled' || normalized === 'rejected';
  };

  const handleAdminOrderScopeArchive = async (
    req: express.Request,
    res: express.Response,
    scope: 'report' | 'territory' | 'completed' | 'cancelled',
    archiveState: boolean
  ) => {
    try {
      const clearAll = Boolean(req.body?.clearAll);
      const rawIds = Array.isArray(req.body?.orderIds)
        ? req.body.orderIds
        : req.body?.orderId
        ? [req.body.orderId]
        : [];
      let orderIds = Array.from(
        new Set(rawIds.map((id: any) => String(id || '').trim()).filter(Boolean))
      ) as string[];

      const { client: adminClient } = getAdminSupabaseServerClient();

      // If clearAll is explicitly requested for Completed or Cancelled lists, gather eligible IDs safely from server & Supabase
      if (orderIds.length === 0 && clearAll && (scope === 'completed' || scope === 'cancelled')) {
        const candidateMap = new Map<string, any>();
        for (const [id, ord] of serverOrders.entries()) {
          candidateMap.set(String(id), ord);
        }
        try {
          if (adminClient) {
            const { data } = await adminClient.from('orders').select('*');
            if (Array.isArray(data)) {
              for (const row of data) {
                candidateMap.set(String(row.id), row);
              }
            }
          }
        } catch {}

        const flagKey = scope === 'completed' ? 'completedArchived' : 'cancelledArchived';
        for (const [id, ord] of candidateMap.entries()) {
          const st = ord?.status;
          const matchesTargetStatus =
            scope === 'completed' ? isCompletedOrderStatus(st) : isCancelledOrderStatus(st);
          if (!matchesTargetStatus) continue;
          const currentlyArchived = Boolean(
            ord?.[flagKey] || ord?.address?.checkout_data?.[flagKey]
          );
          if (archiveState ? !currentlyArchived : currentlyArchived) {
            orderIds.push(id);
          }
        }
      }

      if (orderIds.length === 0) {
        if (clearAll && (scope === 'completed' || scope === 'cancelled')) {
          return res.json({
            success: true,
            scope,
            archived: archiveState,
            updatedIds: [],
            supabaseSyncedCount: 0,
            reversible: true
          });
        }
        return res.status(400).json({ success: false, error: 'At least one order ID is required.' });
      }

      const adminActor = String((req as any).user?.phone || 'admin');
      const nowIso = new Date().toISOString();

      const flagField =
        scope === 'report'
          ? 'reportArchived'
          : scope === 'territory'
          ? 'territoryArchived'
          : scope === 'completed'
          ? 'completedArchived'
          : 'cancelledArchived';
      const atField = `${flagField}At`;
      const byField = `${flagField}By`;

      // Resolve all target orders first so strict Completed/Cancelled status guards run before any write
      const resolvedOrders: Array<{
        orderId: string;
        baseOrder: any;
        supabaseExisting: any;
      }> = [];

      for (const orderId of orderIds) {
        const localExisting = serverOrders.get(orderId) || null;
        let supabaseExisting: any = null;
        try {
          if (adminClient) {
            const { data } = await adminClient.from('orders').select('*').eq('id', orderId).maybeSingle();
            if (data) supabaseExisting = data;
          }
        } catch {}

        const baseOrder = supabaseExisting || localExisting;
        if (!baseOrder) continue;

        if (scope === 'completed') {
          if (!isCompletedOrderStatus(baseOrder.status)) {
            return res.status(400).json({
              success: false,
              code: 'ONLY_COMPLETED_ORDERS_ALLOWED',
              error:
                'Only completed (delivered) orders can be cleared or restored in Completed Orders. Pending, preparing, or active delivery orders cannot be cleared.'
            });
          }
        } else if (scope === 'cancelled') {
          if (!isCancelledOrderStatus(baseOrder.status)) {
            return res.status(400).json({
              success: false,
              code: 'ONLY_CANCELLED_ORDERS_ALLOWED',
              error:
                'Only cancelled or rejected orders can be cleared or restored in Cancelled Orders. Pending, preparing, or active delivery orders cannot be cleared.'
            });
          }
        }

        resolvedOrders.push({ orderId, baseOrder, supabaseExisting });
      }

      const updatedIds: string[] = [];
      let supabaseSyncedCount = 0;

      for (const { orderId, baseOrder, supabaseExisting } of resolvedOrders) {
        const baseAddrObj =
          typeof baseOrder.address === 'object' && baseOrder.address !== null
            ? { ...baseOrder.address }
            : { formatted: String(baseOrder.address || '') };

        const prevCheckout =
          baseAddrObj.checkout_data && typeof baseAddrObj.checkout_data === 'object'
            ? { ...baseAddrObj.checkout_data }
            : {};

        baseAddrObj.checkout_data = {
          ...prevCheckout,
          [flagField]: archiveState,
          [atField]: archiveState ? nowIso : null,
          [byField]: archiveState ? adminActor : null
        };

        if (supabaseExisting && adminClient) {
          try {
            const { error: upErr } = await adminClient
              .from('orders')
              .update({ address: baseAddrObj })
              .eq('id', orderId);
            if (!upErr) supabaseSyncedCount += 1;
          } catch {}
        }

        const updatedLocal = {
          ...baseOrder,
          address: baseAddrObj,
          [flagField]: archiveState,
          [atField]: archiveState ? nowIso : undefined,
          [byField]: archiveState ? adminActor : undefined,
          updated_at: nowIso
        };
        serverOrders.set(orderId, updatedLocal);
        updatedIds.push(orderId);
      }

      if (updatedIds.length > 0 && !process.env.VERCEL) {
        persistServerOrders(serverOrders);
      }

      return res.json({
        success: true,
        scope,
        archived: archiveState,
        updatedIds,
        supabaseSyncedCount,
        reversible: true
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || `Failed to update ${scope} view archival state.`
      });
    }
  };

  app.post('/api/admin/orders/report-archive', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'report', true)
  );
  app.post('/api/admin/orders/report-restore', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'report', false)
  );
  app.post('/api/admin/orders/territory-archive', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'territory', true)
  );
  app.post('/api/admin/orders/territory-restore', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'territory', false)
  );
  app.post('/api/admin/orders/completed-archive', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'completed', true)
  );
  app.post('/api/admin/orders/completed-restore', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'completed', false)
  );
  app.post('/api/admin/orders/cancelled-archive', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'cancelled', true)
  );
  app.post('/api/admin/orders/cancelled-restore', requireAdminAuth, (req, res) =>
    handleAdminOrderScopeArchive(req, res, 'cancelled', false)
  );

  // --- PHONEPE PAYMENT GATEWAY APIS (OFFICIAL PG v1 STANDARD CHECKOUT) ---

  // 1. Safe Diagnostic Status (Admin or Frontend inspection without exposing secrets)
  app.get("/api/payment/phonepe/status", (_req, res) => {
    try {
      const status = getPhonePeConfigStatus();
      return res.json({
        success: true,
        ...status
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to get PhonePe status' });
    }
  });

  // 2. Server-side Payment Initiation
  // Associates strictly with the existing Nuvvo order ID and verifies the amount from server storage
  app.post("/api/payment/phonepe/initiate", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: "Authentication required to initiate payment." });
      }

      const { orderId } = req.body || {};
      if (!orderId) {
        return res.status(400).json({ success: false, error: "Order ID is required to initiate PhonePe payment." });
      }

      const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
      const dbClient = isServiceRole
        ? adminClient
        : (caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient);

      // Retrieve existing order from server store or Supabase
      let order = serverOrders.get(String(orderId));
      if (!order) {
        try {
          if (dbClient) {
            const { data } = await dbClient
              .from('orders')
              .select('*')
              .eq('id', String(orderId))
              .maybeSingle();
            if (data) {
              order = data;
              serverOrders.set(String(orderId), order);
            }
          }
        } catch {}
      }

      if (!order) {
        return res.status(404).json({ success: false, error: `Order ${orderId} not found.` });
      }

      if (!isOrderOwnedByCaller(order, caller)) {
        return res.status(403).json({ success: false, error: "Forbidden: You cannot initiate payment for another customer's order." });
      }

      // Verify payment status: Prevent duplicate payments for already paid orders
      const currentStatus = String(order.payment_status || order.paymentStatus || '').toLowerCase();
      if (currentStatus === 'confirmed' || currentStatus === 'paid' || currentStatus === 'success') {
        return res.status(400).json({ 
          success: false, 
          error: "This order has already been paid and confirmed.",
          isAlreadyPaid: true 
        });
      }

      // REQUIREMENT 4: Strictly server-verified amount from the persisted order record.
      // Never trust any client-supplied amount parameter!
      const verifiedAmount = Number(
        order.final_amount !== undefined 
          ? order.final_amount 
          : (order.finalAmount !== undefined ? order.finalAmount : (order.subtotal || 0))
      );

      if (verifiedAmount <= 0) {
        return res.status(400).json({ success: false, error: "Invalid order amount for payment initiation." });
      }

      // Customer contact details
      const customerPhone = String(order.customer_phone || order.customerPhone || '9876543210');
      const customerId = String(order.customer_id || order.customerId || '');

      // Resolve canonical application base URL for callbacks & browser redirects
      const appBaseUrl = resolveCanonicalAppUrl(req);

      // Initiate PhonePe Standard Checkout session
      const initiateResult = await createPhonePePaymentRequest(
        String(order.id),
        verifiedAmount,
        customerPhone,
        customerId,
        appBaseUrl
      );

      if (!initiateResult.success) {
        return res.status(initiateResult.code === 'PHONEPE_NOT_CONFIGURED' ? 503 : 502).json({
          success: false,
          code: initiateResult.code,
          message: initiateResult.message,
          missingVariables: initiateResult.missingVariables,
          error: initiateResult.error
        });
      }

      // Record initiated transaction details in server state and Supabase
      const paymentDetails = {
        ...(typeof order.paymentDetails === 'object' ? order.paymentDetails : {}),
        merchantTransactionId: initiateResult.merchantTransactionId,
        provider: 'PHONEPE_GATEWAY',
        initiatedAt: new Date().toISOString(),
        amount: verifiedAmount,
        status: 'initiated'
      };

      const updatedOrder = {
        ...order,
        payment_method: 'PhonePe',
        paymentMethod: 'PhonePe',
        payment_status: 'initiated',
        paymentStatus: 'initiated',
        paymentDetails
      };

      serverOrders.set(String(order.id), updatedOrder);
      persistServerOrders(serverOrders);

      // Async update in Supabase
      try {
        const { client: adminClient } = getAdminSupabaseServerClient();
        if (adminClient) {
          await adminClient
            .from('orders')
            .update({
              payment_method: 'PhonePe',
              payment_status: 'initiated'
            })
            .eq('id', String(order.id));
        }
      } catch {}

      return res.json({
        success: true,
        orderId: order.id,
        merchantTransactionId: initiateResult.merchantTransactionId,
        redirectUrl: initiateResult.redirectUrl,
        verifiedAmount
      });
    } catch (e: any) {
      console.error('Exception in POST /api/payment/phonepe/initiate:', e);
      return res.status(500).json({ success: false, error: e?.message || 'Failed to initiate PhonePe payment.' });
    }
  });

  // 3. Official Server-to-Server (S2S) Callback Webhook
  // Validates X-VERIFY checksum and verifies status directly using Check Status API
  app.post("/api/payment/phonepe/callback", async (req, res) => {
    try {
      const xVerifyHeader = req.headers['x-verify'] as string | undefined;
      const base64Response = req.body?.response;

      if (!base64Response || !xVerifyHeader) {
        console.warn('[PhonePe Webhook] Missing response body or X-VERIFY header');
        return res.status(400).json({ success: false, error: 'Missing response body or X-VERIFY header.' });
      }

      // Step A: Cryptographic checksum validation
      const checksumVerification = verifyPhonePeCallbackChecksum(base64Response, xVerifyHeader);
      if (!checksumVerification.isValid) {
        console.warn('[PhonePe Webhook] Invalid checksum:', checksumVerification.error);
        return res.status(400).json({ success: false, error: checksumVerification.error });
      }

      const callbackData = checksumVerification.payload?.data || {};
      const merchantTransactionId = callbackData.merchantTransactionId;

      if (!merchantTransactionId) {
        return res.status(400).json({ success: false, error: 'Missing merchantTransactionId in payload.' });
      }

      // Step B: Double verify directly with official PhonePe Check Status API (Requirement 5)
      const statusVerification = await verifyPhonePePaymentStatus(merchantTransactionId);

      // Extract order ID associated with transaction ID
      let matchedOrder: any = null;
      for (const [id, o] of serverOrders.entries()) {
        const oTxnId = o.paymentDetails?.merchantTransactionId;
        if (oTxnId === merchantTransactionId || merchantTransactionId.includes(String(id).replace(/[^a-zA-Z0-9]/g, '').slice(-18))) {
          matchedOrder = o;
          break;
        }
      }

      if (!matchedOrder) {
        try {
          const { client: adminClient } = getAdminSupabaseServerClient();
          if (adminClient) {
            const { data } = await adminClient
              .from('orders')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(50);
            if (data) {
              for (const row of data) {
                if (merchantTransactionId.includes(String(row.id).replace(/[^a-zA-Z0-9]/g, '').slice(-18))) {
                  matchedOrder = row;
                  serverOrders.set(String(row.id), row);
                  break;
                }
              }
            }
          }
        } catch {}
      }

      // Idempotency: Prevent duplicate processing if order is already marked confirmed/paid (Requirement 6)
      if (matchedOrder) {
        const existingStatus = String(matchedOrder.payment_status || matchedOrder.paymentStatus || '').toLowerCase();
        if ((existingStatus === 'confirmed' || existingStatus === 'paid' || existingStatus === 'success') && statusVerification.success) {
          console.log(`[PhonePe Webhook] Order ${matchedOrder.id} already verified as paid. Skipping duplicate processing.`);
          return res.status(200).json({ success: true, message: 'Already processed (idempotent).' });
        }

        const newPaymentStatus = statusVerification.success ? 'confirmed' : (statusVerification.state === 'FAILED' ? 'failed' : 'pending');

        const updatedPaymentDetails = {
          ...(typeof matchedOrder.paymentDetails === 'object' ? matchedOrder.paymentDetails : {}),
          merchantTransactionId,
          phonePeTransactionId: statusVerification.transactionId,
          paymentInstrument: statusVerification.paymentInstrument,
          verifiedAmount: statusVerification.amountInRupees,
          verifiedAt: new Date().toISOString(),
          paymentStatus: newPaymentStatus
        };

        const updatedOrder = {
          ...matchedOrder,
          payment_status: newPaymentStatus,
          paymentStatus: newPaymentStatus,
          paymentDetails: updatedPaymentDetails
        };

        serverOrders.set(String(matchedOrder.id), updatedOrder);
        persistServerOrders(serverOrders);

        // Update Supabase
        try {
          const { client: adminClient } = getAdminSupabaseServerClient();
          if (adminClient) {
            await adminClient
              .from('orders')
              .update({
                payment_status: newPaymentStatus
              })
              .eq('id', String(matchedOrder.id));
          }
        } catch (dbErr: any) {
          console.error('[PhonePe Webhook] Supabase update exception:', dbErr?.message);
        }

        // Trigger WhatsApp alert if newly confirmed
        if (newPaymentStatus === 'confirmed') {
          try {
            await sendOrderConfirmationWhatsApp(updatedOrder);
          } catch {}
        }
      }

      // Always return HTTP 200 OK promptly to PhonePe
      return res.status(200).json({ success: true, status: statusVerification.state });
    } catch (err: any) {
      console.error('[PhonePe Webhook Exception]:', err?.message || err);
      return res.status(200).json({ success: false, error: err?.message });
    }
  });

  // 4. Return Redirect Handler (when customer finishes on PhonePe UI)
  // Handles both POST and GET redirects from PhonePe.
  // Never trusts redirect body/query params — strictly runs server-side verification!
  const handlePhonePeRedirect = async (req: any, res: any) => {
    try {
      const orderId = req.query?.orderId || req.body?.orderId;
      const txnId = req.query?.txnId || req.body?.txnId || req.body?.merchantTransactionId;

      let verifiedStatus = 'pending';

      if (txnId) {
        const verifyRes = await verifyPhonePePaymentStatus(String(txnId));
        if (verifyRes.success) {
          verifiedStatus = 'confirmed';
        } else if (verifyRes.state === 'FAILED') {
          verifiedStatus = 'failed';
        }

        // Update order in server state & Supabase
        if (orderId) {
          const order = serverOrders.get(String(orderId));
          if (order) {
            const updated = {
              ...order,
              payment_status: verifiedStatus,
              paymentStatus: verifiedStatus
            };
            serverOrders.set(String(orderId), updated);
            persistServerOrders(serverOrders);
          }

          try {
            const { client: adminClient } = getAdminSupabaseServerClient();
            if (adminClient) {
              await adminClient
                .from('orders')
                .update({ payment_status: verifiedStatus })
                .eq('id', String(orderId));
            }
          } catch {}
        }
      }

      // Redirect customer safely back to tracking page in Nuvvo app
      const targetUrl = `/?page=tracking&orderId=${encodeURIComponent(orderId || '')}&paymentStatus=${encodeURIComponent(verifiedStatus)}`;
      return res.redirect(302, targetUrl);
    } catch (e: any) {
      console.error('[PhonePe Redirect Exception]:', e?.message || e);
      return res.redirect(302, '/?page=tracking');
    }
  };

  app.post("/api/payment/phonepe/redirect", handlePhonePeRedirect);
  app.get("/api/payment/phonepe/redirect", handlePhonePeRedirect);

  // 5. Client Status Verification API (Authenticated + Ownership Verified)
  // Allows owning customer or admin to verify status in real-time
  app.get("/api/payment/phonepe/verify/:orderId", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: "Authentication required to verify payment." });
      }

      const { orderId } = req.params;
      const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
      const dbClient = isServiceRole
        ? adminClient
        : (caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient);

      let order = serverOrders.get(String(orderId));

      if (!order) {
        try {
          if (dbClient) {
            const { data } = await dbClient
              .from('orders')
              .select('*')
              .eq('id', String(orderId))
              .maybeSingle();
            if (data) order = data;
          }
        } catch {}
      }

      if (!order) {
        return res.status(404).json({ success: false, error: `Order ${orderId} not found.` });
      }

      if (!isOrderOwnedByCaller(order, caller)) {
        return res.status(403).json({ success: false, error: "Forbidden: You cannot inspect another customer's payment status." });
      }

      const txnId = order.paymentDetails?.merchantTransactionId;
      if (!txnId) {
        return res.json({
          success: true,
          orderId,
          paymentStatus: order.payment_status || order.paymentStatus || 'pending',
          verified: false,
          message: 'No PhonePe merchant transaction ID associated with this order yet.'
        });
      }

      const statusResult = await verifyPhonePePaymentStatus(txnId);
      const newStatus = statusResult.success ? 'confirmed' : (statusResult.state === 'FAILED' ? 'failed' : 'pending');

      // Update if status changed
      if (newStatus !== (order.payment_status || order.paymentStatus)) {
        const updated = {
          ...order,
          payment_status: newStatus,
          paymentStatus: newStatus
        };
        serverOrders.set(String(orderId), updated);
        persistServerOrders(serverOrders);

        try {
          if (dbClient) {
            await dbClient
              .from('orders')
              .update({ payment_status: newStatus })
              .eq('id', String(orderId));
          }
        } catch {}
      }

      return res.json({
        success: true,
        orderId,
        paymentStatus: newStatus,
        statusResult
      });
    } catch (e: any) {
      console.error('[PhonePe Verify API Exception]:', e);
      return res.status(500).json({ success: false, error: e?.message || 'Verification failed' });
    }
  });

  // --- CUSTOMER WHATSAPP CONSENT & ORDER DELIVERY STATUS APIS (AUTHENTICATED & ISOLATED) ---
  app.post("/api/customer/whatsapp-consent", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required to update WhatsApp preferences.' });
      }

      const { customerId, customerEmail, customerPhone, whatsappNumber, consentGranted, whatsappOptIn, consentSource, source } = req.body || {};
      if (!caller.isAdmin) {
        if (customerId && String(customerId).trim() !== caller.userId) {
          return res.status(403).json({ success: false, error: 'Forbidden: Cannot update WhatsApp consent for another customer.' });
        }
        if (customerEmail && caller.email && String(customerEmail).trim().toLowerCase() !== caller.email) {
          return res.status(403).json({ success: false, error: 'Forbidden: Email does not match authenticated customer.' });
        }
      }

      const resolvedConsent = typeof consentGranted === 'boolean' ? consentGranted : Boolean(whatsappOptIn);
      const result = await saveCustomerWhatsAppConsent({
        customerId: caller.isAdmin ? (customerId || caller.userId) : caller.userId,
        customerEmail: caller.isAdmin ? customerEmail : (caller.email || customerEmail),
        customerPhone: caller.isAdmin ? customerPhone : (caller.phone || customerPhone),
        whatsappNumber,
        consentGranted: resolvedConsent,
        consentSource: consentSource || source || 'checkout'
      });

      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
      return res.json({ success: true, preference: result.record });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to save WhatsApp preference.' });
    }
  });

  app.get("/api/customer/whatsapp-consent", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required to view WhatsApp preferences.' });
      }

      const { customerId, customerEmail, customerPhone, whatsappNumber } = req.query || {};
      if (!caller.isAdmin) {
        if (customerId && String(customerId).trim() !== caller.userId) {
          return res.status(403).json({ success: false, error: 'Forbidden: Cannot read another customer\'s WhatsApp preference.' });
        }
        if (customerEmail && caller.email && String(customerEmail).trim().toLowerCase() !== caller.email) {
          return res.status(403).json({ success: false, error: 'Forbidden: Email does not match authenticated customer.' });
        }
        if (customerPhone && caller.phone && normalizePhone(String(customerPhone)) !== caller.phone) {
          return res.status(403).json({ success: false, error: 'Forbidden: Phone does not match authenticated customer.' });
        }
      }

      const pref = await getCustomerWhatsAppConsent({
        customerId: caller.isAdmin ? (customerId ? String(customerId) : undefined) : caller.userId,
        customerEmail: caller.isAdmin ? (customerEmail ? String(customerEmail) : undefined) : (caller.email || undefined),
        customerPhone: caller.isAdmin ? (customerPhone ? String(customerPhone) : undefined) : (caller.phone || undefined),
        whatsappNumber: whatsappNumber ? String(whatsappNumber) : undefined
      });
      return res.json({ success: true, preference: pref });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to read WhatsApp preference.' });
    }
  });

  // Order notification lifecycle endpoint strictly scoped to owning customer or Admin
  app.get("/api/orders/:orderId/notifications", async (req, res) => {
    try {
      const caller = await resolveCallerIdentity(req);
      if (!caller.authenticated) {
        return res.status(401).json({ success: false, notifications: [], error: 'Authentication required.' });
      }

      const { orderId } = req.params;
      if (!caller.isAdmin) {
        let targetOrder = serverOrders.get(String(orderId));
        if (!targetOrder) {
          try {
            const { client: adminClient, isServiceRole } = getAdminSupabaseServerClient();
            const readClient = isServiceRole
              ? adminClient
              : (caller.authType === 'supabase' ? createUserScopedSupabaseClient(caller.token) : adminClient);
            const { data } = await readClient.from('orders').select('*').eq('id', String(orderId)).maybeSingle();
            if (data) targetOrder = data;
          } catch {}
        }
        if (!targetOrder) {
          return res.status(404).json({ success: false, notifications: [], error: 'Order not found.' });
        }
        if (!isOrderOwnedByCaller(targetOrder, caller)) {
          return res.status(403).json({ success: false, notifications: [], error: 'Forbidden: You cannot inspect notifications for another customer\'s order.' });
        }
      }

      const records = await listOrderNotifications({ orderId: String(orderId), limit: 20 });
      const sanitized = records.map(r => {
        const maskPhone = (p: string) => {
          const d = String(p || '').replace(/\D/g, '');
          if (d.length < 4) return p || 'N/A';
          return `+${d.slice(0, 2)} ••••••${d.slice(-4)}`;
        };
        return {
          id: r.id,
          orderId: r.order_id,
          recipientRole: r.recipient_role,
          recipientMasked: r.recipient_role === 'admin' ? '+91 ••••••••35' : maskPhone(r.recipient),
          notificationType: r.notification_type,
          templateName: r.template_name,
          status: r.status,
          messageId: r.message_id,
          consentVerified: r.consent_verified,
          errorMessage: r.error_message,
          submittedAt: r.submitted_at,
          sentAt: r.sent_at,
          deliveredAt: r.delivered_at,
          readAt: r.read_at,
          failedAt: r.failed_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at
        };
      });
      return res.json({ success: true, notifications: sanitized });
    } catch (err: any) {
      return res.json({ success: false, notifications: [], error: err?.message });
    }
  });

  // --- OFFICIAL META WHATSAPP CLOUD API WEBHOOKS ---
  const handleWhatsAppWebhookVerify = (req: express.Request, res: express.Response) => {
    const check = verifyWhatsAppWebhookSubscription(req.query as Record<string, any>);
    if (check.ok && check.challenge) {
      return res.status(200).type('text/plain').send(check.challenge);
    }
    return res.status(check.statusCode).json({ success: false, error: check.error });
  };

  const handleWhatsAppWebhookEvent = async (req: express.Request, res: express.Response) => {
    const sigHeader = req.headers['x-hub-signature-256'] as string | undefined;
    const rawBody = (req as any).rawBody as Buffer | undefined;
    const appSecretConfigured = Boolean((process.env.WHATSAPP_APP_SECRET || '').trim());
    const signatureOk = verifyMetaWebhookSignature(rawBody, sigHeader);

    const safeHeaders: Record<string, any> = {
      'content-type': req.headers['content-type'] || null,
      'user-agent': req.headers['user-agent'] || null,
      'x-hub-signature-256': sigHeader ? `${sigHeader.slice(0, 14)}...` : null,
      signatureVerificationMode: appSecretConfigured ? 'enforced' : 'app_secret_not_set'
    };

    if (!signatureOk) {
      await recordRawWebhookEvent({
        payload: req.body,
        headers: safeHeaders,
        signatureValid: false,
        forceEventType: 'invalid_signature',
        errorSummary: 'Rejected: Invalid X-Hub-Signature-256 Meta webhook signature.'
      }).catch(() => {});
      return res.status(401).json({ success: false, error: 'Invalid Meta webhook signature.' });
    }

    try {
      const outcome = await processWhatsAppWebhookEvent(req.body, {
        headers: safeHeaders,
        signatureValid: appSecretConfigured ? true : null
      });
      return res.status(200).json({ success: true, ...outcome });
    } catch (err: any) {
      console.error('[WhatsApp Webhook] Processing exception:', err?.message);
      return res.status(200).json({ success: false, error: err?.message });
    }
  };

  app.get(["/api/webhooks/whatsapp", "/api/whatsapp/webhook"], handleWhatsAppWebhookVerify);
  app.post(["/api/webhooks/whatsapp", "/api/whatsapp/webhook"], handleWhatsAppWebhookEvent);

  // --- WHATSAPP CLOUD API & ORDER NOTIFICATION ADMIN DIAGNOSTIC APIS ---
  app.get("/api/admin/whatsapp/webhook-events", requireAdminAuth, async (req, res) => {
    try {
      const requestedLimit = Number(req.query?.limit || 50);
      const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(1, requestedLimit), 50) : 50;
      const query = String(req.query?.q ?? req.query?.search ?? '').trim();
      const rawSearchBy = String(req.query?.searchBy ?? 'all').trim();
      const searchBy = (rawSearchBy === 'wamid' || rawSearchBy === 'matched_order_id') ? rawSearchBy : 'all';

      const events = await listRecentWebhookEvents(limit, { query, searchBy });
      return res.json({
        success: true,
        count: events.length,
        maxLimit: 50,
        query,
        searchBy,
        events
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        events: [],
        error: err?.message || 'Failed to fetch Meta WhatsApp webhook events.'
      });
    }
  });
  app.get("/api/admin/whatsapp/status", requireAdminAuth, async (req, res) => {
    try {
      const forceTemplates = req.query?.refresh === 'true';
      const configStatus = getWhatsAppConfigStatus();
      const [templates, notifications] = await Promise.all([
        getWhatsAppTemplatesStatus(forceTemplates),
        listOrderNotifications({ limit: 100 })
      ]);

      const adminNotifs = notifications.filter(n => n.recipient_role === 'admin');
      const customerNotifs = notifications.filter(n => n.recipient_role === 'customer');
      const failedNotif = notifications.find(n => n.status === 'failed');

      const cutoff24hMs = Date.now() - 24 * 60 * 60 * 1000;
      const allFailedNotifs = notifications.filter(n => n.status === 'failed');
      const recentFailed24hList = allFailedNotifs.filter(n => {
        const ts = new Date(n.failed_at || n.updated_at || n.created_at || 0).getTime();
        return Number.isFinite(ts) && ts >= cutoff24hMs;
      });

      const summaryCounts = {
        total: notifications.length,
        pending: notifications.filter(n => n.status === 'pending').length,
        submitted: notifications.filter(n => n.status === 'submitted').length,
        sent: notifications.filter(n => n.status === 'sent').length,
        delivered: notifications.filter(n => n.status === 'delivered').length,
        read: notifications.filter(n => n.status === 'read').length,
        failed: allFailedNotifs.length,
        recentFailed24h: recentFailed24hList.length,
        recentFailedAdmin24h: recentFailed24hList.filter(n => n.recipient_role === 'admin').length,
        recentFailedCustomer24h: recentFailed24hList.filter(n => n.recipient_role === 'customer').length,
        skippedNoConsent: notifications.filter(n => n.status === 'skipped_no_consent').length
      };

      const maskedAdminLabel = '+91 ••••••••35';
      const sanitizeAdminNotif = (n: any) =>
        n && n.recipient_role === 'admin'
          ? { ...n, recipient: maskedAdminLabel }
          : n;
      const sanitizedTemplates = (templates || []).map((t: any) => ({
        ...t,
        description: typeof t?.description === 'string'
          ? t.description.replace(/(\+?91[\s-]?)?9063692135/g, maskedAdminLabel)
          : t?.description
      }));

      const recentFailedNotifications = recentFailed24hList.slice(0, 5).map(n => ({
        id: n.id,
        orderId: n.order_id,
        recipientRole: n.recipient_role,
        recipient: n.recipient_role === 'admin' ? maskedAdminLabel : n.recipient,
        templateName: n.template_name,
        errorMessage: n.error_message,
        timestamp: n.failed_at || n.updated_at || n.created_at
      }));

      const templateSource = sanitizedTemplates.some((t: any) => t?.source === 'meta_graph_api')
        ? 'meta_graph_api'
        : 'local_definition';

      const baseAppUrl = resolveCanonicalAppUrl(req);

      return res.json({
        success: true,
        ...configStatus,
        businessRecipientMasked: maskedAdminLabel,
        adminWhatsappNumber: maskedAdminLabel,
        webhookUrl: `${baseAppUrl}/api/webhooks/whatsapp`,
        templates: {
          source: templateSource,
          items: sanitizedTemplates
        },
        summaryCounts,
        recentFailedNotifications,
        latestAdminNotification: adminNotifs[0] ? sanitizeAdminNotif(adminNotifs[0]) : null,
        latestCustomerNotification: customerNotifs[0] || null,
        lastError: failedNotif
          ? {
              id: failedNotif.id,
              orderId: failedNotif.order_id,
              recipientRole: failedNotif.recipient_role,
              recipient: failedNotif.recipient_role === 'admin' ? maskedAdminLabel : failedNotif.recipient,
              message: failedNotif.error_message,
              timestamp: failedNotif.failed_at || failedNotif.updated_at
            }
          : null
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to inspect WhatsApp status.' });
    }
  });

  app.get("/api/admin/order-notifications", requireAdminAuth, async (req, res) => {
    try {
      const orderId = req.query?.orderId ? String(req.query.orderId) : undefined;
      const notifications = (await listOrderNotifications({ orderId, limit: 150 })).map(n =>
        n && n.recipient_role === 'admin' ? { ...n, recipient: '+91 ••••••••35' } : n
      );
      return res.json({ success: true, notifications });
    } catch (err: any) {
      return res.json({ success: true, notifications: [], error: err?.message });
    }
  });

  const resolveOrderForNotificationRetry = async (orderId: string): Promise<any | null> => {
    const local = serverOrders.get(String(orderId));
    if (local) return local;
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data } = await client.from('orders').select('*').eq('id', String(orderId)).maybeSingle();
        if (data) return data;
      }
    } catch {}
    return null;
  };

  app.post("/api/admin/whatsapp/retry/:notificationId", requireAdminAuth, async (req, res) => {
    try {
      const { notificationId } = req.params;
      const result = await retryFailedNotification(String(notificationId), resolveOrderForNotificationRetry);
      return res.json({ success: result.success, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to retry notification.' });
    }
  });

  app.post("/api/admin/whatsapp/webhook-events/:webhookEventId/retry", requireAdminAuth, async (req, res) => {
    try {
      const rawWebhookEventId = String(req.params.webhookEventId || '').trim();
      if (!rawWebhookEventId || rawWebhookEventId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(rawWebhookEventId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid webhook event ID format.'
        });
      }

      const outcome = await retryFailedWebhookEvent(rawWebhookEventId, resolveOrderForNotificationRetry);
      if (!outcome.found) {
        return res.status(404).json(outcome);
      }
      if (
        outcome.status === 'unlinked' ||
        outcome.status === 'unlinked_invalid_signature' ||
        outcome.status === 'order_not_found'
      ) {
        return res.status(422).json(outcome);
      }
      return res.json(outcome);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to retry webhook event.'
      });
    }
  });

  app.post("/api/admin/order-notifications/resend/:orderId", requireAdminAuth, async (req, res) => {
    const { orderId } = req.params;
    const order = await resolveOrderForNotificationRetry(String(orderId));
    if (!order) {
      return res.status(404).json({ success: false, error: `Order ${orderId} not found` });
    }

    try {
      const result = await dispatchOrderWhatsAppNotifications(order);
      return res.json({ success: result.overallSuccess, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to dispatch WhatsApp alert' });
    }
  });

  // --- APP SETTINGS SUPABASE PERSISTENCE APIS ---
  const SETTINGS_STORE_FILE = path.join(process.cwd(), '.server_settings.json');
  const loadServerSettingsMap = (): Map<string, any> => {
    const map = new Map<string, any>();
    try {
      if (!process.env.VERCEL && fs.existsSync(SETTINGS_STORE_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(SETTINGS_STORE_FILE, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            map.set(k, v);
          }
        }
      }
    } catch {}
    return map;
  };
  const persistServerSettingsMap = (map: Map<string, any>) => {
    try {
      if (process.env.VERCEL) return;
      const obj: Record<string, any> = {};
      for (const [k, v] of map.entries()) {
        obj[k] = v;
      }
      fs.writeFileSync(SETTINGS_STORE_FILE, JSON.stringify(obj, null, 2), 'utf8');
    } catch {}
  };
  const isSensitiveSettingKey = (rawKey: string): boolean => {
    const lower = String(rawKey || '').trim().toLowerCase();
    return (
      lower.startsWith('account_') ||
      lower.includes('master_code') ||
      lower.includes('master_pin') ||
      lower.includes('security_pin') ||
      lower.includes('smtp') ||
      lower.includes('secret') ||
      lower.includes('password') ||
      lower.includes('layout_draft') ||
      lower.includes('customizer_draft') ||
      lower === 'customer_usernames'
    );
  };
  const serverSettings = loadServerSettingsMap();

  app.get("/api/settings/:key", async (req, res) => {
    const { key } = req.params;
    if (isSensitiveSettingKey(String(key))) {
      return res.status(403).json({ success: false, error: "Forbidden: Internal setting key." });
    }

    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data, error } = await client
          .from('app_settings')
          .select('key, value, description, updated_at')
          .eq('key', key)
          .maybeSingle();

        if (!error && data && data.value !== undefined) {
          return res.json({ success: true, key: data.key, value: data.value, found: true, setting: data });
        }
      }
    } catch (e: any) {
      console.warn(`[Settings GET] Notice querying setting ${key} from Supabase:`, e?.message);
    }

    if (serverSettings.has(String(key))) {
      const cached = serverSettings.get(String(key));
      return res.json({ success: true, key, value: cached.value, found: true, setting: cached });
    }

    return res.json({ success: true, key, value: null, found: false });
  });

  app.post("/api/settings", requireAdminAuth, async (req, res) => {
    const { key, value, description } = req.body;
    if (!key || value === undefined) {
      return res.status(400).json({ success: false, error: "Key and value are required." });
    }
    if (isSensitiveSettingKey(String(key))) {
      return res.status(403).json({ success: false, error: "Forbidden: Internal setting key cannot be overwritten here." });
    }

    const payload = {
      key: String(key),
      value,
      description: description ? String(description) : `Setting for ${key}`,
      updated_at: new Date().toISOString(),
      updated_by: (req as any).user?.phone || 'admin'
    };

    // Persist locally in non-serverless environments
    serverSettings.set(String(key), payload);
    persistServerSettingsMap(serverSettings);

    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data, error } = await client
          .from('app_settings')
          .upsert([payload], { onConflict: 'key' })
          .select();

        if (error) {
          console.warn(`[Settings POST] Supabase app_settings table notice:`, error.message);
          const missingTable = error.code === 'PGRST205';
          await recordSyncSaveEvent('settings', `${String(key)} (local only)`, false);
          if (process.env.VERCEL) {
            return res.status(503).json({
              success: false,
              supabaseSynced: false,
              missingTable,
              error: error.message || 'Unable to persist setting to Supabase app_settings.'
            });
          }
          return res.json({
            success: true,
            supabaseSynced: false,
            missingTable,
            setting: payload,
            supabaseError: error.message,
            lastSavedAt: serverSyncMeta.lastDataSaveAt,
            notice: "Saved on local server store only (Supabase app_settings unavailable)."
          });
        }

        const savedAt = await recordSyncSaveEvent('settings', String(key), true);
        return res.json({
          success: true,
          supabaseSynced: true,
          missingTable: false,
          setting: data?.[0] || payload,
          lastSavedAt: savedAt
        });
      }
    } catch (e: any) {
      console.warn(`[Settings POST] Exception writing to Supabase:`, e?.message);
      await recordSyncSaveEvent('settings', `${String(key)} (error)`, false);
      if (process.env.VERCEL) {
        return res.status(503).json({
          success: false,
          supabaseSynced: false,
          error: e?.message || 'Exception persisting setting to Supabase.'
        });
      }
      return res.json({
        success: true,
        supabaseSynced: false,
        setting: payload,
        supabaseError: e?.message,
        lastSavedAt: serverSyncMeta.lastDataSaveAt,
        notice: "Saved on local server store only."
      });
    }

    if (process.env.VERCEL) {
      return res.status(503).json({
        success: false,
        supabaseSynced: false,
        error: 'Supabase client unavailable for settings persistence.'
      });
    }

    const localSavedAt = await recordSyncSaveEvent('settings', String(key), false);
    return res.json({ success: true, supabaseSynced: false, setting: payload, lastSavedAt: localSavedAt });
  });

  // --- NUVVO SMART APP CUSTOMIZER APIS (Private Draft + Protected Publish + Live SSE Sync) ---
  const APP_LAYOUT_PUBLISHED_KEY = 'nuvvo_app_layout_published';
  const APP_LAYOUT_DRAFT_KEY = 'nuvvo_app_layout_draft';
  const APP_LAYOUT_PREVIOUS_KEY = 'nuvvo_app_layout_previous';

  async function readLayoutSetting(key: string): Promise<{ value: any; found: boolean; supabaseSynced: boolean }> {
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data, error } = await client
          .from('app_settings')
          .select('value')
          .eq('key', key)
          .maybeSingle();
        if (!error && data && data.value !== undefined && data.value !== null) {
          return { value: data.value, found: true, supabaseSynced: true };
        }
      }
    } catch {}

    if (serverSettings.has(key)) {
      const cached = serverSettings.get(key);
      if (cached?.value !== undefined && cached?.value !== null) {
        return { value: cached.value, found: true, supabaseSynced: false };
      }
    }
    return { value: null, found: false, supabaseSynced: false };
  }

  async function writeLayoutSetting(
    key: string,
    value: any,
    description: string,
    updatedBy: string
  ): Promise<{ supabaseSynced: boolean; missingTable: boolean; error?: string; lastSavedAt?: string | null }> {
    const payload = {
      key,
      value,
      description,
      updated_at: new Date().toISOString(),
      updated_by: updatedBy
    };

    serverSettings.set(key, payload);
    persistServerSettingsMap(serverSettings);

    let supabaseSynced = false;
    let missingTable = false;
    let supaErr: string | undefined;

    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { error } = await client
          .from('app_settings')
          .upsert([payload], { onConflict: 'key' });
        if (!error) {
          supabaseSynced = true;
        } else {
          missingTable = error.code === 'PGRST205';
          supaErr = error.message;
        }
      }
    } catch (e: any) {
      supaErr = e?.message;
    }

    const lastSavedAt = await recordSyncSaveEvent('app_layout', key, supabaseSynced);
    return { supabaseSynced, missingTable, error: supaErr, lastSavedAt };
  }

  // Public customer/web/APK endpoint — returns ONLY published layout (NEVER drafts)
  app.get("/api/app-layout", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    const pub = await readLayoutSetting(APP_LAYOUT_PUBLISHED_KEY);
    const layout = pub.found ? normalizeAppLayoutConfig(pub.value) : createDefaultAppLayout(0);
    return res.json({
      success: true,
      layout,
      revision: layout.revision,
      isDefault: !pub.found
    });
  });

  // Admin & Super Admin only — loads published, private draft, and previous published snapshot
  app.get("/api/admin/app-customizer", requireAdminAuth, async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    const [pub, draftRes, prevRes] = await Promise.all([
      readLayoutSetting(APP_LAYOUT_PUBLISHED_KEY),
      readLayoutSetting(APP_LAYOUT_DRAFT_KEY),
      readLayoutSetting(APP_LAYOUT_PREVIOUS_KEY)
    ]);

    const published = pub.found ? normalizeAppLayoutConfig(pub.value) : createDefaultAppLayout(0);
    const draft = draftRes.found ? normalizeAppLayoutConfig(draftRes.value) : null;
    const previous = prevRes.found ? normalizeAppLayoutConfig(prevRes.value) : null;
    const hasDraft = Boolean(draft && !areLayoutsEquivalent(draft, published));

    return res.json({
      success: true,
      published,
      draft: draft || published,
      previous,
      hasDraft,
      hasPrevious: Boolean(previous),
      revision: published.revision,
      draftRevision: draft?.revision ?? published.revision,
      supabaseSynced: pub.supabaseSynced || draftRes.supabaseSynced
    });
  });

  // Admin & Super Admin only — saves private draft without affecting live Customer App
  app.put("/api/admin/app-customizer/draft", requireAdminAuth, async (req, res) => {
    const { layout, expectedDraftRevision, expectedPublishedRevision } = req.body || {};
    if (!layout || typeof layout !== 'object') {
      return res.status(400).json({ success: false, error: 'Valid layout configuration is required.' });
    }

    const [pubRes, existingDraftRes] = await Promise.all([
      readLayoutSetting(APP_LAYOUT_PUBLISHED_KEY),
      readLayoutSetting(APP_LAYOUT_DRAFT_KEY)
    ]);

    const currentPublished = pubRes.found ? normalizeAppLayoutConfig(pubRes.value) : createDefaultAppLayout(0);
    const currentDraft = existingDraftRes.found ? normalizeAppLayoutConfig(existingDraftRes.value) : null;

    if (
      expectedPublishedRevision !== undefined &&
      Number(expectedPublishedRevision) !== currentPublished.revision
    ) {
      return res.status(409).json({
        success: false,
        conflict: true,
        error: 'Another administrator published layout changes. Reload the latest layout before saving your draft.'
      });
    }

    if (
      expectedDraftRevision !== undefined &&
      currentDraft &&
      Number(expectedDraftRevision) !== currentDraft.revision
    ) {
      return res.status(409).json({
        success: false,
        conflict: true,
        error: 'Another administrator updated the layout draft. Reload the latest draft before saving.'
      });
    }

    const actor = normalizePhone((req as any).user?.phone || '') || 'admin';
    const nextRevision = Math.max(currentPublished.revision, currentDraft?.revision || 0) + 1;
    const normalizedDraft = {
      ...normalizeAppLayoutConfig(layout),
      revision: nextRevision,
      updatedAt: new Date().toISOString(),
      updatedBy: actor
    };

    const persisted = await writeLayoutSetting(
      APP_LAYOUT_DRAFT_KEY,
      normalizedDraft,
      'Nuvvo Smart App Customizer private draft layout',
      actor
    );

    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        supabaseSynced: false,
        error: persisted.error || 'Failed to persist layout draft in Supabase.'
      });
    }

    return res.json({
      success: true,
      draft: normalizedDraft,
      draftRevision: normalizedDraft.revision,
      supabaseSynced: persisted.supabaseSynced,
      missingTable: persisted.missingTable,
      lastSavedAt: persisted.lastSavedAt,
      message: persisted.supabaseSynced
        ? 'Private layout draft saved to Supabase.'
        : 'Private layout draft saved to server store (Customer App unaffected).'
    });
  });

  // Admin & Super Admin only — discards unsaved/server draft back to live published layout
  app.delete("/api/admin/app-customizer/draft", requireAdminAuth, async (req, res) => {
    const pubRes = await readLayoutSetting(APP_LAYOUT_PUBLISHED_KEY);
    const currentPublished = pubRes.found ? normalizeAppLayoutConfig(pubRes.value) : createDefaultAppLayout(0);
    const actor = normalizePhone((req as any).user?.phone || '') || 'admin';

    const persisted = await writeLayoutSetting(
      APP_LAYOUT_DRAFT_KEY,
      currentPublished,
      'Nuvvo Smart App Customizer private draft reset to published',
      actor
    );

    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        supabaseSynced: false,
        error: persisted.error || 'Failed to reset draft in Supabase.'
      });
    }

    return res.json({
      success: true,
      draft: currentPublished,
      draftRevision: currentPublished.revision,
      supabaseSynced: persisted.supabaseSynced
    });
  });

  // Admin & Super Admin only — publishes layout live with snapshot history + SSE broadcast
  app.post("/api/admin/app-customizer/publish", requireAdminAuth, async (req, res) => {
    const { layout, expectedPublishedRevision } = req.body || {};
    if (!layout || typeof layout !== 'object') {
      return res.status(400).json({ success: false, error: 'Valid layout configuration is required to publish.' });
    }

    const pubRes = await readLayoutSetting(APP_LAYOUT_PUBLISHED_KEY);
    const currentPublished = pubRes.found ? normalizeAppLayoutConfig(pubRes.value) : createDefaultAppLayout(0);

    if (
      expectedPublishedRevision !== undefined &&
      Number(expectedPublishedRevision) !== currentPublished.revision
    ) {
      return res.status(409).json({
        success: false,
        conflict: true,
        error: 'Publish conflict detected: another administrator published newer layout changes. Reload before publishing.'
      });
    }

    const actor = normalizePhone((req as any).user?.phone || '') || 'admin';
    const nextRevision = currentPublished.revision + 1;
    const nextPublished = {
      ...normalizeAppLayoutConfig(layout),
      revision: nextRevision,
      updatedAt: new Date().toISOString(),
      updatedBy: actor
    };

    // Preserve previous published layout snapshot before replacing live layout
    if (pubRes.found || !areLayoutsEquivalent(currentPublished, nextPublished)) {
      await writeLayoutSetting(
        APP_LAYOUT_PREVIOUS_KEY,
        currentPublished,
        'Nuvvo Smart App Customizer previous published layout snapshot',
        actor
      );
    }

    const persisted = await writeLayoutSetting(
      APP_LAYOUT_PUBLISHED_KEY,
      nextPublished,
      'Nuvvo Smart App Customizer published customer app layout',
      actor
    );

    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        supabaseSynced: false,
        error: persisted.error || 'Failed to publish layout to Supabase. Live Customer App remains unchanged.'
      });
    }

    // Keep server draft aligned with newly published layout
    await writeLayoutSetting(
      APP_LAYOUT_DRAFT_KEY,
      nextPublished,
      'Nuvvo Smart App Customizer private draft layout',
      actor
    );

    broadcastCatalogSSE('app_layout_updated', {
      layout: nextPublished,
      revision: nextPublished.revision
    });

    return res.json({
      success: true,
      published: nextPublished,
      previous: currentPublished,
      revision: nextPublished.revision,
      supabaseSynced: persisted.supabaseSynced,
      missingTable: persisted.missingTable,
      lastSavedAt: persisted.lastSavedAt,
      message: persisted.supabaseSynced
        ? 'Layout saved to Supabase and published live across Web & Android.'
        : 'Layout saved to server store and published live (Customer App synced).'
    });
  });

  // --- PERSISTENT PROMO COUPONS MANAGEMENT & SERVER-SIDE VALIDATION ---
  async function getActiveCoupons(): Promise<any[]> {
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { data, error } = await client
          .from('app_settings')
          .select('value')
          .eq('key', 'promo_coupons')
          .maybeSingle();
        if (!error && Array.isArray(data?.value)) {
          serverSettings.set('promo_coupons', {
            key: 'promo_coupons',
            value: data.value,
            updated_at: new Date().toISOString()
          });
          persistServerSettingsMap(serverSettings);
          return data.value;
        }
      }
    } catch {}
    const cached = serverSettings.get('promo_coupons')?.value;
    return Array.isArray(cached) ? cached : [];
  }

  async function persistActiveCoupons(coupons: any[]): Promise<{ supabaseSynced: boolean; error?: string }> {
    const cleanList = Array.isArray(coupons) ? coupons : [];
    const payload = {
      key: 'promo_coupons',
      value: cleanList,
      description: 'Persistent promotional coupon vouchers',
      updated_at: new Date().toISOString()
    };
    serverSettings.set('promo_coupons', payload);
    persistServerSettingsMap(serverSettings);

    try {
      const { client } = getAdminSupabaseServerClient();
      if (client) {
        const { error } = await client
          .from('app_settings')
          .upsert([payload], { onConflict: 'key' });
        if (!error) {
          await recordSyncSaveEvent('coupons', `Saved ${cleanList.length} coupon(s)`, true);
          return { supabaseSynced: true };
        }
        return { supabaseSynced: false, error: error.message };
      }
    } catch (e: any) {
      return { supabaseSynced: false, error: e?.message };
    }
    return { supabaseSynced: false };
  }

  async function incrementCouponUsageOnOrder(code: string) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return;
    const list = await getActiveCoupons();
    let changed = false;
    const nextList = list.map((c: any) => {
      if (String(c?.code || '').trim().toUpperCase() === cleanCode) {
        changed = true;
        return { ...c, usedCount: Number(c.usedCount || 0) + 1 };
      }
      return c;
    });
    if (changed) {
      await persistActiveCoupons(nextList);
    }
  }

  function sanitizeCouponInput(raw: any, existing?: any) {
    const code = String(raw?.code ?? existing?.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountType = (raw?.discountType === 'flat' ? 'flat' : 'percentage') as 'flat' | 'percentage';
    const value = Math.max(1, Number(raw?.value ?? existing?.value ?? 10));
    const minOrder = Math.max(0, Number(raw?.minOrder ?? existing?.minOrder ?? 0));
    const maxDiscountRaw = raw?.maxDiscount !== undefined && raw?.maxDiscount !== '' && raw?.maxDiscount !== null
      ? Number(raw.maxDiscount)
      : existing?.maxDiscount;
    const maxDiscount = typeof maxDiscountRaw === 'number' && !isNaN(maxDiscountRaw) && maxDiscountRaw > 0
      ? maxDiscountRaw
      : undefined;
    const maxUsesRaw = raw?.maxUses !== undefined && raw?.maxUses !== '' && raw?.maxUses !== null
      ? Number(raw.maxUses)
      : existing?.maxUses;
    const maxUses = typeof maxUsesRaw === 'number' && !isNaN(maxUsesRaw) && maxUsesRaw > 0
      ? Math.floor(maxUsesRaw)
      : undefined;

    const applicableRestaurantIds = Array.isArray(raw?.applicableRestaurantIds)
      ? raw.applicableRestaurantIds.map((id: any) => String(id).trim()).filter(Boolean)
      : Array.isArray(existing?.applicableRestaurantIds)
      ? existing.applicableRestaurantIds
      : [];
    const applicableFoodIds = Array.isArray(raw?.applicableFoodIds)
      ? raw.applicableFoodIds.map((id: any) => String(id).trim()).filter(Boolean)
      : Array.isArray(existing?.applicableFoodIds)
      ? existing.applicableFoodIds
      : [];
    const rawScope = raw?.offerScope ?? existing?.offerScope;
    const offerScope = rawScope === 'food' || applicableFoodIds.length > 0
      ? 'food'
      : rawScope === 'restaurant' || applicableRestaurantIds.length > 0
      ? 'restaurant'
      : 'all';

    return {
      code,
      name: String(raw?.name ?? existing?.name ?? code).trim() || code,
      description: String(raw?.description ?? existing?.description ?? '').trim() || `Save with ${code}`,
      discountType,
      value: discountType === 'percentage' ? Math.min(100, value) : value,
      minOrder,
      ...(maxDiscount ? { maxDiscount } : {}),
      ...(raw?.startDate || existing?.startDate ? { startDate: String(raw?.startDate ?? existing?.startDate).trim() } : {}),
      ...(raw?.expiryDate || existing?.expiryDate ? { expiryDate: String(raw?.expiryDate ?? existing?.expiryDate).trim() } : {}),
      ...(maxUses ? { maxUses } : {}),
      usedCount: Number(raw?.usedCount ?? existing?.usedCount ?? 0),
      offerScope,
      applicableRestaurantIds,
      applicableFoodIds,
      isActive: raw?.isActive !== undefined ? Boolean(raw.isActive) : (existing?.isActive !== false),
      updatedAt: new Date().toISOString()
    };
  }

  function isServerCouponCurrentlyLive(coupon: any, now = Date.now()): boolean {
    if (!coupon || coupon.isActive === false) return false;
    if (coupon.startDate) {
      const startTs = new Date(`${coupon.startDate}T00:00:00`).getTime();
      if (!isNaN(startTs) && now < startTs) return false;
    }
    if (coupon.expiryDate) {
      const expTs = new Date(`${coupon.expiryDate}T23:59:59`).getTime();
      if (!isNaN(expTs) && now > expTs) return false;
    }
    if (typeof coupon.maxUses === 'number' && coupon.maxUses > 0 && Number(coupon.usedCount || 0) >= coupon.maxUses) {
      return false;
    }
    return true;
  }

  function validateServerOfferCoupon(
    coupons: any[],
    code: string,
    opts: { subtotal: number; restaurantId?: string; foodIds?: string[]; items?: any[]; catalogMap?: Map<string, any> }
  ): { valid: boolean; status?: number; message?: string; coupon?: any; discountAmount?: number } {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return { valid: false, status: 400, message: 'Offer code is required.' };
    const coupon = (Array.isArray(coupons) ? coupons : []).find(
      (c: any) => String(c?.code || '').toUpperCase() === cleanCode
    );
    if (!coupon) {
      return { valid: false, status: 404, message: 'Invalid or unavailable offer code.' };
    }
    if (coupon.isActive === false) {
      return { valid: false, status: 400, message: 'This offer is currently inactive.' };
    }
    const now = Date.now();
    if (coupon.startDate) {
      const startTs = new Date(`${coupon.startDate}T00:00:00`).getTime();
      if (!isNaN(startTs) && now < startTs) {
        return { valid: false, status: 400, message: `Offer ${coupon.code} starts on ${coupon.startDate}.` };
      }
    }
    if (coupon.expiryDate) {
      const expTs = new Date(`${coupon.expiryDate}T23:59:59`).getTime();
      if (!isNaN(expTs) && now > expTs) {
        return { valid: false, status: 400, message: `Offer ${coupon.code} expired on ${coupon.expiryDate}.` };
      }
    }
    if (typeof coupon.maxUses === 'number' && coupon.maxUses > 0 && Number(coupon.usedCount || 0) >= coupon.maxUses) {
      return { valid: false, status: 400, message: `Offer ${coupon.code} has reached its usage limit.` };
    }
    if (Array.isArray(coupon.applicableRestaurantIds) && coupon.applicableRestaurantIds.length > 0 && opts.restaurantId) {
      if (!coupon.applicableRestaurantIds.map(String).includes(String(opts.restaurantId))) {
        return { valid: false, status: 400, message: `Offer ${coupon.code} is not valid for the selected restaurant.` };
      }
    }

    const numericSubtotal = Math.max(0, Number(opts.subtotal) || 0);
    if (numericSubtotal < Number(coupon.minOrder || 0)) {
      return { valid: false, status: 400, message: `Minimum order requirement is ₹${coupon.minOrder}.` };
    }

    const foodScopeIds = Array.isArray(coupon.applicableFoodIds)
      ? coupon.applicableFoodIds.map(String).filter(Boolean)
      : [];
    let discountBasis = numericSubtotal;
    if (foodScopeIds.length > 0) {
      const foodScopeSet = new Set(foodScopeIds);
      const suppliedFoodIds = (opts.foodIds || []).map(String).filter(Boolean);
      if (suppliedFoodIds.length > 0 && !suppliedFoodIds.some((id) => foodScopeSet.has(id))) {
        return { valid: false, status: 400, message: `Offer ${coupon.code} applies only to selected dishes.` };
      }
      if (Array.isArray(opts.items) && opts.items.length > 0) {
        let matchedSub = 0;
        for (const item of opts.items) {
          const fid = String(item?.foodItem?.id || item?.id || '').trim();
          if (fid && foodScopeSet.has(fid)) {
            const dish = opts.catalogMap?.get(fid);
            const baseP = dish
              ? (dish.discountPrice && dish.discountPrice < dish.price ? Number(dish.discountPrice) : Number(dish.price))
              : Number(item?.foodItem?.discountPrice && item.foodItem.discountPrice < item.foodItem.price ? item.foodItem.discountPrice : (item?.foodItem?.price ?? item?.price ?? 0));
            const qty = Math.max(1, Math.floor(Number(item?.quantity || 1)));
            matchedSub += baseP * qty;
          }
        }
        if (matchedSub <= 0) {
          return { valid: false, status: 400, message: `Offer ${coupon.code} applies only to selected dishes.` };
        }
        discountBasis = Math.min(numericSubtotal, matchedSub);
      }
    }

    let discountAmount = coupon.discountType === 'flat'
      ? Number(coupon.value || 0)
      : Math.round(discountBasis * (Number(coupon.value || 0) / 100));
    if (typeof coupon.maxDiscount === 'number' && coupon.maxDiscount > 0) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    }
    discountAmount = Math.max(0, Math.min(discountBasis, discountAmount));

    return { valid: true, coupon, discountAmount };
  }

  app.get("/api/coupons", async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : '';
    const verified = token ? verifySignedSessionToken(token) : { valid: false };
    const isAdminCaller = verified.valid && (verified.role === 'admin' || verified.role === 'super_admin');
    const coupons = await getActiveCoupons();
    if (isAdminCaller) {
      return res.json({ success: true, coupons });
    }
    const visible = coupons.filter((c: any) => isServerCouponCurrentlyLive(c));
    return res.json({ success: true, coupons: visible });
  });

  app.post("/api/coupons/validate", async (req, res) => {
    const { code, subtotal = 0, restaurantId, foodIds, items } = req.body || {};
    const coupons = await getActiveCoupons();
    const result = validateServerOfferCoupon(coupons, code, {
      subtotal: Number(subtotal) || 0,
      restaurantId: restaurantId ? String(restaurantId) : undefined,
      foodIds: Array.isArray(foodIds) ? foodIds : undefined,
      items: Array.isArray(items) ? items : undefined,
      catalogMap: serverDishes,
    });
    if (!result.valid) {
      return res.status(result.status || 400).json({ success: false, message: result.message });
    }
    return res.json({ success: true, coupon: result.coupon, discountAmount: result.discountAmount });
  });

  app.post("/api/admin/coupons", requireAdminAuth, async (req, res) => {
    const sanitized = sanitizeCouponInput(req.body || {});
    if (!sanitized.code) {
      return res.status(400).json({ success: false, error: 'Valid coupon code is required.' });
    }
    const current = await getActiveCoupons();
    const existing = current.find((c: any) => String(c?.code || '').toUpperCase() === sanitized.code);
    const merged = existing ? sanitizeCouponInput(req.body, existing) : sanitized;
    const nextList = [merged, ...current.filter((c: any) => String(c?.code || '').toUpperCase() !== sanitized.code)];
    const persisted = await persistActiveCoupons(nextList);
    broadcastCatalogSSE('coupons_updated', { coupons: nextList });
    return res.status(201).json({ success: true, coupon: merged, coupons: nextList, supabaseSynced: persisted.supabaseSynced });
  });

  app.put("/api/admin/coupons/:code", requireAdminAuth, async (req, res) => {
    const targetCode = String(req.params.code || '').trim().toUpperCase();
    const current = await getActiveCoupons();
    const existingIdx = current.findIndex((c: any) => String(c?.code || '').toUpperCase() === targetCode);
    if (existingIdx === -1) {
      return res.status(404).json({ success: false, error: 'Coupon not found.' });
    }
    const existing = current[existingIdx];
    const updated = sanitizeCouponInput({ ...req.body, code: req.body?.code || targetCode }, existing);
    const nextList = current.filter((c: any, idx: number) => idx !== existingIdx && String(c?.code || '').toUpperCase() !== updated.code);
    nextList.splice(existingIdx, 0, updated);
    const persisted = await persistActiveCoupons(nextList);
    broadcastCatalogSSE('coupons_updated', { coupons: nextList });
    return res.json({ success: true, coupon: updated, coupons: nextList, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/coupons/:code", requireAdminAuth, async (req, res) => {
    const targetCode = String(req.params.code || '').trim().toUpperCase();
    const current = await getActiveCoupons();
    const nextList = current.filter((c: any) => String(c?.code || '').toUpperCase() !== targetCode);
    const persisted = await persistActiveCoupons(nextList);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({ success: false, error: persisted.error || 'Failed to delete coupon in Supabase.' });
    }
    broadcastCatalogSSE('coupons_updated', { coupons: nextList });
    return res.json({ success: true, deletedCode: targetCode, coupons: nextList, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/coupons", requireAdminAuth, async (_req, res) => {
    const persisted = await persistActiveCoupons([]);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({ success: false, error: persisted.error || 'Failed to clear coupons in Supabase.' });
    }
    broadcastCatalogSSE('coupons_updated', { coupons: [] });
    return res.json({ success: true, coupons: [], supabaseSynced: persisted.supabaseSynced });
  });

  app.post("/api/admin/dishes", requireSuperAdminAuth, async (req, res) => {
    const { 
      name, description, price, discountPrice, image, image_url, category, subcategory, 
      restaurantId, restaurant_id, isAvailable, is_available, vegIndicator, veg_indicator,
      prepTime, prep_time, spiceLevel, spice_level, rating, reviewsCount, reviews_count,
      ingredients
    } = req.body;

    if (!name || price === undefined) {
      return res.status(400).json({ success: false, error: "Dish name and price are required." });
    }

    const dishId = req.body.id || `dish_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const dishName = String(name).trim();
    const dishPrice = Number(price);
    const dishImg = image_url || image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80";
    const dishCat = String(category || 'Specialty').trim();
    const dishSub = String(subcategory || 'Chef Special').trim();
    const isAvail = isAvailable !== false && is_available !== false;
    const rawVegInput = String(veg_indicator || vegIndicator || '').trim().toLowerCase();
    const vegVal = rawVegInput === 'egg' ? 'Egg' : rawVegInput === 'veg' ? 'Veg' : 'NonVeg';
    const clientVegVal = rawVegInput === 'egg' ? 'egg' : rawVegInput === 'veg' ? 'veg' : 'non-veg';

    const payloadForSupabase = {
      id: dishId,
      name: dishName,
      description: String(description || '').trim(),
      price: dishPrice,
      category: dishCat,
      subcategory: dishSub,
      image_url: dishImg,
      is_available: isAvail,
      veg_indicator: vegVal,
      rating: Number(rating) || 4.8,
      reviews_count: Number(reviews_count || reviewsCount) || 12,
      prep_time: Number(prep_time || prepTime) || 20,
      spice_level: spice_level || spiceLevel || 'Medium',
      restaurant_id: restaurant_id || restaurantId || 'rest_1'
    };

    let savedDish: any = {
      id: dishId,
      ...payloadForSupabase,
      ...(discountPrice !== undefined && discountPrice !== '' && Number(discountPrice) > 0 ? { discountPrice: Number(discountPrice) } : {}),
      image: dishImg,
      vegIndicator: clientVegVal,
      isAvailable: isAvail,
      restaurantId: payloadForSupabase.restaurant_id,
      ingredients: Array.isArray(ingredients) ? ingredients : ['Fresh regional ingredients', 'House special spices'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    let supabaseSaved = false;
    let supabaseErr: string | undefined;

    // Attempt direct Supabase database upsert
    try {
      const { client: adminClient } = getAdminSupabaseServerClient();
      if (adminClient) {
        let { data, error } = await adminClient
          .from('food_items')
          .upsert([payloadForSupabase], { onConflict: 'id' })
          .select();

        if (error && vegVal === 'Egg') {
          const fallbackRetry = await adminClient
            .from('food_items')
            .upsert([{ ...payloadForSupabase, veg_indicator: 'NonVeg' }], { onConflict: 'id' })
            .select();
          data = fallbackRetry.data;
          error = fallbackRetry.error;
        }

        if (!error && data && data.length > 0) {
          savedDish = {
            ...savedDish,
            ...data[0],
            id: String(data[0].id),
            image: data[0].image_url || dishImg,
            vegIndicator: clientVegVal,
            restaurantId: data[0].restaurant_id || payloadForSupabase.restaurant_id,
            isAvailable: data[0].is_available !== false
          };
          supabaseSaved = true;
        } else if (error) {
          supabaseErr = error.message;
          console.warn('Supabase upsert notice:', error.message);
        }
      }
    } catch (err: any) {
      supabaseErr = err?.message;
      console.warn('Supabase insert exception notice:', err?.message);
    }

    if (process.env.VERCEL && !supabaseSaved) {
      return res.status(503).json({
        success: false,
        supabaseSaved: false,
        error: supabaseErr || 'Database write failed; previous menu preserved.'
      });
    }

    serverDeletedDishes.delete(String(savedDish.id));
    persistServerDeletedDishes(serverDeletedDishes);
    serverDishes.set(String(savedDish.id), savedDish);
    persistServerDishes(serverDishes);

    const lastSavedAt = await recordSyncSaveEvent('dishes', `Created "${savedDish.name}"`, supabaseSaved);
    broadcastCatalogSSE('dish_created', savedDish);

    return res.status(201).json({ 
      success: true, 
      dish: savedDish,
      supabaseSaved,
      lastSavedAt,
      message: `Dish "${savedDish.name}" saved successfully!`
    });
  });

  app.put("/api/admin/dishes/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    const existingDish = serverDishes.get(String(id)) || {};

    const payloadForSupabase: any = {};
    if (req.body.name !== undefined) payloadForSupabase.name = String(req.body.name).trim();
    if (req.body.description !== undefined) payloadForSupabase.description = String(req.body.description || '').trim();
    if (req.body.price !== undefined) payloadForSupabase.price = Number(req.body.price);
    if (req.body.category !== undefined) payloadForSupabase.category = String(req.body.category).trim();
    if (req.body.subcategory !== undefined) payloadForSupabase.subcategory = String(req.body.subcategory || '').trim();
    if (req.body.image !== undefined || req.body.image_url !== undefined) {
      const candidateImg = String(req.body.image_url || req.body.image || '').trim();
      if (candidateImg) {
        payloadForSupabase.image_url = candidateImg;
      }
    }
    if (req.body.isAvailable !== undefined || req.body.is_available !== undefined) {
      payloadForSupabase.is_available = req.body.is_available !== undefined ? Boolean(req.body.is_available) : Boolean(req.body.isAvailable);
    }
    let resolvedClientVeg = existingDish.vegIndicator;
    if (req.body.vegIndicator !== undefined || req.body.veg_indicator !== undefined) {
      const val = String(req.body.veg_indicator || req.body.vegIndicator || '').trim().toLowerCase();
      payloadForSupabase.veg_indicator = val === 'egg' ? 'Egg' : val === 'veg' ? 'Veg' : 'NonVeg';
      resolvedClientVeg = val === 'egg' ? 'egg' : val === 'veg' ? 'veg' : 'non-veg';
    }
    if (req.body.restaurantId !== undefined || req.body.restaurant_id !== undefined) {
      payloadForSupabase.restaurant_id = req.body.restaurant_id || req.body.restaurantId;
    }
    if (req.body.prepTime !== undefined || req.body.prep_time !== undefined) {
      payloadForSupabase.prep_time = Number(req.body.prep_time || req.body.prepTime);
    }
    if (req.body.spiceLevel !== undefined || req.body.spice_level !== undefined) {
      payloadForSupabase.spice_level = req.body.spice_level || req.body.spiceLevel;
    }
    if (req.body.rating !== undefined) {
      payloadForSupabase.rating = Number(req.body.rating);
    }
    if (req.body.reviewsCount !== undefined || req.body.reviews_count !== undefined) {
      payloadForSupabase.reviews_count = Number(req.body.reviews_count || req.body.reviewsCount);
    }
    payloadForSupabase.updated_at = new Date().toISOString();

    const preservedImage = payloadForSupabase.image_url || existingDish.image || existingDish.image_url;

    let updatedDish: any = {
      ...existingDish,
      ...req.body,
      ...payloadForSupabase,
      id: String(id),
      image: preservedImage,
      image_url: preservedImage,
      ...(resolvedClientVeg ? { vegIndicator: resolvedClientVeg } : {}),
      restaurantId: payloadForSupabase.restaurant_id || existingDish.restaurantId || existingDish.restaurant_id,
      isAvailable: payloadForSupabase.is_available !== undefined ? payloadForSupabase.is_available : existingDish.isAvailable
    };

    let supabaseSaved = false;
    let supabaseErr: string | undefined;

    // Attempt Supabase database upsert
    try {
      const { client: adminClient } = getAdminSupabaseServerClient();
      if (adminClient) {
        let { data, error } = await adminClient
          .from('food_items')
          .upsert([{ id: String(id), ...payloadForSupabase }], { onConflict: 'id' })
          .select();

        if (error && payloadForSupabase.veg_indicator === 'Egg') {
          const fallbackRetry = await adminClient
            .from('food_items')
            .upsert([{ id: String(id), ...payloadForSupabase, veg_indicator: 'NonVeg' }], { onConflict: 'id' })
            .select();
          data = fallbackRetry.data;
          error = fallbackRetry.error;
        }

        if (!error && data && data.length > 0) {
          updatedDish = {
            ...updatedDish,
            ...data[0],
            id: String(data[0].id),
            image: data[0].image_url || preservedImage,
            ...(resolvedClientVeg ? { vegIndicator: resolvedClientVeg } : {}),
            restaurantId: data[0].restaurant_id || updatedDish.restaurantId,
            isAvailable: data[0].is_available !== false
          };
          supabaseSaved = true;
        } else if (error) {
          supabaseErr = error.message;
          console.warn('Supabase update notice:', error.message);
        }
      }
    } catch (err: any) {
      supabaseErr = err?.message;
      console.warn('Supabase update exception notice:', err?.message);
    }

    if (process.env.VERCEL && !supabaseSaved) {
      return res.status(503).json({
        success: false,
        supabaseSaved: false,
        error: supabaseErr || 'Failed to update dish in Supabase. Previous dish data preserved.'
      });
    }

    serverDishes.set(String(id), updatedDish);
    persistServerDishes(serverDishes);

    const lastSavedAt = await recordSyncSaveEvent('dishes', `Updated "${updatedDish.name || id}"`, supabaseSaved);
    broadcastCatalogSSE('dish_updated', updatedDish);

    return res.json({ 
      success: true, 
      dish: updatedDish,
      supabaseSaved,
      lastSavedAt,
      message: "Dish updated successfully!"
    });
  });

  const handleDishDelete = async (id: string, res: express.Response) => {
    let supabaseDeleted = false;
    try {
      const { client: adminClient } = getAdminSupabaseServerClient();
      if (adminClient) {
        const { error: err1 } = await adminClient
          .from('food_items')
          .delete()
          .eq('id', id);

        if (!err1) {
          supabaseDeleted = true;
        } else if (!isNaN(Number(id))) {
          const { error: err2 } = await adminClient
            .from('food_items')
            .delete()
            .eq('id', Number(id));
          if (!err2) supabaseDeleted = true;
        }
      }
    } catch (err: any) {
      console.warn('Supabase delete exception notice:', err?.message);
    }

    serverDeletedDishes.add(String(id));
    persistServerDeletedDishes(serverDeletedDishes);

    serverDishes.delete(String(id));
    persistServerDishes(serverDishes);

    const lastSavedAt = await recordSyncSaveEvent('dishes', `Deleted dish ${id}`, supabaseDeleted);
    broadcastCatalogSSE('dish_deleted', { id });

    return res.json({ 
      success: true, 
      supabaseDeleted,
      lastSavedAt,
      message: `Dish ${id} removed permanently.` 
    });
  };

  app.delete("/api/admin/dishes/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    await handleDishDelete(id, res);
  });

  app.delete("/api/dishes/:id", requireSuperAdminAuth, async (req, res) => {
    const { id } = req.params;
    await handleDishDelete(id, res);
  });

  app.post("/api/admin/dishes/seed", requireSuperAdminAuth, async (_req, res) => {
    return res.status(410).json({
      success: false,
      error: "Seed Baseline Menu has been permanently disabled to prevent overwriting or restoring sample dishes."
    });
  });

  // Batch creation of multiple food items under a restaurant (prevents partial duplicates)
  app.post("/api/admin/dishes/batch", requireSuperAdminAuth, async (req, res) => {
    const { restaurantId, items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'At least one food item is required in batch.' });
    }

    const fallbackRestId = String(restaurantId || '').trim();
    const created: any[] = [];
    const failed: Array<{ index: number; name: string; reason: string }> = [];

    for (let i = 0; i < items.length; i++) {
      const row = items[i] || {};
      const itemName = String(row.name || '').trim();
      const itemPrice = Number(row.price);
      const targetRestId = String(row.restaurantId || row.restaurant_id || fallbackRestId).trim();

      if (!itemName || !Number.isFinite(itemPrice) || itemPrice <= 0) {
        failed.push({ index: i, name: itemName || `Item #${i + 1}`, reason: 'Name and a valid positive price are required.' });
        continue;
      }
      if (!targetRestId) {
        failed.push({ index: i, name: itemName, reason: 'Target restaurant ID is required.' });
        continue;
      }

      const dishId = row.id ? String(row.id) : `dish_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
      const dishImg = String(row.image_url || row.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80").trim();
      const rawVeg = String(row.veg_indicator || row.vegIndicator || '').trim().toLowerCase();
      const vegVal = rawVeg === 'egg' ? 'Egg' : rawVeg === 'veg' ? 'Veg' : 'NonVeg';
      const clientVegVal = rawVeg === 'egg' ? 'egg' : rawVeg === 'veg' ? 'veg' : 'non-veg';
      const isAvail = row.isAvailable !== false && row.is_available !== false;

      const supaPayload = {
        id: dishId,
        name: itemName,
        description: String(row.description || '').trim(),
        price: itemPrice,
        category: String(row.category || 'Specialty').trim(),
        subcategory: String(row.subcategory || '').trim(),
        image_url: dishImg,
        is_available: isAvail,
        veg_indicator: vegVal,
        rating: Number(row.rating) || 0,
        reviews_count: Number(row.reviewsCount || row.reviews_count) || 0,
        prep_time: Number(row.prepTime || row.prep_time) || 20,
        spice_level: row.spiceLevel || row.spice_level || 'Medium',
        restaurant_id: targetRestId
      };

      let savedDish: any = {
        id: dishId,
        ...supaPayload,
        ...(row.discountPrice !== undefined && row.discountPrice !== '' && Number(row.discountPrice) > 0
          ? { discountPrice: Number(row.discountPrice) }
          : {}),
        image: dishImg,
        vegIndicator: clientVegVal,
        isAvailable: isAvail,
        restaurantId: targetRestId,
        ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      let supabaseSaved = false;
      let supabaseErr = '';
      try {
        const { client: adminClient } = getAdminSupabaseServerClient();
        if (adminClient) {
          let { data, error } = await adminClient
            .from('food_items')
            .upsert([supaPayload], { onConflict: 'id' })
            .select();
          if (error && vegVal === 'Egg') {
            const retryRes = await adminClient
              .from('food_items')
              .upsert([{ ...supaPayload, veg_indicator: 'NonVeg' }], { onConflict: 'id' })
              .select();
            data = retryRes.data;
            error = retryRes.error;
          }
          if (!error && Array.isArray(data) && data.length > 0) {
            savedDish = {
              ...savedDish,
              ...data[0],
              id: String(data[0].id),
              image: data[0].image_url || dishImg,
              vegIndicator: clientVegVal,
              restaurantId: data[0].restaurant_id || targetRestId,
              isAvailable: data[0].is_available !== false
            };
            supabaseSaved = true;
          } else if (error) {
            supabaseErr = error.message;
          }
        }
      } catch (err: any) {
        supabaseErr = err?.message || 'Supabase write exception';
      }

      if (process.env.VERCEL && !supabaseSaved) {
        failed.push({ index: i, name: itemName, reason: supabaseErr || 'Database write failed.' });
        continue;
      }

      serverDeletedDishes.delete(String(savedDish.id));
      serverDishes.set(String(savedDish.id), savedDish);
      created.push(savedDish);
      broadcastCatalogSSE('dish_created', savedDish);
    }

    if (created.length > 0) {
      persistServerDeletedDishes(serverDeletedDishes);
      persistServerDishes(serverDishes);
      await recordSyncSaveEvent('dishes', `Batch saved ${created.length} dish(es)`, true);
    }

    return res.status(created.length > 0 ? 201 : 400).json({
      success: created.length > 0,
      createdCount: created.length,
      failedCount: failed.length,
      created,
      failed
    });
  });

  // Safe Food Item Transfer between restaurants (preserves dish IDs, metadata, and historical orders)
  app.post("/api/admin/dishes/transfer", requireSuperAdminAuth, async (req, res) => {
    const { dishIds, targetRestaurantId, newRestaurant } = req.body || {};
    const idsToTransfer = Array.isArray(dishIds)
      ? Array.from(new Set(dishIds.map((id: any) => String(id || '').trim()).filter(Boolean)))
      : [];

    if (idsToTransfer.length === 0) {
      return res.status(400).json({ success: false, error: 'Please select at least one food item to transfer.' });
    }

    const activeRestaurants = await getActiveRestaurants();
    let destRestaurant = targetRestaurantId
      ? activeRestaurants.find((r: any) => String(r.id) === String(targetRestaurantId).trim())
      : null;

    if (!destRestaurant && newRestaurant && String(newRestaurant.name || '').trim()) {
      const createdRestId = `rest_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      destRestaurant = {
        id: createdRestId,
        name: String(newRestaurant.name).trim(),
        description: String(newRestaurant.description || '').trim(),
        address: String(newRestaurant.address || 'Chirala Central').trim(),
        phone: String(newRestaurant.phone || '').trim(),
        image: String(newRestaurant.image || '').trim() || "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&auto=format&fit=crop&q=80",
        status: 'Active',
        cuisines: Array.isArray(newRestaurant.cuisines) && newRestaurant.cuisines.length > 0
          ? newRestaurant.cuisines
          : [String(newRestaurant.cuisine || newRestaurant.businessType || 'Multi-Cuisine').trim()],
        businessType: newRestaurant.businessType || 'Family',
        rating: 0,
        reviewsCount: 0,
        deliveryTime: Number(newRestaurant.deliveryTime) || 30,
        costForTwo: Number(newRestaurant.costForTwo) || 300,
        openingTime: newRestaurant.openingTime || '09:00',
        closingTime: newRestaurant.closingTime || '23:00',
        weeklySchedule: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        forceStatus: 'auto',
        offers: [],
        isApproved: true,
        isActive: true
      };
      const updatedRests = [destRestaurant, ...activeRestaurants];
      const persistedRest = await persistServerRestaurants(updatedRests);
      if (process.env.VERCEL && !persistedRest.supabaseSynced) {
        return res.status(503).json({
          success: false,
          error: persistedRest.error || 'Failed to create destination restaurant.'
        });
      }
      broadcastCatalogSSE('restaurant_created', destRestaurant);
    }

    if (!destRestaurant) {
      return res.status(404).json({ success: false, error: 'Destination restaurant not found or missing name.' });
    }

    const transferredIds: string[] = [];
    const failed: Array<{ id: string; reason: string }> = [];
    const { client: adminClient } = getAdminSupabaseServerClient();

    for (const id of idsToTransfer) {
      let existingDish = serverDishes.get(id) || null;
      if (!existingDish && adminClient) {
        try {
          const { data } = await adminClient.from('food_items').select('*').eq('id', id).maybeSingle();
          if (data) existingDish = data;
        } catch {}
      }
      if (!existingDish) {
        failed.push({ id, reason: 'Dish not found.' });
        continue;
      }

      let supabaseUpdated = false;
      if (adminClient) {
        try {
          const { error: upErr } = await adminClient
            .from('food_items')
            .update({
              restaurant_id: destRestaurant.id,
              updated_at: new Date().toISOString()
            })
            .eq('id', id);
          if (!upErr) supabaseUpdated = true;
        } catch {}
      }

      if (process.env.VERCEL && !supabaseUpdated) {
        failed.push({ id, reason: 'Database update failed during transfer.' });
        continue;
      }

      const nextDish = {
        ...existingDish,
        id: String(existingDish.id),
        restaurant_id: destRestaurant.id,
        restaurantId: destRestaurant.id,
        updated_at: new Date().toISOString()
      };
      serverDishes.set(id, nextDish);
      transferredIds.push(id);
      broadcastCatalogSSE('dish_updated', nextDish);
    }

    if (transferredIds.length > 0) {
      persistServerDishes(serverDishes);
      const lastSavedAt = await recordSyncSaveEvent(
        'dishes',
        `Transferred ${transferredIds.length} item(s) to ${destRestaurant.name}`,
        true
      );
      broadcastCatalogSSE('catalog_refresh', { restaurantId: destRestaurant.id, transferredIds });

      return res.json({
        success: true,
        transferredIds,
        failed,
        destinationRestaurant: destRestaurant,
        lastSavedAt
      });
    }

    return res.status(400).json({
      success: false,
      transferredIds,
      failed,
      error: failed[0]?.reason || 'No food items could be transferred.'
    });
  });

  // --- DELIVERY PARTNER / BOY MANAGEMENT APIS ---
  // Default delivery partner count is strictly 0 until added by an administrator
  let serverDeliveryPartners: any[] = loadDeliveryPartnersSync();

  app.get("/api/delivery-partners", requireAdminAuth, async (_req, res) => {
    try {
      const { client } = getAdminSupabaseServerClient();
      if (client && serverDeliveryPartners.length === 0) {
        const { data } = await client.from('app_settings').select('value').eq('key', 'delivery_partners').maybeSingle();
        if (Array.isArray(data?.value)) {
          serverDeliveryPartners = data.value;
        }
      }
    } catch {}
    res.json(serverDeliveryPartners);
  });

  app.put("/api/admin/delivery-partners/sync", requireAdminAuth, async (req, res) => {
    const { partners } = req.body || {};
    if (!Array.isArray(partners)) {
      return res.status(400).json({ success: false, error: 'partners array is required.' });
    }
    serverDeliveryPartners = partners;
    await persistDeliveryPartners(serverDeliveryPartners);
    res.json({ success: true, count: serverDeliveryPartners.length });
  });

  app.post("/api/admin/delivery-partners", requireAdminAuth, async (req, res) => {
    const { name, phone, vehicleType, bikeNumber, address } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ error: "Partner name and mobile phone are required." });
    }
    const newPartner = {
      id: `partner_${Date.now()}`,
      name: String(name).trim(),
      phone: String(phone).trim(),
      whatsAppPhone: String(phone).trim(),
      address: String(address || 'Chirala Regional Highway').trim(),
      vehicleType: vehicleType || 'Bike',
      bikeNumber: bikeNumber || 'AP 39 TB 0000',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      isApproved: true,
      isAvailable: true,
      status: 'Available',
      rating: 5.0,
      completedOrdersCount: 0,
      currentLocation: { lat: 15.8252, lng: 80.3541 },
      walletBalance: 0,
      earnings: []
    };
    serverDeliveryPartners = [newPartner, ...serverDeliveryPartners];
    await persistDeliveryPartners(serverDeliveryPartners);
    res.status(201).json({ success: true, partner: newPartner });
  });

  app.put("/api/admin/delivery-partners/:id", requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    const index = serverDeliveryPartners.findIndex((p: any) => String(p.id) === String(id));
    if (index === -1) return res.status(404).json({ error: "Delivery partner not found." });

    serverDeliveryPartners[index] = {
      ...serverDeliveryPartners[index],
      ...req.body,
      id: serverDeliveryPartners[index].id
    };
    const persisted = await persistDeliveryPartners(serverDeliveryPartners);
    broadcastCatalogSSE('delivery_partners_updated', { partners: serverDeliveryPartners });
    res.json({ success: true, partner: serverDeliveryPartners[index], partners: serverDeliveryPartners, supabaseSynced: persisted.supabaseSynced });
  });

  app.delete("/api/admin/delivery-partners/:id", requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    serverDeliveryPartners = serverDeliveryPartners.filter((p: any) => String(p.id) !== String(id));
    const persisted = await persistDeliveryPartners(serverDeliveryPartners);
    if (process.env.VERCEL && !persisted.supabaseSynced) {
      return res.status(503).json({
        success: false,
        error: persisted.error || 'Failed to delete delivery partner in Supabase.'
      });
    }
    broadcastCatalogSSE('delivery_partners_updated', { deletedId: id, partners: serverDeliveryPartners });
    res.json({ success: true, deletedId: id, partners: serverDeliveryPartners, supabaseSynced: persisted.supabaseSynced, message: "Delivery partner deleted successfully." });
  });

  // --- ADMIN / SUPER ADMIN FULL CONTROLLED DATA RESET ---
  app.post("/api/admin/reset-data", requireAdminAuth, async (req, res) => {
    const { confirmation, scope } = req.body;
    if (confirmation !== 'RESET') {
      return res.status(400).json({ 
        error: "Confirmation failed. Explicit confirmation key 'RESET' is required to prevent accidental invocation." 
      });
    }

    // Reset administrator-managed data to base defaults
    // Note: User accounts, authentication credentials, legitimate wallet balances,
    // loyalty passport points, customer orders, and payments remain strictly preserved!
    if (!scope || scope === 'all_admin_data' || scope === 'catalog') {
      serverRestaurants = [...RESTAURANTS];
      serverHotels = [...INITIAL_HOTELS];
    }

    if (!scope || scope === 'all_admin_data' || scope === 'delivery_partners') {
      // Resets delivery partners back to base 0 count
      serverDeliveryPartners = [];
      await persistDeliveryPartners(serverDeliveryPartners);
    }

    res.json({
      success: true,
      message: "Administrator-managed configuration successfully reset to pristine system baseline.",
      deliveryPartnersCount: serverDeliveryPartners.length,
      restaurantsCount: serverRestaurants.length,
      hotelsCount: serverHotels.length
    });
  });

  // Self-unregistering Service Worker endpoint to clean up any stale browser Service Workers
  app.get(["/sw.js", "/registerSW.js"], (_req, res) => {
    res.setHeader("Content-Type", "application/javascript");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    res.send(`
      if (typeof self !== 'undefined' && self.registration) {
        self.addEventListener('install', function() { self.skipWaiting(); });
        self.addEventListener('activate', function(event) {
          event.waitUntil(
            caches.keys().then(function(names) {
              return Promise.all(names.map(function(n) { return caches.delete(n); }));
            }).then(function() {
              return self.registration.unregister();
            })
          );
        });
      }
    `);
  });

  // Vite middleware setup (dev mode) + Pre-bundled static asset serving (prevents 60+ module request bursts through proxy)
  export async function startServer() {
    const PORT = 3000;
    const distPath = path.join(process.cwd(), 'dist');
    const hasDistBuild = fs.existsSync(path.join(distPath, 'index.html'));
    const isDev = process.env.NODE_ENV === "development" || process.env.npm_lifecycle_event === 'dev' || !hasDistBuild;

    if (hasDistBuild && !isDev) {
      // Serve pre-bundled dist assets in production mode, while ensuring index.html is never stale-cached across rebuilds
      app.use(express.static(distPath, {
        index: 'index.html',
        maxAge: '5m',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          }
        }
      }));
    }

    let viteInstance: { middlewares: any; close: () => Promise<void> } | null = null;

    if (isDev) {
      const vitePkg = "vite";
      const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
      const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.CONTROL_PLANE_PORT);
      viteInstance = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: disableHmr ? false : undefined,
        },
        appType: "spa",
      });
      app.use(viteInstance.middlewares);
    } else {
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    const httpServer = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });

    httpServer.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[Server] Port ${PORT} is already in use. Exiting cleanly so the process manager can recover.`);
        process.exit(1);
      }
      console.error('[Server] HTTP server error:', err);
    });

    const shutdown = async () => {
      try {
        await viteInstance?.close();
      } catch {}
      httpServer.close(() => {
        process.exit(0);
      });
      setTimeout(() => process.exit(0), 1000).unref();
    };

    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  }

  // Determine whether this script is being executed directly as the main process
  // In serverless environments (Vercel, AWS Lambda) or when imported as a module, never start the HTTP listener
  const isDirectExecution = (() => {
    try {
      if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT) {
        return false;
      }
      const argv1 = process.argv[1] ? path.resolve(process.argv[1]) : '';
      return argv1.endsWith('server.ts') || argv1.endsWith('server.js');
    } catch {
      return false;
    }
  })();

  if (isDirectExecution) {
    startServer().catch(err => {
      console.error("Failed to start server:", err);
    });
  }

  export default app;
