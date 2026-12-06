import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  ShieldCheck,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  GitBranch,
  Cloud,
  Eye,
  RotateCcw,
  Lock,
  X,
  HardDrive
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getStoredAuthToken, hasActiveSuperAdminJwtSession } from '../config/authConfig';

interface SnapshotSummary {
  id: string;
  createdAt: string;
  createdBy?: string;
  checksum: string;
  encrypted: boolean;
  sizeBytes?: number;
  storageLocation?: string;
  counts?: {
    restaurants?: number;
    dishes?: number;
    categories?: number;
    banners?: number;
    coupons?: number;
  };
}

interface BackupStatusPayload {
  success: boolean;
  syncStatus?: {
    lastDataSaveAt: string | null;
    lastSavedTarget: string | null;
    lastSavedSummary: string | null;
    lastSupabaseSynced: boolean;
    lastBackupAt: string | null;
    lastBackupId: string | null;
    lastBackupChecksum: string | null;
    snapshots: SnapshotSummary[];
  };
  supabase?: {
    configured: boolean;
    reachable: boolean;
    reason?: string;
  };
  git?: {
    detected: boolean;
    branch: string | null;
    commit: string | null;
    source: string;
  };
  vercel?: {
    detected: boolean;
    environment: string | null;
    url: string | null;
    deploymentId: string | null;
    source: string;
  };
  limitations?: string[];
}

interface BackupPreviewState {
  sourceLabel: string;
  snapshotId?: string;
  backupBundle?: any;
  checksum: string;
  exportedAt: string;
  exportedBy?: string;
  counts: {
    restaurants: number;
    dishes: number;
    categories: number;
    banners: number;
    coupons: number;
  };
  safetyGuarantee: string;
}

