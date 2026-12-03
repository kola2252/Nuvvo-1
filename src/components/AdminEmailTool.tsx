/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Component: AdminEmailTool
 * 
 * Production Admin Email & Receipt Dispatcher for configuring Admin SMTP
 * credentials (Google 16-character App Password), verifying SMTP handshake,
 * and sending itemized order receipts from the Admin's email to Client emails.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail, Send, CheckCircle2, AlertTriangle, RefreshCw,
  Server, ShieldCheck, Copy, Check, ChevronDown, ChevronUp,
  Terminal, X, KeyRound, Eye, EyeOff, ExternalLink, Save, Receipt, UserCheck
} from 'lucide-react';
import { getStoredAuthToken, isAdminRole } from '../config/authConfig';
import { getActiveAuthToken } from '../utils/supabase/client';
import { useApp } from '../context/AppContext';
import { tAdmin } from '../utils/translations';

interface SmtpLogEntry {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  type?: 'protocol' | 'handshake' | 'auth' | 'transmission' | 'system';
  message: string;
  details?: any;
}

interface SmtpTransportInfo {
  host: string;
  port: number;
  secure: boolean;
  configured: boolean;
  maskedUser: string | null;
  fromAddress: string;
}

interface ApiResponse {
  success: boolean;
  status?: 'verified' | 'unconfigured' | 'connection_failed' | 'send_failed' | 'server_error';
  message?: string;
  error?: string;
  messageId?: string;
  transport?: SmtpTransportInfo;
  delivery?: {
    dispatched: boolean;
    messageId: string;
    recipient: string;
    accepted?: string[];
    rejected?: string[];
    response?: string;
  };
  details?: {
    errorMessage?: string;
    errorCode?: string;
    command?: string | null;
    responseCode?: number | string | null;
    smtpResponse?: string | null;
    recommendation?: string;
    missingVariables?: string[];
    requiredVariables?: string[];
    instructions?: string;
  };
  logs?: SmtpLogEntry[];
}

function extractEmailAddress(raw?: string | null): string {
  if (!raw) return '';
  const match = raw.match(/<([^>]+)>/);
  const candidate = (match ? match[1] : raw).trim();
  return candidate.includes('@') ? candidate : '';
}

