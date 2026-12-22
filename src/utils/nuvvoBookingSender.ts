/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nuvvo Booking Sender — Official WhatsApp Click-to-Chat Utility
 *
 * Pure, read-only order formatting & official wa.me link builder:
 * - Addressed strictly to authorized Admin WhatsApp number: +919063692135
 * - Uses official WhatsApp click-to-chat (https://wa.me/919063692135?text=...)
 * - Requires NO WhatsApp Cloud API, Meta Business API, or paid services
 * - Never creates duplicate orders or modifies order status
 * - Never includes passwords, auth tokens, or unnecessary sensitive fields
 */

import { Order, Restaurant } from '../types';
import { formatOrderTimestampIST, getAccuratePaymentStatusText } from './whatsappClickToChat';

export const NUVVO_ADMIN_BOOKING_WHATSAPP_DISPLAY = '+919063692135';
export const NUVVO_ADMIN_BOOKING_WHATSAPP_DIGITS = '919063692135';

export interface BookingSenderCustomerFallback {
  name?: string;
  phone?: string;
}

function getSafeAddressText(order: Order): string {
  const addr: any = order.address;
  if (!addr) return 'Address not specified';
  if (typeof addr === 'string') return addr.trim() || 'Address not specified';

  if (typeof addr === 'object') {
    const rawLandmark = typeof addr.landmark === 'string' ? addr.landmark.trim() : '';
    const landmarkPart = rawLandmark
      ? (/^near\b/i.test(rawLandmark) ? rawLandmark : `Near ${rawLandmark}`)
      : '';
    const parts = [
      addr.flatNo || addr.houseNumber,
      addr.streetName,
      addr.area || addr.locality,
      landmarkPart,
      addr.city,
      addr.pincode
    ]
      .map(v => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : ''))
      .filter(Boolean);

    if (parts.length > 0) return parts.join(', ');
    if (typeof addr.formatted === 'string' && addr.formatted.trim()) {
      return addr.formatted.trim();
    }
  }

  return 'Address not specified';
}

function resolveRestaurantName(order: Order, restaurants?: Restaurant[]): string {
  const directName = String(order.restaurantName || '').trim();
  if (directName && directName.toLowerCase() !== 'nuvvo kitchen partner') {
    return directName;
  }

  const firstItem: any = Array.isArray(order.items) && order.items.length > 0 ? order.items[0] : null;
  const itemRestId = order.restaurantId || firstItem?.foodItem?.restaurantId || firstItem?.restaurantId;

  if (itemRestId && Array.isArray(restaurants)) {
    const matched = restaurants.find(r => String(r.id) === String(itemRestId));
    if (matched?.name) return matched.name.trim();
  }

  const itemRestName = String(firstItem?.foodItem?.restaurantName || firstItem?.restaurantName || '').trim();
  if (itemRestName) return itemRestName;

  if (directName) return directName;
  return 'Nuvvo Kitchen Partner';
}

function resolveItemUnitPrice(item: any): number {
  const food = item?.foodItem || item || {};
  const discountPrice = Number(food.discountPrice);
  const regularPrice = Number(food.price ?? item?.price ?? 0);
  const basePrice =
    Number.isFinite(discountPrice) && discountPrice > 0 && discountPrice < regularPrice
      ? discountPrice
      : (Number.isFinite(regularPrice) && regularPrice >= 0 ? regularPrice : 0);

  let customizationExtra = 0;
  if (item?.selectedCustomizations && typeof item.selectedCustomizations === 'object' && !Array.isArray(item.selectedCustomizations)) {
    for (const choice of Object.values(item.selectedCustomizations) as any[]) {
      const extra = Number(choice?.price || 0);
      if (Number.isFinite(extra) && extra > 0) {
        customizationExtra += extra;
      }
    }
  }

  return Math.round((basePrice + customizationExtra) * 100) / 100;
}

function formatPaymentMethodLabel(paymentMethod?: string): string {
  const raw = String(paymentMethod || 'UPI').trim();
  const upper = raw.toUpperCase();
  if (upper === 'COD') return 'Cash on Delivery (COD)';
  if (upper === 'PAY ON DELIVERY' || upper === 'PAY AFTER DELIVERY') return raw;
  return raw;
}

/**
 * Formats the complete booking message from the saved order.
 * Strictly includes only customer-approved order details and excludes secrets/tokens.
 */
