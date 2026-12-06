import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  Search,
  MapPin,
  Star,
  Clock,
  Flame,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Heart,
  UtensilsCrossed,
  Pizza,
  Coffee,
  IceCream,
  ChefHat,
  Soup,
  ShoppingBag,
  ArrowRight,
  Tag,
  X,
  Store,
} from 'lucide-react';
import LazyImage from './LazyImage';
import PromotionalCarousel from './PromotionalCarousel';
import PWAInstallBanner from './PWAInstallBanner';
import AddressSelectorModal from './AddressSelectorModal';
import RestaurantMenuView from './RestaurantMenuView';
import { FoodItem, Restaurant } from '../types';

const HOME_COPY: Record<'en' | 'te' | 'hi', Record<string, string>> = {
  en: {
    deliveryTo: 'Delivery to',
    searchPlaceholder: 'Search restaurants, biryani, starters, pizzas...',
    clear: 'Clear',
    fullView: 'Full View',
    exitFull: 'Exit Full',
    all: 'All',
    veg: 'Veg',
    nonVeg: 'Non-Veg',
    restaurantsTitle: 'Restaurants Near You',
    matchingRestaurants: 'Matching Restaurants',
    matchingDishes: 'Dishes Matching Search',
    restaurantsCount: 'restaurants',
    viewMenu: 'View Menu',
    itemsCount: 'items',
    mins: 'mins',
    km: 'km',
    newBadge: 'New',
    noRestaurantsTitle: 'No matching restaurants found',
    noRestaurantsDesc: 'Try clearing your search or switching category & dietary filters.',
    resetFilters: 'Show All Restaurants',
    loadingText: 'Loading kitchens & menus...',
    viewCart: 'View Cart',
    item: 'Item',
    items: 'Items',
    pausedNotice: 'Note: Store is currently paused for new orders.',
  },
  te: {
    deliveryTo: 'డెలివరీ చిరునామా',
    searchPlaceholder: 'రెస్టారెంట్లు, బిర్యానీ, స్టార్టర్స్ వెతకండి...',
    clear: 'క్లియర్',
    fullView: 'ఫుల్ వ్యూ',
    exitFull: 'సాధారణం',
    all: 'అన్నీ',
    veg: 'వెజ్',
    nonVeg: 'నాన్-వెజ్',
    restaurantsTitle: 'మీ దగ్గరలోని రెస్టారెంట్లు',
    matchingRestaurants: 'సరిపోయే రెస్టారెంట్లు',
    matchingDishes: 'సరిపోయే వంటకాలు',
    restaurantsCount: 'రెస్టారెంట్లు',
    viewMenu: 'మెనూ చూడండి',
    itemsCount: 'వంటకాలు',
    mins: 'నిమి',
    km: 'కి.మీ',
    newBadge: 'కొత్తది',
    noRestaurantsTitle: 'రెస్టారెంట్లు కనుగొనబడలేదు',
    noRestaurantsDesc: 'సెర్చ్ లేదా ఫిల్టర్స్ మార్చి ప్రయత్నించండి.',
    resetFilters: 'అన్ని రెస్టారెంట్లు చూపండి',
    loadingText: 'రెస్టారెంట్లు లోడ్ అవుతున్నాయి...',
    viewCart: 'కార్ట్ చూడండి',
    item: 'ఐటెమ్',
    items: 'ఐటెమ్స్',
    pausedNotice: 'గమనిక: ప్రస్తుతం కొత్త ఆర్డర్లు తాత్కాలికంగా నిలిపివేయబడ్డాయి.',
  },
  hi: {
    deliveryTo: 'डिलीवरी पता',
    searchPlaceholder: 'रेस्तरां, बिरयानी, स्टार्टर्स खोजें...',
    clear: 'हटाएं',
    fullView: 'फ़ुल व्यू',
    exitFull: 'सामान्य',
    all: 'सभी',
    veg: 'वेज',
    nonVeg: 'नॉन-वेज',
    restaurantsTitle: 'आपके आस-पास के रेस्तरां',
    matchingRestaurants: 'मिलते-जुलते रेस्तरां',
    matchingDishes: 'खोज से मेल खाने वाले व्यंजन',
    restaurantsCount: 'रेस्तरां',
    viewMenu: 'मेनू देखें',
    itemsCount: 'व्यंजन',
    mins: 'मिनट',
    km: 'किमी',
    newBadge: 'नया',
    noRestaurantsTitle: 'कोई रेस्तरां नहीं मिला',
    noRestaurantsDesc: 'कृपया खोज या फ़िल्टर बदलकर पुनः प्रयास करें।',
    resetFilters: 'सभी रेस्तरां दिखाएं',
    loadingText: 'रेस्तरां लोड हो रहे हैं...',
    viewCart: 'कार्ट देखें',
    item: 'आइटम',
    items: 'आइटम्स',
    pausedNotice: 'सूचना: स्टोर अभी नए ऑर्डर के लिए अस्थायी रूप से रुका हुआ है।',
  },
};

