/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nuvvo Stability & Smart Recovery — Lightweight Runtime Diagnostics & WebView Safe Helpers
 *
 * - Records bounded, sanitized runtime diagnostics without exposing credentials or customer PII.
 * - Attaches idempotent global error & unhandledrejection observers (never triggers infinite reloads).
 * - Provides WebView-safe environment checks for Android APK compatibility.
 */

export type DiagnosticSeverity = 'info' | 'warning' | 'error';

export interface SanitizedDiagnosticEntry {
  id: string;
  timestamp: string;
  source: string;
  severity: DiagnosticSeverity;
  message: string;
}

const DIAGNOSTICS_SESSION_KEY = 'nuvvo_stability_diagnostics';
const MAX_DIAGNOSTIC_ENTRIES = 25;

let memoryDiagnostics: SanitizedDiagnosticEntry[] = [];
let globalGuardsInitialized = false;

/**
 * Strips JWTs, Bearer tokens, emails, phone numbers, URL query parameters,
 * passwords, and secrets before recording any diagnostic message.
 */
export function sanitizeDiagnosticMessage(raw: unknown): string {
  let msg = '';
  if (raw instanceof Error) {
    msg = raw.message || raw.name || 'Runtime error';
  } else if (typeof raw === 'string') {
    msg = raw;
  } else {
    try {
      msg = String(raw ?? 'Unknown event');
    } catch {
      return 'Unserializable runtime event';
    }
  }

  return msg
    // Redact JWTs
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.?[A-Za-z0-9_-]*/g, '[TOKEN_REDACTED]')
    // Redact Bearer tokens
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    // Redact secret/password/pin query or JSON pairs
    .replace(/(password|passcode|pin|secret|apikey|api_key|service_role|token|authorization)\s*[:=]\s*["']?[^"'\s,&}]+["']?/gi, '$1=[REDACTED]')
    // Redact email addresses
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL_REDACTED]')
    // Redact 10+ digit phone numbers
    .replace(/(?:\+?\d[\d\s-]{8,}\d)/g, '[PHONE_REDACTED]')
    // Strip URL query strings to prevent accidental token leakage
    .replace(/(https?:\/\/[^\s?]+)\?[^\s]*/gi, '$1?[QUERY_REDACTED]')
    .trim()
    .slice(0, 220);
}

function loadSessionDiagnostics(): SanitizedDiagnosticEntry[] {
  if (memoryDiagnostics.length > 0) return memoryDiagnostics;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(DIAGNOSTICS_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryDiagnostics = parsed
            .filter(
              (item) =>
                item &&
                typeof item.message === 'string' &&
                typeof item.source === 'string'
            )
            .slice(0, MAX_DIAGNOSTIC_ENTRIES);
        }
      }
    }
  } catch {}
  return memoryDiagnostics;
}

export function recordDiagnostic(
  source: string,
  rawMessage: unknown,
  severity: DiagnosticSeverity = 'error'
): void {
  const message = sanitizeDiagnosticMessage(rawMessage);
  if (!message) return;

  const entry: SanitizedDiagnosticEntry = {
    id: `diag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    source: sanitizeDiagnosticMessage(source).slice(0, 48) || 'app',
    severity,
    message
  };

  const current = loadSessionDiagnostics();
  // Avoid consecutive identical duplicates flooding the ring buffer
  if (
    current.length > 0 &&
    current[0].source === entry.source &&
    current[0].message === entry.message &&
    Date.now() - new Date(current[0].timestamp).getTime() < 5000
  ) {
    return;
  }

  memoryDiagnostics = [entry, ...current].slice(0, MAX_DIAGNOSTIC_ENTRIES);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(
        DIAGNOSTICS_SESSION_KEY,
        JSON.stringify(memoryDiagnostics)
      );
    }
  } catch {}
}

export function getSanitizedDiagnostics(): SanitizedDiagnosticEntry[] {
  return [...loadSessionDiagnostics()];
}

export function clearSanitizedDiagnostics(): void {
  memoryDiagnostics = [];
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(DIAGNOSTICS_SESSION_KEY);
    }
  } catch {}
}

export function getRuntimeConnectivitySnapshot(): {
  online: boolean;
  isAndroidWebView: boolean;
  isStandalonePwa: boolean;
} {
  const online =
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true;

  let isAndroidWebView = false;
  let isStandalonePwa = false;
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    isAndroidWebView = /\bwv\b|Android.*Version\/\d+/i.test(ua);
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      isStandalonePwa =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((navigator as any)?.standalone);
    }
  } catch {}

  return { online, isAndroidWebView, isStandalonePwa };
}

/**
 * Installs idempotent global error/unhandledrejection diagnostics observers.
 * Never swallows real UI errors or triggers automatic reload loops.
 */
export function initGlobalStabilityGuards(): void {
  if (globalGuardsInitialized || typeof window === 'undefined') return;
  globalGuardsInitialized = true;

  try {
    window.addEventListener('error', (event: ErrorEvent) => {
      const detail = event?.error || event?.message || 'Unhandled script error';
      recordDiagnostic('window.error', detail, 'error');
    });

    window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === 'string'
          ? reason
          : reason?.message || 'Unhandled promise rejection';
      recordDiagnostic('promise.rejection', msg, 'warning');
    });
  } catch {}
}
