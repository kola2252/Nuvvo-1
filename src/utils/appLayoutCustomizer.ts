/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared normalization, validation, and defaults for Nuvvo Smart App Customizer.
 * Used identically on both server (Express) and client (React) to guarantee zero
 * duplicate sections, protected essential navigation/ordering, and lossless defaults.
 */

import type {
  AppLayoutConfig,
  BottomNavItemId,
  BottomNavLayoutItem,
  HomeSectionId,
  HomeSectionLayoutItem,
} from '../types';

export const ESSENTIAL_HOME_SECTIONS: ReadonlySet<HomeSectionId> = new Set([
  'header',
  'restaurants',
]);

export const ESSENTIAL_BOTTOM_NAV_ITEMS: ReadonlySet<BottomNavItemId> = new Set([
  'home',
  'cart',
  'orders',
]);

export const DEFAULT_HOME_SECTIONS: HomeSectionLayoutItem[] = [
  { id: 'header', label: 'Top Location & Brand Bar', visible: true, essential: true },
  { id: 'search', label: 'Search & Voice Bar', visible: true, essential: false },
  { id: 'banners', label: 'Spotlight Banners Carousel', visible: true, essential: false },
  { id: 'diet_categories', label: 'Diet Mode, Categories & Filters', visible: true, essential: false },
  { id: 'offers', label: 'Available Offers Strip', visible: true, essential: false },
  { id: 'recommended', label: 'Recommended Restaurants', visible: true, essential: false },
  { id: 'restaurants', label: 'Primary Restaurants Directory', visible: true, essential: true },
];

export const DEFAULT_BOTTOM_NAV_ITEMS: BottomNavLayoutItem[] = [
  { id: 'home', label: 'Home', visible: true, essential: true },
  { id: 'cart', label: 'Cart', visible: true, essential: true },
  { id: 'orders', label: 'Orders', visible: true, essential: true },
  { id: 'account', label: 'Settings / Account', visible: true, essential: false },
  { id: 'franchise', label: 'Franchise', visible: true, essential: false },
];

export function createDefaultAppLayout(revision = 0): AppLayoutConfig {
  return {
    version: 1,
    revision,
    updatedAt: new Date(0).toISOString(),
    homeSections: DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })),
    categoryOrder: [],
    hiddenCategoryIds: [],
    restaurantOrder: [],
    hiddenRestaurantIds: [],
    bannerOrder: [],
    hiddenBannerIds: [],
    bottomNav: DEFAULT_BOTTOM_NAV_ITEMS.map((b) => ({ ...b })),
  };
}

function dedupeStringIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input) {
    const clean = String(raw || '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function normalizeAppLayoutConfig(raw: any): AppLayoutConfig {
  const defaults = createDefaultAppLayout(0);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  // 1. Normalize & deduplicate Home Sections while preserving all known sections
  const homeDefaultById = new Map(DEFAULT_HOME_SECTIONS.map((s) => [s.id, s]));
  const seenHome = new Set<HomeSectionId>();
  const normalizedHome: HomeSectionLayoutItem[] = [];

  if (Array.isArray(raw.homeSections)) {
    for (const item of raw.homeSections) {
      const id = String(item?.id || '').trim() as HomeSectionId;
      const base = homeDefaultById.get(id);
      if (!base || seenHome.has(id)) continue;
      seenHome.add(id);
      const essential = ESSENTIAL_HOME_SECTIONS.has(id);
      normalizedHome.push({
        id,
        label: base.label,
        essential,
        visible: essential ? true : item?.visible !== false,
      });
    }
  }
  for (const base of DEFAULT_HOME_SECTIONS) {
    if (!seenHome.has(base.id)) {
      normalizedHome.push({ ...base });
    }
  }

  // 2. Normalize & deduplicate Bottom Nav while protecting essential ordering/navigation items
  const navDefaultById = new Map(DEFAULT_BOTTOM_NAV_ITEMS.map((b) => [b.id, b]));
  const seenNav = new Set<BottomNavItemId>();
  const normalizedNav: BottomNavLayoutItem[] = [];

  if (Array.isArray(raw.bottomNav)) {
    for (const item of raw.bottomNav) {
      const id = String(item?.id || '').trim() as BottomNavItemId;
      const base = navDefaultById.get(id);
      if (!base || seenNav.has(id)) continue;
      seenNav.add(id);
      const essential = ESSENTIAL_BOTTOM_NAV_ITEMS.has(id);
      normalizedNav.push({
        id,
        label: base.label,
        essential,
        visible: essential ? true : item?.visible !== false,
      });
    }
  }
  for (const base of DEFAULT_BOTTOM_NAV_ITEMS) {
    if (!seenNav.has(base.id)) {
      normalizedNav.push({ ...base });
    }
  }

  // 3. Deduplicate order & hidden ID arrays (never allowing 'cat_all' / 'All' to be hidden)
  const categoryOrder = dedupeStringIds(raw.categoryOrder);
  const hiddenCategoryIds = dedupeStringIds(raw.hiddenCategoryIds).filter(
    (id) => id.toLowerCase() !== 'cat_all' && id.toLowerCase() !== 'all'
  );
  const restaurantOrder = dedupeStringIds(raw.restaurantOrder);
  const hiddenRestaurantIds = dedupeStringIds(raw.hiddenRestaurantIds);
  const bannerOrder = dedupeStringIds(raw.bannerOrder);
  const hiddenBannerIds = dedupeStringIds(raw.hiddenBannerIds);

  return {
    version: 1,
    revision: Number.isFinite(Number(raw.revision)) ? Math.max(0, Number(raw.revision)) : 0,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : defaults.updatedAt,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    homeSections: normalizedHome,
    categoryOrder,
    hiddenCategoryIds,
    restaurantOrder,
    hiddenRestaurantIds,
    bannerOrder,
    hiddenBannerIds,
    bottomNav: normalizedNav,
  };
}

/**
 * Orders an arbitrary array of records by a saved ID sequence while appending any new items
 * at the end in their natural server order (prevents hidden or lost new records).
 */
export function applySavedOrder<T>(
  items: T[],
  orderedIds: string[],
  getId: (item: T) => string
): T[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) return items;

  const rankMap = new Map<string, number>();
  orderedIds.forEach((id, idx) => {
    const key = String(id || '').trim();
    if (key && !rankMap.has(key)) {
      rankMap.set(key, idx);
    }
  });

  return items
    .map((item, originalIndex) => ({
      item,
      originalIndex,
      rank: rankMap.has(getId(item)) ? rankMap.get(getId(item))! : Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.item);
}

export function areLayoutsEquivalent(a: AppLayoutConfig | null | undefined, b: AppLayoutConfig | null | undefined): boolean {
  if (!a || !b) return false;
  const na = normalizeAppLayoutConfig(a);
  const nb = normalizeAppLayoutConfig(b);
  return (
    JSON.stringify(na.homeSections) === JSON.stringify(nb.homeSections) &&
    JSON.stringify(na.categoryOrder) === JSON.stringify(nb.categoryOrder) &&
    JSON.stringify(na.hiddenCategoryIds) === JSON.stringify(nb.hiddenCategoryIds) &&
    JSON.stringify(na.restaurantOrder) === JSON.stringify(nb.restaurantOrder) &&
    JSON.stringify(na.hiddenRestaurantIds) === JSON.stringify(nb.hiddenRestaurantIds) &&
    JSON.stringify(na.bannerOrder) === JSON.stringify(nb.bannerOrder) &&
    JSON.stringify(na.hiddenBannerIds) === JSON.stringify(nb.hiddenBannerIds) &&
    JSON.stringify(na.bottomNav) === JSON.stringify(nb.bottomNav)
  );
}
