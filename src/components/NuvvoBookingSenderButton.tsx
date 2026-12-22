/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nuvvo Booking Sender UI Component
 *
 * Renders the green WhatsApp "Nuvvo Booking Sender" action using official wa.me click-to-chat
 * addressed to +919063692135 with safe browser fallback, Copy Booking Details option,
 * and honest user messaging (never claiming sent/delivered merely from opening WhatsApp).
 * Clicking this button NEVER creates a duplicate order or alters order status.
 */

import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  ExternalLink,
  Copy,
  Check,
  Eye,
  EyeOff,
  Info
} from 'lucide-react';
import { Order, Restaurant } from '../types';
import {
  BookingSenderCustomerFallback,
  buildNuvvoBookingSenderLinks,
  copyBookingDetailsText,
  isAndroidNativeOrWebViewEnvironment
} from '../utils/nuvvoBookingSender';

interface NuvvoBookingSenderButtonProps {
  order: Order;
  restaurants?: Restaurant[];
  customerFallback?: BookingSenderCustomerFallback;
  variant?: 'card' | 'compact';
  className?: string;
}

export default function NuvvoBookingSenderButton({
  order,
  restaurants,
  customerFallback,
  variant = 'card',
  className = ''
}: NuvvoBookingSenderButtonProps) {
  const [hasOpenedWhatsapp, setHasOpenedWhatsapp] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const bookingLinks = useMemo(
    () => buildNuvvoBookingSenderLinks(order, restaurants, customerFallback),
    [order, restaurants, customerFallback]
  );

  const isAndroidNativeWebView = useMemo(
    () => isAndroidNativeOrWebViewEnvironment(),
    []
  );

  const handleOpenWhatsAppClick = () => {
    // Purely visual helper state: does NOT claim sent/delivered, never mutates orders
    setHasOpenedWhatsapp(true);
  };

  const handleCopyDetails = async () => {
    const ok = await copyBookingDetailsText(bookingLinks.message);
    setCopyStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setCopyStatus('idle'), 2800);
  };

  return (
    <div
      data-testid="nuvvo-booking-sender-container"
      className={`rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5 sm:p-4 space-y-2.5 ${className}`}
    >
      {variant === 'card' && (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Send Booking via WhatsApp</span>
            </h4>
            <p className="text-[11px] text-emerald-800/85 dark:text-emerald-300/85 mt-0.5 leading-snug">
              Open WhatsApp with your saved order summary addressed to {bookingLinks.recipientDisplay} so you can review and tap Send.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={bookingLinks.waMeUrl}
          target={isAndroidNativeWebView ? '_self' : '_blank'}
          rel="noopener noreferrer"
          onClick={handleOpenWhatsAppClick}
          data-testid="nuvvo-booking-sender-btn"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] active:scale-[0.98] text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition cursor-pointer flex-1 min-w-[200px] text-center"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>Nuvvo Booking Sender</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-85 shrink-0" />
        </a>

        <button
          type="button"
          onClick={handleCopyDetails}
          data-testid="nuvvo-booking-copy-btn"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-emerald-50 dark:hover:bg-zinc-800 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold text-xs transition cursor-pointer active:scale-95 shrink-0"
          title="Copy formatted booking details if WhatsApp is unavailable"
        >
          {copyStatus === 'copied' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Copied Details</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Booking Details</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowPreview(prev => !prev)}
          data-testid="nuvvo-booking-preview-toggle"
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl bg-white/80 dark:bg-zinc-900/80 hover:bg-white dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold text-[11px] transition cursor-pointer shrink-0"
        >
          {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{showPreview ? 'Hide Message' : 'Preview'}</span>
        </button>
      </div>

      {hasOpenedWhatsapp && (
        <div
          data-testid="nuvvo-booking-opened-notice"
          className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-800/60 text-[11px] text-zinc-700 dark:text-zinc-200 space-y-1.5"
        >
          <div className="flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {isAndroidNativeWebView ? 'Attempted to open WhatsApp' : 'WhatsApp chat was opened'} with your prefilled booking summary for{' '}
              <span className="font-mono font-bold">{bookingLinks.recipientDisplay}</span>. Your message is{' '}
              <strong>not sent yet</strong> — please review the details and manually press{' '}
              <strong>Send</strong> inside WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={bookingLinks.browserFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="nuvvo-booking-browser-fallback-link"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 underline hover:text-emerald-800"
            >
              <ExternalLink className="w-3 h-3" />
              <span>WhatsApp didn&apos;t open? Open Browser / WhatsApp Web Fallback</span>
            </a>
          </div>
        </div>
      )}

      {!hasOpenedWhatsapp && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-emerald-800/80 dark:text-emerald-300/80">
          <span>
            Recipient: <strong className="font-mono">{bookingLinks.recipientDisplay}</strong> • Review &amp; send manually in WhatsApp
          </span>
          <a
            href={bookingLinks.browserFallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="nuvvo-booking-browser-fallback-link"
            className="font-bold underline hover:text-emerald-950 dark:hover:text-emerald-200"
          >
            Browser / Web Fallback
          </a>
        </div>
      )}

      {copyStatus === 'failed' && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
          Automatic clipboard access is restricted here — tap Preview and copy the booking details manually.
        </p>
      )}

      {showPreview && (
        <pre
          data-testid="nuvvo-booking-message-preview"
          className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap break-words font-sans select-all"
        >
          {bookingLinks.message}
        </pre>
      )}
    </div>
  );
}