export default function SuperAdminBackupSyncSection() {
  const {
    catalogSyncStatus,
    supabaseConnected,
    refetchFoodCatalog,
    fetchCategories
  } = useApp();

  const [statusData, setStatusData] = useState<BackupStatusPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewData, setPreviewData] = useState<BackupPreviewState | null>(null);

  const fetchBackupStatus = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token || !hasActiveSuperAdminJwtSession()) return;
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/backup/status', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({
          type: 'error',
          text: json?.error || 'Unable to load backup & sync status.'
        });
      } else {
        setStatusData(json);
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Network error reading backup status.'
      });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    fetchBackupStatus();
  }, [fetchBackupStatus]);

  const handleCreateSnapshot = async () => {
    const token = getStoredAuthToken();
    if (!token || !hasActiveSuperAdminJwtSession()) {
      setFeedback({ type: 'error', text: 'Active Super Admin session required.' });
      return;
    }
    setBusyAction('create');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/backup/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({})
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({ type: 'error', text: json?.error || 'Snapshot creation failed.' });
        return;
      }
      setFeedback({
        type: 'success',
        text: `Encrypted backup snapshot ${json.snapshot?.id || ''} saved (${json.snapshot?.storageLocation || 'server'}).`
      });
      await fetchBackupStatus();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to create snapshot.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadExport = async (format: 'encrypted' | 'sanitized_json') => {
    const token = getStoredAuthToken();
    if (!token || !hasActiveSuperAdminJwtSession()) {
      setFeedback({ type: 'error', text: 'Active Super Admin session required.' });
      return;
    }
    setBusyAction(format);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/backup/export?format=${format}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        setFeedback({ type: 'error', text: errJson?.error || 'Export failed.' });
        return;
      }
      const blob = await res.blob();
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const fileName =
        format === 'encrypted'
          ? `nuvvo-backup-encrypted-${stamp}.enc.json`
          : `nuvvo-backup-sanitized-${stamp}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({
        type: 'success',
        text: `Downloaded ${fileName} (customer PII, orders & secrets excluded).`
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Export download failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePreviewSnapshot = async (snapshotId: string) => {
    const token = getStoredAuthToken();
    if (!token || !hasActiveSuperAdminJwtSession()) return;
    setBusyAction(`preview_${snapshotId}`);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/backup/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ snapshotId })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({ type: 'error', text: json?.error || 'Unable to inspect snapshot.' });
        return;
      }
      setPreviewData({
        sourceLabel: `Snapshot ${snapshotId}`,
        snapshotId,
        checksum: json.checksum,
        exportedAt: json.exportedAt,
        exportedBy: json.exportedBy,
        counts: json.counts,
        safetyGuarantee: json.safetyGuarantee
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Snapshot preview failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const token = getStoredAuthToken();
    if (!token || !hasActiveSuperAdminJwtSession()) {
      setFeedback({ type: 'error', text: 'Active Super Admin session required.' });
      return;
    }

    setBusyAction('upload_preview');
    setFeedback(null);
    try {
      const rawText = await file.text();
      const parsedBundle = JSON.parse(rawText);
      const res = await fetch('/api/admin/backup/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ backupBundle: parsedBundle })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({ type: 'error', text: json?.error || 'Backup file validation failed.' });
        return;
      }
      setPreviewData({
        sourceLabel: file.name,
        backupBundle: parsedBundle,
        checksum: json.checksum,
        exportedAt: json.exportedAt,
        exportedBy: json.exportedBy,
        counts: json.counts,
        safetyGuarantee: json.safetyGuarantee
      });
    } catch {
      setFeedback({ type: 'error', text: 'Selected file is not a valid JSON/encrypted Nuvvo backup.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!previewData) return;
    const token = getStoredAuthToken();
    if (!token || !hasActiveSuperAdminJwtSession()) {
      setFeedback({ type: 'error', text: 'Active Super Admin session required.' });
      return;
    }

    setBusyAction('restore');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/backup/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          snapshotId: previewData.snapshotId,
          backupBundle: previewData.backupBundle,
          confirmRestore: true
        })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFeedback({ type: 'error', text: json?.error || 'Restore failed; existing data preserved.' });
        return;
      }
      setPreviewData(null);
      await Promise.all([
        refetchFoodCatalog(),
        fetchCategories(),
        fetchBackupStatus()
      ]);
      setFeedback({
        type: 'success',
        text: json.message || 'Catalog and store settings restored safely.'
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Restore failed due to network error.' });
    } finally {
      setBusyAction(null);
    }
  };

  const syncMeta = statusData?.syncStatus;
  const snapshots = Array.isArray(syncMeta?.snapshots) ? syncMeta.snapshots : [];

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return 'Not recorded yet';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  return (
    <section
      id="superadmin-backup-sync-section"
      data-testid="superadmin-backup-sync-section"
      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4 text-left mt-4"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-zinc-900 dark:text-zinc-50 uppercase tracking-tight">
              Backup &amp; Sync Status
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Verified save synchronization, runtime hosting status, encrypted snapshots &amp; safe catalog restore
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchBackupStatus}
          disabled={loadingStatus || busyAction !== null}
          data-testid="backup-refresh-status-btn"
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {feedback && (
        <div
          role="alert"
          data-testid="backup-sync-feedback"
          className={`p-3 rounded-2xl border text-xs font-semibold flex items-start justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900/50'
              : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-900/50'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-75 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 Status Cards: Auto-Save Sync | Backup Snapshots | Git & Vercel Runtime */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Card 1: Auto Save & Supabase Sync */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-orange-500" />
              Data Save &amp; Sync
            </span>
            <span
              data-testid="backup-live-sync-pill"
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                catalogSyncStatus.state === 'saving'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  : catalogSyncStatus.state === 'error'
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              {catalogSyncStatus.state === 'saving'
                ? 'Saving...'
                : catalogSyncStatus.state === 'error'
                ? 'Save Failed'
                : 'Synced'}
            </span>
          </div>
          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Last Data Save:{' '}
            <span className="font-mono font-semibold">
              {formatDateTime(catalogSyncStatus.lastSavedAt || syncMeta?.lastDataSaveAt)}
            </span>
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
            Target: {catalogSyncStatus.target || catalogSyncStatus.message || syncMeta?.lastSavedSummary || syncMeta?.lastSavedTarget || 'Ready'}
          </p>
          <p className="text-[11px] font-semibold">
            Supabase DB:{' '}
            <span className={statusData?.supabase?.reachable ?? supabaseConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
              {statusData?.supabase?.reachable ?? supabaseConnected ? 'Connected & Persistent' : statusData?.supabase?.reason || 'Connection Warning'}
            </span>
          </p>
        </div>

        {/* Card 2: Snapshot Status */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-orange-500" />
              Encrypted Snapshots
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 text-[10px] font-black text-zinc-700 dark:text-zinc-300 tabular-nums">
              {snapshots.length} saved
            </span>
          </div>
          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Last Snapshot:{' '}
            <span className="font-mono font-semibold">{formatDateTime(syncMeta?.lastBackupAt)}</span>
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
            ID: {syncMeta?.lastBackupId || 'None created yet'}
          </p>
          {syncMeta?.lastBackupChecksum && (
            <p className="text-[10px] text-zinc-400 font-mono truncate">
              SHA-256: {syncMeta.lastBackupChecksum.slice(0, 16)}...
            </p>
          )}
        </div>

        {/* Card 3: Runtime Git & Vercel Info (Honest reporting) */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-orange-500" />
              Git &amp; Vercel Runtime
            </span>
            <Cloud className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
            <strong>Git:</strong>{' '}
            {statusData?.git?.detected
              ? `${statusData.git.branch || 'branch'} @ ${String(statusData.git.commit || '').slice(0, 7)}`
              : 'Disconnected / Not present in runtime'}
          </p>
          <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
            <strong>Vercel:</strong>{' '}
            {statusData?.vercel?.detected
              ? `${statusData.vercel.environment || 'active'} (${statusData.vercel.url || 'deployed'})`
              : 'Local / Custom Node Runtime (Not Vercel)'}
          </p>
          <p className="text-[10px] text-zinc-400">
            Data saves update Supabase/server directly and never trigger automatic Git commits or deployments.
          </p>
        </div>
      </div>

      {/* Action Buttons: Create Snapshot | Export Encrypted | Export Sanitized JSON | Upload Restore */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleCreateSnapshot}
          disabled={busyAction !== null}
          data-testid="backup-create-snapshot-btn"
          className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{busyAction === 'create' ? 'Creating...' : 'Create Encrypted Snapshot'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleDownloadExport('encrypted')}
          disabled={busyAction !== null}
          data-testid="backup-export-encrypted-btn"
          className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 disabled:opacity-50 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>{busyAction === 'encrypted' ? 'Exporting...' : 'Export Encrypted (.enc.json)'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleDownloadExport('sanitized_json')}
          disabled={busyAction !== null}
          data-testid="backup-export-json-btn"
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{busyAction === 'sanitized_json' ? 'Exporting...' : 'Export Sanitized JSON'}</span>
        </button>

        <label className="px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/30 dark:hover:bg-orange-950/50 border border-orange-200 dark:border-orange-900/50 text-orange-700 dark:text-orange-300 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>{busyAction === 'upload_preview' ? 'Inspecting...' : 'Preview & Restore File'}</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleUploadBackupFile}
            disabled={busyAction !== null}
            className="hidden"
          />
        </label>
      </div>

      {/* Preview & Confirm Restore Box */}
      {previewData && (
        <div
          data-testid="backup-restore-preview-card"
          className="p-4 rounded-2xl border-2 border-orange-500/40 bg-orange-50/60 dark:bg-orange-950/20 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-orange-600" />
                <span>Restore Preview — {previewData.sourceLabel}</span>
              </h4>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                Exported: {formatDateTime(previewData.exportedAt)} • SHA-256:{' '}
                <span className="font-mono">{previewData.checksum.slice(0, 16)}...</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewData(null)}
              className="p-1 text-zinc-500 hover:text-zinc-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            {[
              { label: 'Restaurants', val: previewData.counts.restaurants },
              { label: 'Dishes', val: previewData.counts.dishes },
              { label: 'Categories', val: previewData.counts.categories },
              { label: 'Banners', val: previewData.counts.banners },
              { label: 'Coupons', val: previewData.counts.coupons }
            ].map((item) => (
              <div
                key={item.label}
                className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-orange-200/70 dark:border-zinc-800"
              >
                <div className="text-sm font-black text-zinc-900 dark:text-zinc-50 tabular-nums">{item.val}</div>
                <div className="text-[10px] font-bold text-zinc-500">{item.label}</div>
              </div>
            ))}
          </div>

          <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl px-3 py-2">
            {previewData.safetyGuarantee}
          </p>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPreviewData(null)}
              disabled={busyAction === 'restore'}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmRestore}
              disabled={busyAction === 'restore'}
              data-testid="backup-confirm-restore-btn"
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{busyAction === 'restore' ? 'Restoring...' : 'Confirm & Restore Catalog Only'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Recent Encrypted Snapshots List */}
      {snapshots.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
            Recent Server Snapshots
          </p>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-xs text-zinc-900 dark:text-zinc-100">
                      {snap.id}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[9.5px] font-black uppercase">
                      AES-256-GCM
                    </span>
                    <span className="text-[10.5px] text-zinc-500">{formatDateTime(snap.createdAt)}</span>
                  </div>
                  <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                    {snap.counts?.restaurants || 0} restaurants • {snap.counts?.dishes || 0} dishes •{' '}
                    {snap.counts?.categories || 0} categories • SHA-256 {snap.checksum.slice(0, 12)}...
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handlePreviewSnapshot(snap.id)}
                  disabled={busyAction !== null}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 hover:border-orange-500 text-xs font-bold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <Eye className="w-3.5 h-3.5 text-orange-500" />
                  <span>Preview &amp; Restore</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Honest Security & Platform Limitations Note */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 space-y-1">
        <p className="text-[10.5px] font-black uppercase tracking-wider text-zinc-500">
          Security Scope &amp; Backup Guarantees
        </p>
        <ul className="text-[11px] text-zinc-500 dark:text-zinc-400 space-y-1 list-disc pl-4">
          {(statusData?.limitations || [
            'Backups include restaurants, food menus, categories, banners, coupons, and store settings only. Customer PII, orders, passwords, Master Codes, signing keys, and secrets are strictly excluded.',
            'Scheduled off-site backups require Supabase Pro Point-in-Time Recovery (PITR) or an external cron invoking /api/admin/backup/create with Super Admin auth.'
          ]).map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
