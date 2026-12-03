/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nuvvo Admin Real-Time Order Alert Sound & Preference Helpers.
 * Handles browser/WebView autoplay restrictions safely and persists Admin sound setting.
 */

const ADMIN_ORDER_SOUND_KEY = 'nuvvo_admin_order_sound_enabled';
const ADMIN_ALERTED_ORDERS_KEY = 'nuvvo_admin_alerted_order_ids';

let sharedAudioCtx: AudioContext | null = null;

export function getAdminOrderSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ADMIN_ORDER_SOUND_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setAdminOrderSoundEnabledStorage(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_ORDER_SOUND_KEY, enabled ? 'true' : 'false');
  } catch {}
}

export function loadPersistedAlertedOrderIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(ADMIN_ALERTED_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function persistAlertedOrderIds(ids: Iterable<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(ids).slice(-250);
    window.sessionStorage.setItem(ADMIN_ALERTED_ORDERS_KEY, JSON.stringify(list));
  } catch {}
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export interface AlertAudioResult {
  played: boolean;
  blocked: boolean;
  reason?: string;
}

/**
 * Plays a distinct 3-tone "New Food Order" Admin chime via Web Audio API.
 * Detects autoplay restrictions cleanly and reports { played: false, blocked: true }
 * so the UI can display an explicit "Enable Sound" button.
 */
export async function playAdminOrderAlertSound(): Promise<AlertAudioResult> {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      return { played: false, blocked: true, reason: 'Web Audio API unavailable in this browser' };
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return {
          played: false,
          blocked: true,
          reason: 'Browser autoplay policy blocked sound until you click Enable Sound'
        };
      }
    }

    if (ctx.state !== 'running') {
      return {
        played: false,
        blocked: true,
        reason: 'Audio playback requires user interaction — tap Enable Sound'
      };
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, start: 0, duration: 0.14 },     // D5
      { freq: 783.99, start: 0.12, duration: 0.16 },  // G5
      { freq: 987.77, start: 0.25, duration: 0.26 }   // B5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      gain.gain.setValueAtTime(0.16, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.duration);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration);
    }

    return { played: true, blocked: false };
  } catch (err: any) {
    return {
      played: false,
      blocked: true,
      reason: err?.message || 'Sound playback blocked by browser'
    };
  }
}

/**
 * Called from an explicit user click ("Enable Sound" / "Test Sound") to unlock Web Audio.
 */
export async function unlockAdminOrderAudio(): Promise<AlertAudioResult> {
  return playAdminOrderAlertSound();
}