export function formatNuvvoBookingMessage(
  order: Order,
  restaurants?: Restaurant[],
  customerFallback?: BookingSenderCustomerFallback
): string {
  const orderId = String(order.id || 'N/A').trim();
  const orderDateTime = formatOrderTimestampIST(order.date);

  const addrObj: any = typeof order.address === 'object' && order.address !== null ? order.address : {};
  const customerName = String(
    order.customerName || addrObj.customerName || customerFallback?.name || 'Valued Customer'
  ).trim();
  const customerMobile = String(
    order.customerPhone || addrObj.mobileNumber || customerFallback?.phone || 'Not Provided'
  ).trim();

  const restaurantName = resolveRestaurantName(order, restaurants);
  const items = Array.isArray(order.items) ? order.items : [];

  const itemLines =
    items.length > 0
      ? items.map((item: any, idx: number) => {
          const name = String(item?.foodItem?.name || item?.name || `Item ${idx + 1}`).trim();
          const qty = Math.max(1, Math.floor(Number(item?.quantity || 1)));
          const unitPrice = resolveItemUnitPrice(item);
          const lineTotal = Math.round(unitPrice * qty * 100) / 100;
          return `• ${name} × ${qty} @ ₹${unitPrice} each = ₹${lineTotal}`;
        })
      : ['• Order items details unavailable'];

  const deliveryCharges = Number(order.deliveryFee ?? 0);
  const packagingFee = Number(order.packagingFee ?? 0);
  const tax = Number(order.tax ?? 0);
  const tip = Number(order.tip ?? 0);
  const discount = Number(order.discount ?? 0);
  const totalAmount = Number(
    order.finalAmount !== undefined
      ? order.finalAmount
      : (order as any).totalAmount !== undefined
      ? (order as any).totalAmount
      : order.subtotal || 0
  );

  const paymentMethod = formatPaymentMethodLabel(order.paymentMethod);
  const { statusText: paymentStatusText } = getAccuratePaymentStatusText(order);
  const deliveryAddress = getSafeAddressText(order);
  const dropNote = String(order.deliveryInstructions || order.instructions || '').trim();

  const lines: string[] = [
    '*Nuvvo Food & Fast Delivery*',
    `Order ID: ${orderId}`,
    `Order Date & Time: ${orderDateTime} (IST)`,
    `Customer Name: ${customerName}`,
    `Customer Mobile: ${customerMobile}`,
    `Restaurant: ${restaurantName}`,
    '',
    'Food Items:',
    ...itemLines,
    '',
    `Delivery Charges: ${deliveryCharges > 0 ? `₹${deliveryCharges}` : '₹0 (Free)'}`
  ];

  if (packagingFee > 0) lines.push(`Packaging Fee: ₹${packagingFee}`);
  if (tax > 0) lines.push(`Taxes & Charges: ₹${tax}`);
  if (tip > 0) lines.push(`Delivery Tip: ₹${tip}`);
  if (discount > 0) lines.push(`Discount Applied: -₹${discount}`);

  lines.push(
    `Total Amount: ₹${totalAmount}`,
    `Payment Method: ${paymentMethod}`,
    `Payment / COD Status: ${paymentStatusText}`,
    `Delivery Address: ${deliveryAddress}`
  );

  if (dropNote) {
    lines.push(`Delivery Note: ${dropNote}`);
  }

  lines.push('', 'Sent via Nuvvo Booking Sender');

  return lines.join('\n');
}

export interface NuvvoBookingSenderLinks {
  recipientDisplay: string;
  recipientDigits: string;
  message: string;
  waMeUrl: string;
  browserFallbackUrl: string;
}

export function buildNuvvoBookingSenderLinks(
  order: Order,
  restaurants?: Restaurant[],
  customerFallback?: BookingSenderCustomerFallback
): NuvvoBookingSenderLinks {
  const message = formatNuvvoBookingMessage(order, restaurants, customerFallback);
  const encodedMessage = encodeURIComponent(message);

  return {
    recipientDisplay: NUVVO_ADMIN_BOOKING_WHATSAPP_DISPLAY,
    recipientDigits: NUVVO_ADMIN_BOOKING_WHATSAPP_DIGITS,
    message,
    waMeUrl: `https://wa.me/${NUVVO_ADMIN_BOOKING_WHATSAPP_DIGITS}?text=${encodedMessage}`,
    browserFallbackUrl: `https://api.whatsapp.com/send?phone=${NUVVO_ADMIN_BOOKING_WHATSAPP_DIGITS}&text=${encodedMessage}`
  };
}

/**
 * Detects whether the app is running inside a native Capacitor Android APK or Android WebView
 * (outside a nested desktop preview iframe), where top-frame URL navigation routes through
 * Capacitor BridgeWebViewClient.shouldOverrideUrlLoading -> Android Intent -> WhatsApp.
 */
export function isAndroidNativeOrWebViewEnvironment(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  try {
    const cap = (window as any).Capacitor;
    if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
      return true;
    }
    const ua = String(navigator.userAgent || '');
    const isAndroidWebView = /Android/i.test(ua) && /; wv\)/i.test(ua);
    const isTopLevelWindow = window.self === window.top;
    return isAndroidWebView && isTopLevelWindow;
  } catch {
    return false;
  }
}

export type WhatsAppOpenAttemptStatus = 'opened' | 'blocked' | 'webview_attempted' | 'error';

/**
 * Attempts to open a WhatsApp Click-to-Chat URL safely across desktop browsers,
 * mobile browsers, and Capacitor/Android WebView without using silent anchor clicks
 * that hide popup blocking. Never claims the message was sent or delivered.
 */
export function openWhatsAppUrlSafely(url: string): WhatsAppOpenAttemptStatus {
  if (typeof window === 'undefined' || !url || !/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(url)) {
    return 'error';
  }
  try {
    if (isAndroidNativeOrWebViewEnvironment()) {
      window.location.href = url;
      return 'webview_attempted';
    }
    // Omit 'noopener' in window features so browsers return the Window handle for accurate
    // popup-blocker detection; immediately sever opener right after opening.
    const openedWin = window.open(url, '_blank');
    if (!openedWin || openedWin.closed || typeof openedWin.closed === 'undefined') {
      return 'blocked';
    }
    try {
      openedWin.opener = null;
    } catch {}
    return 'opened';
  } catch {
    return 'error';
  }
}

/**
 * Copies booking text safely on desktop browsers, mobile Chrome, and Android WebView.
 */
export async function copyBookingDetailsText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted Android WebView / non-HTTPS context
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}
