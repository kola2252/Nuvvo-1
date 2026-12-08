/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Admin Sales Reports Card
 * Aggregates real persisted orders, supports date-range filtering, pagination,
 * multi-select, and reversible report archival/reset while preserving financial ledgers.
 */

import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  BarChart3,
  Trash2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useApp } from '../context/AppContext';
import { isAdminRole } from '../config/authConfig';
import { Order } from '../types';
import { tAdmin } from '../utils/translations';

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'all' | 'custom';

const ITEMS_PER_PAGE = 10;

function isOrderInPeriod(
  order: Order,
  period: ReportPeriod,
  nowMs: number,
  fromDate: string,
  toDate: string
): boolean {
  if (period === 'all') return true;
  const rawDate = order.date || (order as any).created_at;
  if (!rawDate) return false;
  const ts = new Date(rawDate).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return false;

  if (period === 'custom') {
    const startTs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : 0;
    const endTs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : Number.MAX_SAFE_INTEGER;
    return ts >= startTs && ts <= endTs;
  }

  if (period === 'daily') {
    const orderDate = new Date(ts);
    const today = new Date(nowMs);
    return (
      orderDate.getFullYear() === today.getFullYear() &&
      orderDate.getMonth() === today.getMonth() &&
      orderDate.getDate() === today.getDate()
    );
  }
  const days = period === 'weekly' ? 7 : 30;
  return nowMs - ts <= days * 24 * 60 * 60 * 1000;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminSalesReportsCard() {
  const {
    orders,
    restaurants,
    user,
    isAdmin,
    adminLanguage,
    archiveReportOrders,
    restoreReportOrders,
    requestAdminSaveConfirmation,
  } = useApp();

  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [fromDate, setFromDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [showArchived, setShowArchived] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [reportPage, setReportPage] = useState(1);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const canViewReports = Boolean(isAdmin && isAdminRole(user?.role));

  const archivedCount = useMemo(
    () => (orders || []).filter((o) => Boolean(o.reportArchived)).length,
    [orders]
  );

  const report = useMemo(() => {
    const nowMs = Date.now();
    const filtered = (orders || []).filter(
      (o) =>
        Boolean(o.reportArchived) === showArchived &&
        isOrderInPeriod(o, period, nowMs, fromDate, toDate)
    );

    let completedCount = 0;
    let cancelledCount = 0;
    let pendingCount = 0;
    let totalRevenue = 0;
    let totalDeliveryCharges = 0;

    const byRestaurant = new Map<
      string,
      { name: string; orders: number; revenue: number; deliveryCharges: number }
    >();
    const byItem = new Map<string, { name: string; quantity: number; revenue: number }>();

    for (const ord of filtered) {
      const status = String(ord.status || '').toLowerCase();
      const isCancelled = status === 'cancelled' || status === 'rejected';
      const isCompleted = status === 'delivered';

      if (isCancelled) {
        cancelledCount += 1;
      } else if (isCompleted) {
        completedCount += 1;
      } else {
        pendingCount += 1;
      }

      if (isCancelled) continue;

      const amount = Number(ord.finalAmount ?? ord.totalAmount ?? ord.subtotal ?? 0) || 0;
      const deliveryFee = Number(ord.deliveryFee ?? 0) || 0;
      totalRevenue += amount;
      totalDeliveryCharges += deliveryFee;

      const restId = String(ord.restaurantId || ord.items?.[0]?.foodItem?.restaurantId || 'unknown');
      const matchedRest = restaurants.find((r) => r.id === restId);
      const restName =
        ord.restaurantName ||
        matchedRest?.name ||
        (ord.items?.[0]?.foodItem as any)?.restaurantName ||
        'Nuvvo Kitchen Partner';

      const prevRest = byRestaurant.get(restId) || {
        name: restName,
        orders: 0,
        revenue: 0,
        deliveryCharges: 0,
      };
      prevRest.orders += 1;
      prevRest.revenue += amount;
      prevRest.deliveryCharges += deliveryFee;
      byRestaurant.set(restId, prevRest);

      if (Array.isArray(ord.items)) {
        for (const entry of ord.items) {
          const itemName = String(entry?.foodItem?.name || 'Dish').trim();
          const qty = Math.max(1, Number(entry?.quantity || 1));
          const unitPrice = Number(entry?.foodItem?.discountPrice || entry?.foodItem?.price || 0);
          const lineTotal = unitPrice * qty;
          const prevItem = byItem.get(itemName) || { name: itemName, quantity: 0, revenue: 0 };
          prevItem.quantity += qty;
          prevItem.revenue += lineTotal;
          byItem.set(itemName, prevItem);
        }
      }
    }

    const restaurantRows = Array.from(byRestaurant.values()).sort((a, b) => b.revenue - a.revenue);
    const itemRows = Array.from(byItem.values()).sort(
      (a, b) => b.quantity - a.quantity || b.revenue - a.revenue
    );

    const todayOrders = (orders || []).filter((o) =>
      isOrderInPeriod(o, 'daily', nowMs, fromDate, toDate)
    );
    const todayActive = todayOrders.filter((o) => {
      const s = String(o.status || '').toLowerCase();
      return s !== 'cancelled' && s !== 'rejected';
    });
    const todayRevenue = Math.round(
      todayActive.reduce(
        (sum, o) => sum + (Number(o.finalAmount ?? o.totalAmount ?? o.subtotal ?? 0) || 0),
        0
      )
    );
    const todayCompleted = todayOrders.filter(
      (o) => String(o.status || '').toLowerCase() === 'delivered'
    ).length;

    return {
      filteredOrders: filtered,
      totalOrders: filtered.length,
      completedCount,
      pendingCount,
      cancelledCount,
      totalRevenue: Math.round(totalRevenue),
      totalDeliveryCharges: Math.round(totalDeliveryCharges),
      restaurantRows,
      itemRows,
      dailySummary: {
        ordersCount: todayOrders.length,
        completedCount: todayCompleted,
        revenue: todayRevenue,
      },
    };
  }, [orders, restaurants, period, fromDate, toDate, showArchived]);

  if (!canViewReports) return null;

  const totalPages = Math.max(1, Math.ceil(report.filteredOrders.length / ITEMS_PER_PAGE));
  const safePage = Math.min(reportPage, totalPages);
  const paginatedOrders = report.filteredOrders.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const selectedSet = new Set(selectedOrderIds);
  const selectedInFilteredCount = report.filteredOrders.filter((o) =>
    selectedSet.has(o.id)
  ).length;
  const pageAllSelected =
    paginatedOrders.length > 0 && paginatedOrders.every((o) => selectedSet.has(o.id));

  const toggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleSelectPage = () => {
    const pageIds = paginatedOrders.map((o) => o.id);
    if (pageAllSelected) {
      setSelectedOrderIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedOrderIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleSelectAllFiltered = () => {
    setSelectedOrderIds(report.filteredOrders.map((o) => o.id));
  };

  const handleDeselectAll = () => {
    setSelectedOrderIds([]);
  };

  const triggerArchiveOrRestore = (ids: string[], mode: 'archive' | 'restore', label: string) => {
    if (ids.length === 0) return;
    requestAdminSaveConfirmation({
      title:
        mode === 'archive'
          ? `Remove ${ids.length} Report Record(s) (${label})`
          : `Restore ${ids.length} Report Record(s)`,
      itemType: 'Sales Report Management',
      actionVariant: mode === 'archive' ? 'delete' : 'save',
      confirmLabel: mode === 'archive' ? `Confirm (${ids.length})` : `Restore (${ids.length})`,
      description:
        mode === 'archive'
          ? `This removes ${ids.length} selected record(s) from the active Sales Reports view while preserving original customer orders, receipts, financial ledgers, and audit trails.`
          : `This restores ${ids.length} archived report record(s) back into active Sales Reports.`,
      onConfirm: async () => {
        const res =
          mode === 'archive'
            ? await archiveReportOrders(ids)
            : await restoreReportOrders(ids);
        if (res.success) {
          setSelectedOrderIds([]);
          setExportNotice(
            mode === 'archive'
              ? `Removed ${ids.length} record(s) from active Sales Reports (orders & ledgers preserved).`
              : `Restored ${ids.length} record(s) to Sales Reports.`
          );
          setTimeout(() => setExportNotice(null), 4500);
        } else {
          setExportNotice(res.error || 'Could not update report visibility.');
        }
        return res;
      },
    });
  };

  const periodLabel =
    period === 'daily'
      ? 'Daily (Today)'
      : period === 'weekly'
      ? 'Weekly (Last 7 Days)'
      : period === 'monthly'
      ? 'Monthly (Last 30 Days)'
      : period === 'custom'
      ? `Custom (${fromDate || '...'} to ${toDate || '...'})`
      : 'All Recorded Orders';

  const handleExportCsv = () => {
    const lines: string[] = [
      ['Nuvvo Sales Report', periodLabel, `Generated ${new Date().toLocaleString('en-IN')}`]
        .map(escapeCsvCell)
        .join(','),
      '',
      ['Metric', 'Value'].join(','),
      ['Total Orders', report.totalOrders].join(','),
      ['Completed Orders', report.completedCount].join(','),
      ['Pending Orders', report.pendingCount].join(','),
      ['Cancelled Orders', report.cancelledCount].join(','),
      ['Total Revenue (INR)', report.totalRevenue].join(','),
      ['Total Delivery Charges (INR)', report.totalDeliveryCharges].join(','),
      '',
      ['Restaurant Sales', 'Orders', 'Revenue (INR)', 'Delivery Charges (INR)'].join(','),
      ...report.restaurantRows.map((r) =>
        [r.name, r.orders, Math.round(r.revenue), Math.round(r.deliveryCharges)]
          .map(escapeCsvCell)
          .join(',')
      ),
      '',
      ['Food Item Sales', 'Quantity Sold', 'Item Revenue (INR)'].join(','),
      ...report.itemRows.map((it) =>
        [it.name, it.quantity, Math.round(it.revenue)].map(escapeCsvCell).join(',')
      ),
      '',
      [
        'Order ID',
        'Date',
        'Customer',
        'Restaurant',
        'Status',
        'Payment Method',
        'Delivery Fee (INR)',
        'Final Amount (INR)',
        'Receipt Archived',
      ].join(','),
      ...report.filteredOrders.map((o) =>
        [
          o.id,
          o.date || '',
          o.customerName || 'Customer',
          o.restaurantName || 'Nuvvo Kitchen Partner',
          o.status,
          o.paymentMethod || 'UPI',
          Number(o.deliveryFee ?? 0),
          Number(o.finalAmount ?? o.totalAmount ?? o.subtotal ?? 0),
          o.receiptArchived ? 'Yes' : 'No',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nuvvo-sales-report-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportNotice(`Exported CSV (${periodLabel}) from ${report.totalOrders} report records.`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 44;

    doc.setFontSize(15);
    doc.text('Nuvvo Sales & Operations Report', 40, y);
    y += 18;
    doc.setFontSize(10);
    doc.text(
      `Period: ${periodLabel}  |  Generated: ${new Date().toLocaleString('en-IN')}`,
      40,
      y
    );
    y += 22;

    doc.setFontSize(11);
    doc.text('Order & Revenue Summary', 40, y);
    y += 15;
    doc.setFontSize(10);
    doc.text(
      `Total Orders: ${report.totalOrders}   Completed: ${report.completedCount}   Pending: ${report.pendingCount}   Cancelled: ${report.cancelledCount}`,
      40,
      y
    );
    y += 14;
    doc.text(
      `Total Revenue: INR ${report.totalRevenue}   Total Delivery Charges: INR ${report.totalDeliveryCharges}`,
      40,
      y
    );
    y += 24;

    doc.setFontSize(11);
    doc.text('Restaurant-wise Sales', 40, y);
    y += 14;
    doc.setFontSize(9);
    if (report.restaurantRows.length === 0) {
      doc.text('No active order revenue recorded in this period.', 40, y);
      y += 14;
    } else {
      for (const r of report.restaurantRows.slice(0, 20)) {
        if (y > 760) {
          doc.addPage();
          y = 44;
        }
        doc.text(
          `${r.name}  -  Orders: ${r.orders}, Revenue: INR ${Math.round(r.revenue)}, Delivery: INR ${Math.round(r.deliveryCharges)}`,
          40,
          y
        );
        y += 13;
      }
    }

    y += 12;
    if (y > 740) {
      doc.addPage();
      y = 44;
    }
    doc.setFontSize(11);
    doc.text('Top Food Item-wise Sales', 40, y);
    y += 14;
    doc.setFontSize(9);
    if (report.itemRows.length === 0) {
      doc.text('No food item sales recorded in this period.', 40, y);
    } else {
      for (const item of report.itemRows.slice(0, 25)) {
        if (y > 760) {
          doc.addPage();
          y = 44;
        }
        doc.text(
          `${item.name}  -  Qty: ${item.quantity}, Sales: INR ${Math.round(item.revenue)}`,
          40,
          y
        );
        y += 13;
      }
    }

    doc.save(`nuvvo-sales-report-${period}-${new Date().toISOString().slice(0, 10)}.pdf`);
    setExportNotice(`Exported PDF (${periodLabel}) from ${report.totalOrders} report records.`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  return (
    <section
      data-testid="admin-sales-reports-card"
      className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-4 text-left"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
        <div>
          <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-orange-500" />
            <span>{tAdmin('salesReportsTitle', adminLanguage)}</span>
          </h4>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {tAdmin('salesReportsDesc', adminLanguage)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'daily', label: tAdmin('periodDaily', adminLanguage) },
              { id: 'weekly', label: tAdmin('periodWeekly', adminLanguage) },
              { id: 'monthly', label: tAdmin('periodMonthly', adminLanguage) },
              { id: 'all', label: tAdmin('periodAll', adminLanguage) },
              { id: 'custom', label: 'Date Range' },
            ] as { id: ReportPeriod; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPeriod(tab.id);
                setReportPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                period === tab.id
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Range Inputs */}
      {period === 'custom' && (
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-black text-zinc-700 dark:text-zinc-200">
            <Calendar className="w-3.5 h-3.5 text-orange-500" />
            Filter Date Range:
          </span>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-500">
            From:
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setReportPage(1);
              }}
              className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1 text-xs font-mono text-zinc-800 dark:text-zinc-100"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-500">
            To:
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setReportPage(1);
              }}
              className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1 text-xs font-mono text-zinc-800 dark:text-zinc-100"
            />
          </label>
        </div>
      )}

      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-black text-zinc-900 dark:text-zinc-100">
          {tAdmin('dailyBusinessSummary', adminLanguage)}
        </span>
        <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
          {report.dailySummary.ordersCount} {tAdmin('ordersCol', adminLanguage)} ·{' '}
          {report.dailySummary.completedCount} {tAdmin('completed', adminLanguage)} · ₹
          {report.dailySummary.revenue} {tAdmin('revenueCol', adminLanguage)}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <span className="text-[10px] font-bold text-zinc-500 block">
            {tAdmin('totalOrders', adminLanguage)}
          </span>
          <span className="text-base font-black text-zinc-900 dark:text-zinc-50 font-mono tabular-nums">
            {report.totalOrders}
          </span>
        </div>
        <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <span className="text-[10px] font-bold text-zinc-500 block">
            {tAdmin('completed', adminLanguage)}
          </span>
          <span className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            {report.completedCount}
          </span>
        </div>
        <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <span className="text-[10px] font-bold text-zinc-500 block">
            {tAdmin('pendingActive', adminLanguage)}
          </span>
          <span className="text-base font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums">
            {report.pendingCount}
          </span>
        </div>
        <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <span className="text-[10px] font-bold text-zinc-500 block">
            {tAdmin('cancelled', adminLanguage)}
          </span>
          <span className="text-base font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums">
            {report.cancelledCount}
          </span>
        </div>
        <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <span className="text-[10px] font-bold text-zinc-500 block">
            {tAdmin('totalRevenue', adminLanguage)}
          </span>
          <span className="text-base font-black text-zinc-900 dark:text-zinc-50 font-mono tabular-nums">
            ₹{report.totalRevenue}
          </span>
        </div>
        <div className="p-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <span className="text-[10px] font-bold text-zinc-500 block">
            {tAdmin('deliveryCharges', adminLanguage)}
          </span>
          <span className="text-base font-black text-zinc-900 dark:text-zinc-50 font-mono tabular-nums">
            ₹{report.totalDeliveryCharges}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
          {exportNotice || ''}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-sales-csv-btn"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{tAdmin('exportCsv', adminLanguage)}</span>
          </button>
          <button
            type="button"
            data-testid="export-sales-pdf-btn"
            onClick={handleExportPdf}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{tAdmin('exportPdf', adminLanguage)}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200/80 dark:border-zinc-800 text-xs font-black text-zinc-900 dark:text-zinc-100">
            {tAdmin('restaurantWiseSales', adminLanguage)}
          </div>
          {report.restaurantRows.length === 0 ? (
            <p className="p-4 text-xs text-zinc-500">{tAdmin('noRestaurantSales', adminLanguage)}</p>
          ) : (
            <div className="overflow-x-auto max-h-56">
              <table className="w-full text-xs">
                <thead className="text-[10px] text-zinc-500 border-b border-slate-100 dark:border-zinc-800">
                  <tr>
                    <th className="text-left px-3 py-2 font-bold">
                      {tAdmin('restaurantCol', adminLanguage)}
                    </th>
                    <th className="text-right px-3 py-2 font-bold">
                      {tAdmin('ordersCol', adminLanguage)}
                    </th>
                    <th className="text-right px-3 py-2 font-bold">
                      {tAdmin('deliveryCol', adminLanguage)}
                    </th>
                    <th className="text-right px-3 py-2 font-bold">
                      {tAdmin('revenueCol', adminLanguage)}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {report.restaurantRows.map((row) => (
                    <tr key={row.name} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/30">
                      <td className="px-3 py-2 font-semibold text-zinc-800 dark:text-zinc-200">
                        {row.name}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{row.orders}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        ₹{Math.round(row.deliveryCharges)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                        ₹{Math.round(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200/80 dark:border-zinc-800 text-xs font-black text-zinc-900 dark:text-zinc-100">
            {tAdmin('foodItemWiseSales', adminLanguage)}
          </div>
          {report.itemRows.length === 0 ? (
            <p className="p-4 text-xs text-zinc-500">{tAdmin('noFoodItemSales', adminLanguage)}</p>
          ) : (
            <div className="overflow-x-auto max-h-56">
              <table className="w-full text-xs">
                <thead className="text-[10px] text-zinc-500 border-b border-slate-100 dark:border-zinc-800">
                  <tr>
                    <th className="text-left px-3 py-2 font-bold">
                      {tAdmin('foodItemCol', adminLanguage)}
                    </th>
                    <th className="text-right px-3 py-2 font-bold">
                      {tAdmin('qtyCol', adminLanguage)}
                    </th>
                    <th className="text-right px-3 py-2 font-bold">
                      {tAdmin('salesCol', adminLanguage)}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {report.itemRows.map((row, idx) => (
                    <tr key={row.name} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/30">
                      <td className="px-3 py-2 font-semibold text-zinc-800 dark:text-zinc-200">
                        <span className="font-mono text-[10px] text-zinc-400 mr-1.5">
                          #{idx + 1}
                        </span>
                        {row.name}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {row.quantity}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                        ₹{Math.round(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* PAGINATED REPORT RECORDS WITH MULTI-SELECT, BULK DELETE & RESET REPORTS */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-black text-zinc-900 dark:text-zinc-100">
              {showArchived
                ? `Archived Report Records (${report.filteredOrders.length})`
                : `Sales Report Order Records (${report.filteredOrders.length})`}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowArchived((prev) => !prev);
                setSelectedOrderIds([]);
                setReportPage(1);
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer border transition ${
                showArchived
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
              }`}
            >
              {showArchived
                ? `View Active Reports`
                : `Archived / Removed (${archivedCount})`}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {report.filteredOrders.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleSelectPage}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  {pageAllSelected ? 'Unselect Page' : 'Select Page'}
                </button>
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  Select All ({report.filteredOrders.length})
                </button>
                {selectedInFilteredCount > 0 && (
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-500 cursor-pointer"
                  >
                    Deselect All ({selectedInFilteredCount})
                  </button>
                )}

                {!showArchived ? (
                  <>
                    {selectedInFilteredCount > 0 && (
                      <button
                        type="button"
                        data-testid="sales-report-delete-selected"
                        onClick={() =>
                          triggerArchiveOrRestore(
                            selectedOrderIds,
                            'archive',
                            'Delete Selected'
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete Selected ({selectedInFilteredCount})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="sales-report-delete-all"
                      onClick={() =>
                        triggerArchiveOrRestore(
                          report.filteredOrders.map((o) => o.id),
                          'archive',
                          'Delete All'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-[11px] font-bold cursor-pointer"
                    >
                      Delete All
                    </button>
                    <button
                      type="button"
                      data-testid="sales-report-reset-btn"
                      onClick={() =>
                        triggerArchiveOrRestore(
                          report.filteredOrders.map((o) => o.id),
                          'archive',
                          'Reset Reports'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Reports</span>
                    </button>
                  </>
                ) : (
                  <>
                    {selectedInFilteredCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          triggerArchiveOrRestore(
                            selectedOrderIds,
                            'restore',
                            'Restore Selected'
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore Selected ({selectedInFilteredCount})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        triggerArchiveOrRestore(
                          report.filteredOrders.map((o) => o.id),
                          'restore',
                          'Restore All'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                    >
                      Restore All
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {paginatedOrders.length === 0 ? (
          <p className="p-6 text-center text-xs text-zinc-500">
            {showArchived
              ? 'No archived sales report records.'
              : 'No sales report records in this date range.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-[10px] text-zinc-500 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900">
                <tr>
                  <th className="px-3 py-2 text-left w-8">
                    <input
                      type="checkbox"
                      checked={pageAllSelected}
                      onChange={handleSelectPage}
                      aria-label="Select all on page"
                      className="accent-orange-600 rounded cursor-pointer"
                    />
                  </th>
                  <th className="px-3 py-2 text-left font-bold">Order ID</th>
                  <th className="px-3 py-2 text-left font-bold">Date</th>
                  <th className="px-3 py-2 text-left font-bold">Customer</th>
                  <th className="px-3 py-2 text-left font-bold">Restaurant</th>
                  <th className="px-3 py-2 text-left font-bold">Status</th>
                  <th className="px-3 py-2 text-right font-bold">Amount</th>
                  <th className="px-3 py-2 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {paginatedOrders.map((ord) => {
                  const isChecked = selectedSet.has(ord.id);
                  const amount = Math.round(
                    Number(ord.finalAmount ?? ord.totalAmount ?? ord.subtotal ?? 0) || 0
                  );
                  return (
                    <tr
                      key={ord.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-zinc-800/30 ${
                        isChecked ? 'bg-orange-50/50 dark:bg-orange-950/20' : ''
                      }`}
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOrder(ord.id)}
                          aria-label={`Select order ${ord.id}`}
                          className="accent-orange-600 rounded cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-zinc-800 dark:text-zinc-200">
                        #{String(ord.id).slice(-6).toUpperCase()}
                      </td>
                      <td className="px-3 py-2 text-zinc-500 font-mono text-[11px]">
                        {ord.date ? new Date(ord.date).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300 font-medium">
                        {ord.customerName || 'Customer'}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-400">
                        {ord.restaurantName || 'Nuvvo Kitchen Partner'}
                      </td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold uppercase text-zinc-700 dark:text-zinc-300">
                          {ord.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                        ₹{amount}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {!showArchived ? (
                          <button
                            type="button"
                            onClick={() =>
                              triggerArchiveOrRestore([ord.id], 'archive', 'Delete Individual')
                            }
                            className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                            title="Delete individual report record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              triggerArchiveOrRestore([ord.id], 'restore', 'Restore Individual')
                            }
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 cursor-pointer"
                            title="Restore report record"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-zinc-800/40 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-[11px] text-zinc-500 font-mono">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setReportPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
