import React, { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  Search,
  MapPin,
  Star,
  Clock,
  Flame,
  ChevronDown,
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
  Mic,
  MicOff,
  SlidersHorizontal,
  Zap,
  Calendar,
  Sparkles,
  Leaf,
  EyeOff,
  User as UserIcon,
  Check,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
  Sun,
  Moon,
} from 'lucide-react';
import LazyImage from './LazyImage';
import PromotionalCarousel from './PromotionalCarousel';
const AddressSelectorModal = lazy(() => import('./AddressSelectorModal'));
const RestaurantMenuView = lazy(() => import('./RestaurantMenuView'));
import { getDefaultCategoryImage } from '../data/defaultCategoryImages';
import { FoodItem, HomeSectionId, Restaurant } from '../types';
import {
  applySavedOrder,
  ESSENTIAL_HOME_SECTIONS,
  normalizeAppLayoutConfig,
} from '../utils/appLayoutCustomizer';
import {
  getVegMode,
  setVegMode,
  VEG_MODE_EVENT,
  getHiddenRestaurants,
  hideRestaurantById,
  unhideRestaurantById,
  HIDDEN_RESTAURANTS_EVENT,
  getPreferredScheduleMode,
  setPreferredScheduleMode,
  SCHEDULE_MODE_EVENT,
  getClosingSoonMinutes,
  setAppearanceMode,
} from '../utils/customerPreferences';
import { useHorizontalSwipe } from '../utils/useHorizontalSwipe';
import {
  filterValidCouponsForContext,
  formatOfferBadgeText,
  isCouponCurrentlyValid,
} from '../utils/offers';
import { getNuvvoOperationalStatus } from '../utils/operatingHours';

type SortOption = 'recommended' | 'rating' | 'deliveryTime' | 'distance' | 'costLow';
type PriceRangeFilter = 'all' | 'under250' | '250to500' | 'above500';

const HOME_COPY: Record<'en' | 'te' | 'hi', Record<string, string>> = {
  en: {
    deliveryTo: 'Delivery to',
    searchPlaceholder: 'Search restaurants, biryani, starters, pizzas...',
    listening: 'Listening...',
    clear: 'Clear',
    fullView: 'Full View',
    exitFull: 'Exit Full',
    all: 'All',
    veg: 'Veg',
    nonVeg: 'Non-Veg',
    vegMode: 'Veg Mode',
    filters: 'Filters',
    nearFast: 'Near & Fast',
    priceRange: 'Price Range',
    scheduled: 'Scheduled',
    scheduledActiveBanner: 'Scheduled booking selected — choose your delivery date & slot in Cart.',
    goToCart: 'Open Cart',
    under250: 'Under ₹250',
    mid250to500: '₹250–₹500',
    above500: '₹500+',
    allPrices: 'All Prices',
    recommendedTitle: 'Recommended For You',
    restaurantsTitle: 'All Restaurants Near You',
    matchingRestaurants: 'Matching Restaurants',
    matchingDishes: 'Dishes Matching Search',
    restaurantsCount: 'restaurants',
    viewMenu: 'View Menu',
    itemsCount: 'available items',
    availableOffersTitle: 'Available Offers',
    offerTapApply: 'Tap to apply',
    mins: 'mins',
    km: 'km',
    newBadge: 'New',
    closingSoon: 'Closing soon',
    noRestaurantsTitle: 'No matching restaurants found',
    noRestaurantsDesc: 'Try clearing your search or adjusting filters.',
    resetFilters: 'Show All Restaurants',
    loadingText: 'Loading kitchens & menus...',
    viewCart: 'View Cart',
    item: 'Item',
    items: 'Items',
    pausedNotice: 'Note: Store is currently paused for new orders.',
    sortBy: 'Sort By',
    sortRecommended: 'Recommended',
    sortRating: 'Rating: High to Low',
    sortDelivery: 'Delivery Time: Fastest',
    sortDistance: 'Distance: Nearest',
    sortCostLow: 'Cost: Low to High',
    minRating: 'Minimum Rating',
    offersOnly: 'Only Restaurants with Offers',
    applyFilters: 'Apply Filters',
    hiddenNotice: 'hidden in your preferences',
    manageHidden: 'Manage in Profile',
    restaurantHiddenToast: 'Restaurant hidden from Home.',
    undo: 'Undo',
    connectionWarning: 'Live menu connection interrupted. Showing last saved menu data without restoring sample items.',
    retry: 'Retry',
  },
  te: {
    deliveryTo: 'డెలివరీ చిరునామా',
    searchPlaceholder: 'రెస్టారెంట్లు, బిర్యానీ, స్టార్టర్స్ వెతకండి...',
    listening: 'వింటున్నాము...',
    clear: 'క్లియర్',
    fullView: 'ఫుల్ వ్యూ',
    exitFull: 'సాధారణం',
    all: 'అన్నీ',
    veg: 'వెజ్',
    nonVeg: 'నాన్-వెజ్',
    vegMode: 'వెజ్ మోడ్',
    filters: 'ఫిల్టర్లు',
    nearFast: 'దగ్గర & వేగంగా',
    priceRange: 'ధర పరిధి',
    scheduled: 'షెడ్యూల్డ్',
    scheduledActiveBanner: 'షెడ్యూల్డ్ డెలివరీ ఎంచుకోబడింది — కార్ట్‌లో సమయాన్ని ఎంచుకోండి.',
    goToCart: 'కార్ట్ తెరవండి',
    under250: '₹250 లోపు',
    mid250to500: '₹250–₹500',
    above500: '₹500+',
    allPrices: 'అన్ని ధరలు',
    recommendedTitle: 'మీకు సిఫార్సు చేసినవి',
    restaurantsTitle: 'మీ దగ్గరలోని అన్ని రెస్టారెంట్లు',
    matchingRestaurants: 'సరిపోయే రెస్టారెంట్లు',
    matchingDishes: 'సరిపోయే వంటకాలు',
    restaurantsCount: 'రెస్టారెంట్లు',
    viewMenu: 'మెనూ చూడండి',
    itemsCount: 'వంటకాలు',
    availableOffersTitle: 'అందుబాటులో ఉన్న ఆఫర్లు',
    offerTapApply: 'వర్తింపజేయండి',
    mins: 'నిమి',
    km: 'కి.మీ',
    newBadge: 'కొత్తది',
    closingSoon: 'త్వరలో మూసివేయబడుతుంది',
    noRestaurantsTitle: 'రెస్టారెంట్లు కనుగొనబడలేదు',
    noRestaurantsDesc: 'సెర్చ్ లేదా ఫిల్టర్స్ మార్చి ప్రయత్నించండి.',
    resetFilters: 'అన్ని రెస్టారెంట్లు చూపండి',
    loadingText: 'రెస్టారెంట్లు లోడ్ అవుతున్నాయి...',
    viewCart: 'కార్ట్ చూడండి',
    item: 'ఐటెమ్',
    items: 'ఐటెమ్స్',
    pausedNotice: 'గమనిక: ప్రస్తుతం కొత్త ఆర్డర్లు తాత్కాలికంగా నిలిపివేయబడ్డాయి.',
    sortBy: 'క్రమం',
    sortRecommended: 'సిఫార్సు చేసినవి',
    sortRating: 'రేటింగ్: ఎక్కువ నుండి తక్కువ',
    sortDelivery: 'వేగవంతమైన డెలివరీ',
    sortDistance: 'దగ్గర దూరం',
    sortCostLow: 'ధర: తక్కువ నుండి ఎక్కువ',
    minRating: 'కనీస రేటింగ్',
    offersOnly: 'ఆఫర్లు ఉన్నవి మాత్రమే',
    applyFilters: 'ఫిల్టర్లు వర్తింపజేయండి',
    hiddenNotice: 'దాచబడింది',
    manageHidden: 'ప్రొఫైల్‌లో నిర్వహించండి',
    restaurantHiddenToast: 'రెస్టారెంట్ హోమ్ నుండి దాచబడింది.',
    undo: 'రద్దు చేయండి',
    connectionWarning: 'లైవ్ మెనూ కనెక్షన్‌లో అంతరాయం ఏర్పడింది. శాంపిల్ మెనూ పునరుద్ధరించకుండా సేవ్ చేసిన డేటా చూపబడుతోంది.',
    retry: 'మళ్ళీ ప్రయత్నించండి',
  },
  hi: {
    deliveryTo: 'डिलीवरी पता',
    searchPlaceholder: 'रेस्तरां, बिरयानी, स्टार्टर्स खोजें...',
    listening: 'सुन रहे हैं...',
    clear: 'हटाएं',
    fullView: 'फ़ुल व्यू',
    exitFull: 'सामान्य',
    all: 'सभी',
    veg: 'वेज',
    nonVeg: 'नॉन-वेज',
    vegMode: 'वेज मोड',
    filters: 'फ़िल्टर',
    nearFast: 'नज़दीक और तेज़',
    priceRange: 'कीमत सीमा',
    scheduled: 'शेड्यूल्ड',
    scheduledActiveBanner: 'शेड्यूल्ड बुकिंग चालू है — कार्ट में अपना डिलीवरी स्लॉट चुनें।',
    goToCart: 'कार्ट खोलें',
    under250: '₹250 से कम',
    mid250to500: '₹250–₹500',
    above500: '₹500+',
    allPrices: 'सभी कीमतें',
    recommendedTitle: 'आपके लिए खास सुझाव',
    restaurantsTitle: 'आपके आस-पास के सभी रेस्तरां',
    matchingRestaurants: 'मिलते-जुलते रेस्तरां',
    matchingDishes: 'खोज से मेल खाने वाले व्यंजन',
    restaurantsCount: 'रेस्तरां',
    viewMenu: 'मेनू देखें',
    itemsCount: 'व्यंजन',
    availableOffersTitle: 'उपलब्ध ऑफ़र',
    offerTapApply: 'लागू करें',
    mins: 'मिनट',
    km: 'किमी',
    newBadge: 'नया',
    closingSoon: 'जल्द बंद होगा',
    noRestaurantsTitle: 'कोई रेस्तरां नहीं मिला',
    noRestaurantsDesc: 'कृपया खोज या फ़िल्टर बदलकर पुनः प्रयास करें।',
    resetFilters: 'सभी रेस्तरां दिखाएं',
    loadingText: 'रेस्तरां लोड हो रहे हैं...',
    viewCart: 'कार्ट देखें',
    item: 'आइटम',
    items: 'आइटम्स',
    pausedNotice: 'सूचना: स्टोर अभी नए ऑर्डर के लिए अस्थायी रूप से रुका हुआ है।',
    sortBy: 'क्रमबद्ध करें',
    sortRecommended: 'सुझाए गए',
    sortRating: 'रेटिंग: उच्च से निम्न',
    sortDelivery: 'सबसे तेज़ डिलीवरी',
    sortDistance: 'सबसे नज़दीकी दूरी',
    sortCostLow: 'कीमत: कम से अधिक',
    minRating: 'न्यूनतम रेटिंग',
    offersOnly: 'केवल ऑफ़र वाले रेस्तरां',
    applyFilters: 'फ़िल्टर लागू करें',
    hiddenNotice: 'आपकी पसंद में छिपा हुआ',
    manageHidden: 'प्रोफ़ाइल में प्रबंधित करें',
    restaurantHiddenToast: 'रेस्तरां होम से छिपा दिया गया।',
    undo: 'पूर्ववत करें',
    connectionWarning: 'लाइव मेनू कनेक्शन बाधित हुआ है। सैंपल डेटा बहाल किए बिना अंतिम सहेजा गया डेटा दिखाया जा रहा है।',
    retry: 'पुनः प्रयास करें',
  },
};

