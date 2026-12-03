/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Authorized Admin / Super Admin Receipt Management Console
 *
 * - Reversible receipt archival (preserves original orders, payment records, revenue totals & financial history).
 * - Supports per-receipt Delete, Select Multiple, and Delete Selected Receipts with confirmation.
 * - Supports restoring archived receipts.
 * - Persists via authorized Admin backend/database workflow; never shows false success messages.
 */

import React, { useMemo, useState } from 'react';
import {
  Receipt,
  Trash2,
  CheckSquare,
  Square,
  RotateCcw,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  Archive,
  Download
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isAdminRole, hasActiveAdminJwtSession } from '../config/authConfig';
import { Order } from '../types';
import { downloadOrderInvoice } from '../utils/orderInvoiceGenerator';
import { tAdmin } from '../utils/translations';

export default function AdminReceiptManager() {
  const {
    user,
    isAdmin,
    orders,
    refreshOrders,
    archiveOrderReceipts,
    restoreOrderReceipts,
    requestAdminSaveConfirmation,
    adminLanguage
  } = useApp();

  const canManageReceipts = Boolean(user && isAdmin && isAdminRole(user.role));

  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectMultipleMode, setSelectMultipleMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!canManageReceipts) return null;

  const activeReceipts = useMemo(
    () => orders.filter(o => !o.receiptArchived),
    [orders]
  );

  const archivedReceipts = useMemo(
    () => orders.filter(o => Boolean(o.receiptArchived)),
    [orders]
  );

  const baseList = viewMode === 'active' ? activeReceipts : archivedReceipts;

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter(o => {
      const invCode = `#inv-${o.id.slice(-6).toLowerCase()}`;
      const idStr = o.id.toLowerCase();
      const custName = (o.customerName || '').toLowerCase();
      const custPhone = (o.customerPhone || '').toLowerCase();
      const payMethod = (o.paymentMethod || '').toLowerCase();
      return (
        invCode.includes(q) ||
        idStr.includes(q) ||
        custName.includes(q) ||
        custPhone.includes(q) ||
        payMethod.includes(q)
      );
    });
  }, [baseList, searchQuery]);

  const allVisibleSelected =
    filteredReceipts.length > 0 &&
    filteredReceipts.every(o => selectedIds.includes(o.id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredReceipts.map(o => o.id));
      setSelectedIds(prev => prev.filter(id => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredReceipts.map(o => o.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setFeedback(null);
    const res = await refreshOrders();
    if (!res.success) {
      setFeedback({
        type: 'error',
        text: res.error || 'Failed to refresh receipt list from server.'
      });
    }
    setRefreshing(false);
  };

  const confirmAndArchiveReceipts = (targetIds: string[], label: string) => {
    if (!canManageReceipts || !hasActiveAdminJwtSession()) {
      setFeedback({
        type: 'error',
        text: 'Unauthorized: An active Admin or Super Admin session is required to manage receipts.'
      });
      return;
    }

    if (targetIds.length === 0) return;

    requestAdminSaveConfirmation({
      title: targetIds.length === 1 ? `Delete Receipt ${label}` : `Delete ${targetIds.length} Selected Receipts`,
      itemType: 'Receipt Archival',
      actionVariant: 'delete',
      confirmLabel: targetIds.length === 1 ? 'Archive / Delete Receipt' : `Delete ${targetIds.length} Receipts`,
      description:
        'This reversibly archives the selected receipt(s) from the active receipt list. Original orders, payment records, revenue totals, reports, and financial history remain completely preserved and can be restored anytime from Archived Receipts.',
      onConfirm: async () => {
        setBusy(true);
        setFeedback(null);
        const res = await archiveOrderReceipts(targetIds);
        setBusy(false);

        if (!res.success) {
          setFeedback({
            type: 'error',
            text: res.error || 'Unable to archive receipt(s). No financial records were deleted.'
          });
          return;
        }

        setSelectedIds(prev => prev.filter(id => !targetIds.includes(id)));
        if (targetIds.length > 1) {
          setSelectMultipleMode(false);
        }
        setFeedback({
          type: 'success',
          text:
            targetIds.length === 1
              ? `Receipt ${label} archived reversibly and receipt list refreshed. Original order and revenue records preserved.`
              : `${res.archivedIds?.length || targetIds.length} selected receipt(s) archived reversibly and receipt list refreshed. Original orders and revenue records preserved.`
        });
      }
    });
  };

  const confirmAndRestoreReceipts = (targetIds: string[], label: string) => {
    if (!canManageReceipts || !hasActiveAdminJwtSession()) {
      setFeedback({
        type: 'error',
        text: 'Unauthorized: An active Admin or Super Admin session is required to restore receipts.'
      });
      return;
    }

    if (targetIds.length === 0) return;

    requestAdminSaveConfirmation({
      title: targetIds.length === 1 ? `Restore Receipt ${label}` : `Restore ${targetIds.length} Receipts`,
      itemType: 'Receipt Restore',
      confirmLabel: targetIds.length === 1 ? 'Restore Receipt' : `Restore ${targetIds.length} Receipts`,
      description: 'Restore archived receipt(s) back to the active Receipt Management list?',
      onConfirm: async () => {
        setBusy(true);
        setFeedback(null);
        const res = await restoreOrderReceipts(targetIds);
        setBusy(false);

        if (!res.success) {
          setFeedback({
            type: 'error',
            text: res.error || 'Unable to restore receipt(s).'
          });
          return;
        }

        setSelectedIds(prev => prev.filter(id => !targetIds.includes(id)));
        setFeedback({
          type: 'success',
          text:
            targetIds.length === 1
              ? `Receipt ${label} restored to active receipts.`
              : `${res.restoredIds?.length || targetIds.length} receipt(s) restored to active receipts.`
        });
      }
    });
  };

  const handleDownloadPdf = async (order: Order) => {
    setDownloadingId(order.id);
    try {
      await downloadOrderInvoice(order);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Unable to generate PDF receipt.'
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section
      id="admin-receipt-management-section"
      data-testid="admin-receipt-management"
      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3.5 text-left"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black text-zinc-900 dark:text-zinc-50 uppercase tracking-tight">
              {tAdmin('receiptManagement', adminLanguage)}
            </h4>
            <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
              {tAdmin('archiveRestoreReceipts', adminLanguage)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setViewMode('active');
              setSelectedIds([]);
              setSelectMultipleMode(false);
            }}
            data-testid="receipts-tab-active"
            className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black transition cursor-pointer ${
              viewMode === 'active'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
            }`}
          >
            {tAdmin('activeTabLabel', adminLanguage)} ({activeReceipts.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode('archived');
              setSelectedIds([]);
              setSelectMultipleMode(false);
            }}
            data-testid="receipts-tab-archived"
            className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black transition cursor-pointer inline-flex items-center gap-1 ${
              viewMode === 'archived'
                ? 'bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs'
                : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
            }`}
          >
            <Archive className="w-3 h-3" />
            <span>{tAdmin('archivedTabLabel', adminLanguage)} ({archivedReceipts.length})</span>
          </button>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing || busy}
            data-testid="receipts-refresh-btn"
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-[10.5px] font-bold transition cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
            title={tAdmin('refresh', adminLanguage)}
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{tAdmin('refresh', adminLanguage)}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          data-testid="receipt-management-feedback"
          className={`p-3 rounded-2xl text-xs font-semibold flex items-start gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900/50'
              : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-900/50'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{feedback.text}</span>
        </div>
      )}

      {/* Search & Select Multiple Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tAdmin('searchReceiptsPlaceholder', adminLanguage)}
            data-testid="receipts-search-input"
            className="w-full text-xs pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filteredReceipts.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (selectMultipleMode) {
                  setSelectMultipleMode(false);
                  setSelectedIds([]);
                } else {
                  setSelectMultipleMode(true);
                }
              }}
              data-testid="receipts-select-multiple-btn"
              className={`px-3 py-2 rounded-xl text-[11px] font-black transition cursor-pointer inline-flex items-center gap-1.5 border ${
                selectMultipleMode
                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                  : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{selectMultipleMode ? tAdmin('cancelSelectionBtn', adminLanguage) : tAdmin('selectMultipleBtn', adminLanguage)}</span>
            </button>
          )}

          {selectMultipleMode && filteredReceipts.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={toggleSelectAllVisible}
              data-testid="receipts-select-all-btn"
              className="px-3 py-2 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
            >
              {allVisibleSelected ? 'Deselect All' : `Select All (${filteredReceipts.length})`}
            </button>
          )}

          {selectMultipleMode && selectedIds.length > 0 && viewMode === 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmAndArchiveReceipts(selectedIds, `${selectedIds.length} receipts`)}
              data-testid="receipts-delete-selected-btn"
              className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{busy ? 'Processing...' : `Delete Selected Receipts (${selectedIds.length})`}</span>
            </button>
          )}

          {selectMultipleMode && selectedIds.length > 0 && viewMode === 'archived' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirmAndRestoreReceipts(selectedIds, `${selectedIds.length} receipts`)}
              data-testid="receipts-restore-selected-btn"
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{busy ? 'Restoring...' : `Restore Selected (${selectedIds.length})`}</span>
            </button>
          )}
        </div>
      </div>

      {/* Receipt List */}
      {filteredReceipts.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl space-y-1.5">
          <Receipt className="w-7 h-7 text-zinc-300 dark:text-zinc-700 mx-auto" />
          <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
            {viewMode === 'active'
              ? searchQuery
                ? 'No active receipts match your search.'
                : 'No active receipts found.'
              : 'No archived receipts.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {filteredReceipts.map(order => {
            const invCode = `#INV-${order.id.slice(-6).toUpperCase()}`;
            const isSelected = selectedIds.includes(order.id);
            const displayAmount = order.finalAmount ?? order.totalAmount ?? 0;
            const dateLabel = new Date(order.date).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            });
            const itemSummary = Array.isArray(order.items)
              ? order.items.map(i => `${i.foodItem?.name || 'Item'} ×${i.quantity}`).join(', ')
              : '';

            return (
              <div
                key={order.id}
                data-testid={`admin-receipt-row-${order.id}`}
                className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
                  isSelected
                    ? 'bg-orange-50/70 dark:bg-orange-950/20 border-orange-300 dark:border-orange-800'
                    : 'bg-slate-50/70 dark:bg-zinc-800/40 border-slate-200/80 dark:border-zinc-800'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {selectMultipleMode && (
                    <button
                      type="button"
                      onClick={() => toggleSelectOne(order.id)}
                      aria-label={`Select receipt ${invCode}`}
                      data-testid={`receipt-checkbox-${order.id}`}
                      className="mt-0.5 text-orange-600 dark:text-orange-400 cursor-pointer shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-black text-xs text-zinc-900 dark:text-zinc-50">
                        {invCode}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        ({order.id})
                      </span>
                      <span
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                          order.status === 'cancelled'
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {order.paymentMethod || 'UPI'} • {order.paymentStatus || order.status}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 truncate">
                      {order.customerName || 'Customer'} ({order.customerPhone || 'N/A'}) • {dateLabel}
                    </p>
                    {itemSummary && (
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                        {itemSummary}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <span className="font-mono font-black text-sm text-zinc-900 dark:text-zinc-50">
                    ₹{displayAmount}
                  </span>

                  <button
                    type="button"
                    disabled={downloadingId === order.id}
                    onClick={() => handleDownloadPdf(order)}
                    data-testid={`receipt-download-${order.id}`}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[10.5px] font-bold transition cursor-pointer inline-flex items-center gap-1"
                    title="Download PDF Invoice"
                  >
                    <Download className="w-3 h-3" />
                    <span>{downloadingId === order.id ? 'PDF...' : 'PDF'}</span>
                  </button>

                  {viewMode === 'active' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => confirmAndArchiveReceipts([order.id], invCode)}
                      data-testid={`receipt-delete-${order.id}`}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 dark:border-rose-900/50 text-[10.5px] font-black transition cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                      title="Reversibly archive/delete receipt from active list"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => confirmAndRestoreReceipts([order.id], invCode)}
                      data-testid={`receipt-restore-${order.id}`}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black transition cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                      title="Restore archived receipt"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
