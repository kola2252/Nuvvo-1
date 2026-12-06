/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Complete Admin Order Details Modal
 * Displays actual saved order fields: Order ID, date/time, status, customer contact,
 * restaurant name & location, itemized food list with unit prices, charges summary,
 * payment method & status, complete delivery address, approved GPS coords,
 * Google Maps directions link, delivery distance (or "Distance unavailable"),
 * and existing Accept / Reject / Dispatch / Deliver / Payment actions.
 */

import React, { useMemo } from 'react';
import {
  X,
  Phone,
  MapPin,
  Navigation,
  Utensils,
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  ExternalLink,
  Store,
  User as UserIcon,
  ShieldCheck
} from 'lucide-react';
import { Order } from '../types';
import { useApp } from '../context/AppContext';
import {
  resolveOrderRestaurantLocation,
  resolveOrderDistanceInfo,
  buildGoogleMapsDirectionsUrl,
  formatOrderCompleteAddress,
  getCustomerApprovedCoordinates
} from '../utils/orderLocationUtils';
import { getOrderLifecycleBadge } from './OrderStatusFilter';
import { tAdmin } from '../utils/translations';

interface AdminOrderDetailsModalProps {
  order: Order | null;
  onClose: () => void;
}

function resolveUnitPrice(item: any): number {
  const food = item?.foodItem || item || {};
  const disc = Number(food.discountPrice);
  const reg = Number(food.price ?? item?.price ?? 0);
  const base = Number.isFinite(disc) && disc > 0 && disc < reg ? disc : (Number.isFinite(reg) ? reg : 0);
  let extra = 0;
  if (Array.isArray(item?.selectedCustomizations)) {
    for (const choice of item.selectedCustomizations) {
      const p = Number(choice?.price || 0);
      if (Number.isFinite(p) && p > 0) extra += p;
    }
  } else if (item?.selectedCustomizations && typeof item.selectedCustomizations === 'object') {
    for (const choice of Object.values(item.selectedCustomizations) as any[]) {
      const p = Number(choice?.price || 0);
      if (Number.isFinite(p) && p > 0) extra += p;
    }
  }
  return Math.round((base + extra) * 100) / 100;
}

