/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Minimal Admin-Only App Maintenance Panel (inside Admin Settings)
 *
 * Four strict non-destructive controls:
 * 1. App Health Check — lightweight read-only API, DB & storage connectivity checks.
 * 2. Clean App — clears ONLY explicitly identified non-essential temporary cache keys
 *    with confirmation before cleaning (never touches auth, orders, cart, catalog, or settings).
 * 3. Optimize App — releases temporary in-memory query caches & refreshes active app data.
 * 4. Storage Status — displays actual storage usage via authorized APIs if available, else "Usage unavailable".
 */

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Sparkles,
  Trash2,
  HardDrive,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Eraser,
  Loader2,
  Download,
  BellRing,
  Volume2,
  VolumeX,
  Info
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isAdminRole } from '../config/authConfig';
import { supabase, getActiveAuthToken } from '../utils/supabase/client';
import { queryClient } from '../utils/apiCache';
import { tanstackQueryClient } from '../utils/tanstackQuery';
import {
  getSanitizedDiagnostics,
  clearSanitizedDiagnostics,
  getRuntimeConnectivitySnapshot,
  SanitizedDiagnosticEntry
} from '../utils/stabilityMonitor';

interface HealthCheckResult {
  apiOk: boolean;
  apiDetail: string;
  dbOk: boolean;
  dbDetail: string;
  storageOk: boolean;
  storageDetail: string;
  online: boolean;
  runtimeMode: string;
  checkedAt: string;
}

interface StorageStatusInfo {
  browserUsageText: string;
  supabaseStorageText: string;
  usagePercent: number | null;
  checkedAt: string;
}

interface AppVersionInfo {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
}

const NON_ESSENTIAL_TEMP_CACHE_PREFIXES = ['nuvvo_api_cache_'];
const NON_ESSENTIAL_TEMP_CACHE_KEYS = [
  'nuvvo_splash_seen',
  'nuvvo_last_viewed_restaurants',
  'nuvvo_temp_ui_cache'
];
const NON_ESSENTIAL_BROWSER_CACHE_NAME_REGEX = /^(workbox-|nuvvo-temp-|vite-|precache-)/i;

