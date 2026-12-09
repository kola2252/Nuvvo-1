import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  Search,
  Star,
  Clock,
  MapPin,
  Heart,
  Share2,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  ShoppingBag,
  ArrowRight,
  Tag,
  RotateCcw,
  Sparkles,
  Check,
  X,
  Leaf,
  Calendar,
  AlertTriangle,
  Info,
  Bookmark,
  Phone,
  Store,
  SlidersHorizontal,
} from 'lucide-react';
import LazyImage from './LazyImage';
import { FoodItem, Restaurant } from '../types';
import {
  getVegMode,
  setVegMode,
  VEG_MODE_EVENT,
  getPreferredScheduleMode,
  formatTime12h,
  getClosingSoonMinutes,
} from '../utils/customerPreferences';
import { useHorizontalSwipe } from '../utils/useHorizontalSwipe';
import { filterValidCouponsForContext, formatOfferBadgeText } from '../utils/offers';
import { getNuvvoOperationalStatus } from '../utils/operatingHours';

interface RestaurantMenuViewProps {
  restaurant: Restaurant;
  initialDishQuery?: string;
  onBack: () => void;
}

type MenuDietFilter = 'all' | 'veg' | 'egg' | 'non-veg';

const MENU_COPY: Record<'en' | 'te' | 'hi', Record<string, string>> = {
  en: {
    back: 'Restaurants',
    searchPlaceholder: 'Search inside',
    all: 'All',
    veg: 'Veg',
    egg: 'Egg',
    nonVeg: 'Non-Veg',
    recommended: 'Recommended',
    orderAgain: 'Previously Ordered',
    menu: 'Menu',
    viewCart: 'View Cart',
    item: 'Item',
    items: 'Items',
    add: 'ADD',
    unavailable: 'Unavailable',
    closed: 'Closed',
    more: 'more',
    less: 'Show less',
    bestseller: 'Bestseller',
    emptyCatalogTitle: 'No dishes added yet',
    emptyCatalogDesc: 'This kitchen has not published menu items yet.',
    emptyFilterTitle: 'No matching dishes',
    emptyFilterDesc: 'Try clearing search or switching dietary filters.',
    clearFilters: 'Clear Filters',
    shareCopied: 'Item link copied!',
    restCopied: 'Restaurant link copied!',
    menuJumpTitle: 'Jump to Category',
    customisable: 'Customisable',
    kitchenClosedBanner: 'Currently not accepting new orders',
    offersTitle: 'Available Offers',
    newBadge: 'New',
    mins: 'mins',
    kmAway: 'km',
    vegMode: 'Veg Mode',
    closingSoonAlert: 'Closing soon — orders close in',
    closesAt: 'Closes at',
    scheduledActive: 'Scheduled delivery mode active — select your time slot in Cart.',
    infoLabel: 'Restaurant Info',
    ordersCompleted: 'Orders',
    highlyReordered: 'Highly Reordered',
    bookmark: 'Bookmark',
    phoneLabel: 'Contact Number',
    hoursLabel: 'Opening Hours',
    addressLabel: 'Address',
    cuisinesLabel: 'Cuisines',
    scheduleLabel: 'Open Days',
    statusLabel: 'Kitchen Status',
    closeInfo: 'Close',
    filters: 'Filters',
    availableDishesLabel: 'available items',
    sortBy: 'Sort By',
    recommendedSort: 'Recommended',
    priceLowHigh: 'Price: Low to High',
    priceHighLow: 'Price: High to Low',
    topRatedSort: 'Top Rated',
    bestsellersOnly: 'Bestsellers Only',
    under250Only: 'Under ₹250',
  },
  te: {
    back: 'రెస్టారెంట్లు',
    searchPlaceholder: 'మెనూలో వెతకండి:',
    all: 'అన్నీ',
    veg: 'వెజ్',
    egg: 'ఎగ్',
    nonVeg: 'నాన్-వెజ్',
    recommended: 'సిఫార్సు చేసినవి',
    orderAgain: 'గతంలో ఆర్డర్ చేసినవి',
    menu: 'మెనూ',
    viewCart: 'కార్ట్ చూడండి',
    item: 'ఐటెమ్',
    items: 'ఐటెమ్స్',
    add: 'ADD',
    unavailable: 'లభ్యం లేదు',
    closed: 'మూసి ఉంది',
    more: 'మరింత',
    less: 'తగ్గించు',
    bestseller: 'బెస్ట్ సెల్లర్',
    emptyCatalogTitle: 'ఇంకా వంటకాలు లేవు',
    emptyCatalogDesc: 'ఈ రెస్టారెంట్ ఇంకా మెనూ ఐటెమ్స్ జోడించలేదు.',
    emptyFilterTitle: 'సరిపోయే వంటకాలు లేవు',
    emptyFilterDesc: 'సెర్చ్ లేదా ఫిల్టర్ మార్చి ప్రయత్నించండి.',
    clearFilters: 'ఫిల్టర్స్ తీసివేయండి',
    shareCopied: 'లింక్ కాపీ చేయబడింది!',
    restCopied: 'రెస్టారెంట్ లింక్ కాపీ చేయబడింది!',
    menuJumpTitle: 'కేటగిరీకి వెళ్ళండి',
    customisable: 'కస్టమైజ్ చేయవచ్చు',
    kitchenClosedBanner: 'ప్రస్తుతం కొత్త ఆర్డర్లు స్వీకరించబడవు',
    offersTitle: 'అందుబాటులో ఉన్న ఆఫర్లు',
    newBadge: 'కొత్తది',
    mins: 'నిమిషాలు',
    kmAway: 'కి.మీ',
    vegMode: 'వెజ్ మోడ్',
    closingSoonAlert: 'త్వరలో మూసివేయబడుతుంది — ఆర్డర్లు ముగిసే సమయం',
    closesAt: 'మూసివేత సమయం',
    scheduledActive: 'షెడ్యూల్డ్ డెలివరీ ఎంచుకోబడింది — కార్ట్‌లో సమయాన్ని ఎంచుకోండి.',
    infoLabel: 'రెస్టారెంట్ వివరాలు',
    ordersCompleted: 'ఆర్డర్లు',
    highlyReordered: 'ఎక్కువగా ఆర్డర్ చేసినది',
    bookmark: 'బుక్‌మార్క్',
    phoneLabel: 'ఫోన్ నంబర్',
    hoursLabel: 'తెరిచే సమయాలు',
    addressLabel: 'చిరునామా',
    cuisinesLabel: 'వంటకాలు',
    scheduleLabel: 'తెరిచి ఉండే రోజులు',
    statusLabel: 'రెస్టారెంట్ స్థితి',
    closeInfo: 'మూసివేయండి',
    filters: 'ఫిల్టర్స్',
    availableDishesLabel: 'వంటకాలు',
    sortBy: 'వరుస క్రమం',
    recommendedSort: 'సిఫార్సు',
    priceLowHigh: 'ధర: తక్కువ నుండి ఎక్కువ',
    priceHighLow: 'ధర: ఎక్కువ నుండి తక్కువ',
    topRatedSort: 'అత్యధిక రేటింగ్',
    bestsellersOnly: 'బెస్ట్ సెల్లర్స్ మాత్రమే',
    under250Only: '₹250 లోపు',
  },
  hi: {
    back: 'रेस्तरां',
    searchPlaceholder: 'मेनू में खोजें:',
    all: 'सभी',
    veg: 'वेज',
    egg: 'एग',
    nonVeg: 'नॉन-वेज',
    recommended: 'सिफारिश की गई',
    orderAgain: 'पहले ऑर्डर किया गया',
    menu: 'मेनू',
    viewCart: 'कार्ट देखें',
    item: 'आइटम',
    items: 'आइटम्स',
    add: 'ADD',
    unavailable: 'उपलब्ध नहीं',
    closed: 'बंद है',
    more: 'अधिक',
    less: 'कम दिखाएं',
    bestseller: 'बेस्टसेलर',
    emptyCatalogTitle: 'अभी कोई व्यंजन नहीं है',
    emptyCatalogDesc: 'इस रेस्तरां ने अभी मेनू आइटम नहीं जोड़े हैं।',
    emptyFilterTitle: 'कोई व्यंजन नहीं मिला',
    emptyFilterDesc: 'कृपया खोज या फ़िल्टर बदलकर देखें।',
    clearFilters: 'फ़िल्टर हटाएं',
    shareCopied: 'लिंक कॉपी हो गया!',
    restCopied: 'रेस्तरां लिंक कॉपी हो गया!',
    menuJumpTitle: 'श्रेणी चुनें',
    customisable: 'कस्टमाइज़ेबल',
    kitchenClosedBanner: 'अभी नए ऑर्डर स्वीकार नहीं किए जा रहे हैं',
    offersTitle: 'उपलब्ध ऑफ़र',
    newBadge: 'नया',
    mins: 'मिनट',
    kmAway: 'किमी',
    vegMode: 'वेज मोड',
    closingSoonAlert: 'जल्द बंद होगा — ऑर्डर बंद होने में',
    closesAt: 'बंद होने का समय',
    scheduledActive: 'शेड्यूल्ड बुकिंग चालू है — कार्ट में डिलीवरी समय चुनें।',
    infoLabel: 'रेस्तरां जानकारी',
    ordersCompleted: 'ऑर्डर',
    highlyReordered: 'अधिक रीऑर्डर किया गया',
    bookmark: 'बुकमार्क',
    phoneLabel: 'फ़ोन नंबर',
    hoursLabel: 'खुलने का समय',
    addressLabel: 'पता',
    cuisinesLabel: 'व्यंजन',
    scheduleLabel: 'खुले दिन',
    statusLabel: 'रेस्तरां स्थिति',
    closeInfo: 'बंद करें',
    filters: 'फ़िल्टर',
    availableDishesLabel: 'उपलब्ध व्यंजन',
    sortBy: 'क्रम से लगाएं',
    recommendedSort: 'सिफारिश',
    priceLowHigh: 'कीमत: कम से ज्यादा',
    priceHighLow: 'कीमत: ज्यादा से कम',
    topRatedSort: 'टॉप रेटेड',
    bestsellersOnly: 'केवल बेस्टसेलर',
    under250Only: '₹250 के अंदर',
  },
};