export default function AdminOrderDetailsModal({ order, onClose }: AdminOrderDetailsModalProps) {
  const {
    restaurants,
    adminLanguage,
    changeOrderStatus,
    updateOrderPaymentStatus,
    requestAdminSaveConfirmation,
    addAuditLog
  } = useApp();

  const liveOrder = order;

  const details = useMemo(() => {
    if (!liveOrder) return null;
    const restLoc = resolveOrderRestaurantLocation(liveOrder, restaurants);
    const distanceInfo = resolveOrderDistanceInfo(liveOrder, restaurants);
    const mapsUrl = buildGoogleMapsDirectionsUrl(liveOrder, restaurants);
    const completeAddress = formatOrderCompleteAddress(liveOrder);
    const customerCoords = getCustomerApprovedCoordinates(liveOrder);
    const lifecycle = getOrderLifecycleBadge(liveOrder.status);
    const parsedDate = liveOrder.date ? new Date(liveOrder.date) : null;
    const isValidDate = Boolean(parsedDate && !Number.isNaN(parsedDate.getTime()));

    return {
      restLoc,
      distanceInfo,
      mapsUrl,
      completeAddress,
      customerCoords,
      lifecycle,
      formattedDate: isValidDate
        ? parsedDate!.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'Date unavailable',
      formattedTime: isValidDate
        ? parsedDate!.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        : 'Time unavailable'
    };
  }, [liveOrder, restaurants]);

  if (!liveOrder || !details) return null;

  const amount = liveOrder.finalAmount ?? liveOrder.totalAmount ?? liveOrder.subtotal ?? 0;
  const customerPhone =
    liveOrder.customerPhone ||
    liveOrder.address?.mobileNumber ||
    liveOrder.customerWhatsappNumber ||
    'Not provided';
  const customerName =
    liveOrder.customerName ||
    liveOrder.address?.customerName ||
    'Customer';
  const isPaymentPendingLike =
    liveOrder.paymentStatus === 'pending' ||
    liveOrder.paymentStatus === 'initiated' ||
    liveOrder.paymentStatus === 'awaiting_confirmation';
  const canAcceptOrReject =
    liveOrder.status === 'placed' || liveOrder.status === 'accepted';
  const canDispatch = liveOrder.status === 'preparing' || liveOrder.status === 'ready';
  const canDeliver = liveOrder.status === 'picked' || liveOrder.status === 'on_the_way';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Complete Order Details ${liveOrder.id}`}
      data-testid="admin-order-details-modal"
      className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-zinc-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm sm:text-base font-black text-zinc-950 dark:text-zinc-50 font-mono">
                Order #{liveOrder.id}
              </span>
              <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${details.lifecycle.badgeClass}`}>
                {details.lifecycle.label}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {details.formattedDate} • {details.formattedTime}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close complete order details"
            data-testid="close-order-details-modal"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-left">
          {/* Customer & Restaurant Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-zinc-700/60 space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-orange-500" /> {tAdmin('customerDetailsLabel', adminLanguage)}
              </div>
              <p className="text-sm font-black text-zinc-900 dark:text-zinc-50">{customerName}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-zinc-700 dark:text-zinc-300">{customerPhone}</span>
                {customerPhone !== 'Not provided' && (
                  <a
                    href={`tel:${customerPhone}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                  >
                    <Phone className="w-3 h-3" /> Call
                  </a>
                )}
              </div>
              {liveOrder.customerEmail && (
                <p className="text-[10.5px] text-zinc-500 truncate">{liveOrder.customerEmail}</p>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-zinc-700/60 space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-orange-500" /> {tAdmin('restaurantPickupLabel', adminLanguage)}
              </div>
              <p className="text-sm font-black text-zinc-900 dark:text-zinc-50">{details.restLoc.name}</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-snug">
                {details.restLoc.address}
              </p>
            </div>
          </div>

          {/* Complete Delivery Address, GPS, Distance & Google Maps Directions */}
          <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> {tAdmin('deliveryAddressLocationLabel', adminLanguage)}
              </div>
              <span
                data-testid="order-details-distance"
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  details.distanceInfo.km !== null
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {details.distanceInfo.label}
              </span>
            </div>

            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {details.completeAddress}
            </p>

            {(liveOrder.deliveryInstructions || liveOrder.instructions) && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 rounded-xl px-2.5 py-1.5">
                <strong>Delivery Note:</strong> {liveOrder.deliveryInstructions || liveOrder.instructions}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/60 dark:border-blue-900/40">
              <div className="text-[11px] text-zinc-600 dark:text-zinc-300">
                {details.customerCoords ? (
                  <span className="font-mono">
                    Customer GPS Location: {details.customerCoords.lat.toFixed(5)}, {details.customerCoords.lng.toFixed(5)}
                  </span>
                ) : (
                  <span>Customer-approved GPS coordinates not attached (manual address used).</span>
                )}
              </div>

              {details.mapsUrl && (
                <a
                  href={details.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="order-details-google-maps-link"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] shadow-xs transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{tAdmin('googleMapsDirectionsBtn', adminLanguage)}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Food Items & Prices */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-zinc-700/60 space-y-2.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5 text-orange-500" /> {tAdmin('savedFoodItemsLabel', adminLanguage)} ({Array.isArray(liveOrder.items) ? liveOrder.items.length : 0})
            </div>

            <div className="divide-y divide-slate-200/70 dark:divide-zinc-700/60">
              {(Array.isArray(liveOrder.items) ? liveOrder.items : []).map((item: any, idx: number) => {
                const name = item?.foodItem?.name || item?.name || `Item ${idx + 1}`;
                const qty = Math.max(1, Number(item?.quantity || 1));
                const unitPrice = resolveUnitPrice(item);
                const lineTotal = Math.round(unitPrice * qty * 100) / 100;
                return (
                  <div key={`${liveOrder.id}_item_${idx}`} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {qty} × {name}
                      </p>
                      <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        Unit Price: ₹{unitPrice}
                      </p>
                    </div>
                    <span className="font-mono font-extrabold text-zinc-900 dark:text-zinc-50 shrink-0">
                      ₹{lineTotal}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Pricing Breakdown */}
            <div className="pt-2.5 border-t border-slate-200 dark:border-zinc-700 space-y-1 text-[11px]">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                <span>Subtotal</span>
                <span className="font-mono">₹{liveOrder.subtotal ?? 0}</span>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                <span>Delivery Charges</span>
                <span className="font-mono">{(liveOrder.deliveryFee ?? 0) > 0 ? `₹${liveOrder.deliveryFee}` : '₹0 (Free)'}</span>
              </div>
              {(liveOrder.packagingFee ?? 0) > 0 && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Packaging Fee</span>
                  <span className="font-mono">₹{liveOrder.packagingFee}</span>
                </div>
              )}
              {(liveOrder.tax ?? 0) > 0 && (
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Taxes &amp; Charges</span>
                  <span className="font-mono">₹{liveOrder.tax}</span>
                </div>
              )}
              {(liveOrder.discount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Discount Applied</span>
                  <span className="font-mono">-₹{liveOrder.discount}</span>
                </div>
              )}
                <div className="flex justify-between pt-1.5 border-t border-slate-200 dark:border-zinc-700 text-sm font-black text-zinc-950 dark:text-zinc-50">
                <span>{tAdmin('totalRevenue', adminLanguage)}</span>
                <span className="font-mono">₹{amount}</span>
              </div>
            </div>
          </div>

          {/* Payment Method & Status */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-zinc-700/60 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-orange-500" /> {tAdmin('paymentInfoLabel', adminLanguage)}
              </span>
              <span className="text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-100">
                {tAdmin('paymentStatusLabel', adminLanguage)}: {String(liveOrder.paymentStatus || 'pending').replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
              Method: {liveOrder.paymentMethod || 'UPI'}
            </p>
            {(liveOrder.upiDetails?.customerUtr || liveOrder.paymentDetails?.customerUtr) && (
              <p className="text-[11px] font-mono text-blue-700 dark:text-blue-300">
                Customer UTR: {liveOrder.upiDetails?.customerUtr || liveOrder.paymentDetails?.customerUtr}
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {canAcceptOrReject && (
              <>
                <button
                  type="button"
                  data-testid="order-details-accept-btn"
                  onClick={() => {
                    changeOrderStatus(liveOrder.id, 'preparing');
                    addAuditLog?.('Admin Order Action', `Accepted Order #${liveOrder.id}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {tAdmin('acceptOrderBtn', adminLanguage)}
                </button>
                <button
                  type="button"
                  data-testid="order-details-reject-btn"
                  onClick={() => {
                    requestAdminSaveConfirmation({
                      title: `${tAdmin('rejectOrderBtn', adminLanguage)} #${liveOrder.id.slice(-6).toUpperCase()}`,
                      itemType: tAdmin('rejectOrderBtn', adminLanguage),
                      actionVariant: 'delete',
                      confirmLabel: tAdmin('rejectOrderBtn', adminLanguage),
                      description: `Are you sure you want to reject Order #${liveOrder.id}?`,
                      onConfirm: () => {
                        changeOrderStatus(liveOrder.id, 'cancelled');
                        addAuditLog?.('Admin Order Action', `Rejected Order #${liveOrder.id}`);
                      }
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600/10 hover:bg-rose-600 hover:text-white text-rose-600 font-bold text-xs cursor-pointer transition"
                >
                  <XCircle className="w-3.5 h-3.5" /> {tAdmin('rejectOrderBtn', adminLanguage)}
                </button>
              </>
            )}

            {canDispatch && (
              <button
                type="button"
                onClick={() => changeOrderStatus(liveOrder.id, 'picked')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer transition"
              >
                <Truck className="w-3.5 h-3.5" /> {tAdmin('dispatchRiderBtn', adminLanguage)}
              </button>
            )}

            {canDeliver && (
              <button
                type="button"
                onClick={() => changeOrderStatus(liveOrder.id, 'delivered')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {tAdmin('markDeliveredBtn', adminLanguage)}
              </button>
            )}

            {isPaymentPendingLike && (
              <button
                type="button"
                onClick={() => {
                  requestAdminSaveConfirmation({
                    title: `${tAdmin('verifyPaymentBtn', adminLanguage)}: ₹${amount}`,
                    itemType: tAdmin('paymentInfoLabel', adminLanguage),
                    description: `Confirm payment of ₹${amount} for Order #${liveOrder.id}?`,
                    onConfirm: () => {
                      updateOrderPaymentStatus(liveOrder.id, 'confirmed', 'Admin verified payment in Order Details');
                    }
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> {tAdmin('verifyPaymentBtn', adminLanguage)}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 font-bold text-xs cursor-pointer"
          >
            {tAdmin('closeBtn', adminLanguage)}
          </button>
        </div>
      </div>
    </div>
  );
}