export default function AdminMaintenancePanel() {
  const {
    user,
    isAdmin,
    orders,
    restaurants,
    foodCatalog,
    couponsList,
    storeOperationsConfig,
    refetchFoodCatalog,
    requestAdminSaveConfirmation,
    addAuditLog,
    adminOrderSoundEnabled,
    setAdminOrderSoundEnabled,
    enableAdminOrderSound,
    testAdminOrderSound
  } = useApp();

  const canManage = Boolean(isAdmin && isAdminRole(user?.role));

  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthResult, setHealthResult] = useState<HealthCheckResult | null>(null);
  const [diagnostics, setDiagnostics] = useState<SanitizedDiagnosticEntry[]>([]);

  const [clearingCache, setClearingCache] = useState(false);
  const [clearCacheResult, setClearCacheResult] = useState<{
    type: 'success' | 'error';
    text: string;
    checkedAt: string;
  } | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [checkingStorage, setCheckingStorage] = useState(false);
  const [storageStatus, setStorageStatus] = useState<StorageStatusInfo | null>(null);
  const [appVersionInfo, setAppVersionInfo] = useState<AppVersionInfo>({
    currentVersion: '1.0.0',
    latestVersion: '1.0.0',
    updateAvailable: false
  });
  const [testNotificationBanner, setTestNotificationBanner] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!active || !data) return;
        const currentVersion = String(data.version || '1.0.0');
        const latestVersion = String(data.latestVersion || currentVersion);
        const updateAvailable = Boolean(data.updateAvailable && latestVersion !== currentVersion);
        setAppVersionInfo({ currentVersion, latestVersion, updateAvailable });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!canManage) return null;

  const handleHealthCheck = async () => {
    setCheckingHealth(true);
    setActionNotice(null);

    let apiOk = false;
    let apiDetail = 'API check unavailable';
    let dbOk = false;
    let dbDetail = 'Database check unavailable';
    let storageOk = false;
    let storageDetail = 'Storage status unavailable';

    try {
      const healthRes = await fetch('/api/health', { cache: 'no-store' });
      apiOk = healthRes.ok;
      apiDetail = healthRes.ok ? `Healthy (HTTP ${healthRes.status})` : `HTTP ${healthRes.status}`;
    } catch (err: any) {
      apiOk = false;
      apiDetail = err?.message || 'API unreachable';
    }

    try {
      const token = await getActiveAuthToken();
      if (token) {
        const diagRes = await fetch('/api/admin/diagnostics/supabase', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (diagRes.ok) {
          const diagJson = await diagRes.json().catch(() => ({}));
          dbOk = Boolean(diagJson?.ok ?? diagJson?.connected ?? true);
          dbDetail = diagJson?.message || 'Supabase read-only check OK';
        } else {
          dbDetail = `Diagnostics HTTP ${diagRes.status}`;
        }
      } else {
        const { error } = await supabase.from('food_items').select('id', { count: 'exact', head: true });
        dbOk = !error;
        dbDetail = error ? error.message : 'Supabase table reachable';
      }
    } catch (err: any) {
      dbOk = false;
      dbDetail = err?.message || 'Database check failed';
    }

    try {
      const { error: bucketErr } = await supabase.storage.getBucket('images');
      if (!bucketErr) {
        storageOk = true;
        storageDetail = 'Bucket "images" connected';
      } else {
        storageOk = false;
        storageDetail = bucketErr.message || 'Storage bucket unavailable';
      }
    } catch (err: any) {
      storageOk = false;
      storageDetail = err?.message || 'Storage check failed';
    }

    const envSnap = getRuntimeConnectivitySnapshot();
    setDiagnostics(getSanitizedDiagnostics());
    setHealthResult({
      apiOk,
      apiDetail,
      dbOk,
      dbDetail,
      storageOk,
      storageDetail,
      online: envSnap.online,
      runtimeMode: envSnap.isAndroidWebView
        ? 'Android WebView'
        : envSnap.isStandalonePwa
        ? 'Installed PWA'
        : 'Browser',
      checkedAt: new Date().toLocaleTimeString('en-IN')
    });
    setCheckingHealth(false);
  };

  const handleCleanApp = () => {
    requestAdminSaveConfirmation({
      title: 'Clean Non-Essential Temporary Cache',
      itemType: 'App Cache Maintenance',
      confirmLabel: 'Clean Temp Cache',
      description:
        'Clears only temporary API/splash cache entries and in-memory query buffers. Your login session, orders, cart, dishes, restaurants, banners, logs, and settings are never touched.',
      onConfirm: () => {
        let removedCount = 0;

        try {
          if (typeof window !== 'undefined') {
            const lsKeys = Object.keys(window.localStorage);
            for (const key of lsKeys) {
              if (
                NON_ESSENTIAL_TEMP_CACHE_PREFIXES.some(prefix => key.startsWith(prefix)) ||
                NON_ESSENTIAL_TEMP_CACHE_KEYS.includes(key)
              ) {
                window.localStorage.removeItem(key);
                removedCount++;
              }
            }
            for (const key of NON_ESSENTIAL_TEMP_CACHE_KEYS) {
              if (window.sessionStorage.getItem(key) !== null) {
                window.sessionStorage.removeItem(key);
                removedCount++;
              }
            }
          }
        } catch {}

        queryClient.clear();
        tanstackQueryClient.clear();

        addAuditLog?.('App Maintenance', `Cleaned non-essential temporary caches (${removedCount} cache entries)`);
        setActionNotice({
          type: 'success',
          text: `Temporary cache cleaned (${removedCount} cache entries removed). Auth sessions, orders, cart, and catalog preserved.`
        });
      }
    });
  };

  const handleClearCache = () => {
    if (!canManage) {
      const deniedMsg = 'Unauthorized: Only Admin or Super Admin users can clear application cache.';
      setActionNotice({ type: 'error', text: deniedMsg });
      setClearCacheResult({
        type: 'error',
        text: deniedMsg,
        checkedAt: new Date().toLocaleTimeString('en-IN')
      });
      return;
    }

    requestAdminSaveConfirmation({
      title: 'Clear Application Cache',
      itemType: 'App Cache Maintenance',
      confirmLabel: 'Clear Cache Now',
      description:
        'Clears ONLY explicitly identified non-essential temporary app cache entries, in-memory query buffers, and temporary CacheStorage assets. Auth sessions, customer accounts, cart, orders, receipts, images, database records, and settings are never touched.',
      onConfirm: async () => {
        setClearingCache(true);
        setActionNotice(null);
        setClearCacheResult(null);
        let removedStorageKeys = 0;
        let removedCacheBuckets = 0;

        try {
          if (typeof window !== 'undefined') {
            const lsKeys = Object.keys(window.localStorage);
            for (const key of lsKeys) {
              if (
                NON_ESSENTIAL_TEMP_CACHE_PREFIXES.some(prefix => key.startsWith(prefix)) ||
                NON_ESSENTIAL_TEMP_CACHE_KEYS.includes(key)
              ) {
                window.localStorage.removeItem(key);
                removedStorageKeys++;
              }
            }

            const ssKeys = Object.keys(window.sessionStorage);
            for (const key of ssKeys) {
              if (
                NON_ESSENTIAL_TEMP_CACHE_PREFIXES.some(prefix => key.startsWith(prefix)) ||
                NON_ESSENTIAL_TEMP_CACHE_KEYS.includes(key)
              ) {
                window.sessionStorage.removeItem(key);
                removedStorageKeys++;
              }
            }
          }

          // Reuse existing safe cache managers (never wipe localStorage or IndexedDB globally)
          queryClient.clear();
          tanstackQueryClient.clear();

          // Clear ONLY explicitly matched temporary CacheStorage buckets
          if (typeof window !== 'undefined' && 'caches' in window && typeof window.caches?.keys === 'function') {
            const cacheNames = await window.caches.keys();
            for (const cacheName of cacheNames) {
              if (NON_ESSENTIAL_BROWSER_CACHE_NAME_REGEX.test(cacheName)) {
                const deleted = await window.caches.delete(cacheName);
                if (deleted) removedCacheBuckets++;
              }
            }
          }

          const totalCleared = removedStorageKeys + removedCacheBuckets;
          const summaryText = `Temporary cache cleared (${removedStorageKeys} storage key${removedStorageKeys === 1 ? '' : 's'}, ${removedCacheBuckets} temporary browser cache${removedCacheBuckets === 1 ? '' : 's'}, and in-memory query buffers). Auth sessions, accounts, cart, orders, receipts, images, and settings preserved.`;

          addAuditLog?.(
            'App Maintenance',
            `Cleared temporary application cache (${totalCleared} entries + in-memory query caches)`
          );
          setClearCacheResult({
            type: 'success',
            text: summaryText,
            checkedAt: new Date().toLocaleTimeString('en-IN')
          });
          setActionNotice({
            type: 'success',
            text: summaryText
          });
        } catch (err: any) {
          const errText = `Clear Cache failed: ${err?.message || 'Unable to clear temporary cache entries.'}`;
          setClearCacheResult({
            type: 'error',
            text: errText,
            checkedAt: new Date().toLocaleTimeString('en-IN')
          });
          setActionNotice({
            type: 'error',
            text: errText
          });
        } finally {
          setClearingCache(false);
        }
      }
    });
  };

  const handleOptimizeApp = async () => {
    setOptimizing(true);
    setActionNotice(null);
    try {
      queryClient.clear();
      await tanstackQueryClient.invalidateQueries();
      await refetchFoodCatalog();
      addAuditLog?.('App Maintenance', 'Optimized in-memory query cache and refreshed application catalog');
      setActionNotice({
        type: 'success',
        text: 'App optimized: temporary memory buffers released and live data refreshed.'
      });
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.message || 'Optimization refresh encountered a network delay.'
      });
    } finally {
      setOptimizing(false);
    }
  };

  const handleCheckStorageStatus = async () => {
    setCheckingStorage(true);
    let browserUsageText = 'Usage unavailable';
    let supabaseStorageText = 'Usage unavailable';
    let usagePercent: number | null = null;

    try {
      if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
        const estimate = await navigator.storage.estimate();
        if (typeof estimate?.usage === 'number' && typeof estimate?.quota === 'number' && estimate.quota > 0) {
          const usedMb = (estimate.usage / (1024 * 1024)).toFixed(2);
          const quotaMb = (estimate.quota / (1024 * 1024)).toFixed(0);
          const pct = Number(((estimate.usage / estimate.quota) * 100).toFixed(1));
          usagePercent = pct;
          browserUsageText = `${usedMb} MB used of ~${quotaMb} MB (${pct}%)`;
        }
      }
    } catch {
      browserUsageText = 'Usage unavailable';
    }

    try {
      const { data, error } = await supabase.storage.getBucket('images');
      if (!error && data) {
        supabaseStorageText = `Bucket "${data.name}" accessible (byte quota stats managed in Supabase Storage dashboard)`;
      } else {
        supabaseStorageText = 'Usage unavailable';
      }
    } catch {
      supabaseStorageText = 'Usage unavailable';
    }

    setStorageStatus({
      browserUsageText,
      supabaseStorageText,
      usagePercent,
      checkedAt: new Date().toLocaleTimeString('en-IN')
    });
    setCheckingStorage(false);
  };

  const handleExportBusinessData = () => {
    if (!canManage) return;
    const sanitizedOrders = (orders || []).map(ord => ({
      id: ord.id,
      date: ord.date,
      status: ord.status,
      customerName: ord.customerName,
      customerPhone: ord.customerPhone,
      restaurantId: ord.restaurantId,
      restaurantName: ord.restaurantName,
      subtotal: ord.subtotal,
      discount: ord.discount,
      deliveryFee: ord.deliveryFee,
      packagingFee: ord.packagingFee,
      tax: ord.tax,
      tip: ord.tip,
      finalAmount: ord.finalAmount,
      paymentMethod: ord.paymentMethod,
      paymentStatus: ord.paymentStatus,
      receiptArchived: Boolean(ord.receiptArchived),
      itemsCount: Array.isArray(ord.items) ? ord.items.length : 0
    }));

    const payload = {
      exportedAt: new Date().toISOString(),
      exportScope: 'Sanitized Business Data Export (does NOT include passwords, auth tokens, API keys, or full Supabase database backup)',
      appVersion: appVersionInfo.currentVersion,
      storeOperationsConfig,
      restaurantsCount: restaurants?.length || 0,
      restaurants: (restaurants || []).map(r => ({
        id: r.id,
        name: r.name,
        cuisines: r.cuisines,
        isOpen: r.isOpen,
        isActive: r.isActive,
        openingTime: r.openingTime,
        closingTime: r.closingTime
      })),
      foodCatalogCount: foodCatalog?.length || 0,
      foodCatalog: (foodCatalog || []).map(f => ({
        id: f.id,
        name: f.name,
        category: f.category,
        price: f.price,
        discountPrice: f.discountPrice,
        restaurantId: f.restaurantId,
        isAvailable: f.isAvailable !== false
      })),
      coupons: couponsList || [],
      ordersCount: sanitizedOrders.length,
      orders: sanitizedOrders
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nuvvo-business-data-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addAuditLog?.('Business Data Export', `Admin exported sanitized business data JSON (${sanitizedOrders.length} orders, ${foodCatalog?.length || 0} menu items).`);
    setActionNotice({
      type: 'success',
      text: `Exported sanitized business data (${sanitizedOrders.length} orders). Passwords, tokens, and secrets were excluded.`
    });
  };

  const handleTestNotification = async () => {
    const res = await testAdminOrderSound();
    setTestNotificationBanner(
      res?.played
        ? 'Test Notification triggered: visual alert preview + order sound played.'
        : 'Test Notification preview shown (browser audio playback stayed muted or blocked until tapped).'
    );
    setTimeout(() => setTestNotificationBanner(null), 5000);
  };

  return (
    <section
      id="admin-app-maintenance-section"
      data-testid="admin-maintenance-panel"
      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4 text-left"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
              App Maintenance (Admin Only)
            </h4>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Lightweight diagnostics, safe temporary cache cleanup, data refresh &amp; honest storage check.
            </p>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div
          data-testid="maintenance-action-notice"
          className={`p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 border ${
            actionNotice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900/50'
              : actionNotice.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-900/50'
              : 'bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-900/50'
          }`}
        >
          {actionNotice.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{actionNotice.text}</span>
        </div>
      )}

      {/* Clearly Visible Dedicated Clear Cache Subsection */}
      <div
        id="admin-clear-cache-section"
        data-testid="admin-clear-cache-section"
        className="p-4 rounded-2xl border border-orange-200 dark:border-orange-900/50 bg-orange-50/70 dark:bg-orange-950/20 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <Eraser className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h5 className="text-xs font-black text-zinc-900 dark:text-zinc-50">
                Clear Cache
              </h5>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                Safely clears only non-essential temporary Nuvvo cache entries &amp; memory buffers. Never deletes login sessions, customer accounts, cart, orders, receipts, images, database records, or settings.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClearCache}
            disabled={clearingCache}
            data-testid="maintenance-clear-cache-btn"
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-black text-xs inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0 disabled:opacity-70"
          >
            {clearingCache ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Eraser className="w-4 h-4 shrink-0" />
            )}
            <span>{clearingCache ? 'Clearing Cache...' : 'Clear Cache Now'}</span>
          </button>
        </div>

        {clearingCache && (
          <div
            data-testid="clear-cache-progress"
            className="p-2.5 rounded-xl bg-white/90 dark:bg-zinc-900/80 border border-orange-200 dark:border-orange-900/50 text-[11px] font-semibold text-orange-800 dark:text-orange-200 flex items-center gap-2"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-orange-600" />
            <span>Cleaning temporary application cache entries without reloading the app...</span>
          </div>
        )}

        {clearCacheResult && !clearingCache && (
          <div
            data-testid="clear-cache-status"
            className={`p-2.5 rounded-xl border text-[11px] font-semibold flex items-start justify-between gap-2 ${
              clearCacheResult.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-start gap-2">
              {clearCacheResult.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{clearCacheResult.text}</span>
            </div>
            <span className="text-[10px] font-mono opacity-75 shrink-0">{clearCacheResult.checkedAt}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={handleHealthCheck}
          disabled={checkingHealth}
          data-testid="maintenance-health-check-btn"
          className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 text-left space-y-1 cursor-pointer transition disabled:opacity-60"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-zinc-900 dark:text-zinc-100">
            <Activity className="w-4 h-4 text-emerald-600" />
            <span>{checkingHealth ? 'Checking...' : 'App Health Check'}</span>
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Read-only API, DB &amp; storage test
          </p>
        </button>

        <button
          type="button"
          onClick={handleCleanApp}
          data-testid="maintenance-clean-app-btn"
          className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 text-left space-y-1 cursor-pointer transition"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-zinc-900 dark:text-zinc-100">
            <Trash2 className="w-4 h-4 text-amber-600" />
            <span>Clean App</span>
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Clear temporary cache only
          </p>
        </button>

        <button
          type="button"
          onClick={handleOptimizeApp}
          disabled={optimizing}
          data-testid="maintenance-optimize-app-btn"
          className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 text-left space-y-1 cursor-pointer transition disabled:opacity-60"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-zinc-900 dark:text-zinc-100">
            {optimizing ? <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" /> : <Sparkles className="w-4 h-4 text-indigo-600" />}
            <span>{optimizing ? 'Optimizing...' : 'Optimize App'}</span>
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Release buffers &amp; refresh data
          </p>
        </button>

        <button
          type="button"
          onClick={handleCheckStorageStatus}
          disabled={checkingStorage}
          data-testid="maintenance-storage-status-btn"
          className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 text-left space-y-1 cursor-pointer transition disabled:opacity-60"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-zinc-900 dark:text-zinc-100">
            <HardDrive className="w-4 h-4 text-blue-600" />
            <span>{checkingStorage ? 'Reading...' : 'Storage Status'}</span>
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Check real storage metrics
          </p>
        </button>
      </div>

      {healthResult && (
        <div
          data-testid="maintenance-health-result"
          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800 space-y-2.5 text-[11px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-zinc-700 dark:text-zinc-200">
            <span>Health Check Summary ({healthResult.runtimeMode})</span>
            <span className="text-[10px] font-mono text-zinc-400">{healthResult.checkedAt}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
              <span className="font-bold block">{healthResult.online ? '✅ Connectivity' : '⚠️ Connectivity'}</span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {healthResult.online ? 'Network online' : 'Offline mode'}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
              <span className="font-bold block">{healthResult.apiOk ? '✅ API Server' : '⚠️ API Server'}</span>
              <span className="text-zinc-500 dark:text-zinc-400">{healthResult.apiDetail}</span>
            </div>
            <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
              <span className="font-bold block">{healthResult.dbOk ? '✅ Database' : '⚠️ Database'}</span>
              <span className="text-zinc-500 dark:text-zinc-400">{healthResult.dbDetail}</span>
            </div>
            <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
              <span className="font-bold block">{healthResult.storageOk ? '✅ Storage' : '⚠️ Storage'}</span>
              <span className="text-zinc-500 dark:text-zinc-400">{healthResult.storageDetail}</span>
            </div>
          </div>

          <div className="pt-1 border-t border-slate-200/70 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-zinc-700 dark:text-zinc-200">
                Sanitized Error Diagnostics ({diagnostics.length})
              </span>
              {diagnostics.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearSanitizedDiagnostics();
                    setDiagnostics([]);
                  }}
                  className="text-[10px] font-bold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 underline cursor-pointer"
                >
                  Clear Log
                </button>
              )}
            </div>
            {diagnostics.length === 0 ? (
              <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                No recent runtime errors recorded in this session.
              </p>
            ) : (
              <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                {diagnostics.slice(0, 8).map(d => (
                  <div
                    key={d.id}
                    className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 font-mono text-[10px] flex items-start justify-between gap-2"
                  >
                    <span className="text-zinc-700 dark:text-zinc-300 break-all">
                      [{d.source}] {d.message}
                    </span>
                    <span className="text-zinc-400 shrink-0">
                      {new Date(d.timestamp).toLocaleTimeString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {storageStatus && (
        <div
          data-testid="maintenance-storage-result"
          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800 space-y-2 text-[11px]"
        >
          <div className="flex items-center justify-between font-bold text-zinc-700 dark:text-zinc-200">
            <span>Actual Storage Status</span>
            <span className="text-[10px] font-mono text-zinc-400">{storageStatus.checkedAt}</span>
          </div>
          {storageStatus.usagePercent !== null && storageStatus.usagePercent >= 90 && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-bold">
              Critical Storage Warning ({storageStatus.usagePercent}% used): device browser storage is nearly full. Run Clear Cache Now or free device space.
            </div>
          )}
          {storageStatus.usagePercent !== null && storageStatus.usagePercent >= 80 && storageStatus.usagePercent < 90 && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 font-bold">
              Storage Warning ({storageStatus.usagePercent}% used): approaching browser storage limit.
            </div>
          )}
          <p className="text-zinc-600 dark:text-zinc-300">
            <strong>App Local Cache Quota:</strong> {storageStatus.browserUsageText}
          </p>
          <p className="text-zinc-600 dark:text-zinc-300">
            <strong>Cloud Storage Usage:</strong> {storageStatus.supabaseStorageText}
          </p>
        </div>
      )}

      {/* Notification Controls, Sanitized Business Data Export & App Version Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-orange-500" />
              <span>Alert Sound &amp; Notification Test</span>
            </h5>
            <button
              type="button"
              onClick={async () => {
                const next = !adminOrderSoundEnabled;
                if (next) {
                  await enableAdminOrderSound();
                } else {
                  setAdminOrderSoundEnabled(false);
                }
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer border ${
                adminOrderSoundEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {adminOrderSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>Sound: {adminOrderSoundEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Verify foreground Admin order sound and alert banner safely without creating test orders.
          </p>
          <button
            type="button"
            data-testid="maintenance-test-notification-btn"
            onClick={handleTestNotification}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Test Notification</span>
          </button>
          {testNotificationBanner && (
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold text-indigo-800 dark:text-indigo-200">
              {testNotificationBanner}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <Download className="w-4 h-4 text-emerald-600" />
              <span>Sanitized Business Data Export</span>
            </h5>
          </div>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Downloads sanitized orders, menu catalog, restaurants, coupons, and settings (excludes passwords, tokens &amp; keys). Full Supabase database backups remain managed in Supabase Dashboard.
          </p>
          <button
            type="button"
            data-testid="maintenance-export-business-data-btn"
            onClick={handleExportBusinessData}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Business Data (JSON)</span>
          </button>
        </div>
      </div>

      {/* App Version Information */}
      <div
        data-testid="maintenance-app-version-info"
        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
      >
        <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200">
          <Info className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>
            <strong>App Version Information:</strong> Current v{appVersionInfo.currentVersion}
          </span>
        </div>
        {appVersionInfo.updateAvailable ? (
          <span className="font-bold text-amber-700 dark:text-amber-300">
            Update Available: v{appVersionInfo.latestVersion} (manual install only)
          </span>
        ) : (
          <span className="text-zinc-500 dark:text-zinc-400">
            Up to date (v{appVersionInfo.latestVersion})
          </span>
        )}
      </div>
    </section>
  );
}
