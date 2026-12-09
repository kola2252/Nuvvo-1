/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ShieldCheck,
  Lock,
  Trash2,
  UtensilsCrossed,
  Store,
  Search,
  AlertCircle,
  CheckCircle2,
  X,
  Edit3
} from 'lucide-react';
import {
  isSuperAdminRole,
  hasActiveSuperAdminJwtSession,
  isStrictSuperAdminRole,
  hasStrictSuperAdminJwtSession
} from '../config/authConfig';
import LazyImage from './LazyImage';
import NuvvoSmartCustomizer from './NuvvoSmartCustomizer';
import { FoodItem, Restaurant } from '../types';
import { tAdmin } from '../utils/translations';

const SuperAdminRestaurantMenuManager = lazy(() => import('./SuperAdminRestaurantMenuManager'));

function AdminSettings() {
  const {
    user,
    isSuperAdmin,
    adminLanguage,
    foodCatalog,
    restaurants,
    deleteFoodItem,
    deleteRestaurant,
    requestAdminSaveConfirmation
  } = useApp();

  const [catalogScope, setCatalogScope] = useState<'dishes' | 'restaurants'>('dishes');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCatalogEditor, setShowCatalogEditor] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const canSuperAdminDelete = Boolean(
    (isSuperAdmin && isSuperAdminRole(user?.role)) ||
    hasActiveSuperAdminJwtSession()
  );
  const canStrictSuperAdminEdit = Boolean(
    (isSuperAdmin && isStrictSuperAdminRole(user?.role)) ||
    hasStrictSuperAdminJwtSession()
  );

  const filteredDishes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return foodCatalog;
    return foodCatalog.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.category || '').toLowerCase().includes(q)
    );
  }, [foodCatalog, searchTerm]);

  const filteredRestaurants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return restaurants;
    return restaurants.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.address || '').toLowerCase().includes(q) ||
        (r.cuisine || '').toLowerCase().includes(q)
    );
  }, [restaurants, searchTerm]);

  const handleRequestDeleteDish = (dish: FoodItem) => {
    if (!canSuperAdminDelete) {
      setStatusFeedback({
        type: 'error',
        message: 'Access Denied: Only an authorized Admin can delete dishes.'
      });
      return;
    }

    requestAdminSaveConfirmation({
      title: `Delete Dish: "${dish.name}"`,
      itemType: 'Dish Deletion (Admin Only)',
      actionVariant: 'delete',
      confirmLabel: 'Delete Dish',
      description: `Are you sure you want to permanently delete "${dish.name}" (₹${dish.price}) from the menu and Supabase database?`,
      onConfirm: async () => {
        const res = await deleteFoodItem(dish.id);
        if (res?.success) {
          setStatusFeedback({
            type: 'success',
            message: `Dish "${dish.name}" permanently deleted by Admin.`
          });
        } else {
          setStatusFeedback({
            type: 'error',
            message: res?.error || `Failed to delete dish "${dish.name}".`
          });
        }
        return res;
      }
    });
  };

  const handleRequestDeleteRestaurant = (restaurant: Restaurant) => {
    if (!canSuperAdminDelete) {
      setStatusFeedback({
        type: 'error',
        message: 'Access Denied: Only an authorized Admin can delete restaurants.'
      });
      return;
    }

    requestAdminSaveConfirmation({
      title: `Delete Restaurant: "${restaurant.name}"`,
      itemType: 'Restaurant Deletion (Admin Only)',
      actionVariant: 'delete',
      confirmLabel: 'Delete Restaurant',
      description: `Are you sure you want to permanently remove restaurant "${restaurant.name}" from Nuvvo's active partner registry?`,
      onConfirm: async () => {
        const res = await deleteRestaurant(restaurant.id);
        if (res?.success) {
          setStatusFeedback({
            type: 'success',
            message: `Restaurant "${restaurant.name}" permanently deleted by Admin.`
          });
        } else {
          setStatusFeedback({
            type: 'error',
            message: res?.error || `Failed to delete restaurant "${restaurant.name}".`
          });
        }
        return res;
      }
    });
  };

  return (
    <div className="space-y-6">
    <NuvvoSmartCustomizer />

    {canStrictSuperAdminEdit && (
      <section
        id="admin-settings-superadmin-editor"
        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                  Super Admin Restaurant, Category &amp; Dish Editor
                </h4>
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  Super Admin Only
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                Edit restaurant profiles, categories, dishes, pricing, and images securely inside Settings.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="admin-settings-toggle-editor-btn"
            onClick={() => setShowCatalogEditor((prev) => !prev)}
            className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
              showCatalogEditor
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'bg-orange-600 hover:bg-orange-700 text-white shadow-xs'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{showCatalogEditor ? 'Close Editor' : 'Open Editor'}</span>
          </button>
        </div>

        {showCatalogEditor && (
          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
            <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading Super Admin Editor...</div>}>
              <SuperAdminRestaurantMenuManager allowEdit />
            </Suspense>
          </div>
        )}
      </section>
    )}

    <section
      id="admin-settings-governance"
      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            canSuperAdminDelete
              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
          }`}>
            {canSuperAdminDelete ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                {tAdmin('dishRestGovernanceTitle', adminLanguage)}
              </h4>
              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                canSuperAdminDelete
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
              }`}>
                {canSuperAdminDelete ? tAdmin('superAdminActive', adminLanguage) : tAdmin('superAdminOnly', adminLanguage)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              {tAdmin('dishRestGovernanceDesc', adminLanguage)}
            </p>
          </div>
        </div>
      </div>

      {!canSuperAdminDelete && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/50 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <Lock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {tAdmin('readOnlyGovernance', adminLanguage)} ({user?.role || 'Admin'})
          </span>
        </div>
      )}

      {statusFeedback && (
        <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold ${
          statusFeedback.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
        }`}>
          <div className="flex items-center gap-2">
            {statusFeedback.type === 'success'
              ? <CheckCircle2 className="w-4 h-4 shrink-0" />
              : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{statusFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss status message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-navigation & filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCatalogScope('dishes')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              catalogScope === 'dishes'
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                : 'bg-slate-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>{tAdmin('dishesLabel', adminLanguage)} ({foodCatalog.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setCatalogScope('restaurants')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              catalogScope === 'restaurants'
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                : 'bg-slate-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{tAdmin('restaurantsLabel', adminLanguage)} ({restaurants.length})</span>
          </button>
        </div>

        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Search ${catalogScope}...`}
            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {/* Dishes governance list */}
      {catalogScope === 'dishes' && (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {filteredDishes.length === 0 ? (
            <p className="text-center py-6 text-xs text-zinc-400">No matching dishes found.</p>
          ) : (
            filteredDishes.map((dish) => (
              <div
                key={dish.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-zinc-700">
                    <LazyImage src={dish.image} alt={dish.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                      {dish.name}
                    </p>
                    <p className="text-[10px] text-zinc-400 font-medium truncate">
                      ₹{dish.price} • {dish.category || 'Specialty'}
                    </p>
                  </div>
                </div>

                {canSuperAdminDelete ? (
                  <button
                    type="button"
                    onClick={() => handleRequestDeleteDish(dish)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 active:scale-95"
                    title={`Delete dish ${dish.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{tAdmin('deleteDish', adminLanguage)}</span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1.5 bg-slate-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700 rounded-xl text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                    <Lock className="w-3 h-3" />
                    <span>{tAdmin('superAdminOnly', adminLanguage)}</span>
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Restaurants governance list */}
      {catalogScope === 'restaurants' && (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {filteredRestaurants.length === 0 ? (
            <p className="text-center py-6 text-xs text-zinc-400">No matching restaurants found.</p>
          ) : (
            filteredRestaurants.map((rest) => (
              <div
                key={rest.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-zinc-700">
                    <LazyImage src={rest.image} alt={rest.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                      {rest.name}
                    </p>
                    <p className="text-[10px] text-zinc-400 font-medium truncate">
                      ⭐ {rest.rating} • {rest.address || 'Chirala'} • {rest.cuisine || 'Multi-Cuisine'}
                    </p>
                  </div>
                </div>

                {canSuperAdminDelete ? (
                  <button
                    type="button"
                    onClick={() => handleRequestDeleteRestaurant(rest)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 active:scale-95"
                    title={`Delete restaurant ${rest.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{tAdmin('deleteRestaurant', adminLanguage)}</span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1.5 bg-slate-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700 rounded-xl text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                    <Lock className="w-3 h-3" />
                    <span>{tAdmin('superAdminOnly', adminLanguage)}</span>
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </section>
    </div>
  );
}

export default React.memo(AdminSettings);
