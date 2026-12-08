/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  Smartphone,
  Monitor,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Eye,
  EyeOff,
  Lock,
  Undo2,
  Redo2,
  Save,
  Rocket,
  RotateCcw,
  History,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  MapPin,
  Store,
  Sparkles,
  Tag,
  ShoppingBag,
  Clock,
  Home as HomeIcon,
  User as UserIcon,
  Building,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppLayoutConfig, BottomNavItemId, HomeSectionId } from '../types';
import {
  applySavedOrder,
  areLayoutsEquivalent,
  createDefaultAppLayout,
  ESSENTIAL_BOTTOM_NAV_ITEMS,
  ESSENTIAL_HOME_SECTIONS,
  normalizeAppLayoutConfig,
} from '../utils/appLayoutCustomizer';
import { getStoredAuthToken, hasActiveAdminJwtSession, isAdminRole } from '../config/authConfig';

type CustomizerScope = 'sections' | 'categories' | 'restaurants' | 'banners' | 'bottom_nav';

interface CustomizerRowItem {
  id: string;
  title: string;
  subtitle?: string;
  visible: boolean;
  essential?: boolean;
}

function moveItemInArray<T>(arr: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length || fromIndex === toIndex) {
    return arr;
  }
  const copy = [...arr];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export default function NuvvoSmartCustomizer() {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    categories,
    restaurants,
    banners,
    couponsList,
    foodCatalog,
    publishedAppLayout,
    setPublishedAppLayout,
    requestAdminSaveConfirmation,
  } = useApp();

  const canCustomize = Boolean(
    ((isAdmin || isSuperAdmin) && isAdminRole(user?.role)) || hasActiveAdminJwtSession()
  );

  const [scope, setScope] = useState<CustomizerScope>('sections');
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');

  const [draftLayout, setDraftLayout] = useState<AppLayoutConfig>(() =>
    normalizeAppLayoutConfig(publishedAppLayout)
  );
  const [serverPublished, setServerPublished] = useState<AppLayoutConfig>(() =>
    normalizeAppLayoutConfig(publishedAppLayout)
  );
  const [savedDraftBaseline, setSavedDraftBaseline] = useState<AppLayoutConfig>(() =>
    normalizeAppLayoutConfig(publishedAppLayout)
  );
  const [previousSnapshot, setPreviousSnapshot] = useState<AppLayoutConfig | null>(null);
  const [draftRevision, setDraftRevision] = useState<number>(publishedAppLayout?.revision || 0);
  const [publishedRevision, setPublishedRevision] = useState<number>(publishedAppLayout?.revision || 0);

  const [undoStack, setUndoStack] = useState<AppLayoutConfig[]>([]);
  const [redoStack, setRedoStack] = useState<AppLayoutConfig[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const [loadingState, setLoadingState] = useState<boolean>(false);
  const [savingDraft, setSavingDraft] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string; hasConflict?: boolean } | null>(null);

  // Merge live catalog categories cleanly so customizer always shows all available categories without duplicates
  const availableCategories = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    map.set('cat_all', { id: 'cat_all', name: 'All' });
    for (const cfg of Array.isArray(categories) ? categories : []) {
      if (!cfg?.name?.trim()) continue;
      if (cfg.isVisible === false && cfg.name.trim().toLowerCase() !== 'all') continue;
      const id = String(cfg.id || cfg.name).trim();
      if (!map.has(id)) map.set(id, { id, name: cfg.name.trim() });
    }
    for (const item of Array.isArray(foodCatalog) ? foodCatalog : []) {
      const catName = String(item?.category || '').trim();
      if (!catName) continue;
      const exists = Array.from(map.values()).some(
        (v) => v.name.toLowerCase() === catName.toLowerCase()
      );
      if (!exists) {
        const autoId = `auto_${catName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
        map.set(autoId, { id: autoId, name: catName });
      }
    }
    return Array.from(map.values());
  }, [categories, foodCatalog]);

  const availableRestaurants = useMemo(() => {
    return (Array.isArray(restaurants) ? restaurants : []).filter(
      (r) => r && r.isApproved !== false && r.isActive !== false
    );
  }, [restaurants]);

  const availableBanners = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return (Array.isArray(banners) ? banners : []).filter((b) => {
      if (!b?.enabled) return false;
      if (b.startDate && b.startDate > todayStr) return false;
      if (b.endDate && b.endDate < todayStr) return false;
      return true;
    });
  }, [banners]);

  const loadCustomizerState = useCallback(async () => {
    if (!canCustomize) return;
    const token = getStoredAuthToken();
    if (!token) return;
    setLoadingState(true);
    try {
      const resp = await fetch('/api/admin/app-customizer', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || 'Unable to load app customizer configuration.');
      }
      const pub = normalizeAppLayoutConfig(data.published);
      const draft = normalizeAppLayoutConfig(data.draft || data.published);
      const prev = data.previous ? normalizeAppLayoutConfig(data.previous) : null;
      setServerPublished(pub);
      setDraftLayout(draft);
      setSavedDraftBaseline(draft);
      setPreviousSnapshot(prev);
      setPublishedRevision(Number(data.revision ?? pub.revision ?? 0));
      setDraftRevision(Number(data.draftRevision ?? draft.revision ?? 0));
      setUndoStack([]);
      setRedoStack([]);
      setFeedback(null);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to load Smart App Customizer state.',
      });
    } finally {
      setLoadingState(false);
    }
  }, [canCustomize]);

  useEffect(() => {
    loadCustomizerState();
  }, [loadCustomizerState]);

  const applyDraftMutation = (mutator: (curr: AppLayoutConfig) => AppLayoutConfig) => {
    setDraftLayout((curr) => {
      const next = normalizeAppLayoutConfig(mutator(curr));
      if (areLayoutsEquivalent(curr, next)) return curr;
      setUndoStack((u) => [...u.slice(-24), curr]);
      setRedoStack([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, draftLayout]);
    setDraftLayout(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, draftLayout]);
    setDraftLayout(next);
  };

  const handleCancelChanges = async () => {
    setUndoStack([]);
    setRedoStack([]);
    setDraftLayout(savedDraftBaseline);
    setFeedback({
      type: 'info',
      message: 'Unsaved editor edits discarded. Reverted to last saved layout state.',
    });
  };

  const handleRestorePrevious = () => {
    if (!previousSnapshot) {
      setFeedback({
        type: 'error',
        message: 'No previous published layout snapshot is available yet.',
      });
      return;
    }
    applyDraftMutation(() => ({
      ...previousSnapshot,
      revision: draftLayout.revision,
    }));
    setFeedback({
      type: 'info',
      message: 'Previous published layout loaded into preview. Click "Save & Publish" to apply it live.',
    });
  };

  const handleRestoreOriginal = () => {
    const orig = createDefaultAppLayout(draftLayout.revision);
    applyDraftMutation(() => orig);
    setFeedback({
      type: 'info',
      message: 'Original default Nuvvo layout loaded into preview. Click "Save & Publish" to restore live.',
    });
  };

  // Compute current scope rows in exact custom order
  const currentRows: CustomizerRowItem[] = useMemo(() => {
    if (scope === 'sections') {
      return draftLayout.homeSections.map((sec) => ({
        id: sec.id,
        title: sec.label,
        subtitle: sec.essential ? 'Required core layout section' : 'Optional home screen block',
        visible: sec.essential ? true : sec.visible !== false,
        essential: Boolean(sec.essential),
      }));
    }

    if (scope === 'bottom_nav') {
      return draftLayout.bottomNav.map((nav) => ({
        id: nav.id,
        title: nav.label,
        subtitle: nav.essential ? 'Protected ordering & navigation tab' : 'Optional navigation tab',
        visible: nav.essential ? true : nav.visible !== false,
        essential: Boolean(nav.essential),
      }));
    }

    if (scope === 'categories') {
      const hidden = new Set(draftLayout.hiddenCategoryIds.map((id) => id.toLowerCase()));
      const ordered = applySavedOrder(availableCategories, draftLayout.categoryOrder, (c) => c.id);
      return ordered.map((cat) => {
        const isAll = cat.id.toLowerCase() === 'cat_all' || cat.name.toLowerCase() === 'all';
        return {
          id: cat.id,
          title: cat.name,
          subtitle: isAll ? 'Default "All" filter (always visible)' : 'Customer category chip',
          visible: isAll ? true : !hidden.has(cat.id.toLowerCase()),
          essential: isAll,
        };
      });
    }

    if (scope === 'restaurants') {
      const hidden = new Set(draftLayout.hiddenRestaurantIds);
      const ordered = applySavedOrder(availableRestaurants, draftLayout.restaurantOrder, (r) => r.id);
      const visibleCount = ordered.filter((r) => !hidden.has(r.id)).length;
      return ordered.map((rest) => {
        const isVisible = !hidden.has(rest.id);
        const isLastVisible = isVisible && visibleCount <= 1;
        return {
          id: rest.id,
          title: rest.name,
          subtitle: rest.address || rest.cuisine || 'Partner restaurant',
          visible: isVisible,
          essential: isLastVisible,
        };
      });
    }

    // banners
    const hidden = new Set(draftLayout.hiddenBannerIds);
    const ordered = applySavedOrder(availableBanners, draftLayout.bannerOrder, (b) => b.id);
    return ordered.map((b) => ({
      id: String(b.id),
      title: b.title || 'Promo Banner',
      subtitle: `${b.actionType || 'campaign'} banner`,
      visible: !hidden.has(String(b.id)),
      essential: false,
    }));
  }, [scope, draftLayout, availableCategories, availableRestaurants, availableBanners]);

  const handleReorderRows = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= currentRows.length || toIdx >= currentRows.length) {
      return;
    }

    if (scope === 'sections') {
      applyDraftMutation((curr) => ({
        ...curr,
        homeSections: moveItemInArray(curr.homeSections, fromIdx, toIdx),
      }));
      return;
    }

    if (scope === 'bottom_nav') {
      applyDraftMutation((curr) => ({
        ...curr,
        bottomNav: moveItemInArray(curr.bottomNav, fromIdx, toIdx),
      }));
      return;
    }

    const reorderedIds = moveItemInArray(currentRows, fromIdx, toIdx).map((r) => r.id);
    if (scope === 'categories') {
      applyDraftMutation((curr) => ({ ...curr, categoryOrder: reorderedIds }));
    } else if (scope === 'restaurants') {
      applyDraftMutation((curr) => ({ ...curr, restaurantOrder: reorderedIds }));
    } else if (scope === 'banners') {
      applyDraftMutation((curr) => ({ ...curr, bannerOrder: reorderedIds }));
    }
  };

  const handleToggleRowVisibility = (row: CustomizerRowItem) => {
    if (row.essential) return;

    if (scope === 'sections') {
      const targetId = row.id as HomeSectionId;
      if (ESSENTIAL_HOME_SECTIONS.has(targetId)) return;
      applyDraftMutation((curr) => ({
        ...curr,
        homeSections: curr.homeSections.map((s) =>
          s.id === targetId ? { ...s, visible: s.visible === false ? true : false } : s
        ),
      }));
      return;
    }

    if (scope === 'bottom_nav') {
      const targetId = row.id as BottomNavItemId;
      if (ESSENTIAL_BOTTOM_NAV_ITEMS.has(targetId)) return;
      applyDraftMutation((curr) => ({
        ...curr,
        bottomNav: curr.bottomNav.map((b) =>
          b.id === targetId ? { ...b, visible: b.visible === false ? true : false } : b
        ),
      }));
      return;
    }

    if (scope === 'categories') {
      if (row.id.toLowerCase() === 'cat_all') return;
      applyDraftMutation((curr) => {
        const exists = curr.hiddenCategoryIds.includes(row.id);
        return {
          ...curr,
          hiddenCategoryIds: exists
            ? curr.hiddenCategoryIds.filter((id) => id !== row.id)
            : [...curr.hiddenCategoryIds, row.id],
        };
      });
      return;
    }

    if (scope === 'restaurants') {
      applyDraftMutation((curr) => {
        const exists = curr.hiddenRestaurantIds.includes(row.id);
        return {
          ...curr,
          hiddenRestaurantIds: exists
            ? curr.hiddenRestaurantIds.filter((id) => id !== row.id)
            : [...curr.hiddenRestaurantIds, row.id],
        };
      });
      return;
    }

    if (scope === 'banners') {
      applyDraftMutation((curr) => {
        const exists = curr.hiddenBannerIds.includes(row.id);
        return {
          ...curr,
          hiddenBannerIds: exists
            ? curr.hiddenBannerIds.filter((id) => id !== row.id)
            : [...curr.hiddenBannerIds, row.id],
        };
      });
    }
  };

  const handleSaveDraft = async () => {
    if (!canCustomize || savingDraft || publishing) return;
    const token = getStoredAuthToken();
    if (!token) {
      setFeedback({ type: 'error', message: 'Administrator session expired. Please sign in again.' });
      return;
    }

    setSavingDraft(true);
    try {
      const resp = await fetch('/api/admin/app-customizer/draft', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          layout: draftLayout,
          expectedDraftRevision: draftRevision,
          expectedPublishedRevision: publishedRevision,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (resp.status === 409) {
        setFeedback({
          type: 'error',
          hasConflict: true,
          message: data?.error || 'Conflict detected while saving draft. Please reload latest changes.',
        });
        return;
      }
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to save private layout draft.');
      }

      const savedDraft = normalizeAppLayoutConfig(data.draft);
      setDraftLayout(savedDraft);
      setSavedDraftBaseline(savedDraft);
      setDraftRevision(Number(data.draftRevision ?? savedDraft.revision));
      setFeedback({
        type: 'success',
        message: data.supabaseSynced
          ? 'Private draft saved to Supabase. Customer App remains unchanged until published.'
          : 'Private draft saved to server store (Supabase app_settings table pending). Customer App remains unchanged.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to save layout draft.',
      });
    } finally {
      setSavingDraft(false);
    }
  };

  const handleConfirmPublish = () => {
    if (!canCustomize || publishing || savingDraft) return;
    const token = getStoredAuthToken();
    if (!token) {
      setFeedback({ type: 'error', message: 'Administrator session expired. Please sign in again.' });
      return;
    }

    requestAdminSaveConfirmation({
      title: 'Publish Nuvvo App Layout Live',
      itemType: 'Nuvvo Smart App Customizer',
      confirmLabel: 'Save & Publish Live',
      description:
        'Publishing updates the section order, categories, featured restaurants, banners, and navigation tabs across the Customer App, website, and Android APK. All business records remain preserved.',
      onConfirm: async () => {
        setPublishing(true);
        try {
          const resp = await fetch('/api/admin/app-customizer/publish', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              layout: draftLayout,
              expectedPublishedRevision: publishedRevision,
            }),
          });
          const data = await resp.json().catch(() => null);
          if (resp.status === 409) {
            setFeedback({
              type: 'error',
              hasConflict: true,
              message: data?.error || 'Another administrator published newer layout changes. Reload before publishing.',
            });
            return { success: false, error: data?.error || 'Publish conflict detected.' };
          }
          if (!resp.ok || !data?.success) {
            const errMsg = data?.error || 'Failed to publish app layout.';
            setFeedback({ type: 'error', message: errMsg });
            return { success: false, error: errMsg };
          }

          const published = normalizeAppLayoutConfig(data.published);
          const prev = data.previous ? normalizeAppLayoutConfig(data.previous) : null;
          setPublishedAppLayout(published);
          setServerPublished(published);
          setDraftLayout(published);
          setSavedDraftBaseline(published);
          if (prev) setPreviousSnapshot(prev);
          setPublishedRevision(published.revision);
          setDraftRevision(published.revision);
          setUndoStack([]);
          setRedoStack([]);
          setFeedback({
            type: 'success',
            message: data.supabaseSynced
              ? 'Published to Supabase & synced live to Customer App, Web, and Android!'
              : 'Published on server store & synced live via real-time stream (Supabase app_settings table pending).',
          });
          return { success: true };
        } catch (err: any) {
          const errMsg = err?.message || 'Unexpected error publishing layout.';
          setFeedback({ type: 'error', message: errMsg });
          return { success: false, error: errMsg };
        } finally {
          setPublishing(false);
        }
      },
    });
  };

  const hasUnsavedEditorEdits = !areLayoutsEquivalent(draftLayout, savedDraftBaseline);
  const hasUnpublishedChanges = !areLayoutsEquivalent(draftLayout, serverPublished);

  // Preview data derived strictly from current draft (never mutates customer state!)
  const previewCategories = useMemo(() => {
    const hidden = new Set(draftLayout.hiddenCategoryIds.map((id) => id.toLowerCase()));
    const filtered = availableCategories.filter(
      (c) => c.id.toLowerCase() === 'cat_all' || !hidden.has(c.id.toLowerCase())
    );
    return applySavedOrder(filtered, draftLayout.categoryOrder, (c) => c.id).slice(0, 6);
  }, [availableCategories, draftLayout.categoryOrder, draftLayout.hiddenCategoryIds]);

  const previewRestaurants = useMemo(() => {
    const hidden = new Set(draftLayout.hiddenRestaurantIds);
    const filtered = availableRestaurants.filter((r) => !hidden.has(r.id));
    return applySavedOrder(filtered, draftLayout.restaurantOrder, (r) => r.id).slice(0, 4);
  }, [availableRestaurants, draftLayout.restaurantOrder, draftLayout.hiddenRestaurantIds]);

  const previewBanners = useMemo(() => {
    const hidden = new Set(draftLayout.hiddenBannerIds);
    const filtered = availableBanners.filter((b) => !hidden.has(String(b.id)));
    return applySavedOrder(filtered, draftLayout.bannerOrder, (b) => String(b.id));
  }, [availableBanners, draftLayout.bannerOrder, draftLayout.hiddenBannerIds]);

  const previewNavItems = useMemo(() => {
    return draftLayout.bottomNav.filter(
      (nav) => ESSENTIAL_BOTTOM_NAV_ITEMS.has(nav.id) || nav.visible !== false
    );
  }, [draftLayout.bottomNav]);

  if (!canCustomize) {
    return (
      <section
        id="nuvvo-smart-app-customizer"
        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm flex items-center gap-3"
      >
        <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50">Nuvvo Smart App Customizer</h4>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Restricted to authorized Admin and Super Admin sessions only.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      id="nuvvo-smart-app-customizer"
      data-testid="nuvvo-smart-app-customizer"
      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-5 text-left"
    >
      {/* Header & Status */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm sm:text-base font-black text-zinc-900 dark:text-zinc-50">
                Nuvvo Smart App Customizer
              </h4>
              <span
                className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full ${
                  hasUnpublishedChanges
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                {hasUnsavedEditorEdits
                  ? 'Unsaved Edits'
                  : hasUnpublishedChanges
                  ? 'Private Draft Saved'
                  : `Live Published (v${publishedRevision})`}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Reorder Home sections, categories, restaurants, banners, and bottom tabs. Drafts stay private until published.
            </p>
          </div>
        </div>

        {/* History & Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo last layout change"
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo layout change"
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>
          <button
            type="button"
            onClick={handleCancelChanges}
            disabled={!hasUnsavedEditorEdits}
            title="Discard unsaved editor changes"
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={handleRestorePrevious}
            disabled={!previousSnapshot}
            title="Load previously published layout"
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Restore Previous</span>
          </button>
          <button
            type="button"
            onClick={handleRestoreOriginal}
            title="Load default Nuvvo layout"
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Original Layout</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : feedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {feedback.hasConflict && (
              <button
                type="button"
                onClick={loadCustomizerState}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reload Latest</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss customizer message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Editor + Preview Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Scope Tabs & Sortable Controls */}
        <div className="xl:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'sections', label: 'Home Sections' },
                { id: 'categories', label: 'Categories' },
                { id: 'restaurants', label: 'Restaurants' },
                { id: 'banners', label: 'Banners' },
                { id: 'bottom_nav', label: 'Bottom Nav' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`customizer-tab-${tab.id}`}
                onClick={() => setScope(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  scope === tab.id
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 hover:border-orange-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bg-slate-50/70 dark:bg-zinc-950/40 border border-slate-200 dark:border-zinc-800 rounded-2xl p-3 space-y-2 max-h-[420px] overflow-y-auto">
            {loadingState ? (
              <p className="text-center py-8 text-xs font-bold text-zinc-400">Loading layout controls...</p>
            ) : currentRows.length === 0 ? (
              <p className="text-center py-8 text-xs font-bold text-zinc-400">
                No active items found in this group yet.
              </p>
            ) : (
              currentRows.map((row, idx) => (
                <div
                  key={row.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== idx) {
                      handleReorderRows(dragIndex, idx);
                    }
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  data-testid={`customizer-row-${scope}-${row.id}`}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border bg-white dark:bg-zinc-900 transition ${
                    dragOverIndex === idx && dragIndex !== idx
                      ? 'border-orange-500 ring-2 ring-orange-500/20'
                      : 'border-slate-200 dark:border-zinc-800'
                  } ${!row.visible ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="text-zinc-400 hover:text-zinc-600 cursor-grab active:cursor-grabbing shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-zinc-800 text-[10px] font-black text-zinc-500 flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                          {row.title}
                        </p>
                        {row.essential && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 inline-flex items-center gap-0.5 shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            Protected
                          </span>
                        )}
                      </div>
                      {row.subtitle && (
                        <p className="text-[10px] text-zinc-400 truncate">{row.subtitle}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReorderRows(idx, idx - 1)}
                      disabled={idx === 0}
                      title="Move up"
                      aria-label={`Move ${row.title} up`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorderRows(idx, idx + 1)}
                      disabled={idx === currentRows.length - 1}
                      title="Move down"
                      aria-label={`Move ${row.title} down`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleRowVisibility(row)}
                      disabled={Boolean(row.essential)}
                      title={
                        row.essential
                          ? 'Essential item is locked visible'
                          : row.visible
                          ? 'Hide from Customer App'
                          : 'Show in Customer App'
                      }
                      aria-label={row.visible ? `Hide ${row.title}` : `Show ${row.title}`}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                        row.visible
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-zinc-500'
                      }`}
                    >
                      {row.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{row.visible ? 'Shown' : 'Hidden'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Save Draft & Publish Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={loadCustomizerState}
              disabled={loadingState}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingState ? 'animate-spin' : ''}`} />
              <span>Sync Latest</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="customizer-save-draft-btn"
                onClick={handleSaveDraft}
                disabled={savingDraft || publishing}
                className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingDraft ? 'Saving Draft...' : 'Save Draft'}</span>
              </button>
              <button
                type="button"
                data-testid="customizer-publish-btn"
                onClick={handleConfirmPublish}
                disabled={publishing || savingDraft}
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm shadow-orange-600/20 cursor-pointer disabled:opacity-50"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{publishing ? 'Publishing...' : 'Save & Publish'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Mobile & Desktop Live Layout Preview */}
        <div className="xl:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-orange-500" />
              Live Customer Preview
            </span>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                  previewDevice === 'mobile'
                    ? 'bg-white dark:bg-zinc-900 text-orange-600 shadow-2xs'
                    : 'text-zinc-500'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                  previewDevice === 'desktop'
                    ? 'bg-white dark:bg-zinc-900 text-orange-600 shadow-2xs'
                    : 'text-zinc-500'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-3 flex justify-center">
            <div
              className={`bg-slate-50 dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 rounded-2xl shadow-md overflow-hidden flex flex-col transition-all ${
                previewDevice === 'mobile' ? 'w-full max-w-[330px]' : 'w-full'
              }`}
            >
              <div className="p-3 space-y-2.5 max-h-[370px] overflow-y-auto flex-1">
                {draftLayout.homeSections.map((sec) => {
                  const isEssential = ESSENTIAL_HOME_SECTIONS.has(sec.id);
                  if (!isEssential && sec.visible === false) return null;

                  if (sec.id === 'header') {
                    return (
                      <div key="prev-header" className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200/70 dark:border-zinc-800">
                        <div className="flex items-center gap-1.5">
                          <span className="w-6 h-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                            <MapPin className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="text-[9px] font-black uppercase text-orange-600">Delivery To</p>
                            <p className="text-[10px] font-bold text-zinc-800 dark:text-zinc-200">Chirala Town</p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] font-black">
                          Nuvvo
                        </span>
                      </div>
                    );
                  }

                  if (sec.id === 'search') {
                    return (
                      <div key="prev-search" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] text-zinc-400">
                        <Search className="w-3 h-3" />
                        <span>Search kitchens or dishes...</span>
                      </div>
                    );
                  }

                  if (sec.id === 'banners') {
                    const topBanner = previewBanners[0];
                    return (
                      <div key="prev-banners" className="rounded-xl p-2.5 bg-gradient-to-r from-zinc-900 to-orange-950 text-white">
                        <p className="text-[9px] font-black uppercase tracking-wider text-orange-300">
                          Spotlight Banners ({previewBanners.length})
                        </p>
                        <p className="text-[11px] font-black truncate mt-0.5">
                          {topBanner ? topBanner.title : 'No active banners visible'}
                        </p>
                      </div>
                    );
                  }

                  if (sec.id === 'diet_categories') {
                    return (
                      <div key="prev-cats" className="space-y-1.5">
                        <p className="text-[9px] font-black uppercase text-zinc-400">
                          Categories ({previewCategories.length})
                        </p>
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                          {previewCategories.map((c) => (
                            <span
                              key={c.id}
                              className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] font-bold shrink-0"
                            >
                              {c.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  if (sec.id === 'offers') {
                    return (
                      <div key="prev-offers" className="rounded-xl p-2 bg-orange-50 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-900/50 flex items-center justify-between text-[10px] font-bold text-orange-700 dark:text-orange-300">
                        <span className="inline-flex items-center gap-1">
                          <Tag className="w-3 h-3" /> Available Offers
                        </span>
                        <span>{(couponsList || []).length} active</span>
                      </div>
                    );
                  }

                  if (sec.id === 'recommended') {
                    return (
                      <div key="prev-rec" className="rounded-xl p-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-between text-[10px] font-bold">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-orange-500" /> Recommended Kitchens
                        </span>
                        <span className="text-zinc-400">{previewRestaurants.slice(0, 2).map((r) => r.name).join(', ') || 'Auto'}</span>
                      </div>
                    );
                  }

                  return (
                    <div key="prev-rests" className="space-y-1.5">
                      <p className="text-[9.5px] font-black uppercase text-zinc-500 flex items-center gap-1">
                        <Store className="w-3 h-3 text-orange-500" />
                        Restaurants ({previewRestaurants.length} shown)
                      </p>
                      <div className={`grid gap-1.5 ${previewDevice === 'desktop' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        {previewRestaurants.length === 0 ? (
                          <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] text-zinc-400">
                            Restaurants directory ready
                          </div>
                        ) : (
                          previewRestaurants.map((rest) => (
                            <div
                              key={rest.id}
                              className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-between gap-2"
                            >
                              <span className="text-[10.5px] font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                                {rest.name}
                              </span>
                              <span className="text-[9.5px] font-bold text-amber-600 shrink-0">
                                ★ {rest.rating || 'New'}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Preview Bottom Nav */}
              <div className="border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-1.5 flex items-center justify-around">
                {previewNavItems.map((nav) => {
                  const Icon =
                    nav.id === 'home'
                      ? HomeIcon
                      : nav.id === 'cart'
                      ? ShoppingBag
                      : nav.id === 'orders'
                      ? Clock
                      : nav.id === 'account'
                      ? UserIcon
                      : Building;
                  return (
                    <div key={nav.id} className="flex flex-col items-center gap-0.5 text-[9px] font-bold text-zinc-600 dark:text-zinc-300">
                      <Icon className="w-3.5 h-3.5 text-orange-600" />
                      <span className="truncate max-w-[54px]">{nav.label.split(' ')[0]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
