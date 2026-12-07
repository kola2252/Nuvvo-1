/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Smart Operating Hours & Restaurant Availability Engine (Asia/Kolkata IST)
 * Shared across Frontend UI and Server-Side Order Validation.
 */

import type { Restaurant, StoreOperationsConfig } from '../types';

export const DEFAULT_NUVVO_TIMEZONE = 'Asia/Kolkata';
export const DEFAULT_NUVVO_OPENING_TIME = '07:00';
export const DEFAULT_NUVVO_CLOSING_TIME = '23:00';
export const ALL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const OPENING_SOON_WINDOW_MINS = 60;
export const CLOSING_SOON_WINDOW_MINS = 45;

export interface DayHoursEntry {
  isOpen?: boolean;
  openingTime?: string;
  closingTime?: string;
}

export interface KolkataTimeInfo {
  dateIso: string; // YYYY-MM-DD in Asia/Kolkata
  weekday: string; // e.g. 'Monday'
  weekdayIdx: number; // 0 (Sun) .. 6 (Sat)
  minutesOfDay: number; // 0 .. 1439
}

export interface AvailabilityResult {
  status: 'open' | 'opening_soon' | 'closed' | 'temp_closed' | 'emergency_closed';
  isOpen: boolean;
  isClosingSoon: boolean;
  closingSoonMinutes: number | null;
  openingSoonMinutes: number | null;
  label: string;
  color: string;
  message: string;
  nextOpeningText: string | null;
  effectiveOpeningTime: string;
  effectiveClosingTime: string;
}

export function getKolkataTimeInfo(now: Date = new Date()): KolkataTimeInfo {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: DEFAULT_NUVVO_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }

    const year = map.year || '2026';
    const month = map.month || '01';
    const day = map.day || '01';
    const rawHour = Number(map.hour ?? '0');
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(map.minute ?? '0');
    const weekday = map.weekday || ALL_WEEKDAYS[now.getDay()];
    const weekdayIdx = Math.max(
      0,
      ALL_WEEKDAYS.findIndex((w) => w.toLowerCase() === weekday.toLowerCase())
    );

    return {
      dateIso: `${year}-${month}-${day}`,
      weekday,
      weekdayIdx,
      minutesOfDay: hour * 60 + minute,
    };
  } catch {
    // UTC+5:30 deterministic fallback
    const istMs = now.getTime() + 330 * 60 * 1000;
    const ist = new Date(istMs);
    const yyyy = ist.getUTCFullYear();
    const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const weekdayIdx = ist.getUTCDay();
    return {
      dateIso: `${yyyy}-${mm}-${dd}`,
      weekday: ALL_WEEKDAYS[weekdayIdx],
      weekdayIdx,
      minutesOfDay: ist.getUTCHours() * 60 + ist.getUTCMinutes(),
    };
  }
}

