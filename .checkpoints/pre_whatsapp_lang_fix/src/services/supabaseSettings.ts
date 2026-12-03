/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Client & Server-side synchronized service for Supabase `app_settings` table.
 */

import { supabase } from '../utils/supabase/client';
import { getStoredAuthToken } from '../config/authConfig';
import { queryClient, fetchWithCache } from '../utils/apiCache';
import { tanstackQueryClient, STALE_TIMES, QUERY_KEYS, invalidateAppSetting } from '../utils/tanstackQuery';

export interface AppSettingRecord<T = any> {
  key: string;
  value: T;
  description?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface SettingsSyncStatus {
  state: 'idle' | 'saving' | 'saved' | 'local_only' | 'error';
  lastKey?: string;
  lastSyncedAt?: string;
  supabaseSynced?: boolean;
  missingTable?: boolean;
  message?: string;
}

type SyncListener = (status: SettingsSyncStatus) => void;
const syncListeners = new Set<SyncListener>();
let currentSyncStatus: SettingsSyncStatus = { state: 'idle' };

function emitSyncStatus(next: SettingsSyncStatus) {
  currentSyncStatus = next;
  syncListeners.forEach((listener) => {
    try {
      listener(next);
    } catch {}
  });
}

export function getSettingsSyncStatus(): SettingsSyncStatus {
  return currentSyncStatus;
}

export function subscribeSettingsSyncStatus(listener: SyncListener): () => void {
  syncListeners.add(listener);
  try {
    listener(currentSyncStatus);
  } catch {}
  return () => {
    syncListeners.delete(listener);
  };
}

/**
 * Fetches an application setting by key from Supabase `app_settings` table
 * with in-flight deduplication and 5-minute stale-time caching.
 * Falls back to server API endpoint `/api/settings/:key`.
 */
export async function getAppSettingFromSupabase<T = any>(key: string, defaultValue?: T, force: boolean = false): Promise<T | null> {
  return tanstackQueryClient.fetchQuery<T | null>({
    queryKey: QUERY_KEYS.APP_SETTING(key),
    staleTime: force ? 0 : STALE_TIMES.APP_SETTINGS, // 5 minutes
    queryFn: async () => {
      try {
        // 1. Direct Supabase query
        const { data, error } = await supabase
          .from('app_settings')
          .select('key, value, description, updated_at')
          .eq('key', key)
          .maybeSingle();

        if (!error) {
          if (data && data.value !== undefined && data.value !== null) {
            return data.value as T;
          }
          // Row does not exist yet in app_settings — check server store/default cleanly
        }

        // 2. Fallback to server proxy endpoint when Supabase row is missing or errored
        const token = getStoredAuthToken();
        const res = await fetchWithCache<{ success?: boolean; value?: T | null }>(
          `/api/settings/${encodeURIComponent(key)}`,
          {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          },
          { staleTime: force ? 0 : STALE_TIMES.APP_SETTINGS, retry: 0 }
        );

        if (res && res.success && res.value !== undefined && res.value !== null) {
          return res.value as T;
        }
      } catch (err: any) {
        console.warn(`[AppSettings] Notice fetching setting "${key}":`, err?.message);
      }

      return defaultValue !== undefined ? defaultValue : null;
    }
  });
}

/**
 * Persists an application setting into Supabase `app_settings` table.
 * Uses upsert and falls back to server admin endpoint `/api/settings`.
 */
export async function saveAppSettingToSupabase<T = any>(
  key: string,
  value: T,
  description?: string,
  updatedBy?: string
): Promise<{ success: boolean; supabaseSynced: boolean; missingTable?: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
  const payload = {
    key,
    value,
    description: description || `Configuration for ${key}`,
    updated_at: nowIso,
    updated_by: updatedBy || 'admin'
  };

  emitSyncStatus({
    state: 'saving',
    lastKey: key,
    message: 'Saving settings to Supabase...'
  });

  try {
    // 1. Attempt direct Supabase upsert
    const { error } = await supabase
      .from('app_settings')
      .upsert([payload], { onConflict: 'key' });

    if (!error) {
      // Immediate TanStack Query cache update
      tanstackQueryClient.setQueryData(QUERY_KEYS.APP_SETTING(key), value);
      invalidateAppSetting(key);
      queryClient.setQueryData(['app_setting', key], value);
      // Also notify backend server to synchronize its state
      try {
        const token = getStoredAuthToken();
        await fetch('/api/settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        });
      } catch {}

      emitSyncStatus({
        state: 'saved',
        lastKey: key,
        lastSyncedAt: nowIso,
        supabaseSynced: true,
        missingTable: false,
        message: 'Auto-saved to Supabase'
      });

      return { success: true, supabaseSynced: true, missingTable: false };
    }

    console.warn(`[AppSettings] Direct Supabase upsert notice:`, error.message);
  } catch (err: any) {
    console.warn(`[AppSettings] Supabase direct write exception:`, err?.message);
  }

  // 2. Fallback via server API (uses elevated service role if client lacks direct table permission)
  try {
    const token = getStoredAuthToken();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });

    const json = await res.json().catch(() => ({}));
    if (res.ok && json.success) {
      tanstackQueryClient.setQueryData(QUERY_KEYS.APP_SETTING(key), value);
      invalidateAppSetting(key);
      queryClient.setQueryData(['app_setting', key], value);

      const supabaseSynced = Boolean(json.supabaseSynced);
      const missingTable = Boolean(json.missingTable);

      emitSyncStatus({
        state: supabaseSynced ? 'saved' : 'local_only',
        lastKey: key,
        lastSyncedAt: nowIso,
        supabaseSynced,
        missingTable,
        message: supabaseSynced
          ? 'Auto-saved to Supabase'
          : missingTable
          ? 'Saved on server — create public.app_settings in Supabase SQL Editor for cloud table sync'
          : (json.notice || 'Saved on server')
      });

      return {
        success: true,
        supabaseSynced,
        missingTable,
        error: json.supabaseError
      };
    }

    const errMsg = json.error || 'Server rejected setting update';
    emitSyncStatus({
      state: 'error',
      lastKey: key,
      supabaseSynced: false,
      message: errMsg
    });
    return { success: false, supabaseSynced: false, error: errMsg };
  } catch (serverErr: any) {
    const errMsg = serverErr?.message || 'Network exception saving setting';
    emitSyncStatus({
      state: 'error',
      lastKey: key,
      supabaseSynced: false,
      message: errMsg
    });
    return { success: false, supabaseSynced: false, error: errMsg };
  }
}
