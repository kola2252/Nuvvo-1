/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import { Heart, Star, ShoppingBag, Trash, HeartCrack, ChevronLeft, X } from 'lucide-react';
import { VegIndicator } from '../types';

import { evaluateOrderAvailability } from '../utils/operatingHours';

export default function FavoritesScreen() {
  const { 
    favoriteFoods, favoriteRestaurants, 
    foodCatalog, restaurants, storeOperationsConfig,
    addToCart, toggleFavoriteFood, toggleFavoriteRestaurant,
    setSelectedFoodItem, setCurrentPage,
    pageHistory, goBack, closePage
  } = useApp();

  const [activeTab, setActiveTab] = useState<'dishes' | 'restaurants'>('dishes');
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setActionFeedback({ type, message });
    setTimeout(() => {
      setActionFeedback((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const handleOpenFavoriteRestaurant = (restaurantId: string) => {
    try {
      sessionStorage.setItem('nuvvo_open_restaurant_id', restaurantId);
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nuvvo:open-restaurant', { detail: { restaurantId } }));
    }
    setCurrentPage('home');
  };

  // Query catalog data
  const favDishes = foodCatalog.filter(item => favoriteFoods.includes(item.id));
  const favRests = restaurants.filter(item => favoriteRestaurants.includes(item.id));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-[calc(var(--nuvvo-bottom-nav-height,68px)+36px)] duration-300">
      
      {/* Upper header */}
      <div className="sticky top-0 bg-white dark:bg-zinc-900 border-b border-slate-100 dark:border-zinc-800 p-4 z-10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={pageHistory.length > 1 ? goBack : closePage}
            className="p-1.5 bg-slate-150 dark:bg-zinc-800 hover:bg-slate-250 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
            title="Go Back"
            id="favorites-screen-back-btn"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={closePage}
            className="p-1.5 bg-slate-150 dark:bg-zinc-800 hover:bg-slate-250 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
            title="Close to Home"
            id="favorites-screen-close-btn"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-8 h-8 rounded-full bg-black p-0.5 border border-amber-500/30 shrink-0 flex items-center justify-center shadow-xs">
            <img src="/nuvvo-logo.png" alt="Nuvvo Logo" className="w-full h-full rounded-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <h2 className="text-xl font-extrabold text-zinc-900 dark:text-zinc-50 tracking-tight flex items-center gap-1.5 ml-1">
            <Heart className="w-5.5 h-5.5 text-red-500 fill-red-500" /> Favorites Vault
          </h2>
        </div>
        <span className="text-xs bg-red-50 dark:bg-red-950/20 text-red-500 px-3 py-1 rounded-full font-bold">
          {favDishes.length + favRests.length} Saved
        </span>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-4">
        <AnimatePresence>
          {actionFeedback && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
                actionFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span>{actionFeedback.message}</span>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Tab slider switches */}
        <div className="flex bg-slate-100 dark:bg-zinc-900 p-1 rounded-2xl border">
          <button
            onClick={() => setActiveTab('dishes')}
            className={`relative flex-1 py-2.5 text-center text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'dishes'
                ? 'text-zinc-900 dark:text-zinc-50'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {activeTab === 'dishes' && (
              <motion.span
                layoutId="favoritesActiveTab"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl shadow-sm"
              />
            )}
            <span className="relative z-10">Dishes ({favDishes.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('restaurants')}
            className={`relative flex-1 py-2.5 text-center text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'restaurants'
                ? 'text-zinc-900 dark:text-zinc-50'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {activeTab === 'restaurants' && (
              <motion.span
                layoutId="favoritesActiveTab"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl shadow-sm"
              />
            )}
            <span className="relative z-10">Restaurants ({favRests.length})</span>
          </button>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'dishes' ? (
            <motion.div
              key="fav-dishes-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {favDishes.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-zinc-900 border rounded-3xl p-6">
                  <HeartCrack className="w-12 h-12 text-zinc-300 mx-auto mb-2" />
                  <p className="text-sm font-extrabold text-zinc-800 dark:text-zinc-200">No favorite meals saved.</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Tap the heart button on any of Nuvvo's menu items to quick-add.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {favDishes.map((food, idx) => {
                      const dishRest = food.restaurantId ? restaurants.find(r => r.id === food.restaurantId) : undefined;
                      const dishUnavailable = food.isAvailable === false || food.is_available === false;
                      return (
                      <motion.div
                        key={food.id}
                        layout
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -24, scale: 0.96 }}
                        transition={{ duration: 0.2, delay: Math.min(idx, 5) * 0.03, ease: [0.16, 1, 0.3, 1] }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFoodItem(food);
                        }}
                        className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-2xl p-3 flex gap-3 shadow-sm relative cursor-pointer hover:shadow-md transition-shadow"
                      >
                        <img
                          src={food.image || food.image_url || ''}
                          alt={food.name}
                          className="w-20 h-20 rounded-xl object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex-1 flex flex-col justify-between overflow-hidden">
                          <div>
                            <div className="flex items-center gap-1.5">
                              {food.vegIndicator === VegIndicator.VEG ? (
                                <span className="veg-icon shrink-0"><span className="veg-dot" /></span>
                              ) : (
                                <span className="nonveg-icon shrink-0"><span className="nonveg-dot" /></span>
                              )}
                              <h4 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-50 truncate">{food.name}</h4>
                            </div>
                            <p className="text-[10px] text-zinc-400 uppercase font-mono font-bold mt-0.5 truncate">
                              {dishRest ? `${dishRest.name} • ` : ''}{food.category}
                            </p>
                          </div>

                          <div className="flex items-center justify-between mt-2.5">
                            <span className="text-sm font-black text-zinc-900 dark:text-zinc-50 font-mono">₹{food.discountPrice || food.price}</span>

                            <div className="flex items-center gap-1.5">
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFavoriteFood(food.id);
                                }}
                                aria-label={`Remove ${food.name} from favorites`}
                                className="p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                              >
                                <Trash className="w-4 h-4" />
                              </motion.button>
                              <motion.button
                                whileTap={{ scale: 0.93 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (dishUnavailable) {
                                    showFeedback('error', `"${food.name}" is currently marked unavailable.`);
                                    return;
                                  }
                                  const availability = evaluateOrderAvailability(storeOperationsConfig, dishRest);
                                  if (!availability.canOrder) {
                                    showFeedback('error', availability.reason || 'Ordering is currently closed for this restaurant.');
                                    return;
                                  }
                                  addToCart(food);
                                  showFeedback('success', `Added "${food.name}" to your cart.`);
                                }}
                                className={`${
                                  dishUnavailable
                                    ? 'bg-zinc-300 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
                                    : 'bg-orange-500 hover:bg-orange-600 text-white'
                                } font-extrabold text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-1 uppercase cursor-pointer`}
                              >
                                <ShoppingBag className="w-3.5 h-3.5" /> {dishUnavailable ? 'Unavailable' : 'ADD'}
                              </motion.button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="fav-restaurants-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {favRests.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-zinc-900 border rounded-3xl p-6">
                  <HeartCrack className="w-12 h-12 text-zinc-300 mx-auto mb-2" />
                  <p className="text-sm font-extrabold text-zinc-800 dark:text-zinc-200">No favorite culinary partners saved.</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Tap the heart icon on standard kitchens shown on the home dashboard.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {favRests.map((rest, idx) => (
                      <motion.div
                        key={rest.id}
                        layout
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -24, scale: 0.96 }}
                        transition={{ duration: 0.2, delay: Math.min(idx, 5) * 0.03, ease: [0.16, 1, 0.3, 1] }}
                        whileHover={{ y: -2 }}
                        onClick={() => handleOpenFavoriteRestaurant(rest.id)}
                        className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-2xl p-3 flex gap-3 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                      >
                        <img
                          src={rest.image}
                          alt={rest.name}
                          className="w-20 h-20 rounded-xl object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex-1 flex flex-col justify-between overflow-hidden">
                          <div>
                            <h4 className="font-extrabold text-sm text-zinc-900 dark:text-zinc-100 truncate">{rest.name}</h4>
                            <p className="text-[10px] text-zinc-400 truncate">{(Array.isArray(rest?.cuisines) ? rest.cuisines : []).join(', ')}</p>
                          </div>

                          <div className="flex items-center justify-between mt-2 text-xs">
                            <span className="flex items-center gap-0.5 text-emerald-600 font-bold">
                              <Star className="w-3.5 h-3.5 fill-current" /> {rest.rating}
                            </span>
                            <div className="flex items-center gap-2">
                              <motion.button
                                whileTap={{ scale: 0.94 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenFavoriteRestaurant(rest.id);
                                }}
                                className="text-[10px] font-black uppercase tracking-wider bg-orange-500 hover:bg-orange-600 text-white px-2.5 py-1 rounded-lg transition cursor-pointer"
                              >
                                Order Food
                              </motion.button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFavoriteRestaurant(rest.id);
                                }}
                                className="text-xs text-red-500 font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