function getCategoryIcon(cat: string) {
  const lower = cat.toLowerCase();
  if (lower === 'all') return UtensilsCrossed;
  if (lower.includes('biryani') || lower.includes('mandi') || lower.includes('rice')) return Flame;
  if (lower.includes('pizza') || lower.includes('fast') || lower.includes('burger')) return Pizza;
  if (lower.includes('dessert') || lower.includes('sweet') || lower.includes('bakery') || lower.includes('ice')) return IceCream;
  if (lower.includes('beverage') || lower.includes('drink') || lower.includes('juice') || lower.includes('tea') || lower.includes('coffee')) return Coffee;
  if (lower.includes('starter') || lower.includes('kebab') || lower.includes('tandoor')) return ChefHat;
  return Soup;
}

interface RestaurantCardProps {
  restaurant: Restaurant;
  dishImages: string[];
  dishCount: number;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenMenu: (id: string) => void;
  statusInfo: { status: string; label: string; color: string };
  copy: Record<string, string>;
}

function RestaurantCard({
  restaurant,
  dishImages,
  dishCount,
  isFavorite,
  onToggleFavorite,
  onOpenMenu,
  statusInfo,
  copy,
}: RestaurantCardProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const carouselImages = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const candidates = [restaurant.image, ...dishImages];
    for (const url of candidates) {
      const clean = (url || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [restaurant.image, dishImages]);

  useEffect(() => {
    if (slideIdx >= carouselImages.length) setSlideIdx(0);
  }, [carouselImages.length, slideIdx]);

  const currentImg = carouselImages[slideIdx] || '';
  const hasMultipleImages = carouselImages.length > 1;
  const isOpen = statusInfo.status === 'open';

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

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || !hasMultipleImages) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 36) {
      e.stopPropagation();
      if (diff > 0) {
        setSlideIdx((prev) => (prev + 1) % carouselImages.length);
      } else {
        setSlideIdx((prev) => (prev - 1 + carouselImages.length) % carouselImages.length);
      }
    }
    touchStartX.current = null;
  };

  return (
    <article
      data-testid={`restaurant-card-${restaurant.id}`}
      onClick={() => onOpenMenu(restaurant.id)}
      className={`bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl overflow-hidden shadow-xs hover:shadow-lg transition-all duration-200 cursor-pointer group flex flex-col ${
        !isOpen ? 'opacity-90' : ''
      }`}
    >
      {/* Large Swipeable Image Carousel */}
      <div
        className="relative w-full h-48 sm:h-52 bg-slate-100 dark:bg-zinc-800 overflow-hidden select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <LazyImage
          src={currentImg}
          alt={restaurant.name}
          className={`w-full h-full object-cover group-hover:scale-103 transition-transform duration-500 ${
            !isOpen ? 'grayscale-[45%]' : ''
          }`}
          referrerPolicy="no-referrer"
        />

        {/* Subtle Dark Gradient Scrim for Legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

        {/* Top Row: Availability Badge + Favorite Heart */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide backdrop-blur-md shadow-sm ${
              isOpen
                ? 'bg-emerald-600/90 text-white'
                : 'bg-zinc-900/90 text-rose-300 border border-rose-500/40'
            }`}
          >
            {statusInfo.label}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(restaurant.id);
            }}
            aria-label={`Favorite ${restaurant.name}`}
            className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md flex items-center justify-center text-white transition-transform active:scale-90 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                isFavorite ? 'fill-rose-500 text-rose-500' : 'text-white'
              }`}
            />
          </button>
        </div>

        {/* Carousel Prev / Next Arrows */}
        {hasMultipleImages && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSlideIdx((prev) => (prev - 1 + carouselImages.length) % carouselImages.length);
              }}
              aria-label="Previous dish image"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer z-10"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSlideIdx((prev) => (prev + 1) % carouselImages.length);
              }}
              aria-label="Next dish image"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer z-10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Bottom Overlay: Genuine Offer Badge & Carousel Dots */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 z-10">
          {genuineOffers.length > 0 ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-orange-600/95 text-white text-[11px] font-black shadow-md max-w-[72%] truncate">
              <Tag className="w-3 h-3 shrink-0" />
              <span className="truncate">{genuineOffers[0]}</span>
            </div>
          ) : (
            <div />
          )}

          {hasMultipleImages && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 bg-black/45 backdrop-blur-xs px-2 py-1 rounded-full"
            >
              {carouselImages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === slideIdx ? 'w-3.5 bg-orange-400' : 'w-1.5 bg-white/60'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Restaurant Details */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base sm:text-lg font-black text-zinc-950 dark:text-zinc-50 leading-snug line-clamp-1 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
              {restaurant.name}
            </h3>

            {typeof restaurant.rating === 'number' && restaurant.rating > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black shrink-0 tabular-nums">
                <Star className="w-3 h-3 fill-white stroke-white" />
                {restaurant.rating.toFixed(1)}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 text-[10px] font-black shrink-0">
                {copy.newBadge}
              </span>
            )}
          </div>

          {cuisinesList.length > 0 && (
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
              {cuisinesList.join(' • ')}
            </p>
          )}

          {restaurant.address && (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 line-clamp-1 mt-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{restaurant.address}</span>
            </p>
          )}
        </div>

        <div className="pt-2.5 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300">
          <div className="flex items-center gap-2.5 min-w-0">
            {typeof restaurant.deliveryTime === 'number' && restaurant.deliveryTime > 0 && (
              <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-orange-500" />
                {restaurant.deliveryTime} {copy.mins}
              </span>
            )}
            {typeof restaurant.distance === 'number' && restaurant.distance > 0 && (
              <span className="text-zinc-400 font-semibold shrink-0 tabular-nums">
                • {restaurant.distance.toFixed(1)} {copy.km}
              </span>
            )}
            {dishCount > 0 && (
              <span className="text-zinc-400 font-semibold truncate">
                • {dishCount} {copy.itemsCount}
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-black text-xs shrink-0 group-hover:translate-x-0.5 transition-transform">
            {copy.viewMenu}
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

export default function Home() {
  const {
    foodCatalog,
    foodLoading,
    restaurants,
    searchQuery,
    setSearchQuery,
    cart,
    currentAddress,
    favoriteRestaurants,
    toggleFavoriteRestaurant,
    setCurrentPage,
    language,
    getRestaurantOpenStatus,
    storeOperationsConfig,
  } = useApp();

  const copy = HOME_COPY[language] || HOME_COPY.en;

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [showAddressModal, setShowAddressModal] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null);
  const [menuInitialSearch, setMenuInitialSearch] = useState<string>('');

  const safeFoodCatalog = useMemo(
    () => (Array.isArray(foodCatalog) ? foodCatalog : []),
    [foodCatalog]
  );

  const visibleRestaurants = useMemo(() => {
    const safeRests = Array.isArray(restaurants) ? restaurants : [];
    return safeRests.filter((r) => r && r.isApproved !== false && r.isActive !== false);
  }, [restaurants]);

  // Listen to Home BottomNav tab taps to return to the restaurant listing
  useEffect(() => {
    const onHomeTab = () => {
      setActiveRestaurantId(null);
      setMenuInitialSearch('');
    };
    window.addEventListener('nuvvo:home-tab-click', onHomeTab);
    return () => window.removeEventListener('nuvvo:home-tab-click', onHomeTab);
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
  };

  const openRestaurant = (restaurantId: string, dishQuery = '') => {
    setMenuInitialSearch(dishQuery);
    setActiveRestaurantId(restaurantId);
  };

  // Dynamic horizontal category list built from actual foodCatalog categories
  const categories = useMemo(() => {
    const base = ['All', 'Biryani', 'Starters', 'Fast Food', 'Desserts', 'Beverages', 'Thali'];
    const actualSet = new Set<string>();
    for (const item of safeFoodCatalog) {
      if (item?.category?.trim()) {
        actualSet.add(item.category.trim());
      }
    }
    if (actualSet.size === 0) return base;
    const ordered: string[] = ['All'];
    for (const b of base) {
      if (b === 'All') continue;
      const matched = Array.from(actualSet).find((c) => c.toLowerCase() === b.toLowerCase());
      if (matched) ordered.push(matched);
    }
    for (const c of actualSet) {
      if (!ordered.some((x) => x.toLowerCase() === c.toLowerCase())) {
        ordered.push(c);
      }
    }
    return ordered;
  }, [safeFoodCatalog]);

  // Pre-compute dishes & images grouped strictly by restaurantId
  const dishesByRestaurant = useMemo(() => {
    const map = new Map<string, FoodItem[]>();
    for (const dish of safeFoodCatalog) {
      if (!dish?.restaurantId) continue;
      const arr = map.get(dish.restaurantId) || [];
      arr.push(dish);
      map.set(dish.restaurantId, arr);
    }
    return map;
  }, [safeFoodCatalog]);

  // Cart summary for Sticky View Cart bar on Home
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

  // Filtered Restaurants based on category, diet filter, and search query
  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return visibleRestaurants.filter((rest) => {
      const restDishes = dishesByRestaurant.get(rest.id) || [];

      if (dietFilter !== 'all' || selectedCategory !== 'All') {
        const hasMatchingDish = restDishes.some((dish) => {
          if (dietFilter === 'veg' && dish.vegIndicator !== 'veg') return false;
          if (dietFilter === 'non-veg' && dish.vegIndicator !== 'non-veg') return false;
          if (selectedCategory !== 'All') {
            const catMatch =
              (dish.category || '').toLowerCase() === selectedCategory.toLowerCase() ||
              (dish.subcategory || '').toLowerCase() === selectedCategory.toLowerCase();
            if (!catMatch) return false;
          }
          return true;
        });

        const cuisineMatchesCategory =
          selectedCategory !== 'All' &&
          dietFilter === 'all' &&
          (Array.isArray(rest.cuisines) ? rest.cuisines : [rest.cuisine || '', rest.businessType || '']).some(
            (c) => c && c.toLowerCase().includes(selectedCategory.toLowerCase())
          );

        if (!hasMatchingDish && !cuisineMatchesCategory) {
          return false;
        }
      }

      if (q) {
        const restNameHit = (rest.name || '').toLowerCase().includes(q);
        const restAddrHit = (rest.address || '').toLowerCase().includes(q);
        const restCuisineHit = (Array.isArray(rest.cuisines) ? rest.cuisines : [rest.cuisine || ''])
          .join(' ')
          .toLowerCase()
          .includes(q);
        const restDishHit = restDishes.some(
          (d) =>
            (d.name || '').toLowerCase().includes(q) ||
            (d.category || '').toLowerCase().includes(q) ||
            (d.subcategory || '').toLowerCase().includes(q)
        );
        if (!restNameHit && !restAddrHit && !restCuisineHit && !restDishHit) {
          return false;
        }
      }

      return true;
    });
  }, [visibleRestaurants, dishesByRestaurant, selectedCategory, dietFilter, searchQuery]);

  // Matching dishes when user enters a search query (clicking opens the dish's own restaurant menu!)
  const searchMatchedDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const restById = new Map<string, Restaurant>();
    for (const r of visibleRestaurants) {
      restById.set(r.id, r);
    }

    return safeFoodCatalog
      .filter((item) => {
        if (!item?.restaurantId || !restById.has(item.restaurantId)) return false;
        if (dietFilter === 'veg' && item.vegIndicator !== 'veg') return false;
        if (dietFilter === 'non-veg' && item.vegIndicator !== 'non-veg') return false;
        return (
          (item.name || '').toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q) ||
          (item.subcategory || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [searchQuery, safeFoodCatalog, visibleRestaurants, dietFilter]);

  const activeRestaurant = useMemo(() => {
    if (!activeRestaurantId) return null;
    const allRests = Array.isArray(restaurants) ? restaurants : [];
    return allRests.find((r) => r.id === activeRestaurantId) || null;
  }, [activeRestaurantId, restaurants]);

  // Render Dedicated Restaurant Menu View when a restaurant is selected
  if (activeRestaurant) {
    return (
      <RestaurantMenuView
        restaurant={activeRestaurant}
        initialDishQuery={menuInitialSearch}
        onBack={() => {
          setActiveRestaurantId(null);
          setMenuInitialSearch('');
        }}
      />
    );
  }

  const isStorePaused =
    storeOperationsConfig &&
    (storeOperationsConfig.acceptNewOrders === false || storeOperationsConfig.pauseNewOrders === true);

  return (
    <div
      data-testid="home-restaurant-first"
      className={`min-h-screen min-h-[100dvh] w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 ${
        totalCartCount > 0 ? 'pb-40' : 'pb-28'
      }`}
    >
      {/* Top Bar with Address, Full View, and Original Nuvvo Branding */}
      <header className="flex items-center justify-between gap-3 mb-3">
        <button
          type="button"
          onClick={() => setShowAddressModal(true)}
          className="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 group min-w-0"
        >
          <div className="w-9 h-9 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
              <span>{currentAddress?.type || copy.deliveryTo}</span>
              <ChevronDown className="w-3 h-3 group-hover:translate-y-0.5 transition-transform" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate max-w-[180px] sm:max-w-[320px] md:max-w-md">
              {currentAddress?.street || currentAddress?.area || 'Chirala Town, Andhra Pradesh'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? copy.exitFull : copy.fullView}
            aria-label="Toggle Fullscreen"
            className="p-2 sm:px-3 sm:py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-orange-600 dark:hover:text-orange-400 hover:border-orange-300 shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 text-[11px] font-bold"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-orange-500" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? copy.exitFull : copy.fullView}
            </span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-sm">
            <img
              src="/nuvvo-logo.png"
              alt="Nuvvo"
              className="w-4 h-4 rounded-full object-cover bg-white"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <span>Nuvvo</span>
          </span>
        </div>
      </header>

      {/* Store Paused Informational Notice if Admin toggled Pause/Emergency Stop */}
      {isStorePaused && (
        <div className="mb-3 px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs font-bold text-amber-800 dark:text-amber-300">
          {copy.pausedNotice}
        </div>
      )}

      {/* Restaurant & Food Search Input */}
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={copy.searchPlaceholder}
          data-testid="home-search-input"
          className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl pl-10 pr-16 py-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all shadow-sm"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{copy.clear}</span>
          </button>
        )}
      </div>

      {/* PWA Install Banner */}
      <PWAInstallBanner />

      {/* Promotional Spotlight Carousel */}
      {!searchQuery && (
        <PromotionalCarousel
          setSelectedRestaurant={(rest: Restaurant | null) => {
            if (rest?.id) openRestaurant(rest.id);
          }}
          setSelectedCategory={(cat: string | null) => {
            setSelectedCategory(cat || 'All');
          }}
          setCurrentPage={setCurrentPage}
        />
      )}

      {/* Horizontal Food Category Icons + Veg / Non-Veg Filters */}
      <section className="mt-5 mb-4 space-y-3">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1 px-0.5">
          {categories.map((cat) => {
            const IconComp = getCategoryIcon(cat);
            const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="flex flex-col items-center gap-1.5 shrink-0 min-w-[66px] cursor-pointer group bg-transparent border-0 p-0"
              >
                <div
                  className={`w-13 h-13 rounded-2xl flex items-center justify-center border transition-all ${
                    isSelected
                      ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-500/25 scale-105'
                      : 'bg-white dark:bg-zinc-900 text-orange-600 dark:text-orange-400 border-slate-200 dark:border-zinc-800 group-hover:border-orange-300'
                  }`}
                >
                  <IconComp className="w-5 h-5" />
                </div>
                <span
                  className={`text-[11px] font-bold truncate max-w-[74px] ${
                    isSelected
                      ? 'text-orange-600 dark:text-orange-400 font-black'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {cat === 'All' ? copy.all : cat}
                </span>
              </button>
            );
          })}
        </div>

        {/* Veg / Non-Veg Dietary Filters */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-1 shadow-2xs">
            {(
              [
                { id: 'all', label: copy.all, dot: '' },
                { id: 'veg', label: copy.veg, dot: 'bg-emerald-500' },
                { id: 'non-veg', label: copy.nonVeg, dot: 'bg-rose-500' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`home-diet-${opt.id}`}
                onClick={() => setDietFilter(opt.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                  dietFilter === opt.id
                    ? opt.id === 'veg'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : opt.id === 'non-veg'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {opt.dot && (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      dietFilter === opt.id ? 'bg-white' : opt.dot
                    }`}
                  />
                )}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <span className="text-xs font-bold text-zinc-400">
            {filteredRestaurants.length} {copy.restaurantsCount}
          </span>
        </div>
      </section>

      {/* Search Matched Dishes Strip (Clicking opens the dish's dedicated restaurant menu!) */}
      {searchQuery.trim() && searchMatchedDishes.length > 0 && (
        <section className="mb-6">
          <h2 className="text-sm font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" />
            {copy.matchingDishes} ({searchMatchedDishes.length})
          </h2>
          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-2">
            {searchMatchedDishes.map((dish) => {
              const dishRest = visibleRestaurants.find((r) => r.id === dish.restaurantId);
              if (!dishRest) return null;
              const price =
                dish.discountPrice && dish.discountPrice < dish.price
                  ? dish.discountPrice
                  : dish.price;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => openRestaurant(dishRest.id, dish.name)}
                  className="shrink-0 w-64 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-2.5 flex items-center gap-3 text-left shadow-2xs hover:border-orange-400 transition-all cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-zinc-800">
                    <LazyImage
                      src={dish.image || dish.image_url || ''}
                      alt={dish.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-zinc-900 dark:text-zinc-100 truncate">
                      {dish.name}
                    </p>
                    <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 truncate mt-0.5">
                      {dishRest.name}
                    </p>
                    <p className="text-xs font-extrabold text-zinc-700 dark:text-zinc-300 mt-1 tabular-nums">
                      ₹{price}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Primary Restaurant Cards Listing */}
      <section>
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-lg sm:text-xl font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-2">
            <Store className="w-5 h-5 text-orange-500" />
            <span>
              {searchQuery.trim() ? copy.matchingRestaurants : copy.restaurantsTitle}
            </span>
          </h2>
        </div>

        {foodLoading && visibleRestaurants.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14">
            <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs text-zinc-500 font-medium">{copy.loadingText}</p>
          </div>
        ) : filteredRestaurants.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 text-center my-4">
            <Store className="w-10 h-10 text-orange-400 mx-auto mb-3 opacity-75" />
            <p className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
              {copy.noRestaurantsTitle}
            </p>
            <p className="text-xs text-zinc-500 mt-1">{copy.noRestaurantsDesc}</p>
            {(searchQuery || selectedCategory !== 'All' || dietFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setDietFilter('all');
                }}
                className="mt-4 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-black cursor-pointer hover:bg-orange-700 transition-colors"
              >
                {copy.resetFilters}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRestaurants.map((rest) => {
              const restDishes = dishesByRestaurant.get(rest.id) || [];
              const dishImages = restDishes
                .map((d) => d.image || d.image_url || '')
                .filter(Boolean);
              const isFav =
                Array.isArray(favoriteRestaurants) && favoriteRestaurants.includes(rest.id);
              const statusInfo = getRestaurantOpenStatus(rest);

              return (
                <RestaurantCard
                  key={rest.id}
                  restaurant={rest}
                  dishImages={dishImages}
                  dishCount={restDishes.length}
                  isFavorite={isFav}
                  onToggleFavorite={toggleFavoriteRestaurant}
                  onOpenMenu={(id) => openRestaurant(id)}
                  statusInfo={statusInfo}
                  copy={copy}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Sticky View Cart Bar on Home whenever Cart has items */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-[68px] left-0 right-0 z-40 px-3 sm:px-6 pointer-events-none">
          <div className="max-w-5xl mx-auto">
            <button
              type="button"
              data-testid="home-view-cart-bar"
              onClick={() => setCurrentPage('cart')}
              className="pointer-events-auto w-full bg-orange-600 hover:bg-orange-700 text-white rounded-2xl px-4 py-3 shadow-xl shadow-orange-600/25 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-black tracking-tight tabular-nums">
                  {totalCartCount} {totalCartCount === 1 ? copy.item : copy.items} • ₹
                  {cartSubtotal.toFixed(0)}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-black uppercase tracking-wide shrink-0">
                {copy.viewCart}
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Address Selector Modal */}
      {showAddressModal && (
        <AddressSelectorModal
          isOpen={showAddressModal}
          onClose={() => setShowAddressModal(false)}
        />
      )}
    </div>
  );
}