export function isEggDish(item: FoodItem): boolean {
  const indicator = (item.vegIndicator as string | undefined)?.toLowerCase();
  if (indicator === 'egg') return true;
  const haystack = `${item.name || ''} ${item.subcategory || ''} ${item.category || ''}`;
  return /\b(egg|eggs|omelette|omlet|anda|bhurji)\b/i.test(haystack);
}

function DietaryMark({ type }: { type: 'veg' | 'egg' | 'non-veg' }) {
  if (type === 'veg') {
    return (
      <span
        aria-label="Vegetarian"
        className="w-4 h-4 rounded-[4px] border-[1.5px] border-emerald-600 flex items-center justify-center shrink-0 bg-white dark:bg-zinc-900"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-600" />
      </span>
    );
  }
  if (type === 'egg') {
    return (
      <span
        aria-label="Contains Egg"
        className="w-4 h-4 rounded-[4px] border-[1.5px] border-amber-600 flex items-center justify-center shrink-0 bg-white dark:bg-zinc-900"
      >
        <span className="w-2 h-2 rounded-full bg-amber-500" />
      </span>
    );
  }
  return (
    <span
      aria-label="Non-Vegetarian"
      className="w-4 h-4 rounded-[4px] border-[1.5px] border-rose-600 flex items-center justify-center shrink-0 bg-white dark:bg-zinc-900"
    >
      <span
        className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-rose-600"
      />
    </span>
  );
}