export function AdminEmailTool() {
  const { orders, user, isAdmin, adminLanguage } = useApp();
  const canUseAdminEmailTool = Boolean(isAdmin && isAdminRole(user?.role));

  const [adminSenderEmail, setAdminSenderEmail] = useState<string>('officialnuvvo@gmail.com');
  const [clientEmail, setClientEmail] = useState<string>('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [receiptCustomerName, setReceiptCustomerName] = useState<string>('');
  const [receiptAmount, setReceiptAmount] = useState<string>('');
  const [receiptNotes, setReceiptNotes] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeAction, setActiveAction] = useState<'send' | 'verify' | 'save' | null>(null);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'warning';
    title: string;
    message: string;
    details?: string;
    code?: string;
    messageId?: string;
    timestamp: string;
  } | null>(null);
  const [transportInfo, setTransportInfo] = useState<SmtpTransportInfo | null>(null);
  const [logs, setLogs] = useState<SmtpLogEntry[]>([]);
  const [showLogs, setShowLogs] = useState<boolean>(false);
  const [logsCopied, setLogsCopied] = useState<boolean>(false);

  // Configuration drawer & inputs
  const [showConfigDrawer, setShowConfigDrawer] = useState<boolean>(false);
  const [smtpUser, setSmtpUser] = useState<string>('officialnuvvo@gmail.com');
  const [smtpPass, setSmtpPass] = useState<string>('');
  const [smtpHost, setSmtpHost] = useState<string>('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState<string>('465');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const recentOrders = useMemo(() => (orders || []).slice(0, 25), [orders]);

  // Check initial SMTP connectivity and configuration on mount
  useEffect(() => {
    let mounted = true;
    const fetchInitialStatus = async () => {
      try {
        const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
        const res = await fetch('/api/verify-smtp?send=false', {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        const data: ApiResponse & { details?: any } = await res.json().catch(() => null);
        if (mounted && data) {
          const resolvedTransport = data.transport || data.details?.transport;
          if (resolvedTransport) {
            setTransportInfo(resolvedTransport);
            if (resolvedTransport.host) setSmtpHost(resolvedTransport.host);
            if (resolvedTransport.port) setSmtpPort(String(resolvedTransport.port));
            const fromAddr = extractEmailAddress(resolvedTransport.fromAddress);
            if (fromAddr) {
              setAdminSenderEmail(fromAddr);
              setSmtpUser(fromAddr);
            }
          }
          if (Array.isArray(data.logs)) {
            setLogs(data.logs);
          }
        }
      } catch {
        // Passive initial check
      }
    };
    fetchInitialStatus();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    const found = recentOrders.find(o => o.id === orderId);
    if (found) {
      if (found.customerEmail && found.customerEmail.includes('@')) {
        setClientEmail(found.customerEmail);
      }
      setReceiptCustomerName(found.customerName || '');
      setReceiptAmount(String(found.finalAmount || found.subtotal || ''));
    }
  };

  const handleSendClientReceipt = async () => {
    if (!canUseAdminEmailTool) {
      setNotification({
        type: 'error',
        title: 'Admin Access Required',
        message: 'Only authorized administrators can dispatch customer receipts.',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    const cleanAdminEmail = adminSenderEmail.trim();
    const cleanClientEmail = clientEmail.trim();

    if (!cleanAdminEmail || !cleanAdminEmail.includes('@')) {
      setNotification({
        type: 'error',
        title: 'Admin Sender Email Required',
        message: 'Please enter a valid Admin sender email address.',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    if (!cleanClientEmail || !cleanClientEmail.includes('@')) {
      setNotification({
        type: 'error',
        title: 'Client Email Required',
        message: 'Please enter a valid Client / Customer email address to send the receipt.',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    setIsLoading(true);
    setActiveAction('send');
    setNotification(null);

    try {
      const token = (await getActiveAuthToken()) || getStoredAuthToken() || '';
      const matchedOrder = selectedOrderId
        ? recentOrders.find(o => o.id === selectedOrderId)
        : undefined;

      const parsedAmount = Number(receiptAmount || matchedOrder?.finalAmount || matchedOrder?.subtotal || 0);
      const orderItems = matchedOrder?.items?.length
        ? matchedOrder.items.map(it => ({
            name: it.foodItem?.name || 'Order Item',
            quantity: Number(it.quantity || 1),
            price: Number(it.foodItem?.price || 0),
            isVeg: it.foodItem?.vegIndicator === 'veg',
            restaurantName: matchedOrder.restaurantName || 'Nuvvo Partner Kitchen'
          }))
        : [
            {
              name: receiptNotes.trim() || 'Nuvvo Order Receipt',
              quantity: 1,
              price: parsedAmount > 0 ? parsedAmount : 0,
              isVeg: true,
              restaurantName: 'Nuvvo Food Delivery'
            }
          ];

      const addr = matchedOrder?.address;
      const deliveryAddress = {
        flatNo: addr?.flatNo || addr?.houseNumber || '',
        area: addr?.area || addr?.streetName || addr?.locality || '',
        landmark: addr?.landmark || '',
        city: addr?.city || 'Chirala',
        fullAddress: addr?.fullAddress || [addr?.flatNo || addr?.houseNumber, addr?.area || addr?.streetName || addr?.locality, addr?.city].filter(Boolean).join(', ')
      };

      const res = await fetch('/api/email/order-confirmation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          orderId: matchedOrder?.id || `RCPT-${Date.now().toString().slice(-6)}`,
          customerId: matchedOrder?.customerId || '',
          customerName: receiptCustomerName.trim() || matchedOrder?.customerName || 'Valued Customer',
          customerEmail: cleanClientEmail,
          senderEmail: cleanAdminEmail,
          items: orderItems,
          subtotal: Number(matchedOrder?.subtotal || parsedAmount),
          discount: Number(matchedOrder?.discount || 0),
          deliveryFee: Number(matchedOrder?.deliveryFee || 0),
          packagingFee: Number(matchedOrder?.packagingFee || 0),
          tax: Number(matchedOrder?.tax || 0),
          tip: Number(matchedOrder?.tip || 0),
          finalAmount: parsedAmount,
          paymentMethod: matchedOrder?.paymentMethod || 'UPI / Online',
          paymentStatus: matchedOrder?.paymentStatus || 'Confirmed',
          deliveryAddress,
          deliveryInstructions: receiptNotes.trim() || matchedOrder?.deliveryInstructions || matchedOrder?.instructions || '',
          date: matchedOrder?.date || new Date().toISOString(),
          eta: matchedOrder?.eta || 25
        })
      });

      const data: ApiResponse = await res.json().catch(() => ({
        success: false,
        error: `Server responded with status HTTP ${res.status}`
      }));

      if (data.success) {
        setNotification({
          type: 'success',
          title: 'Receipt Sent to Client Email!',
          message: `Order receipt sent from ${cleanAdminEmail} to client ${cleanClientEmail}.`,
          messageId: data.messageId,
          details: 'Itemized HTML receipt dispatched via configured SMTP relay.',
          timestamp: new Date().toLocaleTimeString()
        });
      } else {
        setNotification({
          type: data.status === 'unconfigured' ? 'warning' : 'error',
          title: 'Receipt Dispatch Failed',
          message: data.error || data.message || 'Unable to send receipt to client email.',
          details: 'Ensure SMTP credentials are configured in "Configure Credentials".',
          timestamp: new Date().toLocaleTimeString()
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        title: 'Receipt Send Error',
        message: `Failed to contact /api/email/order-confirmation: ${err?.message || err}`,
        timestamp: new Date().toLocaleTimeString()
      });
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const handleVerifyHandshake = async () => {
    setIsLoading(true);
    setActiveAction('verify');
    setNotification(null);

    try {
      const payload: Record<string, any> = {
        to: clientEmail.trim() || adminSenderEmail.trim(),
        send: false
      };

      if (smtpPass.trim()) {
        payload.user = smtpUser.trim();
        payload.pass = smtpPass.trim();
        payload.host = smtpHost.trim();
        payload.port = Number(smtpPort.trim());
      }

      const token = (await getActiveAuthToken()) || getStoredAuthToken() || '';
      const res = await fetch('/api/verify-smtp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      const data: ApiResponse & { details?: any } = await res.json().catch(() => ({
        success: false,
        status: 'server_error',
        error: `Server responded with status HTTP ${res.status}`
      }));

      const resolvedTransport = data.transport || data.details?.transport;
      if (resolvedTransport) {
        setTransportInfo(resolvedTransport);
      }
      if (Array.isArray(data.logs)) {
        setLogs(data.logs);
      }

      if (data.success) {
        setNotification({
          type: 'success',
          title: 'SMTP Connection Verified!',
          message: data.message || 'Admin SMTP handshake and authentication established.',
          details: 'Ready to dispatch itemized client receipts & password recovery emails.',
          timestamp: new Date().toLocaleTimeString()
        });
      } else {
        const isUnconfigured = data.status === 'unconfigured';
        setNotification({
          type: isUnconfigured ? 'warning' : 'error',
          title: isUnconfigured ? 'SMTP Credentials Unconfigured' : 'SMTP Handshake Failed',
          message: data.error || data.message || 'Unable to verify SMTP handshake.',
          details: data.details?.errorMessage || data.details?.recommendation || data.details?.instructions,
          code: data.details?.errorCode || (isUnconfigured ? 'UNCONFIGURED' : 'SMTP_ERROR'),
          timestamp: new Date().toLocaleTimeString()
        });
        setShowLogs(true);
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        title: 'Connection Error',
        message: `Failed to contact /api/verify-smtp server route: ${err?.message || err}`,
        timestamp: new Date().toLocaleTimeString()
      });
      setShowLogs(true);
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const handleSaveAndVerifyCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smtpUser.trim() || !smtpPass.trim()) {
      setNotification({
        type: 'error',
        title: 'Credentials Incomplete',
        message: 'Please enter both the Admin Sender Email and the 16-character App Password.',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    setIsLoading(true);
    setActiveAction('save');
    setNotification(null);

    try {
      const cleanUser = smtpUser.trim();
      const payload = {
        user: cleanUser,
        pass: smtpPass.trim(),
        host: smtpHost.trim() || 'smtp.gmail.com',
        port: Number(smtpPort.trim()) || 465,
        to: clientEmail.trim() || cleanUser,
        send: Boolean(clientEmail.trim()),
        save: true
      };

      const token = (await getActiveAuthToken()) || getStoredAuthToken() || '';
      const res = await fetch('/api/verify-smtp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      const data: ApiResponse & { details?: any } = await res.json().catch(() => null);

      const resolvedTransport = data?.transport || data?.details?.transport;
      if (resolvedTransport) {
        setTransportInfo(resolvedTransport);
      }
      if (Array.isArray(data?.logs)) {
        setLogs(data.logs);
      }

      if (data?.success) {
        setAdminSenderEmail(cleanUser);
        setNotification({
          type: 'success',
          title: 'Admin SMTP Connected & Saved!',
          message: `App Password verified for ${cleanUser}. Order receipts can now be sent directly to client emails.`,
          messageId: data.delivery?.messageId,
          details: data.delivery?.response || '250 OK',
          timestamp: new Date().toLocaleTimeString()
        });
        setShowConfigDrawer(false);
      } else {
        setNotification({
          type: 'error',
          title: 'SMTP Authentication Failed',
          message: data?.error || 'Authentication rejected by Google SMTP server.',
          details: data?.details?.errorMessage || data?.details?.recommendation || 'Please verify the 16-character Google App Password.',
          code: data?.details?.errorCode || 'AUTH_FAILED',
          timestamp: new Date().toLocaleTimeString()
        });
        setShowLogs(true);
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        title: 'Save Failed',
        message: `Network error saving credentials: ${err?.message || err}`,
        timestamp: new Date().toLocaleTimeString()
      });
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const handleCopyLogs = () => {
    if (!logs.length) return;
    const text = logs
      .map(l => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
      .join('\n');
    navigator.clipboard.writeText(text).then(() => {
      setLogsCopied(true);
      setTimeout(() => setLogsCopied(false), 2000);
    });
  };

  const isConfigured = transportInfo?.configured ?? false;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
      {/* Tool Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 flex items-center justify-center text-white shadow-sm shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-base font-black text-zinc-900 dark:text-zinc-100">
                {tAdmin('emailToolTitle', adminLanguage)}
              </h4>
              <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                isConfigured
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              }`}>
                {isConfigured ? `● ${tAdmin('smtpConnected', adminLanguage)}` : `○ ${tAdmin('actionNeededAppPass', adminLanguage)}`}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {tAdmin('emailToolDesc', adminLanguage)}
            </p>
          </div>
        </div>

        {/* Server Transport Badge & Quick Setup Button */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowConfigDrawer(!showConfigDrawer)}
            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold text-xs rounded-xl border border-indigo-200 dark:border-indigo-800 transition flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{showConfigDrawer ? tAdmin('closeSettingsBtn', adminLanguage) : tAdmin('configureCredentialsBtn', adminLanguage)}</span>
          </button>

          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-slate-50 dark:bg-zinc-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700">
            <Server className="w-3.5 h-3.5 text-zinc-400" />
            <span>{transportInfo?.host || 'smtp.gmail.com'}:{transportInfo?.port || 465}</span>
            <span className="text-zinc-300 dark:text-zinc-600">|</span>
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              {transportInfo?.maskedUser || (isConfigured ? 'Active' : 'Unconfigured')}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable SMTP Credentials Configuration Drawer */}
      {showConfigDrawer && (
        <form onSubmit={handleSaveAndVerifyCredentials} className="p-4 sm:p-5 bg-gradient-to-br from-indigo-50/70 to-purple-50/70 dark:from-indigo-950/30 dark:to-purple-950/30 border border-indigo-200/80 dark:border-indigo-800/60 rounded-2xl space-y-4 animate-fadeIn">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h5 className="text-xs font-black text-indigo-900 dark:text-indigo-200 uppercase tracking-wider flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Google SMTP App Password Setup ({smtpUser || 'officialnuvvo@gmail.com'})
              </h5>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Google blocks regular Gmail login passwords for automated mailers. Generate a free <strong>16-character App Password</strong> from Google.
              </p>
            </div>
            <a
              href="https://myaccount.google.com/apppasswords"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 bg-white dark:bg-zinc-800 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 shrink-0"
            >
              <span>Get Google App Password</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                Admin Sender Gmail Address
              </label>
              <input
                type="email"
                value={smtpUser}
                onChange={(e) => {
                  setSmtpUser(e.target.value);
                  setAdminSenderEmail(e.target.value);
                }}
                placeholder="officialnuvvo@gmail.com"
                required
                className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                  Google 16-Character App Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[10px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="xxxx xxxx xxxx xxxx"
                required
                className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                SMTP Host
              </label>
              <input
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.gmail.com"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl font-mono text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                SMTP Port (465 for SSL)
              </label>
              <input
                type="text"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                placeholder="465"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl font-mono text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="p-3 bg-white/80 dark:bg-zinc-850 rounded-xl border border-indigo-100 dark:border-indigo-900 text-[11px] text-zinc-600 dark:text-zinc-300 space-y-1">
            <p className="font-bold text-indigo-950 dark:text-indigo-200">
              📌 Quick Setup Instructions (తెలుగు &amp; English):
            </p>
            <ol className="list-decimal pl-4 space-y-0.5 leading-relaxed">
              <li>Open Google Account &rarr; Security &rarr; Enable 2-Step Verification (2-Step Verification తప్పనిసరిగా ON లో ఉండాలి).</li>
              <li>Go to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="text-indigo-600 dark:text-indigo-400 underline font-bold">Google App Passwords</a>, create app name "NUVVO", and copy the 16-character code.</li>
              <li>Paste the 16-character code here and click <strong>"Save &amp; Test SMTP"</strong>.</li>
            </ol>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowConfigDrawer(false)}
              className="px-4 py-2 bg-white dark:bg-zinc-800 hover:bg-slate-100 text-zinc-700 dark:text-zinc-300 font-bold text-xs rounded-xl border border-slate-200 dark:border-zinc-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              {isLoading && activeAction === 'save' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Connecting &amp; Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save &amp; Test SMTP</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Admin Sender -> Client Receipt Dispatch Form */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
              Admin Sender Email (From)
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={adminSenderEmail}
                onChange={(e) => setAdminSenderEmail(e.target.value)}
                placeholder="officialnuvvo@gmail.com"
                disabled={isLoading}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm font-mono text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
              Client / Customer Email (To)
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="customer@example.com"
                disabled={isLoading}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm font-medium text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              />
            </div>
          </div>
        </div>

        {/* Optional Order Selector & Receipt Summary Overrides */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[10.5px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
              Select Recent Order (Optional)
            </label>
            <select
              value={selectedOrderId}
              onChange={(e) => handleSelectOrder(e.target.value)}
              disabled={isLoading}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">-- Custom / Manual Receipt --</option>
              {recentOrders.map(ord => (
                <option key={ord.id} value={ord.id}>
                  #{ord.id.replace('order_', '').slice(-6).toUpperCase()} • {ord.customerName} (₹{ord.finalAmount || ord.subtotal || 0}){ord.customerEmail ? ` • ${ord.customerEmail}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10.5px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
              Client Name
            </label>
            <input
              type="text"
              value={receiptCustomerName}
              onChange={(e) => setReceiptCustomerName(e.target.value)}
              placeholder="Customer Name"
              disabled={isLoading}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-[10.5px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
              Receipt Amount (₹)
            </label>
            <input
              type="number"
              min="0"
              value={receiptAmount}
              onChange={(e) => setReceiptAmount(e.target.value)}
              placeholder="e.g. 250"
              disabled={isLoading}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={receiptNotes}
            onChange={(e) => setReceiptNotes(e.target.value)}
            placeholder="Optional receipt note / item description (e.g. Nuvvo Order Invoice)"
            disabled={isLoading}
            className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-medium text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSendClientReceipt}
              disabled={isLoading || !clientEmail.trim() || !adminSenderEmail.trim()}
              className="flex-1 sm:flex-none px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading && activeAction === 'send' ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Sending Receipt...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Send Receipt to Client</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleVerifyHandshake}
              disabled={isLoading}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 active:scale-95 disabled:opacity-50 text-zinc-700 dark:text-zinc-200 font-bold text-xs rounded-xl border border-slate-200 dark:border-zinc-700 transition flex items-center justify-center gap-1.5 cursor-pointer"
              title="Test SMTP handshake and login authentication without transmitting an email"
            >
              {isLoading && activeAction === 'verify' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-500" />
                  <span>Testing...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Verify Handshake</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div className={`p-4 sm:p-5 rounded-2xl border transition-all animate-fadeIn ${
          notification.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
            : notification.type === 'warning'
            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100'
            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
        }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 mt-0.5 ${
                notification.type === 'success'
                  ? 'bg-emerald-600'
                  : notification.type === 'warning'
                  ? 'bg-amber-600'
                  : 'bg-rose-600'
              }`}>
                {notification.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h5 className="text-sm font-black">{notification.title}</h5>
                  {notification.code && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-black/10 dark:bg-white/10 font-bold">
                      {notification.code}
                    </span>
                  )}
                  <span className="text-[10px] font-mono opacity-60">
                    {notification.timestamp}
                  </span>
                </div>

                <p className="text-xs opacity-90 leading-relaxed font-medium">
                  {notification.message}
                </p>

                {notification.details && (
                  <div className="mt-2 p-2.5 bg-black/5 dark:bg-white/5 rounded-xl font-mono text-[11px] leading-relaxed break-words">
                    {notification.details}
                  </div>
                )}

                {notification.messageId && (
                  <div className="mt-1.5 text-[11px] font-mono opacity-80 break-all">
                    <strong>Message ID: </strong> {notification.messageId}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setNotification(null)}
              className="p-1 rounded-lg opacity-60 hover:opacity-100 transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Handshake / Socket Logs */}
      <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-zinc-950 text-zinc-200">
        <button
          type="button"
          onClick={() => setShowLogs(!showLogs)}
          className="w-full px-4 py-3 flex items-center justify-between text-left bg-zinc-900 hover:bg-zinc-800/80 transition cursor-pointer border-b border-zinc-800"
        >
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-mono font-bold text-zinc-100">
              SMTP Protocol &amp; Socket Logs
            </span>
            <span className="text-[10px] font-mono bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-md">
              {logs.length} entries
            </span>
          </div>

          <div className="flex items-center gap-3">
            {logs.length > 0 && (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyLogs();
                }}
                className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
              >
                {logsCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{logsCopied ? 'Copied' : 'Copy Logs'}</span>
              </span>
            )}
            <div className="text-zinc-400">
              {showLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </div>
        </button>

        {showLogs && (
          <div className="p-3 font-mono text-[11px] leading-relaxed max-h-64 overflow-y-auto space-y-1 scrollbar-thin">
            {logs.length === 0 ? (
              <div className="text-zinc-500 py-3 text-center italic">
                No logs recorded yet. Click "Verify Handshake" to inspect SMTP protocol logs.
              </div>
            ) : (
              logs.map((log, idx) => {
                const color =
                  log.level === 'error' ? 'text-rose-400' :
                  log.level === 'warn' ? 'text-amber-400' :
                  log.type === 'auth' ? 'text-purple-300' :
                  log.type === 'transmission' ? 'text-emerald-400' :
                  log.type === 'handshake' ? 'text-cyan-300' :
                  'text-zinc-400';

                return (
                  <div key={idx} className="flex items-start gap-2 border-b border-zinc-900/80 pb-1">
                    <span className="text-[9.5px] text-zinc-600 shrink-0">
                      {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '--:--:--'}
                    </span>
                    <span className={`text-[9.5px] uppercase font-bold shrink-0 px-1 py-0.2 rounded ${
                      log.level === 'error' ? 'bg-rose-950 text-rose-300' :
                      log.level === 'warn' ? 'bg-amber-950 text-amber-300' :
                      'bg-zinc-800 text-zinc-400'
                    }`}>
                      {log.type || log.level}
                    </span>
                    <span className={`break-all ${color}`}>
                      {log.message}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default React.memo(AdminEmailTool);