export function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let h = Number(match12[1]);
    const m = Number(match12[2]);
    const mer = match12[3].toUpperCase();
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    if (mer === 'PM' && h !== 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match24) return null;
  const h = Number(match24[1]);
  const m = Number(match24[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function normalizeTime24(timeStr?: string | null, fallback = DEFAULT_NUVVO_OPENING_TIME): string {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return fallback;
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatTime12hIST(timeStr?: string | null): string {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return String(timeStr || '');
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

function addDaysToIso(dateIso: string, offsetDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function parseLabelTimes(label?: string): { open?: string; close?: string } {
  if (!label || typeof label !== 'string') return {};
  const parts = label.split(/\s*[-–—to]+\s*/i);
  if (parts.length < 2) return {};
  const oMins = parseTimeToMinutes(parts[0]);
  const cMins = parseTimeToMinutes(parts[1]);
  return {
    ...(oMins !== null ? { open: normalizeTime24(parts[0]) } : {}),
    ...(cMins !== null ? { close: normalizeTime24(parts[1]) } : {}),
  };
}

interface ScheduleInput {
  openingTime?: string;
  closingTime?: string;
  weeklySchedule?: string[];
  holidaySchedule?: string[];
  dayWiseHours?: Record<string, DayHoursEntry>;
}

function resolveDayWindow(
  input: ScheduleInput,
  weekday: string,
  defaultOpen: string,
  defaultClose: string
): { isDayOpen: boolean; openTime: string; closeTime: string; openMins: number; closeMins: number } {
  const dayCfg = input.dayWiseHours?.[weekday];
  const weekly = Array.isArray(input.weeklySchedule) && input.weeklySchedule.length > 0
    ? input.weeklySchedule
    : [...ALL_WEEKDAYS];

  const isDayInWeekly = weekly.some((d) => d.toLowerCase() === weekday.toLowerCase());
  const isDayOpen = dayCfg?.isOpen !== undefined ? Boolean(dayCfg.isOpen) && isDayInWeekly : isDayInWeekly;

  const openTime = normalizeTime24(dayCfg?.openingTime || input.openingTime, defaultOpen);
  const closeTime = normalizeTime24(dayCfg?.closingTime || input.closingTime, defaultClose);
  const openMins = parseTimeToMinutes(openTime) ?? parseTimeToMinutes(defaultOpen)!;
  const closeMins = parseTimeToMinutes(closeTime) ?? parseTimeToMinutes(defaultClose)!;

  return { isDayOpen, openTime, closeTime, openMins, closeMins };
}

function isWithinTimeWindow(currentMins: number, openMins: number, closeMins: number): boolean {
  if (openMins === closeMins) return true; // 24h
  if (closeMins > openMins) {
    return currentMins >= openMins && currentMins < closeMins;
  }
  // Overnight window (e.g. 18:00 -> 02:00)
  return currentMins >= openMins || currentMins < closeMins;
}

function minutesUntilClose(currentMins: number, openMins: number, closeMins: number): number | null {
  if (!isWithinTimeWindow(currentMins, openMins, closeMins) || openMins === closeMins) return null;
  if (closeMins > openMins) return closeMins - currentMins;
  return currentMins >= openMins ? 1440 - currentMins + closeMins : closeMins - currentMins;
}

function computeNextOpening(
  input: ScheduleInput,
  istNow: KolkataTimeInfo,
  defaultOpen: string,
  defaultClose: string
): { text: string; minutesAway: number | null; dayOffset: number; openingTime: string } | null {
  const holidays = new Set((input.holidaySchedule || []).map((h) => String(h).trim()));

  for (let offset = 0; offset <= 7; offset++) {
    const targetIso = addDaysToIso(istNow.dateIso, offset);
    if (holidays.has(targetIso)) continue;
    const targetWeekdayIdx = (istNow.weekdayIdx + offset) % 7;
    const targetWeekday = ALL_WEEKDAYS[targetWeekdayIdx];
    const win = resolveDayWindow(input, targetWeekday, defaultOpen, defaultClose);
    if (!win.isDayOpen) continue;

    if (offset === 0) {
      if (win.openMins > istNow.minutesOfDay) {
        const diff = win.openMins - istNow.minutesOfDay;
        return {
          text: `Opens today at ${formatTime12hIST(win.openTime)}`,
          minutesAway: diff,
          dayOffset: 0,
          openingTime: win.openTime,
        };
      }
      continue;
    }

    const diff = offset * 1440 - istNow.minutesOfDay + win.openMins;
    const dayLabel =
      offset === 1 ? 'tomorrow' : targetWeekday.slice(0, 3);
    return {
      text: `Opens ${dayLabel} at ${formatTime12hIST(win.openTime)}`,
      minutesAway: diff,
      dayOffset: offset,
      openingTime: win.openTime,
    };
  }

  return null;
}

export function getNuvvoOperationalStatus(
  storeOps?: Partial<StoreOperationsConfig> | null,
  now: Date = new Date()
): AvailabilityResult {
  const ist = getKolkataTimeInfo(now);
  const labelTimes = parseLabelTimes(storeOps?.openingHoursLabel);
  const defaultOpen = normalizeTime24(
    storeOps?.openingTime || labelTimes.open,
    DEFAULT_NUVVO_OPENING_TIME
  );
  const defaultClose = normalizeTime24(
    storeOps?.closingTime || labelTimes.close,
    DEFAULT_NUVVO_CLOSING_TIME
  );

  const scheduleInput: ScheduleInput = {
    openingTime: defaultOpen,
    closingTime: defaultClose,
    weeklySchedule: storeOps?.weeklySchedule,
    holidaySchedule: storeOps?.holidaySchedule,
    dayWiseHours: storeOps?.dayWiseHours,
  };
  const win = resolveDayWindow(scheduleInput, ist.weekday, defaultOpen, defaultClose);

  // Admin manual global pause always takes precedence
  const isPaused =
    storeOps?.acceptNewOrders === false ||
    (Boolean(storeOps?.isCustomConfigActive) && Boolean(storeOps?.pauseNewOrders));
  if (isPaused) {
    return {
      status: 'temp_closed',
      isOpen: false,
      isClosingSoon: false,
      closingSoonMinutes: null,
      openingSoonMinutes: null,
      label: 'Paused',
      color: 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
      message: storeOps?.pauseReason || 'Ordering is temporarily paused by Nuvvo Operations.',
      nextOpeningText: null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  const holidays = new Set((storeOps?.holidaySchedule || []).map((h) => String(h).trim()));
  const isHolidayToday = holidays.has(ist.dateIso);

  if (!isHolidayToday && win.isDayOpen && isWithinTimeWindow(ist.minutesOfDay, win.openMins, win.closeMins)) {
    const minsLeft = minutesUntilClose(ist.minutesOfDay, win.openMins, win.closeMins);
    const isClosingSoon = minsLeft !== null && minsLeft > 0 && minsLeft <= CLOSING_SOON_WINDOW_MINS;
    return {
      status: 'open',
      isOpen: true,
      isClosingSoon,
      closingSoonMinutes: isClosingSoon ? minsLeft : null,
      openingSoonMinutes: null,
      label: isClosingSoon ? `Closing Soon (${minsLeft}m)` : 'Open Now',
      color: isClosingSoon
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800',
      message: isClosingSoon
        ? `Nuvvo closes in ${minsLeft} mins (${formatTime12hIST(win.closeTime)} IST).`
        : `Open until ${formatTime12hIST(win.closeTime)} IST`,
      nextOpeningText: null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  const next = computeNextOpening(scheduleInput, ist, defaultOpen, defaultClose);
  const openingSoonMins =
    next && next.minutesAway !== null && next.minutesAway > 0 && next.minutesAway <= OPENING_SOON_WINDOW_MINS
      ? next.minutesAway
      : null;

  return {
    status: openingSoonMins !== null ? 'opening_soon' : 'closed',
    isOpen: false,
    isClosingSoon: false,
    closingSoonMinutes: null,
    openingSoonMinutes: openingSoonMins,
    label: openingSoonMins !== null ? `Opening Soon (${openingSoonMins}m)` : 'Closed',
    color:
      openingSoonMins !== null
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
    message: isHolidayToday
      ? `Nuvvo is closed today (Holiday). ${next?.text || ''}`.trim()
      : !win.isDayOpen
      ? `Nuvvo is closed on ${ist.weekday}. ${next?.text || ''}`.trim()
      : `Nuvvo operating hours: ${formatTime12hIST(win.openTime)} – ${formatTime12hIST(win.closeTime)} IST. ${next?.text || ''}`.trim(),
    nextOpeningText: next?.text || null,
    effectiveOpeningTime: win.openTime,
    effectiveClosingTime: win.closeTime,
  };
}

export function getRestaurantAvailabilityStatus(
  restaurant: Partial<Restaurant> | null | undefined,
  storeOps?: Partial<StoreOperationsConfig> | null,
  now: Date = new Date()
): AvailabilityResult {
  const ist = getKolkataTimeInfo(now);
  const labelTimes = parseLabelTimes(storeOps?.openingHoursLabel);
  const nuvvoOpen = normalizeTime24(storeOps?.openingTime || labelTimes.open, DEFAULT_NUVVO_OPENING_TIME);
  const nuvvoClose = normalizeTime24(storeOps?.closingTime || labelTimes.close, DEFAULT_NUVVO_CLOSING_TIME);

  const restOpenDefault = normalizeTime24(restaurant?.openingTime, nuvvoOpen);
  const restCloseDefault = normalizeTime24(restaurant?.closingTime, nuvvoClose);

  const scheduleInput: ScheduleInput = {
    openingTime: restOpenDefault,
    closingTime: restCloseDefault,
    weeklySchedule: restaurant?.weeklySchedule,
    holidaySchedule: restaurant?.holidaySchedule,
    dayWiseHours: restaurant?.dayWiseHours,
  };

  const win = resolveDayWindow(scheduleInput, ist.weekday, restOpenDefault, restCloseDefault);
  const force = restaurant?.forceStatus || 'auto';

  if (restaurant?.isActive === false) {
    const next = computeNextOpening(scheduleInput, ist, restOpenDefault, restCloseDefault);
    return {
      status: 'closed',
      isOpen: false,
      isClosingSoon: false,
      closingSoonMinutes: null,
      openingSoonMinutes: null,
      label: 'Closed',
      color: 'bg-red-50 text-red-600 dark:bg-red-950/25 dark:text-red-400 border border-red-200/60 dark:border-red-800/40',
      message: 'Currently unavailable for orders.',
      nextOpeningText: next?.text || null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  if (force === 'force_open') {
    return {
      status: 'open',
      isOpen: true,
      isClosingSoon: false,
      closingSoonMinutes: null,
      openingSoonMinutes: null,
      label: 'Open Now',
      color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40',
      message: 'Open Now • Accepting orders.',
      nextOpeningText: null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  if (force === 'force_close' || (force as any) === 'force_closed' || (force === 'auto' && restaurant?.isOpen === false)) {
    const next = computeNextOpening(scheduleInput, ist, restOpenDefault, restCloseDefault);
    return {
      status: 'closed',
      isOpen: false,
      isClosingSoon: false,
      closingSoonMinutes: null,
      openingSoonMinutes: null,
      label: 'Closed',
      color: 'bg-red-50 text-red-600 dark:bg-red-950/25 dark:text-red-400 border border-red-200/60 dark:border-red-800/40',
      message:
        restaurant?.temporaryClosureReason ||
        `Currently closed by kitchen management.${next ? ` ${next.text}.` : ''}`,
      nextOpeningText: next?.text || null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  if (force === 'temp_closed') {
    const next = computeNextOpening(scheduleInput, ist, restOpenDefault, restCloseDefault);
    return {
      status: 'temp_closed',
      isOpen: false,
      isClosingSoon: false,
      closingSoonMinutes: null,
      openingSoonMinutes: null,
      label: 'Temporarily Closed',
      color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40',
      message:
        restaurant?.temporaryClosureReason ||
        `Kitchen temporarily offline.${next ? ` ${next.text}.` : ''}`,
      nextOpeningText: next?.text || null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  if (force === 'emergency_closed') {
    const next = computeNextOpening(scheduleInput, ist, restOpenDefault, restCloseDefault);
    return {
      status: 'emergency_closed',
      isOpen: false,
      isClosingSoon: false,
      closingSoonMinutes: null,
      openingSoonMinutes: null,
      label: 'Temporarily Closed',
      color: 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300 border border-red-200/60 dark:border-red-800/40',
      message:
        restaurant?.temporaryClosureReason ||
        `Closed due to live operational alert.${next ? ` ${next.text}.` : ''}`,
      nextOpeningText: next?.text || null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  const holidays = new Set((restaurant?.holidaySchedule || []).map((h) => String(h).trim()));
  const isHolidayToday = holidays.has(ist.dateIso);

  if (!isHolidayToday && win.isDayOpen && isWithinTimeWindow(ist.minutesOfDay, win.openMins, win.closeMins)) {
    const minsLeft = minutesUntilClose(ist.minutesOfDay, win.openMins, win.closeMins);
    const isClosingSoon = minsLeft !== null && minsLeft > 0 && minsLeft <= CLOSING_SOON_WINDOW_MINS;
    return {
      status: 'open',
      isOpen: true,
      isClosingSoon,
      closingSoonMinutes: isClosingSoon ? minsLeft : null,
      openingSoonMinutes: null,
      label: isClosingSoon ? `Closing Soon (${minsLeft}m)` : 'Open Now',
      color: isClosingSoon
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40'
        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40',
      message: isClosingSoon
        ? `Closing soon at ${formatTime12hIST(win.closeTime)}`
        : `Closes at ${formatTime12hIST(win.closeTime)}`,
      nextOpeningText: null,
      effectiveOpeningTime: win.openTime,
      effectiveClosingTime: win.closeTime,
    };
  }

  const next = computeNextOpening(scheduleInput, ist, restOpenDefault, restCloseDefault);
  const openingSoonMins =
    next && next.minutesAway !== null && next.minutesAway > 0 && next.minutesAway <= OPENING_SOON_WINDOW_MINS
      ? next.minutesAway
      : null;

  return {
    status: openingSoonMins !== null ? 'opening_soon' : 'closed',
    isOpen: false,
    isClosingSoon: false,
    closingSoonMinutes: null,
    openingSoonMinutes: openingSoonMins,
    label: openingSoonMins !== null ? `Opening Soon (${openingSoonMins}m)` : 'Closed',
    color:
      openingSoonMins !== null
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40'
        : 'bg-red-50 text-red-600 dark:bg-red-950/25 dark:text-red-400 border border-red-200/60 dark:border-red-800/40',
    message: isHolidayToday
      ? `Closed today (Holiday). ${next?.text || ''}`.trim()
      : !win.isDayOpen
      ? `Weekly holiday (${ist.weekday}). ${next?.text || ''}`.trim()
      : `Closed currently. ${next?.text || `Opens at ${formatTime12hIST(win.openTime)}`}`.trim(),
    nextOpeningText: next?.text || `Opens at ${formatTime12hIST(win.openTime)}`,
    effectiveOpeningTime: win.openTime,
    effectiveClosingTime: win.closeTime,
  };
}

export function evaluateOrderAvailability(
  storeOps: Partial<StoreOperationsConfig> | null | undefined,
  restaurant: Partial<Restaurant> | null | undefined,
  now: Date = new Date()
): {
  canOrder: boolean;
  code?: 'STORE_PAUSED' | 'STORE_CLOSED' | 'RESTAURANT_CLOSED';
  reason: string;
  nextOpeningText: string | null;
  nuvvoStatus: AvailabilityResult;
  restaurantStatus: AvailabilityResult;
} {
  const nuvvoStatus = getNuvvoOperationalStatus(storeOps, now);
  const restaurantStatus = getRestaurantAvailabilityStatus(restaurant, storeOps, now);

  const isPaused =
    storeOps?.acceptNewOrders === false ||
    (Boolean(storeOps?.isCustomConfigActive) && Boolean(storeOps?.pauseNewOrders));

  if (isPaused) {
    return {
      canOrder: false,
      code: 'STORE_PAUSED',
      reason: nuvvoStatus.message,
      nextOpeningText: null,
      nuvvoStatus,
      restaurantStatus,
    };
  }

  if (!nuvvoStatus.isOpen) {
    return {
      canOrder: false,
      code: 'STORE_CLOSED',
      reason: nuvvoStatus.message,
      nextOpeningText: nuvvoStatus.nextOpeningText,
      nuvvoStatus,
      restaurantStatus,
    };
  }

  if (restaurant && !restaurantStatus.isOpen) {
    const rName = restaurant.name || 'Selected restaurant';
    return {
      canOrder: false,
      code: 'RESTAURANT_CLOSED',
      reason: `"${rName}" is currently closed for orders. ${restaurantStatus.nextOpeningText || restaurantStatus.message}`,
      nextOpeningText: restaurantStatus.nextOpeningText,
      nuvvoStatus,
      restaurantStatus,
    };
  }

  return {
    canOrder: true,
    reason: 'Open Now',
    nextOpeningText: null,
    nuvvoStatus,
    restaurantStatus,
  };
}
