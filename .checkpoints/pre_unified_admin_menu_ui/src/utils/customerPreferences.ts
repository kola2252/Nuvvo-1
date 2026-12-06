import { Restaurant } from '../types';
import { getUserScopedItem, setUserScopedItem } from './userScopedStorage';

export const VEG_MODE_EVENT = 'nuvvo:veg-mode-change';
export const HIDDEN_RESTAURANTS_EVENT = 'nuvvo:hidden-restaurants-change';
export const SCHEDULE_MODE_EVENT = 'nuvvo:schedule-mode-change';
export const APPEARANCE_MODE_EVENT = 'nuvvo:appearance-mode-change';
export const ACCESSIBLE_TEXT_EVENT = 'nuvvo:accessible-text-change';

export type AppearanceMode = 'light' | 'dark' | 'system';

const SCHEDULE_KEY = 'nuvvo_preferred_schedule_mode';
const APPEARANCE_KEY = 'nuvvo_appearance_mode';
const ACCESSIBLE_TEXT_KEY = 'nuvvo_accessible_text';

export function getVegMode(userId?: string): boolean {
  try {
    if (userId) {
      return Boolean(getUserScopedItem<boolean>(userId, 'veg_mode', false));
    }
    return localStorage.getItem('nuvvo_veg_mode_guest') === 'true';
  } catch {
    return false;
  }
}

export function setVegMode(userId: string | undefined, enabled: boolean): void {
  try {
    if (userId) {
      setUserScopedItem(userId, 'veg_mode', enabled);
    } else {
      localStorage.setItem('nuvvo_veg_mode_guest', enabled ? 'true' : 'false');
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VEG_MODE_EVENT, { detail: { enabled } }));
    }
  } catch {}
}

export function getHiddenRestaurants(userId?: string): string[] {
  try {
    const raw = userId
      ? getUserScopedItem<string[]>(userId, 'hidden_restaurants', [])
      : JSON.parse(localStorage.getItem('nuvvo_hidden_restaurants_guest') || '[]');
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string' && x.trim().length > 0) : [];
  } catch {
    return [];
  }
}

export function hideRestaurantById(userId: string | undefined, restaurantId: string): string[] {
  const current = getHiddenRestaurants(userId);
  const next = current.includes(restaurantId) ? current : [...current, restaurantId];
  saveHiddenRestaurants(userId, next);
  return next;
}

export function unhideRestaurantById(userId: string | undefined, restaurantId: string): string[] {
  const current = getHiddenRestaurants(userId);
  const next = current.filter((id) => id !== restaurantId);
  saveHiddenRestaurants(userId, next);
  return next;
}

export function clearHiddenRestaurants(userId: string | undefined): void {
  saveHiddenRestaurants(userId, []);
}

function saveHiddenRestaurants(userId: string | undefined, list: string[]): void {
  try {
    if (userId) {
      setUserScopedItem(userId, 'hidden_restaurants', list);
    } else {
      localStorage.setItem('nuvvo_hidden_restaurants_guest', JSON.stringify(list));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HIDDEN_RESTAURANTS_EVENT, { detail: { list } }));
    }
  } catch {}
}

export function getPreferredScheduleMode(): 'ASAP' | 'SCHEDULED' {
  try {
    return localStorage.getItem(SCHEDULE_KEY) === 'SCHEDULED' ? 'SCHEDULED' : 'ASAP';
  } catch {
    return 'ASAP';
  }
}

export function setPreferredScheduleMode(mode: 'ASAP' | 'SCHEDULED'): void {
  try {
    localStorage.setItem(SCHEDULE_KEY, mode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SCHEDULE_MODE_EVENT, { detail: { mode } }));
    }
  } catch {}
}

export function getAppearanceMode(fallbackDarkMode?: boolean): AppearanceMode {
  try {
    const saved = localStorage.getItem(APPEARANCE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {}
  return fallbackDarkMode ? 'dark' : 'light';
}

export function setAppearanceMode(mode: AppearanceMode): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, mode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APPEARANCE_MODE_EVENT, { detail: { mode } }));
    }
  } catch {}
}

export function getAccessibleText(): boolean {
  try {
    return localStorage.getItem(ACCESSIBLE_TEXT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAccessibleText(enabled: boolean): void {
  try {
    localStorage.setItem(ACCESSIBLE_TEXT_KEY, enabled ? 'true' : 'false');
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = enabled ? '17px' : '';
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ACCESSIBLE_TEXT_EVENT, { detail: { enabled } }));
    }
  } catch {}
}

export function formatTime12h(time24?: string): string {
  if (!time24) return '';
  try {
    const parts = time24.split(':').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return time24;
    const [h, m] = parts;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    const minStr = m < 10 ? `0${m}` : `${m}`;
    return `${hour12}:${minStr} ${ampm}`;
  } catch {
    return time24;
  }
}

export function getClosingSoonMinutes(
  restaurant: Restaurant | null | undefined,
  restStatus: { status: string } | null | undefined
): number | null {
  if (!restaurant || !restStatus || restStatus.status !== 'open') return null;
  if (restaurant.forceStatus === 'force_open') return null;
  const closingStr = (restaurant.closingTime || '23:00').trim();
  const [closeH, closeM] = closingStr.split(':').map(Number);
  if (Number.isNaN(closeH) || Number.isNaN(closeM)) return null;
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const closeMins = closeH * 60 + closeM;
  const diff = closeMins - currentMins;
  if (diff > 0 && diff <= 45) return diff;
  return null;
}
