/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Global Real-Time Admin "New Food Order" Alert Banner Overlay
 *
 * Visibility rules:
 * - Strictly restricted to authorized Admin / Super Admin sessions.
 * - Renders across ALL Admin views (AdminPanel tabs, SuperAdminPanel, etc.).
 * - Displays unread order count and opens Complete Admin Order Details on click.
 * - Shows an "Enable Sound" control whenever browser autoplay restricts sound.
 */

import React from 'react';
import { BellRing, Volume2, X, ArrowRight, CheckCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isAdminRole, isSuperAdminRole } from '../config/authConfig';
import { tAdmin } from '../utils/translations';

export default function AdminOrderAlertOverlay() {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    adminLanguage,
    unreadAdminOrders,
    unreadAdminOrderCount,
    markAdminOrderAlertRead,
    clearAllAdminOrderAlerts,
    setCurrentPage,
    setRequestedAdminTab,
    setFocusedAdminOrderId,
    adminAudioBlocked,
    enableAdminOrderSound
  } = useApp();

  const isAuthorizedAdminSession = Boolean(
    user &&
    ((isAdmin && isAdminRole(user.role)) || (isSuperAdmin && isSuperAdminRole(user.role)))
  );

  if (!isAuthorizedAdminSession || unreadAdminOrderCount === 0) {
    return null;
  }

  const latestOrder = unreadAdminOrders[0];
  if (!latestOrder) return null;

  const amount = latestOrder.finalAmount ?? latestOrder.totalAmount ?? latestOrder.subtotal ?? 0;

  const handleOpenOrderDetails = (orderId: string = latestOrder.id) => {
    markAdminOrderAlertRead(orderId);
    setRequestedAdminTab('analytics');
    setFocusedAdminOrderId(orderId);
    setCurrentPage('admin');
  };

  return (
    <div
      role="status"
      aria-live="assertive"
      data-testid="admin-new-order-alert-overlay"
      className="fixed top-3 right-3 left-3 sm:left-auto sm:w-[400px] z-[130] bg-white dark:bg-zinc-900 border-2 border-emerald-500 rounded-2xl shadow-2xl p-3.5 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div
          onClick={() => handleOpenOrderDetails(latestOrder.id)}
          className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 relative">
            <BellRing className="w-5 h-5" />
            <span
              data-testid="admin-unread-order-count"
              className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-white dark:border-zinc-900 tabular-nums"
            >
              {unreadAdminOrderCount}
            </span>
          </div>

          <div className="min-w-0 flex-1 text-left">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">
                {tAdmin('newFoodBooking', adminLanguage)}
              </span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                #{latestOrder.id.slice(-6).toUpperCase()}
              </span>
            </div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-50 truncate mt-0.5">
              {latestOrder.customerName || 'Customer'} • ₹{amount} ({latestOrder.paymentMethod || 'UPI'})
            </p>
            <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400 truncate">
              {latestOrder.restaurantName || 'Nuvvo Kitchen'} • {latestOrder.items?.length || 0} items
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => markAdminOrderAlertRead(latestOrder.id)}
          aria-label="Dismiss order alert"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {unreadAdminOrders.length > 1 && (
        <div className="space-y-1 max-h-28 overflow-y-auto pt-1 border-t border-slate-100 dark:border-zinc-800">
          {unreadAdminOrders.slice(1, 4).map(extraOrder => {
            const extraAmount = extraOrder.finalAmount ?? extraOrder.totalAmount ?? extraOrder.subtotal ?? 0;
            return (
              <button
                key={extraOrder.id}
                type="button"
                onClick={() => handleOpenOrderDetails(extraOrder.id)}
                className="w-full text-left px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-zinc-800/70 dark:hover:bg-emerald-950/30 flex items-center justify-between gap-2 text-[10.5px] transition cursor-pointer"
              >
                <span className="font-bold text-zinc-800 dark:text-zinc-100 truncate">
                  #{extraOrder.id.slice(-6).toUpperCase()} • {extraOrder.customerName || 'Customer'}
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                  ₹{extraAmount} →
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => handleOpenOrderDetails(latestOrder.id)}
          data-testid="admin-alert-open-order-btn"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer transition"
        >
          <span>View Complete Order Details</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-1.5">
          {adminAudioBlocked && (
            <button
              type="button"
              onClick={enableAdminOrderSound}
              data-testid="admin-alert-enable-sound-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-bold cursor-pointer transition"
            >
              <Volume2 className="w-3.5 h-3.5" /> {tAdmin('enableSound', adminLanguage)}
            </button>
          )}
          {unreadAdminOrderCount > 1 && (
            <button
              type="button"
              onClick={clearAllAdminOrderAlerts}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-[10.5px] font-bold cursor-pointer transition"
            >
              <CheckCheck className="w-3.5 h-3.5" /> {tAdmin('clear', adminLanguage)} ({unreadAdminOrderCount})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
