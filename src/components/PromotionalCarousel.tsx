import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Ticket, Sparkles, MapPin, Star, Flame, Percent, ArrowRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Banner } from '../types';
import { useBannerActions } from './BannerSlider';
import { LazyImage } from './LazyImage';
import { useHorizontalSwipe } from '../utils/useHorizontalSwipe';
import { applySavedOrder } from '../utils/appLayoutCustomizer';

interface PromotionalCarouselProps {
  setSelectedRestaurant?: (restaurant: any) => void;
  setLocalSearch?: (search: string) => void;
  setSelectedCategory?: (category: string | null) => void;
  setCurrentPage?: (page: string) => void;
  setHighRated?: (highRated: boolean) => void;
  setVoiceToast?: (toast: string | null) => void;
}

export default function PromotionalCarousel({
  setSelectedRestaurant,
  setLocalSearch,
  setSelectedCategory,
  setCurrentPage,
  setHighRated,
  setVoiceToast
}: PromotionalCarouselProps) {
  const { banners, applyCouponCode, restaurants, publishedAppLayout } = useApp();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'restaurants' | 'coupons'>('all');
  const pointerStartX = useRef<number | null>(null);
  const didDragRef = useRef<boolean>(false);
  const filterTabSwipe = useHorizontalSwipe(180);

  const { handleBannerClick } = useBannerActions({
    setSelectedRestaurant,
    setLocalSearch,
    setSelectedCategory,
    setCurrentPage,
    setHighRated,
    setVoiceToast
  });

  // Only show Admin-created, active & non-expired banners ordered/filtered by published layout
  const liveBanners = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const hiddenSet = new Set(publishedAppLayout?.hiddenBannerIds || []);
    const active = (banners || []).filter(b => {
      if (!b.enabled) return false;
      if (hiddenSet.has(String(b.id))) return false;
      if (b.startDate && b.startDate > todayStr) return false;
      if (b.endDate && b.endDate < todayStr) return false;
      return true;
    });
    return applySavedOrder(active, publishedAppLayout?.bannerOrder || [], (b) => String(b.id));
  }, [banners, publishedAppLayout]);

  const filteredBanners = useMemo(() => {
    if (activeTab === 'restaurants') {
      return liveBanners.filter(b => b.actionType === 'restaurant');
    }
    if (activeTab === 'coupons') {
      return liveBanners.filter(b => b.actionType === 'coupon' || b.actionType === 'offer');
    }
    return liveBanners;
  }, [liveBanners, activeTab]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [activeTab]);

  useEffect(() => {
    if (currentIndex >= filteredBanners.length && filteredBanners.length > 0) {
      setCurrentIndex(0);
    }
  }, [currentIndex, filteredBanners.length]);

  // Hide promotional section completely if zero valid active Admin banners exist
  if (liveBanners.length === 0) {
    return null;
  }

  const handlePrev = () => {
    if (filteredBanners.length <= 1) return;
    setCurrentIndex(prev => (prev - 1 + filteredBanners.length) % filteredBanners.length);
  };

  const handleNext = () => {
    if (filteredBanners.length <= 1) return;
    setCurrentIndex(prev => (prev + 1) % filteredBanners.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    pointerStartX.current = e.touches[0].clientX;
    didDragRef.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (pointerStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = pointerStartX.current - touchEndX;
    if (Math.abs(diff) > 40) {
      didDragRef.current = true;
      if (diff > 0) handleNext();
      else handlePrev();
    }
    pointerStartX.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    pointerStartX.current = e.clientX;
    didDragRef.current = false;
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (pointerStartX.current === null) return;
    const diff = pointerStartX.current - e.clientX;
    if (Math.abs(diff) > 40) {
      didDragRef.current = true;
      if (diff > 0) handleNext();
      else handlePrev();
    }
    pointerStartX.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    }
  };

  const handleQuickApplyCoupon = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    if (applyCouponCode) {
      const res = applyCouponCode(code);
      if (setVoiceToast) {
        setVoiceToast(res.success ? `Coupon "${code}" applied: ${res.message}` : res.message);
        setTimeout(() => setVoiceToast(null), 4000);
      }
    }
  };

  const activeBanner = filteredBanners[currentIndex];

  const getAssociatedRestaurant = (banner: Banner) => {
    if (banner.actionType !== 'restaurant' || !banner.actionValue) return null;
    const query = banner.actionValue.toLowerCase();
    return restaurants.find(r => r.id === banner.actionValue || r.name.toLowerCase().includes(query));
  };

  return (
    <div
      id="promotional-carousel-section"
      className="space-y-4"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="region"
      aria-label="Spotlight campaigns"
    >
      {/* Category Tabs & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h3 className="text-lg font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-500 fill-orange-500" />
            Spotlight Campaigns
          </h3>
          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
            Swipe manually to explore verified partner offers
          </p>
        </div>

        <div
          ref={filterTabSwipe.ref}
          {...filterTabSwipe.handlers}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1"
        >
          {[
            { id: 'all', label: 'All Campaigns', icon: Sparkles },
            { id: 'restaurants', label: 'Kitchen Spotlight', icon: MapPin },
            { id: 'coupons', label: 'Offer Codes', icon: Ticket }
          ].map(tab => {
            const TabIcon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[10.5px] font-black uppercase tracking-wider transition-all whitespace-nowrap active:scale-95 cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                    : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-slate-100 dark:border-zinc-800 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeBanner ? (
        <div className="relative w-full">
          <div
            className="relative w-full h-[180px] sm:h-[196px] overflow-hidden rounded-3xl shadow-lg border border-slate-100 dark:border-zinc-800 select-none bg-zinc-950 cursor-grab active:cursor-grabbing"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              pointerStartX.current = null;
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeTab}-${currentIndex}-${activeBanner.id}`}
                initial={{ opacity: 0, x: 40, scale: 0.99 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -40, scale: 0.99 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => {
                  if (didDragRef.current) {
                    didDragRef.current = false;
                    return;
                  }
                  handleBannerClick(activeBanner);
                }}
                className={`absolute inset-0 w-full h-full p-5 sm:p-6 text-white flex flex-col justify-between cursor-pointer ${
                  activeBanner.color || 'bg-gradient-to-r from-zinc-800 to-zinc-900'
                }`}
              >
                {activeBanner.image && (
                  <>
                    <LazyImage
                      src={activeBanner.image}
                      alt={activeBanner.title}
                      parentClassName="absolute inset-0 w-full h-full"
                      className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/35 pointer-events-none" />
                  </>
                )}

                <div className="relative z-10 flex justify-between items-start gap-4">
                  <span className="text-[9.5px] font-black uppercase tracking-widest px-3 py-1 rounded-full flex items-center gap-1.5 bg-black/40 backdrop-blur-md border border-white/10 shadow-xs">
                    {activeBanner.actionType === 'restaurant' ? (
                      <>
                        <MapPin className="w-3 h-3 text-rose-400 fill-rose-400" />
                        <span className="text-rose-100">Restaurant Special</span>
                      </>
                    ) : activeBanner.actionType === 'coupon' || activeBanner.actionType === 'offer' ? (
                      <>
                        <Ticket className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-100">Verified Offer</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span className="text-amber-100">Campaign</span>
                      </>
                    )}
                  </span>

                  {activeBanner.discount ? (
                    <span className="text-[10px] bg-red-600 text-white font-black px-2.5 py-1 rounded-lg uppercase tracking-wider shadow-sm flex items-center gap-1">
                      <Percent className="w-3 h-3" />
                      {activeBanner.discount}
                    </span>
                  ) : getAssociatedRestaurant(activeBanner)?.rating ? (
                    <span className="text-[10px] bg-amber-500/90 backdrop-blur text-white font-extrabold px-2.5 py-0.5 rounded-lg flex items-center gap-1 shadow-xs font-mono">
                      <Star className="w-3 h-3 fill-current text-white" />
                      {getAssociatedRestaurant(activeBanner)?.rating?.toFixed(1)}
                    </span>
                  ) : (
                    <span className="text-[9px] bg-orange-500 text-white font-black px-2.5 py-0.5 rounded-md uppercase tracking-wider shadow-xs">
                      ACTIVE
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex-1 flex flex-col justify-center mt-3 max-w-lg">
                  <h3 className="text-base sm:text-xl font-black tracking-tight leading-snug drop-shadow-sm line-clamp-1">
                    {activeBanner.title}
                  </h3>
                  <p className="text-xs text-white/90 font-medium leading-relaxed mt-1 line-clamp-2 drop-shadow-sm max-w-md">
                    {activeBanner.description}
                  </p>

                  {activeBanner.actionType === 'restaurant' && (() => {
                    const r = getAssociatedRestaurant(activeBanner);
                    if (r) {
                      return (
                        <div className="flex items-center gap-2 mt-2 text-[10px] font-bold text-orange-200">
                          {Array.isArray(r.cuisines) && r.cuisines.length > 0 && (
                            <span className="bg-orange-500/30 px-2 py-0.5 rounded border border-orange-500/20">
                              {r.cuisines.slice(0, 2).join(' • ')}
                            </span>
                          )}
                          {typeof r.deliveryTime === 'number' && r.deliveryTime > 0 && (
                            <span>• {r.deliveryTime} mins delivery</span>
                          )}
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>

                <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-3 mt-2">
                  <div className="flex items-center gap-2">
                    {activeBanner.couponCode ? (
                      <div className="flex items-center bg-white/10 rounded-lg overflow-hidden border border-white/20 p-0.5">
                        <span className="text-[10px] font-mono font-black px-2 py-1 text-orange-100 tracking-wider">
                          CODE: {activeBanner.couponCode}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleQuickApplyCoupon(e, activeBanner.couponCode!)}
                          className="bg-white text-zinc-950 hover:bg-orange-50 font-black text-[9px] uppercase px-2.5 py-1 rounded-md transition duration-150 active:scale-95"
                        >
                          Apply Code
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-200 flex items-center gap-1">
                        {activeBanner.actionType === 'restaurant' ? 'View Kitchen Menu' : 'View Offer'}
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    )}

                    {activeBanner.expiryDate && (
                      <span className="text-[9px] text-white/60 italic font-mono hidden sm:inline ml-2">
                        Ends: {activeBanner.expiryDate}
                      </span>
                    )}
                  </div>

                  <span className="bg-white text-zinc-950 font-black text-[9.5px] uppercase px-4 py-2 rounded-xl shadow-md">
                    {activeBanner.actionType === 'restaurant' ? 'View Menu' : 'View Details'}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      ) : null}

      {filteredBanners.length > 1 && (
        <div className="flex justify-end items-center px-1">
          <div className="flex gap-1.5 ml-auto">
            {filteredBanners.map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                onClick={() => setCurrentIndex(dotIdx)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  dotIdx === currentIndex
                    ? 'w-5 bg-orange-500 shadow-xs'
                    : 'w-1.5 bg-slate-200 dark:bg-zinc-800 hover:bg-orange-300'
                }`}
                aria-label={`Go to slide ${dotIdx + 1}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