const CATEGORY_LABELS: Record<'en' | 'te' | 'hi', Record<string, string>> = {
  en: {},
  te: {
    All: 'అన్నీ',
    Biryani: 'బిర్యానీ',
    Starters: 'స్టార్టర్స్',
    'Fast Food': 'ఫాస్ట్ ఫుడ్',
    Desserts: 'డెజర్ట్స్',
    Beverages: 'పానీయాలు',
    Thali: 'భోజనం',
  },
  hi: {
    All: 'सभी',
    Biryani: 'बिरयानी',
    Starters: 'स्टार्टर्स',
    'Fast Food': 'फ़ास्ट फ़ूड',
    Desserts: 'मिठाइयाँ',
    Beverages: 'पेय पदार्थ',
    Thali: 'थाली',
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

interface FeaturedDishSlide {
  url: string;
  dishName?: string;
  dishPrice?: number;
}

interface RestaurantCardProps {
  restaurant: Restaurant;
  featuredDishes: FeaturedDishSlide[];
  dishCount: number;
  adminOfferLabels?: string[];
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onHideRestaurant: (id: string, name: string) => void;
  onOpenMenu: (id: string) => void;
  statusInfo: { status: string; label: string; color: string; nextOpeningText?: string | null };
  closingSoonMins: number | null;
  nuvvoIsOpen?: boolean;
  copy: Record<string, string>;
  compact?: boolean;
  cardIndex?: number;
}

function RestaurantCard({
  restaurant,
  featuredDishes,
  dishCount,
  adminOfferLabels = [],
  isFavorite,
  onToggleFavorite,
  onHideRestaurant,
  onOpenMenu,
  statusInfo,
  closingSoonMins,
  nuvvoIsOpen = true,
  copy,
  compact = false,
  cardIndex = 0,
}: RestaurantCardProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const didDragCardRef = useRef<boolean>(false);

  const carouselSlides = useMemo(() => {
    const seen = new Set<string>();
    const list: FeaturedDishSlide[] = [];
    const restUrl = (restaurant.image || '').trim();
    if (restUrl) {
      seen.add(restUrl);
      list.push({ url: restUrl });
    }
    for (const item of featuredDishes) {
      const clean = (item.url || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push({
          url: clean,
          dishName: item.dishName,
          dishPrice: item.dishPrice,
        });
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [restaurant.image, featuredDishes]);

  useEffect(() => {
    if (slideIdx >= carouselSlides.length) setSlideIdx(0);
  }, [carouselSlides.length, slideIdx]);

  const currentSlide = carouselSlides[slideIdx];
  const currentImg = currentSlide?.url || '';
  const hasMultipleImages = carouselSlides.length > 1;
  const isOpen = statusInfo.status === 'open';
  const isOpeningSoon = statusInfo.status === 'opening_soon';
  const canAcceptOrders = isOpen && nuvvoIsOpen;

  const cuisinesList =
    Array.isArray(restaurant.cuisines) && restaurant.cuisines.length > 0
      ? restaurant.cuisines
      : restaurant.cuisine
      ? [restaurant.cuisine]
      : restaurant.businessType
      ? [restaurant.businessType]
      : [];

  const genuineOffers = [
    ...(Array.isArray(restaurant.offers)
      ? restaurant.offers.filter((o) => typeof o === 'string' && o.trim().length > 0)
      : []),
    ...adminOfferLabels,
  ].filter((val, idx, arr) => val && arr.indexOf(val) === idx);

  const handleTouchStart = (e: React.TouchEvent) => {
    pointerStartX.current = e.touches[0].clientX;
    didDragCardRef.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (pointerStartX.current === null || !hasMultipleImages) return;
    const diff = pointerStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 36) {
      e.stopPropagation();
      didDragCardRef.current = true;
      if (diff > 0) {
        setSlideIdx((prev) => (prev + 1) % carouselSlides.length);
      } else {
        setSlideIdx((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length);
      }
    }
    pointerStartX.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!hasMultipleImages || e.button !== 0) return;
    pointerStartX.current = e.clientX;
    didDragCardRef.current = false;
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (pointerStartX.current === null || !hasMultipleImages) return;
    const diff = pointerStartX.current - e.clientX;
    if (Math.abs(diff) > 36) {
      e.stopPropagation();
      didDragCardRef.current = true;
      if (diff > 0) {
        setSlideIdx((prev) => (prev + 1) % carouselSlides.length);
      } else {
        setSlideIdx((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length);
      }
    }
    pointerStartX.current = null;
  };

  const handleCardKeyDown = (e: React.KeyboardEvent) => {
    if (!hasMultipleImages) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      setSlideIdx((prev) => (prev + 1) % carouselSlides.length);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      setSlideIdx((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length);
    }
  };

  return (
    <motion.article
      data-testid={compact ? `recommended-restaurant-${restaurant.id}` : `restaurant-card-${restaurant.id}`}
      tabIndex={0}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(cardIndex, 6) * 0.03, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      onKeyDown={handleCardKeyDown}
      onClick={() => {
        if (didDragCardRef.current) {
          didDragCardRef.current = false;
          return;
        }
        onOpenMenu(restaurant.id);
      }}
      className={`bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl overflow-hidden shadow-xs hover:shadow-lg transition-shadow duration-200 cursor-pointer group flex flex-col ${
        !isOpen ? 'opacity-90' : ''
      } ${compact ? 'w-[280px] sm:w-[310px] shrink-0' : ''}`}
    >
      {/* Large Swipeable Image Carousel (Manual Touch, Mouse Drag & Keyboard) */}
      <div
        className={`relative w-full bg-slate-100 dark:bg-zinc-800 overflow-hidden select-none ${
          compact ? 'h-40' : 'h-48 sm:h-52'
        } ${hasMultipleImages ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          pointerStartX.current = null;
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${slideIdx}-${currentImg}`}
            initial={{ opacity: 0.4, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full h-full"
          >
            <LazyImage
              src={currentImg}
              alt={currentSlide?.dishName ? `${restaurant.name} - ${currentSlide.dishName}` : restaurant.name}
              className={`w-full h-full object-cover group-hover:scale-103 transition-transform duration-500 ${
                !isOpen ? 'grayscale-[45%]' : ''
              }`}
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </AnimatePresence>

        {/* Subtle Dark Gradient Scrim for Legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

        {/* Top Row: Availability Badge + Hide + Favorite Heart */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wide backdrop-blur-md shadow-sm truncate ${
                closingSoonMins !== null || isOpeningSoon
                  ? 'bg-amber-600/95 text-white'
                  : canAcceptOrders
                  ? 'bg-emerald-600/90 text-white'
                  : 'bg-zinc-900/90 text-rose-300 border border-rose-500/40'
              }`}
            >
              {closingSoonMins !== null ? `${copy.closingSoon} (${closingSoonMins}m)` : statusInfo.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!compact && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onHideRestaurant(restaurant.id, restaurant.name);
                }}
                aria-label={`Hide ${restaurant.name}`}
                title="Hide restaurant"
                className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center text-white/85 hover:text-white transition-transform active:scale-90 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.85 }}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(restaurant.id);
              }}
              aria-label={`Favorite ${restaurant.name}`}
              className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <motion.span
                animate={isFavorite ? { scale: [1, 1.32, 1] } : { scale: 1 }}
                transition={{ duration: 0.24 }}
                className="inline-flex"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isFavorite ? 'fill-rose-500 text-rose-500' : 'text-white'
                  }`}
                />
              </motion.span>
            </motion.button>
          </div>
        </div>

        {/* Bottom Overlay: Featured Dish Label & Price + Genuine Offer Badge & Carousel Dots */}
        <div className="absolute bottom-2.5 left-3 right-3 flex flex-col gap-1.5 z-10 pointer-events-none">
          {currentSlide?.dishName && (
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0 max-w-[85%] px-2.5 py-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 text-white shadow-md">
                <p className="text-[11px] sm:text-xs font-extrabold leading-tight truncate">
                  {currentSlide.dishName}
                </p>
                {typeof currentSlide.dishPrice === 'number' && currentSlide.dishPrice > 0 && (
                  <p className="text-[10.5px] font-black text-orange-300 tabular-nums mt-0.5">
                    ₹{currentSlide.dishPrice}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-end justify-between gap-2">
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
                className="pointer-events-auto flex items-center gap-1 bg-black/45 backdrop-blur-xs px-2 py-1 rounded-full shrink-0"
              >
                {carouselSlides.map((_, i) => (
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
      </div>

      {/* Restaurant Details */}
      <div className={`${compact ? 'p-3.5' : 'p-4'} flex-1 flex flex-col justify-between gap-2.5`}>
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

          {!compact && restaurant.address && (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 line-clamp-1 mt-1 flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{restaurant.address}</span>
            </p>
          )}
          {!isOpen && statusInfo.nextOpeningText && (
            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 line-clamp-1 mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3 shrink-0" />
              <span className="truncate">{statusInfo.nextOpeningText}</span>
            </p>
          )}
        </div>

        <div className="pt-2.5 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300">
          <div className="flex items-center gap-2 min-w-0">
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
              <span className="text-zinc-400 font-semibold truncate tabular-nums">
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
    </motion.article>
  );
}

export default function Home() {
  const {
    user,
    foodCatalog,
    foodLoading,
    foodError,
    supabaseConnected,
    refetchFoodCatalog,
    restaurants,
    categories: configuredCategories,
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
    couponsList,
    applyCouponCode,
    appliedCoupon,
    darkMode,
    toggleDarkMode,
    publishedAppLayout,
  } = useApp();

  const copy = HOME_COPY[language] || HOME_COPY.en;

  const categorySwipe = useHorizontalSwipe(220);
  const filterSwipe = useHorizontalSwipe(180);
  const offersSwipe = useHorizontalSwipe(240);
  const matchedDishesSwipe = useHorizontalSwipe(240);
  const recommendedSwipe = useHorizontalSwipe(280);
  const [offerToast, setOfferToast] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [vegMode, setVegModeState] = useState<boolean>(() => getVegMode(user?.id));
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>(() =>
    getVegMode(user?.id) ? 'veg' : 'all'
  );
  const [nearFastOnly, setNearFastOnly] = useState<boolean>(false);
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [minRating, setMinRating] = useState<number>(0);
  const [offersOnly, setOffersOnly] = useState<boolean>(false);
  const [scheduledMode, setScheduledModeState] = useState<'ASAP' | 'SCHEDULED'>(() =>
    getPreferredScheduleMode()
  );
  const [hiddenRestaurantIds, setHiddenRestaurantIds] = useState<string[]>(() =>
    getHiddenRestaurants(user?.id)
  );
  const [showFiltersModal, setShowFiltersModal] = useState<boolean>(false);
  const [showAddressModal, setShowAddressModal] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string | null>(null);
  const [menuInitialSearch, setMenuInitialSearch] = useState<string>('');
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);
  const [hideToast, setHideToast] = useState<{ id: string; name: string } | null>(null);
  const [, setClockTick] = useState<number>(0);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const id = setInterval(() => setClockTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // Sync Veg Mode, Hidden Restaurants, and Schedule Mode across Home, Menu & Profile
  useEffect(() => {
    const syncVeg = getVegMode(user?.id);
    setVegModeState(syncVeg);
    setDietFilter(syncVeg ? 'veg' : 'all');
    setHiddenRestaurantIds(getHiddenRestaurants(user?.id));
  }, [user?.id]);

  useEffect(() => {
    const onVegChange = (e: Event) => {
      const enabled = Boolean((e as CustomEvent<{ enabled?: boolean }>).detail?.enabled);
      setVegModeState(enabled);
      setDietFilter(enabled ? 'veg' : 'all');
    };
    const onHiddenChange = () => {
      setHiddenRestaurantIds(getHiddenRestaurants(user?.id));
    };
    const onSchedChange = (e: Event) => {
      const m = (e as CustomEvent<{ mode?: 'ASAP' | 'SCHEDULED' }>).detail?.mode;
      if (m === 'ASAP' || m === 'SCHEDULED') setScheduledModeState(m);
    };
    window.addEventListener(VEG_MODE_EVENT, onVegChange as EventListener);
    window.addEventListener(HIDDEN_RESTAURANTS_EVENT, onHiddenChange as EventListener);
    window.addEventListener(SCHEDULE_MODE_EVENT, onSchedChange as EventListener);
    return () => {
      window.removeEventListener(VEG_MODE_EVENT, onVegChange as EventListener);
      window.removeEventListener(HIDDEN_RESTAURANTS_EVENT, onHiddenChange as EventListener);
      window.removeEventListener(SCHEDULE_MODE_EVENT, onSchedChange as EventListener);
    };
  }, [user?.id]);

  const handleToggleVegMode = (nextVal?: boolean) => {
    const resolved = typeof nextVal === 'boolean' ? nextVal : !vegMode;
    setVegMode(user?.id, resolved);
    setVegModeState(resolved);
    setDietFilter(resolved ? 'veg' : 'all');
  };

  const handleSelectDietFilter = (nextDiet: 'all' | 'veg' | 'non-veg') => {
    setDietFilter(nextDiet);
    if (nextDiet === 'veg') {
      setVegMode(user?.id, true);
      setVegModeState(true);
    } else if (vegMode) {
      setVegMode(user?.id, false);
      setVegModeState(false);
    }
  };

  const handleToggleScheduled = () => {
    const nextMode = scheduledMode === 'SCHEDULED' ? 'ASAP' : 'SCHEDULED';
    setScheduledModeState(nextMode);
    setPreferredScheduleMode(nextMode);
  };

  const handleHideRestaurant = (id: string, name: string) => {
    const nextList = hideRestaurantById(user?.id, id);
    setHiddenRestaurantIds(nextList);
    setHideToast({ id, name });
    setTimeout(() => {
      setHideToast((prev) => (prev?.id === id ? null : prev));
    }, 5000);
  };

  const handleUndoHide = () => {
    if (!hideToast) return;
    const nextList = unhideRestaurantById(user?.id, hideToast.id);
    setHiddenRestaurantIds(nextList);
    setHideToast(null);
  };

  // Optional Web Speech API voice search (only rendered if browser supports it)
  const isVoiceSearchSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const handleToggleVoiceSearch = () => {
    if (!isVoiceSearchSupported) return;
    if (isListeningVoice && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListeningVoice(false);
      return;
    }

    try {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setIsListeningVoice(true);
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setSearchQuery(transcript.trim());
        }
        setIsListeningVoice(false);
      };
      rec.onerror = () => setIsListeningVoice(false);
      rec.onend = () => setIsListeningVoice(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListeningVoice(false);
    }
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
    };
  }, []);

  const safeFoodCatalog = useMemo(
    () => (Array.isArray(foodCatalog) ? foodCatalog : []),
    [foodCatalog]
  );

  const approvedRestaurants = useMemo(() => {
    const safeRests = Array.isArray(restaurants) ? restaurants : [];
    return safeRests.filter((r) => r && r.isApproved !== false && r.isActive !== false);
  }, [restaurants]);

  const visibleRestaurants = useMemo(() => {
    const hiddenSet = new Set(hiddenRestaurantIds);
    const adminHiddenSet = new Set(publishedAppLayout?.hiddenRestaurantIds || []);
    return approvedRestaurants.filter((r) => !hiddenSet.has(r.id) && !adminHiddenSet.has(r.id));
  }, [approvedRestaurants, hiddenRestaurantIds, publishedAppLayout]);

  // Listen to Home BottomNav tab taps to return to the restaurant listing
  useEffect(() => {
    const onHomeTab = () => {
      setActiveRestaurantId(null);
      setMenuInitialSearch('');
    };
    const onOpenTargetRestaurant = (e: Event) => {
      const targetId = (e as CustomEvent<{ restaurantId?: string }>).detail?.restaurantId;
      if (targetId) {
        try { sessionStorage.removeItem('nuvvo_open_restaurant_id'); } catch {}
        setMenuInitialSearch('');
        setActiveRestaurantId(targetId);
      }
    };
    window.addEventListener('nuvvo:home-tab-click', onHomeTab);
    window.addEventListener('nuvvo:open-restaurant', onOpenTargetRestaurant as EventListener);
    try {
      const pendingId = sessionStorage.getItem('nuvvo_open_restaurant_id');
      if (pendingId) {
        sessionStorage.removeItem('nuvvo_open_restaurant_id');
        setMenuInitialSearch('');
        setActiveRestaurantId(pendingId);
      }
    } catch {}
    return () => {
      window.removeEventListener('nuvvo:home-tab-click', onHomeTab);
      window.removeEventListener('nuvvo:open-restaurant', onOpenTargetRestaurant as EventListener);
    };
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

  // Dynamic horizontal category list built from Admin-configured categories + actual foodCatalog categories
  const categoryRecords = useMemo(() => {
    const safeConfigured = Array.isArray(configuredCategories) ? configuredCategories : [];
    const sortedConfigured = [...safeConfigured].sort(
      (a, b) => Number(a.displayOrder ?? 999) - Number(b.displayOrder ?? 999)
    );

    const hiddenLower = new Set(
      sortedConfigured
        .filter((c) => c.isVisible === false && c.name?.trim().toLowerCase() !== 'all')
        .map((c) => c.name.trim().toLowerCase())
    );

    const dishImageFallback = new Map<string, string>();
    const actualCatalogCategories: string[] = [];
    for (const item of safeFoodCatalog) {
      if (!item?.category?.trim()) continue;
      const cleanName = item.category.trim();
      const lower = cleanName.toLowerCase();
      if (!actualCatalogCategories.some((c) => c.toLowerCase() === lower)) {
        actualCatalogCategories.push(cleanName);
      }
      if (!dishImageFallback.has(lower)) {
        const img = (item.image || item.image_url || '').trim();
        if (img) dishImageFallback.set(lower, img);
      }
    }

    const result: Array<{ id: string; name: string; image: string }> = [];
    const seen = new Set<string>();

    const allConfigured = sortedConfigured.find((c) => c.name?.trim().toLowerCase() === 'all');
    result.push({
      id: allConfigured?.id || 'cat_all',
      name: 'All',
      image: allConfigured?.image?.trim() || getDefaultCategoryImage('All') || '',
    });
    seen.add('all');

    for (const cfg of sortedConfigured) {
      if (!cfg?.name?.trim() || cfg.isVisible === false) continue;
      const lower = cfg.name.trim().toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      const resolvedImg =
        cfg.image?.trim() ||
        getDefaultCategoryImage(cfg.name) ||
        dishImageFallback.get(lower) ||
        '';
      result.push({
        id: cfg.id,
        name: cfg.name.trim(),
        image: resolvedImg,
      });
    }

    for (const catName of actualCatalogCategories) {
      const lower = catName.toLowerCase();
      if (seen.has(lower) || hiddenLower.has(lower)) continue;
      seen.add(lower);
      result.push({
        id: `auto_${lower.replace(/[^a-z0-9]+/g, '_')}`,
        name: catName,
        image: getDefaultCategoryImage(catName) || dishImageFallback.get(lower) || '',
      });
    }

    const adminHiddenCatIds = new Set(
      (publishedAppLayout?.hiddenCategoryIds || [])
        .map((id) => String(id || '').trim().toLowerCase())
        .filter((id) => id && id !== 'cat_all' && id !== 'all')
    );

    const visibleResult = result.filter(
      (catRec) =>
        catRec.id.toLowerCase() === 'cat_all' ||
        catRec.name.trim().toLowerCase() === 'all' ||
        (!adminHiddenCatIds.has(catRec.id.toLowerCase()) && !adminHiddenCatIds.has(catRec.name.trim().toLowerCase()))
    );

    return applySavedOrder(
      visibleResult,
      publishedAppLayout?.categoryOrder || [],
      (c) => c.id
    );
  }, [configuredCategories, safeFoodCatalog, publishedAppLayout]);

  // Pre-compute dishes grouped strictly by restaurantId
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

  const validActiveOffers = useMemo(
    () => (Array.isArray(couponsList) ? couponsList.filter((c) => isCouponCurrentlyValid(c)) : []),
    [couponsList]
  );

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

  // Helper: estimate restaurant price level using configured costForTwo or average dish price
  const getRestaurantCostMetric = (rest: Restaurant, restDishes: FoodItem[]): number => {
    if (typeof rest.costForTwo === 'number' && rest.costForTwo > 0) return rest.costForTwo;
    if (restDishes.length > 0) {
      const sum = restDishes.reduce((acc, d) => acc + Number(d.discountPrice || d.price || 0), 0);
      return Math.round((sum / restDishes.length) * 2);
    }
    return 0;
  };

  // Filtered & Sorted Restaurants based on Veg Mode, Category, Diet, Near & Fast, Price Range, Rating, Offers & Search
  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = visibleRestaurants.filter((rest) => {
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

      if (nearFastOnly) {
        const timeOk = typeof rest.deliveryTime === 'number' && rest.deliveryTime > 0 && rest.deliveryTime <= 35;
        const distOk = typeof rest.distance === 'number' && rest.distance > 0 && rest.distance <= 5;
        if (!timeOk && !distOk) return false;
      }

      if (minRating > 0) {
        if (typeof rest.rating !== 'number' || rest.rating < minRating) return false;
      }

      if (offersOnly) {
        const hasRestOffers = Array.isArray(rest.offers) && rest.offers.some((o) => typeof o === 'string' && o.trim().length > 0);
        const hasAdminOffers = filterValidCouponsForContext(validActiveOffers, { restaurantId: rest.id }).length > 0;
        if (!hasRestOffers && !hasAdminOffers) return false;
      }

      if (priceRange !== 'all') {
        const costMetric = getRestaurantCostMetric(rest, restDishes);
        const minDishPrice = restDishes.length > 0 ? Math.min(...restDishes.map((d) => Number(d.discountPrice || d.price || 0))) : costMetric;
        if (priceRange === 'under250') {
          if (!(costMetric > 0 && costMetric <= 250) && !(minDishPrice > 0 && minDishPrice <= 180)) return false;
        } else if (priceRange === '250to500') {
          if (costMetric > 0 && (costMetric < 250 || costMetric > 500)) return false;
        } else if (priceRange === 'above500') {
          if (costMetric <= 500) return false;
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

    const sorted = [...matched];
    sorted.sort((a, b) => {
      if (nearFastOnly || sortBy === 'deliveryTime') {
        return (a.deliveryTime || 999) - (b.deliveryTime || 999);
      }
      if (sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      }
      if (sortBy === 'distance') {
        return (a.distance ?? 999) - (b.distance ?? 999);
      }
      if (sortBy === 'costLow') {
        const costA = getRestaurantCostMetric(a, dishesByRestaurant.get(a.id) || []) || 9999;
        const costB = getRestaurantCostMetric(b, dishesByRestaurant.get(b.id) || []) || 9999;
        return costA - costB;
      }
      // 'recommended': Admin custom restaurant order first when configured, then open/promoted/rating
      const openA = getRestaurantOpenStatus(a).status === 'open' ? 1 : 0;
      const openB = getRestaurantOpenStatus(b).status === 'open' ? 1 : 0;
      if (openA !== openB) return openB - openA;
      const customOrder = publishedAppLayout?.restaurantOrder || [];
      if (customOrder.length > 0) {
        const idxA = customOrder.indexOf(a.id);
        const idxB = customOrder.indexOf(b.id);
        const rankA = idxA === -1 ? Number.MAX_SAFE_INTEGER : idxA;
        const rankB = idxB === -1 ? Number.MAX_SAFE_INTEGER : idxB;
        if (rankA !== rankB) return rankA - rankB;
      }
      const promoA = a.isPromoted ? 1 : 0;
      const promoB = b.isPromoted ? 1 : 0;
      if (promoA !== promoB) return promoB - promoA;
      return (b.rating || 0) - (a.rating || 0);
    });

    return sorted;
  }, [
    visibleRestaurants,
    dishesByRestaurant,
    selectedCategory,
    dietFilter,
    nearFastOnly,
    minRating,
    offersOnly,
    validActiveOffers,
    priceRange,
    sortBy,
    searchQuery,
    getRestaurantOpenStatus,
    publishedAppLayout,
  ]);

  // Recommended Restaurants curated purely from Admin-added restaurants matching active dietary filter
  const recommendedRestaurants = useMemo(() => {
    if (searchQuery.trim() || filteredRestaurants.length < 2) return [];
    const prioritized = [...filteredRestaurants].sort((a, b) => {
      const aOffersCount = (Array.isArray(a.offers) ? a.offers.length : 0) + filterValidCouponsForContext(validActiveOffers, { restaurantId: a.id }).length;
      const bOffersCount = (Array.isArray(b.offers) ? b.offers.length : 0) + filterValidCouponsForContext(validActiveOffers, { restaurantId: b.id }).length;
      const scoreA = (a.isPromoted ? 10 : 0) + (a.rating || 0) + (aOffersCount > 0 ? 1.5 : 0);
      const scoreB = (b.isPromoted ? 10 : 0) + (b.rating || 0) + (bOffersCount > 0 ? 1.5 : 0);
      return scoreB - scoreA;
    });
    return prioritized.slice(0, 6);
  }, [filteredRestaurants, searchQuery, validActiveOffers]);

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
      <Suspense fallback={<div className="p-8 text-center text-xs font-bold text-zinc-400">Loading menu...</div>}>
        <RestaurantMenuView
          restaurant={activeRestaurant}
          initialDishQuery={menuInitialSearch}
          onBack={() => {
            setActiveRestaurantId(null);
            setMenuInitialSearch('');
          }}
        />
      </Suspense>
    );
  }

  const nuvvoOpsStatus = getNuvvoOperationalStatus(storeOperationsConfig);
  const isStorePaused =
    nuvvoOpsStatus.status === 'temp_closed' ||
    (storeOperationsConfig &&
      (storeOperationsConfig.acceptNewOrders === false || storeOperationsConfig.pauseNewOrders === true));

  const activeFilterCount =
    (sortBy !== 'recommended' ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (offersOnly ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0);

  const cyclePriceRange = () => {
    const order: PriceRangeFilter[] = ['all', 'under250', '250to500', 'above500'];
    const idx = order.indexOf(priceRange);
    setPriceRange(order[(idx + 1) % order.length]);
  };

  const priceButtonLabel =
    priceRange === 'under250'
      ? copy.under250
      : priceRange === '250to500'
      ? copy.mid250to500
      : priceRange === 'above500'
      ? copy.above500
      : copy.priceRange;

  const localizedCategoryName = (cat: string) =>
    CATEGORY_LABELS[language]?.[cat] || (cat === 'All' ? copy.all : cat);

  const normalizedHomeLayout = normalizeAppLayoutConfig(publishedAppLayout);

  const homeSectionBlocks: Record<HomeSectionId, React.ReactNode> = {
    header: (
      <>
        {/* Top Bar: Delivery Location Selector, Brand Mark, Full View, Customer Profile Icon */}
        <header className="flex items-center justify-between gap-2.5 mb-3">
        <button
          type="button"
          onClick={() => setShowAddressModal(true)}
          className="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 group min-w-0"
        >
          <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
              <span>{currentAddress?.type || copy.deliveryTo}</span>
              <ChevronDown className="w-3.5 h-3.5 group-hover:translate-y-0.5 transition-transform" />
            </div>
            <p className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate max-w-[140px] sm:max-w-[320px] md:max-w-md">
              {currentAddress?.street || currentAddress?.area || 'Chirala Town, Andhra Pradesh'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="desktop-theme-toggle-btn"
            onClick={() => {
              const nextDark = !darkMode;
              toggleDarkMode();
              setAppearanceMode(nextDark ? 'dark' : 'light');
            }}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-zinc-700 dark:text-amber-400 hover:text-orange-600 dark:hover:text-amber-300 hover:border-orange-300 dark:hover:border-amber-500/40 shadow-2xs transition-all cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? copy.exitFull : copy.fullView}
            aria-label="Toggle Fullscreen"
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-orange-600 dark:hover:text-orange-400 hover:border-orange-300 shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 text-[11px] font-bold"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-orange-500" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {isFullscreen ? copy.exitFull : copy.fullView}
            </span>
          </button>

          <div
            data-testid="home-header-brand"
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs shrink-0"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black p-0.5 border border-amber-500/40 shrink-0 flex items-center justify-center overflow-hidden">
              <img
                src="/nuvvo-logo.png"
                alt="Nuvvo Logo"
                className="w-full h-full rounded-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-black text-sm sm:text-base tracking-tight text-zinc-950 dark:text-zinc-50 leading-none">
              Nuvvo
            </span>
          </div>

          {/* Customer Profile Icon */}
          <button
            type="button"
            data-testid="home-profile-btn"
            onClick={() => setCurrentPage('account')}
            aria-label="Open Customer Profile"
            title={user?.name || 'Profile'}
            className="w-10 h-10 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-black text-sm flex items-center justify-center overflow-hidden border-2 border-orange-500/40 shadow-sm cursor-pointer active:scale-95 transition-transform"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name || 'Profile'}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : user?.name ? (
              <span>{user.name.trim().charAt(0).toUpperCase()}</span>
            ) : (
              <UserIcon className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Nuvvo Platform Operating Hours / Pause Notice (Browsing remains available) */}
      {isStorePaused ? (
        <div
          data-testid="home-nuvvo-hours-notice"
          className="mb-3 px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs font-bold text-amber-800 dark:text-amber-300"
        >
          {storeOperationsConfig?.pauseReason || copy.pausedNotice}
        </div>
      ) : !nuvvoOpsStatus.isOpen ? (
        <div
          data-testid="home-nuvvo-hours-notice"
          className="mb-3 px-4 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{nuvvoOpsStatus.label} • {nuvvoOpsStatus.message}</span>
          </span>
        </div>
      ) : null}

      {/* Live Supabase / Server Connection Warning (Never restores sample data) */}
      {(foodError || !supabaseConnected) && (
        <div
          data-testid="home-connection-warning"
          role="status"
          className="mb-3 px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate sm:whitespace-normal">{foodError || copy.connectionWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => refetchFoodCatalog()}
            className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black shrink-0 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{copy.retry}</span>
          </button>
        </div>
      )}
      </>
    ),

    search: (
      /* Search Bar + Optional Voice Search */
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={isListeningVoice ? copy.listening : copy.searchPlaceholder}
          data-testid="home-search-input"
          className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl pl-10 pr-24 py-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all shadow-sm"
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={copy.clear}
              className="p-1.5 rounded-lg text-xs font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer flex items-center gap-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {isVoiceSearchSupported && (
            <button
              type="button"
              data-testid="home-voice-search-btn"
              onClick={handleToggleVoiceSearch}
              aria-label="Voice Search"
              title="Voice Search"
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                isListeningVoice
                  ? 'bg-orange-600 text-white animate-pulse shadow-sm'
                  : 'text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30'
              }`}
            >
              {isListeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
    ),

    banners: (
      /* Promotional Spotlight Carousel */
      !searchQuery ? (
        <PromotionalCarousel
          setSelectedRestaurant={(rest: Restaurant | null) => {
            if (rest?.id) openRestaurant(rest.id);
          }}
          setSelectedCategory={(cat: string | null) => {
            setSelectedCategory(cat || 'All');
          }}
          setCurrentPage={setCurrentPage}
        />
      ) : null
    ),

    diet_categories: (
      /* Veg Mode + Horizontal Food Categories + Discovery Filters */
      <section className="mt-5 mb-5 space-y-3.5">
        {/* Veg Mode Bar & Segmented Dietary Controls */}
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
                onClick={() => handleSelectDietFilter(opt.id)}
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

          {/* Dedicated Veg Mode Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={vegMode}
            data-testid="home-veg-mode-toggle"
            onClick={() => handleToggleVegMode()}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl border text-xs font-extrabold transition-all cursor-pointer ${
              vegMode
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-800 hover:border-emerald-400'
            }`}
          >
            <Leaf className={`w-3.5 h-3.5 ${vegMode ? 'text-white' : 'text-emerald-600'}`} />
            <span>{copy.vegMode}</span>
            <span
              className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                vegMode ? 'bg-white/25 justify-end' : 'bg-slate-200 dark:bg-zinc-700 justify-start'
              }`}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                className="w-3 h-3 rounded-full bg-white shadow-xs"
              />
            </span>
          </button>
        </div>

        {/* Premium Horizontal Food Categories with Studio Food Photos & Orange Selection Underline */}
        <div
          data-testid="home-category-strip"
          ref={categorySwipe.ref}
          {...categorySwipe.handlers}
          className="flex items-end gap-3.5 overflow-x-auto no-scrollbar pt-1 pb-0.5 px-0.5 scroll-smooth border-b border-slate-100 dark:border-zinc-800/80 cursor-grab active:cursor-grabbing"
        >
          {categoryRecords.map((catRec) => {
            const cat = catRec.name;
            const IconComp = getCategoryIcon(cat);
            const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
            const catImg = catRec.image;

            return (
              <motion.button
                key={catRec.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                data-testid={`home-category-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(cat)}
                className="flex flex-col items-center gap-1.5 shrink-0 min-w-[74px] pb-2 cursor-pointer group bg-transparent border-0 p-0 relative"
              >
                <div
                  className={`w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center border-2 transition-all duration-200 ${
                    isSelected
                      ? 'border-orange-500 shadow-md shadow-orange-500/20 scale-105 bg-orange-50 dark:bg-orange-950/40'
                      : 'bg-white dark:bg-zinc-900 text-orange-600 dark:text-orange-400 border-slate-200/90 dark:border-zinc-800 group-hover:border-orange-300 group-hover:scale-102'
                  }`}
                >
                  {catImg ? (
                    <LazyImage
                      src={catImg}
                      alt={localizedCategoryName(cat)}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <IconComp className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                  )}
                </div>
                <span
                  className={`text-[11.5px] truncate max-w-[82px] transition-colors ${
                    isSelected
                      ? 'text-orange-600 dark:text-orange-400 font-black'
                      : 'text-zinc-600 dark:text-zinc-300 font-bold group-hover:text-zinc-900 dark:group-hover:text-zinc-100'
                  }`}
                >
                  {localizedCategoryName(cat)}
                </span>
                <div className="h-[3px] w-11 flex justify-center">
                  {isSelected && (
                    <motion.span
                      layoutId="homeCategoryUnderline"
                      transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                      className="h-[3px] w-11 rounded-full bg-orange-600 block"
                    />
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Discovery Filter Bar: Filters, Near & Fast, Price Range, Scheduled */}
        <div
          ref={filterSwipe.ref}
          {...filterSwipe.handlers}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 cursor-grab active:cursor-grabbing"
        >
          <button
            type="button"
            data-testid="home-filters-btn"
            onClick={() => setShowFiltersModal(true)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
              activeFilterCount > 0
                ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-800 hover:border-orange-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{copy.filters}</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-black tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="home-near-fast-btn"
            onClick={() => setNearFastOnly((prev) => !prev)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
              nearFastOnly
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-800 hover:border-orange-300'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${nearFastOnly ? 'text-orange-400' : 'text-orange-500'}`} />
            <span>{copy.nearFast}</span>
          </button>

          <button
            type="button"
            data-testid="home-price-range-btn"
            onClick={cyclePriceRange}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
              priceRange !== 'all'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-800 hover:border-orange-300'
            }`}
          >
            <span>{priceButtonLabel}</span>
          </button>

          <button
            type="button"
            data-testid="home-scheduled-btn"
            onClick={handleToggleScheduled}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
              scheduledMode === 'SCHEDULED'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-800 hover:border-indigo-400'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{copy.scheduled}</span>
          </button>
        </div>

        <AnimatePresence>
          {scheduledMode === 'SCHEDULED' && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="px-3.5 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-between gap-2 text-xs"
            >
              <span className="font-bold text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>{copy.scheduledActiveBanner}</span>
              </span>
              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCurrentPage('cart')}
                  className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-black text-[11px] shrink-0 cursor-pointer"
                >
                  {copy.goToCart}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    ),

    offers: (
      /* Admin-Controlled Available Offers Section (Hidden completely when 0 valid active offers exist) */
      !searchQuery.trim() && validActiveOffers.length > 0 ? (
        <section className="mb-6" data-testid="home-available-offers-section">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-base sm:text-lg font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-2">
              <Tag className="w-4 h-4 text-orange-500" />
              <span>{copy.availableOffersTitle}</span>
            </h2>
          </div>
          <div
            ref={offersSwipe.ref}
            {...offersSwipe.handlers}
            className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1 cursor-grab active:cursor-grabbing"
          >
            {validActiveOffers.map((offer) => {
              const isApplied = appliedCoupon?.code === offer.code;
              const targetRest =
                Array.isArray(offer.applicableRestaurantIds) && offer.applicableRestaurantIds.length === 1
                  ? visibleRestaurants.find((r) => r.id === offer.applicableRestaurantIds![0])
                  : undefined;
              return (
                <button
                  key={offer.code}
                  type="button"
                  data-testid={`home-offer-card-${offer.code}`}
                  onClick={() => {
                    const res = applyCouponCode(offer.code);
                    setOfferToast(res.message);
                    setTimeout(() => setOfferToast(null), 3500);
                    if (targetRest) {
                      openRestaurant(targetRest.id);
                    }
                  }}
                  className={`shrink-0 min-w-[235px] max-w-[280px] text-left rounded-2xl p-3.5 border transition-all cursor-pointer select-none ${
                    isApplied
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700'
                      : 'bg-white dark:bg-zinc-900 border-orange-200/80 dark:border-zinc-800 hover:border-orange-400 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-black text-xs px-2 py-0.5 rounded-lg bg-orange-600 text-white">
                      {offer.code}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
                      {isApplied ? 'Applied' : copy.offerTapApply}
                    </span>
                  </div>
                  <p className="text-xs font-black text-zinc-900 dark:text-zinc-100 mt-2 truncate">
                    {formatOfferBadgeText(offer)}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                    {targetRest ? `${targetRest.name} • ` : ''}
                    {offer.description || 'Verified Admin deal'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      ) : null
    ),

    recommended: (
      /* Recommended Restaurants Grid with Large Images */
      recommendedRestaurants.length > 0 ? (
        <section className="mb-7" data-testid="home-recommended-section">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base sm:text-lg font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
              <span>{copy.recommendedTitle}</span>
            </h2>
          </div>

          <div
            ref={recommendedSwipe.ref}
            {...recommendedSwipe.handlers}
            className="flex items-stretch gap-4 overflow-x-auto no-scrollbar pb-2 cursor-grab active:cursor-grabbing"
          >
            {recommendedRestaurants.map((rest, idx) => {
              const restDishes = dishesByRestaurant.get(rest.id) || [];
              const availableRestDishes = restDishes.filter(
                (d) => d.isAvailable !== false && d.is_available !== false
              );
              const adminOfferLabels = filterValidCouponsForContext(validActiveOffers, {
                restaurantId: rest.id,
              }).map((c) => `${c.code}: ${formatOfferBadgeText(c)}`);
              const featuredDishes: FeaturedDishSlide[] = restDishes
                .filter((d) => Boolean((d.image || d.image_url || '').trim()))
                .map((d) => ({
                  url: (d.image || d.image_url || '').trim(),
                  dishName: d.name,
                  dishPrice:
                    d.discountPrice && d.discountPrice > 0 && d.discountPrice < d.price
                      ? d.discountPrice
                      : d.price,
                }));
              const isFav =
                Array.isArray(favoriteRestaurants) && favoriteRestaurants.includes(rest.id);
              const statusInfo = getRestaurantOpenStatus(rest);
              const closingSoonMins = getClosingSoonMinutes(rest, statusInfo);

              return (
                <RestaurantCard
                  key={`rec-${rest.id}`}
                  restaurant={rest}
                  featuredDishes={featuredDishes}
                  dishCount={availableRestDishes.length}
                  adminOfferLabels={adminOfferLabels}
                  isFavorite={isFav}
                  onToggleFavorite={toggleFavoriteRestaurant}
                  onHideRestaurant={handleHideRestaurant}
                  onOpenMenu={(id) => openRestaurant(id)}
                  statusInfo={statusInfo}
                  closingSoonMins={closingSoonMins}
                  nuvvoIsOpen={nuvvoOpsStatus.isOpen}
                  copy={copy}
                  compact
                  cardIndex={idx}
                />
              );
            })}
          </div>
        </section>
      ) : null
    ),

    restaurants: (
      <>
      {/* Search Matched Dishes Strip (Clicking opens the dish's dedicated restaurant menu!) */}
      {searchQuery.trim() && searchMatchedDishes.length > 0 && (
        <section className="mb-6">
          <h2 className="text-sm font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" />
            {copy.matchingDishes} ({searchMatchedDishes.length})
          </h2>
          <div
            ref={matchedDishesSwipe.ref}
            {...matchedDishesSwipe.handlers}
            className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-2 cursor-grab active:cursor-grabbing"
          >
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
          <span className="text-xs font-bold text-zinc-400 tabular-nums">
            {filteredRestaurants.length} {copy.restaurantsCount}
          </span>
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
            {(searchQuery ||
              selectedCategory !== 'All' ||
              dietFilter !== 'all' ||
              nearFastOnly ||
              priceRange !== 'all' ||
              minRating > 0 ||
              offersOnly) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  handleToggleVegMode(false);
                  setNearFastOnly(false);
                  setPriceRange('all');
                  setMinRating(0);
                  setOffersOnly(false);
                  setSortBy('recommended');
                }}
                className="mt-4 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-black cursor-pointer hover:bg-orange-700 transition-colors"
              >
                {copy.resetFilters}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRestaurants.map((rest, idx) => {
              const restDishes = dishesByRestaurant.get(rest.id) || [];
              const availableRestDishes = restDishes.filter(
                (d) => d.isAvailable !== false && d.is_available !== false
              );
              const adminOfferLabels = filterValidCouponsForContext(validActiveOffers, {
                restaurantId: rest.id,
              }).map((c) => `${c.code}: ${formatOfferBadgeText(c)}`);
              const featuredDishes: FeaturedDishSlide[] = restDishes
                .filter((d) => Boolean((d.image || d.image_url || '').trim()))
                .map((d) => ({
                  url: (d.image || d.image_url || '').trim(),
                  dishName: d.name,
                  dishPrice:
                    d.discountPrice && d.discountPrice > 0 && d.discountPrice < d.price
                      ? d.discountPrice
                      : d.price,
                }));
              const isFav =
                Array.isArray(favoriteRestaurants) && favoriteRestaurants.includes(rest.id);
              const statusInfo = getRestaurantOpenStatus(rest);
              const closingSoonMins = getClosingSoonMinutes(rest, statusInfo);

              return (
                <RestaurantCard
                  key={rest.id}
                  restaurant={rest}
                  featuredDishes={featuredDishes}
                  dishCount={availableRestDishes.length}
                  adminOfferLabels={adminOfferLabels}
                  isFavorite={isFav}
                  onToggleFavorite={toggleFavoriteRestaurant}
                  onHideRestaurant={handleHideRestaurant}
                  onOpenMenu={(id) => openRestaurant(id)}
                  statusInfo={statusInfo}
                  closingSoonMins={closingSoonMins}
                  nuvvoIsOpen={nuvvoOpsStatus.isOpen}
                  copy={copy}
                  cardIndex={idx}
                />
              );
            })}
          </div>
        )}

        {hiddenRestaurantIds.length > 0 && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setCurrentPage('account')}
              className="text-xs font-bold text-zinc-400 hover:text-orange-600 cursor-pointer bg-transparent border-0"
            >
              {hiddenRestaurantIds.length} {copy.hiddenNotice} • {copy.manageHidden}
            </button>
          </div>
        )}
      </section>
      </>
    ),
  };

  return (
    <div
      data-testid="home-restaurant-first"
      className={`min-h-screen min-h-[100dvh] w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 ${
        totalCartCount > 0
          ? 'pb-[calc(var(--nuvvo-bottom-nav-height,68px)+116px)]'
          : 'pb-[calc(var(--nuvvo-bottom-nav-height,68px)+40px)]'
      }`}
    >
      {/* Hide Toast with Undo */}
      <AnimatePresence>
        {hideToast && (
          <motion.div
            key={hideToast.id}
            initial={{ opacity: 0, y: -20, scale: 0.96, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: -16, scale: 0.96, x: '-50%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-4 left-1/2 z-50 bg-zinc-900 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-bold border border-zinc-700"
          >
            <span className="truncate max-w-[200px]">
              {hideToast.name}: {copy.restaurantHiddenToast}
            </span>
            <button
              type="button"
              onClick={handleUndoHide}
              className="text-orange-400 hover:text-orange-300 font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              {copy.undo}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {offerToast && (
          <motion.div
            key={offerToast}
            initial={{ opacity: 0, y: -16, scale: 0.96, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: -12, scale: 0.96, x: '-50%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-14 left-1/2 z-50 bg-zinc-900 text-white px-4 py-2 rounded-2xl shadow-xl text-xs font-bold border border-orange-500/40 max-w-[90vw] truncate"
          >
            {offerToast}
          </motion.div>
        )}
      </AnimatePresence>

      {normalizedHomeLayout.homeSections.map((sec) => {
        const isEssential = ESSENTIAL_HOME_SECTIONS.has(sec.id);
        if (!isEssential && sec.visible === false) return null;
        return <React.Fragment key={sec.id}>{homeSectionBlocks[sec.id]}</React.Fragment>;
      })}

      {/* Filters Modal Sheet */}
      <AnimatePresence>
        {showFiltersModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setShowFiltersModal(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 32, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              data-testid="home-filters-modal"
              className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-5 max-h-[82vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-base font-black text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-orange-500" />
                <span>{copy.filters}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowFiltersModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sort By */}
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                {copy.sortBy}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'recommended', label: copy.sortRecommended },
                    { id: 'rating', label: copy.sortRating },
                    { id: 'deliveryTime', label: copy.sortDelivery },
                    { id: 'distance', label: copy.sortDistance },
                    { id: 'costLow', label: copy.sortCostLow },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSortBy(s.id)}
                    className={`px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-1 cursor-pointer transition-all ${
                      sortBy === s.id
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700'
                    }`}
                  >
                    <span className="truncate">{s.label}</span>
                    {sortBy === s.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                {copy.priceRange}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'all', label: copy.allPrices },
                    { id: 'under250', label: copy.under250 },
                    { id: '250to500', label: copy.mid250to500 },
                    { id: 'above500', label: copy.above500 },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPriceRange(p.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      priceRange === p.id
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                        : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Minimum Rating */}
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                {copy.minRating}
              </p>
              <div className="flex items-center gap-2">
                {[0, 3.5, 4.0, 4.5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setMinRating(r)}
                    className={`flex-1 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
                      minRating === r
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700'
                    }`}
                  >
                    {r === 0 ? copy.all : `${r}+ ★`}
                  </button>
                ))}
              </div>
            </div>

            {/* Offers Toggle */}
            <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 cursor-pointer">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                <Tag className="w-4 h-4 text-orange-500" />
                {copy.offersOnly}
              </span>
              <input
                type="checkbox"
                checked={offersOnly}
                onChange={(e) => setOffersOnly(e.target.checked)}
                className="w-4 h-4 accent-orange-600 cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSortBy('recommended');
                  setPriceRange('all');
                  setMinRating(0);
                  setOffersOnly(false);
                  setNearFastOnly(false);
                }}
                className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-extrabold cursor-pointer"
              >
                {copy.clear}
              </button>
              <button
                type="button"
                onClick={() => setShowFiltersModal(false)}
                className="flex-1 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                {copy.applyFilters}
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky View Cart Bar on Home whenever Cart has items */}
      <AnimatePresence>
        {totalCartCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="fixed bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+8px)] left-0 right-0 z-[75] px-3 sm:px-6 pointer-events-none"
          >
            <div className="max-w-5xl mx-auto">
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                data-testid="home-view-cart-bar"
                onClick={() => setCurrentPage('cart')}
                className="pointer-events-auto w-full bg-orange-600 hover:bg-orange-700 text-white rounded-2xl px-4 py-3 shadow-xl shadow-orange-600/25 flex items-center justify-between gap-3 cursor-pointer transition-colors"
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
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Address Selector Modal */}
      {showAddressModal && (
        <Suspense fallback={null}>
          <AddressSelectorModal
            isOpen={showAddressModal}
            onClose={() => setShowAddressModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