export default function RestaurantMenuView({
  restaurant,
  initialDishQuery = '',
  onBack,
}: RestaurantMenuViewProps) {
  const {
    user,
    foodCatalog,
    cart,
    addToCart,
    updateCartQuantity,
    setSelectedFoodItem,
    favoriteFoods,
    toggleFavoriteFood,
    bookmarkedFoods,
    toggleBookmarkFood,
    favoriteRestaurants,
    toggleFavoriteRestaurant,
    orders,
    setCurrentPage,
    language,
    getRestaurantOpenStatus,
    storeOperationsConfig,
    couponsList,
    applyCouponCode,
    appliedCoupon,
  } = useApp();

  const copy = MENU_COPY[language] || MENU_COPY.en;
  const offersStripSwipe = useHorizontalSwipe(220);
  const dietFilterSwipe = useHorizontalSwipe(180);

  const [menuSearch, setMenuSearch] = useState(initialDishQuery);
  const [vegMode, setVegModeState] = useState<boolean>(() => getVegMode(user?.id));
  const [dietFilter, setDietFilter] = useState<MenuDietFilter>(() =>
    getVegMode(user?.id) ? 'veg' : 'all'
  );
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [expandedDescriptions, setExpandedDescriptions] = useState<Record<string, boolean>>({});
  const [showMenuSheet, setShowMenuSheet] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [menuSort, setMenuSort] = useState<'recommended' | 'price-asc' | 'price-desc' | 'rating'>('recommended');
  const [bestsellersOnly, setBestsellersOnly] = useState(false);
  const [under250Only, setUnder250Only] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [, setClockTick] = useState(0);
  const isScheduledMode = getPreferredScheduleMode() === 'SCHEDULED';

  useEffect(() => {
    const id = setInterval(() => setClockTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [restaurant.id]);

  useEffect(() => {
    setMenuSearch(initialDishQuery);
  }, [initialDishQuery]);

  useEffect(() => {
    const syncVeg = getVegMode(user?.id);
    setVegModeState(syncVeg);
    setDietFilter(syncVeg ? 'veg' : 'all');
  }, [user?.id]);

  useEffect(() => {
    const onVegChange = (e: Event) => {
      const enabled = Boolean((e as CustomEvent<{ enabled?: boolean }>).detail?.enabled);
      setVegModeState(enabled);
      setDietFilter(enabled ? 'veg' : 'all');
    };
    window.addEventListener(VEG_MODE_EVENT, onVegChange as EventListener);
    return () => window.removeEventListener(VEG_MODE_EVENT, onVegChange as EventListener);
  }, []);

  const handleToggleVegMode = () => {
    const next = !vegMode;
    setVegMode(user?.id, next);
    setVegModeState(next);
    setDietFilter(next ? 'veg' : 'all');
  };

  const handleSelectDietFilter = (nextDiet: MenuDietFilter) => {
    setDietFilter(nextDiet);
    if (nextDiet === 'veg') {
      setVegMode(user?.id, true);
      setVegModeState(true);
    } else if (vegMode) {
      setVegMode(user?.id, false);
      setVegModeState(false);
    }
  };

  // Signal floating AI/WhatsApp widgets so bottom Menu + View Cart bars never collide
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('nuvvo:restaurant-menu-state', { detail: { active: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent('nuvvo:restaurant-menu-state', { detail: { active: false } }));
    };
  }, []);

  const nuvvoStatus = getNuvvoOperationalStatus(storeOperationsConfig);
  const restStatus = getRestaurantOpenStatus(restaurant);
  const isRestaurantOpen = restStatus.status === 'open';
  const isOrderingAvailable = nuvvoStatus.isOpen && isRestaurantOpen;
  const closingSoonMins = getClosingSoonMinutes(restaurant, restStatus);
  const isFavRest = Array.isArray(favoriteRestaurants) && favoriteRestaurants.includes(restaurant.id);

  // Strictly isolated items belonging ONLY to this restaurant
  const restaurantItems = useMemo(() => {
    const safeCatalog = Array.isArray(foodCatalog) ? foodCatalog : [];
    return safeCatalog.filter((item) => item.restaurantId === restaurant.id);
  }, [foodCatalog, restaurant.id]);

  const availableItemCount = useMemo(
    () => restaurantItems.filter((item) => item.isAvailable !== false && item.is_available !== false).length,
    [restaurantItems]
  );

  const validAdminOffers = useMemo(
    () =>
      filterValidCouponsForContext(couponsList, {
        restaurantId: restaurant.id,
        foodIds: restaurantItems.map((i) => String(i.id)),
      }),
    [couponsList, restaurant.id, restaurantItems]
  );

  // Real non-cancelled order counts for restaurant and each dish
  const { restaurantOrderCount, dishOrderCounts } = useMemo(() => {
    const safeOrders = Array.isArray(orders) ? orders : [];
    const restDishIds = new Set(restaurantItems.map((i) => i.id));
    let restCount = 0;
    const perDish = new Map<string, number>();

    for (const order of safeOrders) {
      if (!order || order.status === 'cancelled' || order.status === 'rejected') continue;
      const orderItems = Array.isArray(order.items) ? order.items : [];
      const matchesRest =
        order.restaurantId === restaurant.id ||
        orderItems.some((ci) => ci?.foodItem?.id && restDishIds.has(ci.foodItem.id));

      if (matchesRest) {
        restCount += 1;
      }

      for (const ci of orderItems) {
        const dId = ci?.foodItem?.id;
        if (!dId) continue;
        if (restDishIds.has(dId) || order.restaurantId === restaurant.id) {
          perDish.set(dId, (perDish.get(dId) || 0) + Math.max(1, Number(ci?.quantity || 1)));
        }
      }
    }

    return { restaurantOrderCount: restCount, dishOrderCounts: perDish };
  }, [orders, restaurant.id, restaurantItems]);

  // Cart totals & per-dish quantity lookup
  const cartItemMap = useMemo(() => {
    const map = new Map<string, number>();
    const safeCart = Array.isArray(cart) ? cart : [];
    for (const c of safeCart) {
      if (c?.foodItem?.id) {
        map.set(c.foodItem.id, (map.get(c.foodItem.id) || 0) + (c.quantity || 0));
      }
    }
    return map;
  }, [cart]);

  const { totalCartCount, cartSubtotal } = useMemo(() => {
    const safeCart = Array.isArray(cart) ? cart : [];
    let count = 0;
    let total = 0;
    for (const c of safeCart) {
      const qty = Number(c?.quantity || 0);
      const unitPrice =
        c?.foodItem?.discountPrice && c.foodItem.discountPrice < c.foodItem.price
          ? c.foodItem.discountPrice
          : Number(c?.foodItem?.price || 0);
      count += qty;
      total += qty * unitPrice;
    }
    return { totalCartCount: count, cartSubtotal: total };
  }, [cart]);

  // Helper to apply search + dietary filter
  const matchesFilters = (item: FoodItem): boolean => {
    const isEgg = isEggDish(item);
    if (dietFilter === 'veg') {
      if (item.vegIndicator !== 'veg' || isEgg) return false;
    } else if (dietFilter === 'egg') {
      if (!isEgg) return false;
    } else if (dietFilter === 'non-veg') {
      if (item.vegIndicator !== 'non-veg') return false;
    }

    const effectivePrice =
      item.discountPrice && item.discountPrice < item.price ? item.discountPrice : item.price;

    if (bestsellersOnly && !item.isBestSeller) return false;
    if (under250Only && effectivePrice > 250) return false;

    if (menuSearch.trim()) {
      const q = menuSearch.trim().toLowerCase();
      const hitName = (item.name || '').toLowerCase().includes(q);
      const hitDesc = (item.description || '').toLowerCase().includes(q);
      const hitCat = (item.category || '').toLowerCase().includes(q);
      const hitSub = (item.subcategory || '').toLowerCase().includes(q);
      if (!hitName && !hitDesc && !hitCat && !hitSub) return false;
    }
    return true;
  };

  const filteredItems = useMemo(() => {
    const base = restaurantItems.filter(matchesFilters);
    if (menuSort === 'recommended') return base;
    return [...base].sort((a, b) => {
      const pa = a.discountPrice && a.discountPrice < a.price ? a.discountPrice : a.price;
      const pb = b.discountPrice && b.discountPrice < b.price ? b.discountPrice : b.price;
      if (menuSort === 'price-asc') return pa - pb;
      if (menuSort === 'price-desc') return pb - pa;
      if (menuSort === 'rating') return (b.rating || 0) - (a.rating || 0);
      return 0;
    });
  }, [restaurantItems, dietFilter, menuSearch, bestsellersOnly, under250Only, menuSort]);

  // Previous Orders from actual user orders matching this restaurant
  const previousOrderedItems = useMemo(() => {
    const safeOrders = Array.isArray(orders) ? orders : [];
    if (safeOrders.length === 0 || restaurantItems.length === 0) return [];
    const liveItemById = new Map<string, FoodItem>();
    for (const item of restaurantItems) {
      liveItemById.set(item.id, item);
    }

    const seenIds = new Set<string>();
    const results: FoodItem[] = [];

    for (const order of safeOrders) {
      if (!order || order.status === 'cancelled' || order.status === 'rejected') continue;
      const orderItems = Array.isArray(order.items) ? order.items : [];
      const orderMatchesRest =
        order.restaurantId === restaurant.id ||
        orderItems.some((ci) => ci?.foodItem?.id && liveItemById.has(ci.foodItem.id));

      if (!orderMatchesRest) continue;

      for (const ci of orderItems) {
        const id = ci?.foodItem?.id;
        if (!id || seenIds.has(id)) continue;
        const liveDish = liveItemById.get(id);
        if (liveDish && matchesFilters(liveDish)) {
          seenIds.add(id);
          results.push(liveDish);
        }
      }
      if (results.length >= 8) break;
    }
    return results;
  }, [orders, restaurant.id, restaurantItems, dietFilter, menuSearch]);

  // Recommended items from actual restaurant catalog
  const recommendedItems = useMemo(() => {
    return filteredItems
      .filter(
        (item) =>
          Boolean(item.isBestSeller) ||
          Boolean(item.isTrending) ||
          (typeof item.rating === 'number' && item.rating >= 4.3)
      )
      .slice(0, 8);
  }, [filteredItems]);

  // Group all filtered items by Category -> Subcategory
  const categorySections = useMemo(() => {
    const groups = new Map<string, FoodItem[]>();
    for (const item of filteredItems) {
      const catName = (item.category || 'Menu').trim() || 'Menu';
      const existing = groups.get(catName) || [];
      existing.push(item);
      groups.set(catName, existing);
    }

    return Array.from(groups.entries()).map(([categoryName, items]) => {
      const subGroups = new Map<string, FoodItem[]>();
      for (const item of items) {
        const subName = (item.subcategory || '').trim();
        const existing = subGroups.get(subName) || [];
        existing.push(item);
        subGroups.set(subName, existing);
      }
      return {
        id: `cat-${categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: categoryName,
        items,
        subGroups: Array.from(subGroups.entries()),
      };
    });
  }, [filteredItems]);

  const menuSectionsList = useMemo(() => {
    const list: Array<{ id: string; label: string; count: number }> = [];
    if (previousOrderedItems.length > 0) {
      list.push({ id: 'section-order-again', label: copy.orderAgain, count: previousOrderedItems.length });
    }
    if (recommendedItems.length > 0) {
      list.push({ id: 'section-recommended', label: copy.recommended, count: recommendedItems.length });
    }
    for (const sec of categorySections) {
      list.push({ id: sec.id, label: sec.name, count: sec.items.length });
    }
    return list;
  }, [previousOrderedItems.length, recommendedItems.length, categorySections, copy]);

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const scrollToSection = (sectionId: string) => {
    setShowMenuSheet(false);
    setCollapsedSections((prev) => ({ ...prev, [sectionId]: false }));
    setTimeout(() => {
      const el = sectionRefs.current[sectionId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const triggerShare = async (title: string, text: string, toastText: string) => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title, text, url: shareUrl });
        return;
      }
    } catch {
      // User dismissed or WebView declined navigator.share — try clipboard below
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(`${text} - ${shareUrl}`);
        setShareToast(toastText);
        setTimeout(() => setShareToast(null), 2200);
      }
    } catch {
      setShareToast(toastText);
      setTimeout(() => setShareToast(null), 2200);
    }
  };

  const renderDishCard = (dish: FoodItem) => {
    const qtyInCart = cartItemMap.get(dish.id) || 0;
    const isFav = Array.isArray(favoriteFoods) && favoriteFoods.includes(dish.id);
    const isBookmarked = Array.isArray(bookmarkedFoods) && bookmarkedFoods.includes(dish.id);
    const dishOrderQty = dishOrderCounts.get(dish.id) || 0;
    const isOutOfStock = dish.isAvailable === false || dish.is_available === false;
    const canOrder = !isOutOfStock && isOrderingAvailable;
    const hasDiscount = Boolean(dish.discountPrice && dish.discountPrice < dish.price);
    const displayPrice = hasDiscount ? dish.discountPrice! : dish.price;
    const dishImg = dish.image || dish.image_url || '';
    const isEgg = isEggDish(dish);
    const dietType: 'veg' | 'egg' | 'non-veg' = isEgg
      ? 'egg'
      : dish.vegIndicator === 'veg'
      ? 'veg'
      : 'non-veg';
    const desc = (dish.description || '').trim();
    const isLongDesc = desc.length > 90;
    const isExpanded = Boolean(expandedDescriptions[dish.id]);
    const hasCustomizations = Array.isArray(dish.customizations) && dish.customizations.length > 0;

    return (
      <article
        key={dish.id}
        data-testid={`menu-dish-${dish.id}`}
        className={`py-5 border-b border-dashed border-slate-200 dark:border-zinc-800 last:border-b-0 flex items-start justify-between gap-4 ${
          !canOrder ? 'opacity-75' : ''
        }`}
      >
        {/* Left Column: Dietary mark, Name, Restaurant Name, Price, Rating, Expandable Description, Favorite, Bookmark & Share */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center flex-wrap gap-2 mb-1.5">
            <DietaryMark type={dietType} />
            {dish.isBestSeller && (
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
                <Sparkles className="w-3 h-3" />
                {copy.bestseller}
              </span>
            )}
            {dishOrderQty >= 2 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/50 text-[10px] font-black">
                <RotateCcw className="w-2.5 h-2.5" />
                {copy.highlyReordered}
              </span>
            )}
          </div>

          <h4
            onClick={() => setSelectedFoodItem(dish)}
            className="text-[15px] sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 leading-snug cursor-pointer hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
          >
            {dish.name}
          </h4>

          <p className="text-[11px] font-bold text-orange-600/90 dark:text-orange-400/90 flex items-center gap-1 mt-0.5 truncate">
            <Store className="w-3 h-3 shrink-0" />
            <span className="truncate">{restaurant.name}</span>
          </p>

          <div className="flex items-center flex-wrap gap-2 mt-1">
            <span className="text-[15px] font-black text-zinc-900 dark:text-zinc-100 tabular-nums">
              ₹{displayPrice}
            </span>
            {hasDiscount && (
              <span className="text-xs text-zinc-400 line-through tabular-nums">
                ₹{dish.price}
              </span>
            )}
            {typeof dish.rating === 'number' && dish.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 ml-1">
                <Star className="w-3.5 h-3.5 fill-emerald-600 stroke-emerald-600 dark:fill-emerald-400 dark:stroke-emerald-400" />
                <span>{dish.rating.toFixed(1)}</span>
                {typeof dish.reviewsCount === 'number' && dish.reviewsCount > 0 && (
                  <span className="text-zinc-400 font-semibold">({dish.reviewsCount})</span>
                )}
              </span>
            )}
          </div>

          {desc && (
            <div className="mt-2">
              <p
                className={`text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed ${
                  !isExpanded && isLongDesc ? 'line-clamp-2' : ''
                }`}
              >
                {desc}
              </p>
              {isLongDesc && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedDescriptions((prev) => ({ ...prev, [dish.id]: !prev[dish.id] }))
                  }
                  className="text-[11px] font-extrabold text-zinc-700 dark:text-zinc-300 hover:text-orange-600 mt-0.5 cursor-pointer bg-transparent border-0 p-0"
                >
                  {isExpanded ? copy.less : `...${copy.more}`}
                </button>
              )}
            </div>
          )}

          {/* Action Icons: Favorite + Bookmark + Share */}
          <div className="flex items-center gap-2 mt-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={() => toggleFavoriteFood(dish.id)}
              aria-label={`Favorite ${dish.name}`}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isFav
                  ? 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-600'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-rose-500'
              }`}
            >
              <motion.span
                animate={isFav ? { scale: [1, 1.32, 1] } : { scale: 1 }}
                transition={{ duration: 0.24 }}
                className="inline-flex"
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
              </motion.span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={() => toggleBookmarkFood(dish.id)}
              aria-label={`${copy.bookmark} ${dish.name}`}
              title={copy.bookmark}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isBookmarked
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-amber-500'
              }`}
            >
              <motion.span
                animate={isBookmarked ? { scale: [1, 1.28, 1] } : { scale: 1 }}
                transition={{ duration: 0.22 }}
                className="inline-flex"
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-amber-500 text-amber-500' : ''}`} />
              </motion.span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={() =>
                triggerShare(
                  `${dish.name} • ${restaurant.name}`,
                  `Check out ${dish.name} (₹${displayPrice}) from ${restaurant.name} on Nuvvo!`,
                  copy.shareCopied
                )
              }
              aria-label={`Share ${dish.name}`}
              className="w-9 h-9 rounded-full border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-orange-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* Right Column: n2-style Square Dish Image + Bold Visible ADD + / Stepper Button */}
        <div className="flex flex-col items-center shrink-0 w-32 sm:w-36">
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 mb-4 overflow-visible">
            <div
              onClick={() => setSelectedFoodItem(dish)}
              className="w-full h-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-800 shadow-xs cursor-pointer flex items-center justify-center"
            >
              {dishImg ? (
                <LazyImage
                  src={dishImg}
                  alt={dish.name}
                  className={`w-full h-full object-cover ${!canOrder ? 'grayscale-[55%]' : ''}`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-zinc-400 dark:text-zinc-500 p-2 text-center">
                  <UtensilsCrossed className="w-7 h-7 opacity-60" />
                </div>
              )}
            </div>

            {/* Overlapping Zomato-style ADD + / Stepper anchored cleanly at bottom edge — ALWAYS visible */}
            <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-10">
              {qtyInCart > 0 ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0.85 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                  data-testid={`dish-stepper-${dish.id}`}
                  className="flex items-center justify-between min-w-[104px] h-9 bg-[#FFF5F6] text-[#E23744] border border-[#E23744] rounded-xl shadow-md overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateCartQuantity(dish.id, -1);
                    }}
                    aria-label="Decrease quantity"
                    className="w-8 h-full flex items-center justify-center hover:bg-[#FFE4E7] active:bg-[#FFD6DC] transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5 stroke-[2.75]" />
                  </button>
                  <motion.span
                    key={qtyInCart}
                    initial={{ scale: 0.75, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.14 }}
                    className="px-1.5 text-sm font-black tabular-nums"
                  >
                    {qtyInCart}
                  </motion.span>
                  <button
                    type="button"
                    disabled={!canOrder}
                    onClick={(e) => {
                      e.stopPropagation();
                      addToCart(dish);
                    }}
                    aria-label="Increase quantity"
                    className="w-8 h-full flex items-center justify-center hover:bg-[#FFE4E7] active:bg-[#FFD6DC] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.75]" />
                  </button>
                </motion.div>
              ) : (
                <motion.button
                  type="button"
                  whileTap={canOrder ? { scale: 0.92 } : undefined}
                  data-testid={`dish-add-btn-${dish.id}`}
                  disabled={!canOrder}
                  onClick={(e) => {
                    e.stopPropagation();
                    addToCart(dish);
                  }}
                  className={`min-w-[104px] h-9 px-3.5 rounded-xl text-xs font-extrabold uppercase tracking-wider shadow-md border transition-colors flex items-center justify-center gap-1 ${
                    canOrder
                      ? 'bg-[#FFF5F6] text-[#E23744] border-[#E23744] hover:bg-[#FFEBEF] cursor-pointer'
                      : 'bg-slate-100 dark:bg-zinc-800 text-zinc-400 border-slate-200 dark:border-zinc-700 cursor-not-allowed text-[10px]'
                  }`}
                >
                  {canOrder ? (
                    <>
                      <span>{copy.add}</span>
                      <Plus className="w-3 h-3 stroke-[2.75]" />
                    </>
                  ) : isOutOfStock ? (
                    copy.unavailable
                  ) : (
                    copy.closed
                  )}
                </motion.button>
              )}
            </div>
          </div>

          {hasCustomizations && canOrder && (
            <span className="text-[10px] font-semibold text-zinc-400 mt-0.5">
              {copy.customisable}
            </span>
          )}
        </div>
      </article>
    );
  };

  const cuisinesList =
    Array.isArray(restaurant.cuisines) && restaurant.cuisines.length > 0
      ? restaurant.cuisines
      : restaurant.cuisine
      ? [restaurant.cuisine]
      : restaurant.businessType
      ? [restaurant.businessType]
      : [];

  const genuineOffers = Array.isArray(restaurant.offers)
    ? restaurant.offers.filter((o) => typeof o === 'string' && o.trim().length > 0)
    : [];

  const activeMenuFilterCount =
    (menuSort !== 'recommended' ? 1 : 0) + (bestsellersOnly ? 1 : 0) + (under250Only ? 1 : 0);

  return (
    <div
      data-testid="restaurant-menu-view"
      className="min-h-screen min-h-[100dvh] pb-[calc(var(--nuvvo-bottom-nav-height,68px)+160px)] w-full max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pt-2"
    >
      {/* Share Feedback Toast */}
      <AnimatePresence>
        {shareToast && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.95, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: -12, scale: 0.95, x: '-50%' }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-4 left-1/2 z-50 bg-zinc-900 text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{shareToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Top App Bar */}
      <div className="sticky top-0 z-30 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 py-2.5 bg-slate-50/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-slate-200/70 dark:border-zinc-800/80 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          data-testid="menu-back-btn"
          className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 -ml-1.5 rounded-xl text-zinc-800 dark:text-zinc-100 hover:bg-white dark:hover:bg-zinc-900 font-bold text-sm cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden sm:inline">{copy.back}</span>
        </button>

        <h1 className="text-sm sm:text-base font-black text-zinc-900 dark:text-zinc-100 truncate flex-1 text-center sm:text-left">
          {restaurant.name}
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => toggleFavoriteRestaurant(restaurant.id)}
            aria-label="Favorite Restaurant"
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
              isFavRest
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-500'
                : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavRest ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() =>
              triggerShare(
                restaurant.name,
                `Order fresh food from ${restaurant.name} on Nuvvo!`,
                copy.restCopied
              )
            }
            aria-label="Share Restaurant"
            className="w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* n1 Compact Restaurant Details Header (No oversized banner image) */}
      <section
        data-testid="restaurant-compact-header"
        className="mt-2 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 shadow-2xs"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-zinc-950 dark:text-zinc-50 tracking-tight leading-tight">
                {restaurant.name}
              </h2>
              <button
                type="button"
                data-testid="restaurant-info-btn"
                onClick={() => setShowInfoModal(true)}
                aria-label={copy.infoLabel}
                title={copy.infoLabel}
                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 dark:bg-zinc-800 hover:bg-orange-50 dark:hover:bg-orange-950/40 text-zinc-600 dark:text-zinc-300 hover:text-orange-600 cursor-pointer transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            {cuisinesList.length > 0 && (
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                {cuisinesList.join(' • ')}
              </p>
            )}
          </div>

          {typeof restaurant.rating === 'number' && restaurant.rating > 0 ? (
            <div className="flex flex-col items-end shrink-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black shadow-2xs">
                <Star className="w-3 h-3 fill-white stroke-white" />
                {restaurant.rating.toFixed(1)}
              </span>
              {typeof restaurant.reviewsCount === 'number' && restaurant.reviewsCount > 0 && (
                <span className="text-[10px] font-semibold text-zinc-400 mt-0.5">
                  {restaurant.reviewsCount}+ ratings
                </span>
              )}
            </div>
          ) : (
            <span className="px-2 py-0.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-900 text-[11px] font-black shrink-0">
              {copy.newBadge}
            </span>
          )}
        </div>

        {/* Compact Location, Delivery Time, Availability & Orders Strip */}
        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] font-bold text-zinc-700 dark:text-zinc-300">
          {typeof restaurant.deliveryTime === 'number' && restaurant.deliveryTime > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-orange-500" />
              {restaurant.deliveryTime} {copy.mins}
            </span>
          )}
          {typeof restaurant.distance === 'number' && restaurant.distance > 0 && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-orange-500" />
              {restaurant.distance.toFixed(1)} {copy.kmAway}
            </span>
          )}
          {restaurant.address && (
            <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 font-medium truncate max-w-[200px] sm:max-w-xs">
              <span className="truncate">{restaurant.address}</span>
            </span>
          )}
          {restaurant.openingTime && restaurant.closingTime && (
            <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 font-semibold tabular-nums">
              {formatTime12h(restaurant.openingTime)}–{formatTime12h(restaurant.closingTime)}
            </span>
          )}
          <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold ${restStatus.color}`}>
            {restStatus.label}
          </span>
          {availableItemCount > 0 && (
            <span
              data-testid="restaurant-available-dish-count"
              className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 font-semibold tabular-nums"
            >
              {availableItemCount} {copy.availableDishesLabel}
            </span>
          )}
          {restaurantOrderCount > 0 && (
            <span
              data-testid="restaurant-order-count"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-[10.5px] font-extrabold tabular-nums"
            >
              <ShoppingBag className="w-3 h-3" />
              {restaurantOrderCount} {copy.ordersCompleted}
            </span>
          )}
        </div>

        {closingSoonMins !== null && (
          <div
            data-testid="menu-closing-soon-notice"
            className="mt-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-[11px] font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1.5"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {copy.closingSoonAlert} {closingSoonMins} {copy.mins}
              {restaurant.closingTime ? ` (${copy.closesAt} ${formatTime12h(restaurant.closingTime)})` : ''}.
            </span>
          </div>
        )}

        {isScheduledMode && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-[11px] font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>{copy.scheduledActive}</span>
          </div>
        )}

        {!nuvvoStatus.isOpen ? (
          <div
            data-testid="menu-nuvvo-closed-banner"
            className="mt-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-[11px] font-bold text-rose-700 dark:text-rose-300"
          >
            <span>
              {nuvvoStatus.label}: {nuvvoStatus.message} You can browse the menu freely while ordering is paused.
            </span>
          </div>
        ) : !isRestaurantOpen ? (
          <div
            data-testid="menu-restaurant-closed-banner"
            className="mt-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-[11px] font-bold text-rose-700 dark:text-rose-300"
          >
            <span>
              {restStatus.message || copy.kitchenClosedBanner}
              {restStatus.nextOpeningText && !String(restStatus.message || '').includes(restStatus.nextOpeningText)
                ? ` • ${restStatus.nextOpeningText}`
                : ''}
            </span>
          </div>
        ) : null}

        {/* Compact Genuine Offers Strip ONLY when valid Admin offers or restaurant offers exist */}
        {(genuineOffers.length > 0 || validAdminOffers.length > 0) && (
          <div
            data-testid="menu-available-offers-strip"
            ref={offersStripSwipe.ref}
            {...offersStripSwipe.handlers}
            className="mt-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing"
          >
            {validAdminOffers.map((offer) => {
              const isApplied = appliedCoupon?.code === offer.code;
              return (
                <button
                  key={offer.code}
                  type="button"
                  onClick={() => {
                    const res = applyCouponCode(offer.code);
                    setShareToast(res.message);
                    setTimeout(() => setShareToast(null), 2600);
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold cursor-pointer transition-colors ${
                    isApplied
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                      : 'bg-orange-50 dark:bg-orange-950/30 border-orange-200/80 dark:border-orange-900/50 text-orange-800 dark:text-orange-300 hover:border-orange-400'
                  }`}
                >
                  <Tag className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                  <span>{offer.code}: {formatOfferBadgeText(offer)}</span>
                </button>
              );
            })}
            {genuineOffers.map((offer, idx) => (
              <div
                key={`${restaurant.id}-offer-${idx}`}
                className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-900/50 text-[11px] font-extrabold text-orange-800 dark:text-orange-300"
              >
                <Tag className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                <span>{offer}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Menu Search + Filters + Veg / Egg / Non-Veg + Veg Mode */}
      <section className="mt-3 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder={`${copy.searchPlaceholder} ${restaurant.name}...`}
            className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl pl-10 pr-10 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all shadow-2xs"
          />
          {menuSearch && (
            <button
              type="button"
              onClick={() => setMenuSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filters + Veg / Egg / Non-Veg + Veg Mode Row */}
        <div
          ref={dietFilterSwipe.ref}
          {...dietFilterSwipe.handlers}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 cursor-grab active:cursor-grabbing"
        >
          <button
            type="button"
            data-testid="menu-filters-btn"
            onClick={() => setShowFilterPanel((prev) => !prev)}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
              activeMenuFilterCount > 0 || showFilterPanel
                ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-800'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-orange-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{copy.filters}</span>
            {activeMenuFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-orange-600 text-white text-[10px] font-black flex items-center justify-center">
                {activeMenuFilterCount}
              </span>
            )}
          </button>

          {(
            [
              { id: 'all', label: copy.all, mark: null },
              { id: 'veg', label: copy.veg, mark: 'veg' },
              { id: 'egg', label: copy.egg, mark: 'egg' },
              { id: 'non-veg', label: copy.nonVeg, mark: 'non-veg' },
            ] as const
          ).map((opt) => {
            const active = dietFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`diet-filter-${opt.id}`}
                onClick={() => handleSelectDietFilter(opt.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-orange-300'
                }`}
              >
                {opt.mark && <DietaryMark type={opt.mark} />}
                <span>{opt.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            role="switch"
            aria-checked={vegMode}
            data-testid="menu-veg-mode-toggle"
            onClick={handleToggleVegMode}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
              vegMode
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-emerald-400'
            }`}
          >
            <Leaf className={`w-3.5 h-3.5 ${vegMode ? 'text-white' : 'text-emerald-600'}`} />
            <span>{copy.vegMode}</span>
          </button>
        </div>

        {/* Inline Compact Filter Options Panel */}
        {showFilterPanel && (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-3 space-y-2.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400 mr-1">
                {copy.sortBy}:
              </span>
              {(
                [
                  { id: 'recommended', label: copy.recommendedSort },
                  { id: 'price-asc', label: copy.priceLowHigh },
                  { id: 'price-desc', label: copy.priceHighLow },
                  { id: 'rating', label: copy.topRatedSort },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setMenuSort(s.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                    menuSort === s.id
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBestsellersOnly((v) => !v)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                    bestsellersOnly
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                      : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                  }`}
                >
                  {copy.bestsellersOnly}
                </button>
                <button
                  type="button"
                  onClick={() => setUnder250Only((v) => !v)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                    under250Only
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900'
                      : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                  }`}
                >
                  {copy.under250Only}
                </button>
              </div>
              {activeMenuFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuSort('recommended');
                    setBestsellersOnly(false);
                    setUnder250Only(false);
                  }}
                  className="text-[11px] font-black text-orange-600 hover:underline cursor-pointer"
                >
                  {copy.clearFilters}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Empty Restaurant Menu State vs Sections */}
      {restaurantItems.length === 0 ? (
        <div className="mt-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 text-center">
          <UtensilsCrossed className="w-10 h-10 text-orange-400 mx-auto mb-3 opacity-80" />
          <h3 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
            {copy.emptyCatalogTitle}
          </h3>
          <p className="text-xs text-zinc-500 mt-1">{copy.emptyCatalogDesc}</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-black cursor-pointer hover:bg-orange-700 transition-colors"
          >
            {copy.back}
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 text-center">
          <Search className="w-9 h-9 text-zinc-400 mx-auto mb-3 opacity-70" />
          <h3 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
            {copy.emptyFilterTitle}
          </h3>
          <p className="text-xs text-zinc-500 mt-1">{copy.emptyFilterDesc}</p>
          <button
            type="button"
            onClick={() => {
              setMenuSearch('');
              setDietFilter('all');
              setMenuSort('recommended');
              setBestsellersOnly(false);
              setUnder250Only(false);
            }}
            className="mt-4 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-black cursor-pointer hover:bg-orange-700 transition-colors"
          >
            {copy.clearFilters}
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Previous Orders (Order Again) Section */}
          {previousOrderedItems.length > 0 && (
            <div
              ref={(el) => {
                sectionRefs.current['section-order-again'] = el;
              }}
              className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl px-4 sm:px-5 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSection('section-order-again')}
                className="w-full py-4 flex items-center justify-between gap-2 text-left cursor-pointer bg-transparent border-0"
              >
                <span className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-zinc-100">
                  <RotateCcw className="w-4 h-4 text-orange-500" />
                  {copy.orderAgain} ({previousOrderedItems.length})
                </span>
                {collapsedSections['section-order-again'] ? (
                  <ChevronDown className="w-5 h-5 text-zinc-500" />
                ) : (
                  <ChevronUp className="w-5 h-5 text-zinc-500" />
                )}
              </button>
              {!collapsedSections['section-order-again'] && (
                <div className="pb-2">{previousOrderedItems.map(renderDishCard)}</div>
              )}
            </div>
          )}

          {/* Recommended Section */}
          {recommendedItems.length > 0 && (
            <div
              ref={(el) => {
                sectionRefs.current['section-recommended'] = el;
              }}
              className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl px-4 sm:px-5 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => toggleSection('section-recommended')}
                className="w-full py-4 flex items-center justify-between gap-2 text-left cursor-pointer bg-transparent border-0"
              >
                <span className="flex items-center gap-2 text-base font-black text-zinc-900 dark:text-zinc-100">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  {copy.recommended} ({recommendedItems.length})
                </span>
                {collapsedSections['section-recommended'] ? (
                  <ChevronDown className="w-5 h-5 text-zinc-500" />
                ) : (
                  <ChevronUp className="w-5 h-5 text-zinc-500" />
                )}
              </button>
              {!collapsedSections['section-recommended'] && (
                <div className="pb-2">{recommendedItems.map(renderDishCard)}</div>
              )}
            </div>
          )}

          {/* All Food Category Collapsible Sections */}
          {categorySections.map((section) => {
            const isCollapsed = Boolean(collapsedSections[section.id]);
            const hasNamedSubgroups =
              section.subGroups.length > 1 ||
              (section.subGroups.length === 1 && Boolean(section.subGroups[0][0]));

            return (
              <div
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl px-4 sm:px-5 shadow-2xs scroll-mt-16"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  className="w-full py-4 flex items-center justify-between gap-2 text-left cursor-pointer bg-transparent border-0"
                >
                  <span className="text-base font-black text-zinc-900 dark:text-zinc-100">
                    {section.name}{' '}
                    <span className="text-zinc-400 font-bold text-sm">
                      ({section.items.length})
                    </span>
                  </span>
                  {isCollapsed ? (
                    <ChevronDown className="w-5 h-5 text-zinc-500" />
                  ) : (
                    <ChevronUp className="w-5 h-5 text-zinc-500" />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {!isCollapsed && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="pb-2"
                    >
                      {hasNamedSubgroups
                        ? section.subGroups.map(([subName, subItems]) => (
                            <div key={`${section.id}-${subName || 'general'}`}>
                              {subName && (
                                <div className="pt-2 pb-1 text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400 border-t border-slate-100 dark:border-zinc-800/80">
                                  {subName} ({subItems.length})
                                </div>
                              )}
                              {subItems.map(renderDishCard)}
                            </div>
                          ))
                        : section.items.map(renderDishCard)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* Category Jump Popover Sheet */}
      <AnimatePresence>
        {showMenuSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setShowMenuSheet(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-zinc-900 text-white rounded-3xl p-4 shadow-2xl border border-zinc-800 max-h-[65vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <span className="text-xs font-black uppercase tracking-widest text-orange-400">
                  {copy.menuJumpTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setShowMenuSheet(false)}
                  className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto py-2 space-y-1">
                {menuSectionsList.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-zinc-800 flex items-center justify-between text-left text-sm font-bold cursor-pointer transition-colors"
                  >
                    <span className="truncate">{sec.label}</span>
                    <span className="text-xs font-black text-orange-400 tabular-nums ml-2">
                      {sec.count}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Restaurant Info Modal */}
      <AnimatePresence>
        {showInfoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setShowInfoModal(false)}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-4"
            >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="min-w-0">
                <h3 className="text-lg font-black text-zinc-950 dark:text-zinc-50 leading-tight">
                  {restaurant.name}
                </h3>
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {copy.infoLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                aria-label={copy.closeInfo}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-zinc-500 dark:text-zinc-400">{copy.statusLabel}</span>
                <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${restStatus.color}`}>
                  {restStatus.label}
                </span>
              </div>

              {cuisinesList.length > 0 && (
                <div>
                  <span className="font-bold text-zinc-500 dark:text-zinc-400 block mb-0.5">
                    {copy.cuisinesLabel}
                  </span>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {cuisinesList.join(' • ')}
                  </p>
                </div>
              )}

              {restaurant.address && (
                <div>
                  <span className="font-bold text-zinc-500 dark:text-zinc-400 block mb-0.5">
                    {copy.addressLabel}
                  </span>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                    <span>{restaurant.address}</span>
                  </p>
                </div>
              )}

              {restaurant.phone && (
                <div>
                  <span className="font-bold text-zinc-500 dark:text-zinc-400 block mb-0.5">
                    {copy.phoneLabel}
                  </span>
                  <a
                    href={`tel:${restaurant.phone}`}
                    className="inline-flex items-center gap-1.5 font-extrabold text-orange-600 dark:text-orange-400 hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{restaurant.phone}</span>
                  </a>
                </div>
              )}

              {restaurant.openingTime && restaurant.closingTime && (
                <div>
                  <span className="font-bold text-zinc-500 dark:text-zinc-400 block mb-0.5">
                    {copy.hoursLabel}
                  </span>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-orange-500" />
                    <span>
                      {formatTime12h(restaurant.openingTime)} – {formatTime12h(restaurant.closingTime)}
                    </span>
                  </p>
                </div>
              )}

              {Array.isArray(restaurant.weeklySchedule) && restaurant.weeklySchedule.length > 0 && (
                <div>
                  <span className="font-bold text-zinc-500 dark:text-zinc-400 block mb-1">
                    {copy.scheduleLabel}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {restaurant.weeklySchedule.map((day) => (
                      <span
                        key={day}
                        className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-bold"
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowInfoModal(false)}
              className="w-full py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-black cursor-pointer"
            >
              {copy.closeInfo}
            </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Menu Button + Sticky View Cart Bar (Cleared above BottomNav) */}
      <div className="fixed bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+8px)] left-0 right-0 z-[75] px-3 sm:px-6 pointer-events-none">
        <div className="max-w-5xl mx-auto flex flex-col gap-2">
          {/* Floating Menu Button */}
          {menuSectionsList.length > 0 && (
            <div className="flex justify-center">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                whileHover={{ scale: 1.03 }}
                data-testid="floating-menu-btn"
                onClick={() => setShowMenuSheet((prev) => !prev)}
                className="pointer-events-auto inline-flex items-center gap-2 px-5 h-11 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-black text-xs uppercase tracking-wider shadow-xl border border-zinc-700 dark:border-zinc-300 cursor-pointer"
              >
                <UtensilsCrossed className="w-4 h-4 text-orange-400 dark:text-orange-600" />
                <span>{copy.menu}</span>
              </motion.button>
            </div>
          )}

          {/* Sticky View Cart Bar */}
          <AnimatePresence>
            {totalCartCount > 0 && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                data-testid="sticky-view-cart-bar"
                onClick={() => setCurrentPage('cart')}
                className="pointer-events-auto w-full bg-orange-600 hover:bg-orange-700 text-white rounded-2xl px-4 py-3 shadow-xl shadow-orange-600/25 flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-xs sm:text-sm font-black tracking-tight tabular-nums">
                      {totalCartCount} {totalCartCount === 1 ? copy.item : copy.items} • ₹
                      {cartSubtotal.toFixed(0)}
                    </p>
                    <p className="text-[10px] font-semibold text-orange-100 truncate">
                      {restaurant.name}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-black uppercase tracking-wide shrink-0">
                  {copy.viewCart}
                  <ArrowRight className="w-4 h-4" />
                </span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
