import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  UtensilsCrossed, 
  Store, 
  Hotel, 
  Plus, 
  Sparkles, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import LazyImage from './LazyImage';
import { FoodItem, Restaurant } from '../types';
import { Lock, Upload } from 'lucide-react';
import { isSuperAdminRole, hasActiveSuperAdminJwtSession, isStrictSuperAdminRole, hasStrictSuperAdminJwtSession } from '../config/authConfig';
import { tAdmin } from '../utils/translations';
import { compressAndDedupeImageFile } from '../utils/imageUploadSafe';

function AdminCatalogManager({ allowEdit = false }: { allowEdit?: boolean } = {}) {
  const { 
    foodCatalog, 
    addFoodItem, 
    updateFoodItem, 
    deleteFoodItem,
    deleteRestaurant,
    restaurants,
    foodLoading,
    catalogSyncStatus,
    user,
    isSuperAdmin,
    requestAdminSaveConfirmation,
    adminLanguage
  } = useApp();

  const canSuperAdminDelete = Boolean(
    (isSuperAdmin && isSuperAdminRole(user?.role)) ||
    hasActiveSuperAdminJwtSession()
  );
  const canSuperAdminEdit = Boolean(
    allowEdit && (
      (isSuperAdmin && isStrictSuperAdminRole(user?.role)) ||
      hasStrictSuperAdminJwtSession()
    )
  );

  const [activeTab, setActiveTab] = useState<'dishes' | 'restaurants' | 'hotels'>('dishes');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleDeleteDish = (dish: FoodItem) => {
    if (!canSuperAdminDelete) {
      setFeedback({ type: 'error', message: 'Access Denied: Only an authorized Admin can delete dishes.' });
      return;
    }
    requestAdminSaveConfirmation({
      title: `Permanently Delete Dish: "${dish.name}"`,
      itemType: 'Dish Deletion (Admin Only)',
      actionVariant: 'delete',
      confirmLabel: 'Delete Dish',
      description: `Are you sure you want to permanently delete "${dish.name}" (₹${dish.price}) from the catalog?`,
      onConfirm: async () => {
        setFeedback(null);
        try {
          const res = await deleteFoodItem(dish.id);
          if (res.success) {
            setFeedback({ type: 'success', message: `Dish "${dish.name}" removed successfully!` });
          } else {
            setFeedback({ type: 'error', message: res.error || 'Failed to remove dish' });
          }
          return res;
        } catch (e: any) {
          const errMsg = e?.message || 'Error deleting dish';
          setFeedback({ type: 'error', message: errMsg });
          return { success: false, error: errMsg };
        }
      }
    });
  };

  const handleDeleteRestaurant = (rest: Restaurant) => {
    if (!canSuperAdminDelete) {
      setFeedback({ type: 'error', message: 'Access Denied: Only an authorized Admin can delete restaurants.' });
      return;
    }
    requestAdminSaveConfirmation({
      title: `Permanently Delete Restaurant: "${rest.name}"`,
      itemType: 'Restaurant Deletion (Admin Only)',
      actionVariant: 'delete',
      confirmLabel: 'Delete Restaurant',
      description: `Are you sure you want to permanently remove "${rest.name}" from active partner restaurants?`,
      onConfirm: async () => {
        setFeedback(null);
        const res = await deleteRestaurant(rest.id);
        if (res?.success) {
          setFeedback({ type: 'success', message: `Restaurant "${rest.name}" removed successfully!` });
        } else {
          setFeedback({ type: 'error', message: res?.error || 'Failed to remove restaurant' });
        }
        return res;
      }
    });
  };

  // Form modal state for dishes
  const [isAddingDish, setIsAddingDish] = useState(false);
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [dishForm, setDishForm] = useState({
    name: '',
    restaurantId: '',
    category: 'Biryani & Rice',
    subcategory: 'Chef Special',
    price: '',
    discountPrice: '',
    description: '',
    image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80',
    vegIndicator: 'non-veg' as 'veg' | 'egg' | 'non-veg',
    isAvailable: true,
  });

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSuperAdminEdit) {
      setFeedback({ type: 'error', message: 'Access Denied: Only Super Admin can edit or manage food items.' });
      return;
    }
    if (!dishForm.name.trim()) {
      setFeedback({ type: 'error', message: 'Dish name is required.' });
      return;
    }
    const priceNum = Number(dishForm.price);
    if (isNaN(priceNum) || priceNum <= 0) {
      setFeedback({ type: 'error', message: 'A valid positive price is required.' });
      return;
    }

    const existingDish = editingDishId ? foodCatalog.find(d => String(d.id) === String(editingDishId)) : undefined;
    const resolvedImage = dishForm.image.trim() || existingDish?.image || existingDish?.image_url || '';

    const resolvedRestId =
      dishForm.restaurantId || existingDish?.restaurantId || restaurants[0]?.id || undefined;

    const payload: Omit<FoodItem, 'id'> = {
      name: dishForm.name.trim(),
      restaurantId: resolvedRestId,
      category: dishForm.category.trim() || 'Specialty',
      subcategory: dishForm.subcategory.trim() || 'Classic',
      price: priceNum,
      discountPrice: dishForm.discountPrice ? Number(dishForm.discountPrice) : undefined,
      description: dishForm.description.trim(),
      image: resolvedImage,
      image_url: resolvedImage,
      vegIndicator: dishForm.vegIndicator,
      isAvailable: dishForm.isAvailable,
      is_available: dishForm.isAvailable,
      rating: existingDish?.rating ?? 4.8,
      reviewsCount: existingDish?.reviewsCount ?? 12,
      prepTime: existingDish?.prepTime ?? 20,
      spiceLevel: existingDish?.spiceLevel ?? 'Medium',
      reviews: existingDish?.reviews ?? [],
      ingredients: existingDish?.ingredients ?? ['Fresh Native Produce', 'Natural Unrefined Oils', 'Chef Secret Spices'],
      customizations: existingDish?.customizations ?? [],
      isBestSeller: existingDish?.isBestSeller ?? false,
      isTrending: existingDish?.isTrending ?? false,
    };

    if (editingDishId) {
      const res = await updateFoodItem(editingDishId, payload);
      if (res.success) {
        setFeedback({ type: 'success', message: 'Dish updated successfully!' });
        setEditingDishId(null);
        setIsAddingDish(false);
      } else {
        setFeedback({ type: 'error', message: res.error || 'Failed to update dish' });
      }
    } else {
      const res = await addFoodItem(payload);
      if (res.success) {
        setFeedback({ type: 'success', message: 'New dish added successfully!' });
        setIsAddingDish(false);
      } else {
        setFeedback({ type: 'error', message: res.error || 'Failed to add dish' });
      }
    }
  };

  const startEditDish = (dish: FoodItem) => {
    if (!canSuperAdminEdit) {
      setFeedback({ type: 'error', message: 'Access Denied: Only Super Admin can edit dishes.' });
      return;
    }
    setEditingDishId(dish.id);
    setDishForm({
      name: dish.name,
      restaurantId: dish.restaurantId || restaurants[0]?.id || '',
      category: dish.category || 'Specialty',
      subcategory: dish.subcategory || 'Classic',
      price: String(dish.price),
      discountPrice: dish.discountPrice ? String(dish.discountPrice) : '',
      description: dish.description || '',
      image: dish.image || '',
      vegIndicator: (dish.vegIndicator || 'veg') as 'veg' | 'egg' | 'non-veg',
      isAvailable: dish.isAvailable !== false,
    });
    setIsAddingDish(true);
  };

  const filteredDishes = foodCatalog.filter(d => 
    d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (d.category || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
        <div>
            <h2 className="text-lg font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-orange-600 dark:text-orange-500" />
            {tAdmin('catalogMgmtTitle', adminLanguage)}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {tAdmin('catalogMgmtDesc', adminLanguage)}
          </p>
        </div>

        {canSuperAdminEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            {catalogSyncStatus?.state !== 'idle' || catalogSyncStatus?.lastSavedAt ? (
              <span
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black inline-flex items-center gap-1 border ${
                  catalogSyncStatus.state === 'saving'
                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : catalogSyncStatus.state === 'error'
                    ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                }`}
              >
                {catalogSyncStatus.state === 'saving'
                  ? 'Saving...'
                  : catalogSyncStatus.state === 'error'
                  ? `Save Failed${catalogSyncStatus.message ? `: ${catalogSyncStatus.message}` : ''}`
                  : `Saved${catalogSyncStatus.lastSavedAt ? ` · ${new Date(catalogSyncStatus.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`}
              </span>
            ) : null}

            <button
              onClick={() => {
                setEditingDishId(null);
                setDishForm({
                  name: '',
                  restaurantId: restaurants[0]?.id || '',
                  category: 'Biryani & Rice',
                  subcategory: 'Chef Special',
                  price: '',
                  discountPrice: '',
                  description: '',
                  image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&auto=format&fit=crop&q=80',
                  vegIndicator: 'non-veg',
                  isAvailable: true,
                });
                setIsAddingDish(true);
              }}
              className="px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-black rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              {tAdmin('addDishBtn', adminLanguage)}
            </button>
          </div>
        ) : (
          <span className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-[11px] font-black inline-flex items-center gap-1.5 border border-rose-200 dark:border-rose-900/40">
            <Lock className="w-3.5 h-3.5" /> Super Admin Only
          </span>
        )}
      </div>

      {feedback && (
        <div className={`mb-4 p-3 rounded-2xl flex items-center gap-2 text-xs font-bold ${
          feedback.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
            : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3 mb-4">
        <button
          onClick={() => setActiveTab('dishes')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer ${
            activeTab === 'dishes'
              ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" />
          {tAdmin('dishesLabel', adminLanguage)} ({foodCatalog.length})
        </button>

        <button
          onClick={() => setActiveTab('restaurants')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer ${
            activeTab === 'restaurants'
              ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          {tAdmin('restaurantsLabel', adminLanguage)} ({restaurants.length})
        </button>
      </div>

      {/* Search Input */}
      <div className="relative mb-4">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={tAdmin('filterCatalogPlaceholder', adminLanguage)}
          className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-orange-500"
        />
      </div>

      {/* Add / Edit Dish Modal */}
      {isAddingDish && (
        <div className="mb-6 p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
              {editingDishId ? tAdmin('editDishRecord', adminLanguage) : tAdmin('createDishRecord', adminLanguage)}
            </h3>
            <button
              onClick={() => setIsAddingDish(false)}
              className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveDish} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Restaurant *</label>
              <select
                value={dishForm.restaurantId}
                onChange={e => setDishForm({ ...dishForm, restaurantId: e.target.value })}
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">{tAdmin('dishNameLabel', adminLanguage)} *</label>
              <input
                type="text"
                value={dishForm.name}
                onChange={e => setDishForm({ ...dishForm, name: e.target.value })}
                placeholder="e.g. Chirala Dum Biryani"
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Category</label>
              <input
                type="text"
                value={dishForm.category}
                onChange={e => setDishForm({ ...dishForm, category: e.target.value })}
                placeholder="Biryani, Starters, Fast Food, etc."
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Subcategory</label>
              <input
                type="text"
                value={dishForm.subcategory}
                onChange={e => setDishForm({ ...dishForm, subcategory: e.target.value })}
                placeholder="Dum, Tandoori, Classic..."
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">{tAdmin('priceLabel', adminLanguage)} *</label>
              <input
                type="number"
                value={dishForm.price}
                onChange={e => setDishForm({ ...dishForm, price: e.target.value })}
                placeholder="249"
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Discount Price (₹)</label>
              <input
                type="number"
                value={dishForm.discountPrice}
                onChange={e => setDishForm({ ...dishForm, discountPrice: e.target.value })}
                placeholder="199"
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block text-[11px] font-bold text-zinc-500">Dish Image (Upload or URL)</label>
              <div className="flex flex-col sm:flex-row gap-3 items-start">
                <div className="w-24 h-24 rounded-2xl overflow-hidden bg-slate-200 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-700 shrink-0">
                  {dishForm.image ? (
                    <img src={dishForm.image} alt="Dish preview" className="w-full h-full object-cover" />
                  ) : null}
                </div>
                <div className="flex-1 space-y-2 w-full">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer hover:border-orange-500">
                    <Upload className="w-3.5 h-3.5 text-orange-500" />
                    <span>Upload / Replace Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (evt) => {
                        const file = evt.target.files?.[0];
                        if (!file) return;
                        const res = await compressAndDedupeImageFile(file);
                        if (res.ok && res.dataUrl) {
                          setDishForm(prev => ({ ...prev, image: res.dataUrl! }));
                        } else {
                          setFeedback({ type: 'error', message: res.error || 'Image upload failed; previous image kept.' });
                        }
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={dishForm.image.startsWith('data:') ? '' : dishForm.image}
                    onChange={e => setDishForm({ ...dishForm, image: e.target.value })}
                    placeholder="Or paste image URL (https://...)"
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Description (Optional)</label>
              <textarea
                value={dishForm.description}
                onChange={e => setDishForm({ ...dishForm, description: e.target.value })}
                placeholder="Optional dish details..."
                rows={2}
                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <div className="flex items-center gap-1.5">
                {([
                  { id: 'veg', label: 'Veg', cls: 'border-emerald-500 bg-emerald-50 text-emerald-700' },
                  { id: 'egg', label: 'Egg', cls: 'border-amber-500 bg-amber-50 text-amber-700' },
                  { id: 'non-veg', label: 'Non-Veg', cls: 'border-rose-500 bg-rose-50 text-rose-700' }
                ] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDishForm({ ...dishForm, vegIndicator: opt.id })}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                      dishForm.vegIndicator === opt.id
                        ? opt.cls
                        : 'border-slate-200 dark:border-zinc-700 text-zinc-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishForm.isAvailable}
                  onChange={e => setDishForm({ ...dishForm, isAvailable: e.target.checked })}
                  className="rounded text-orange-600"
                />
                <span className="text-zinc-700 dark:text-zinc-300">Available For Ordering</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-2 mt-2">
              <button
                type="button"
                onClick={() => setIsAddingDish(false)}
                className="px-3 py-1.5 text-xs font-bold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                {tAdmin('cancelBtn', adminLanguage)}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black rounded-xl shadow-xs cursor-pointer"
              >
                {editingDishId ? tAdmin('saveChangesBtn', adminLanguage) : tAdmin('createDishBtn', adminLanguage)}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dishes List */}
      {activeTab === 'dishes' && (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {filteredDishes.length === 0 ? (
            <p className="text-center py-8 text-xs text-zinc-400">{tAdmin('noDishesFilter', adminLanguage)}</p>
          ) : (
            filteredDishes.map((dish) => (
              <div
                key={dish.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-zinc-700">
                    <LazyImage src={dish.image} alt={dish.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                      {dish.name}
                    </p>
                    <p className="text-[10px] text-zinc-400 font-medium">
                      ₹{dish.price} • {dish.category || 'Specialty'} • {dish.isAvailable !== false ? '🟢 Active' : '🔴 Inactive'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canSuperAdminEdit && (
                    <button
                      onClick={() => startEditDish(dish)}
                      className="p-1.5 text-zinc-400 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-zinc-700 rounded-lg cursor-pointer"
                      title="Edit dish (Super Admin)"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {canSuperAdminDelete ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteDish(dish)}
                      className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-zinc-700 rounded-lg cursor-pointer transition-colors"
                      title="Delete dish (Admin)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span
                      className="px-2 py-1 text-[9.5px] font-bold text-zinc-400 bg-slate-100 dark:bg-zinc-800 rounded-lg inline-flex items-center gap-1"
                      title="Only Admin can delete dishes"
                    >
                      <Lock className="w-3 h-3" />
                      <span>{tAdmin('lockedLabel', adminLanguage)}</span>
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Restaurants List */}
      {activeTab === 'restaurants' && (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {restaurants.map((rest) => (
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
                  <p className="text-[10px] text-zinc-400 font-medium">
                    ⭐ {rest.rating} • {rest.address || 'Chirala'} • {rest.cuisine || 'Multi-Cuisine'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  rest.isOpen !== false ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                }`}>
                  {rest.isOpen !== false ? tAdmin('openLabel', adminLanguage) : tAdmin('closedLabel', adminLanguage)}
                </span>
                {canSuperAdminDelete ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteRestaurant(rest)}
                    className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-zinc-700 rounded-lg cursor-pointer transition-colors"
                    title={tAdmin('deleteRestaurant', adminLanguage)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span
                    className="px-2 py-1 text-[9.5px] font-bold text-zinc-400 bg-slate-100 dark:bg-zinc-800 rounded-lg inline-flex items-center gap-1"
                    title={tAdmin('superAdminOnly', adminLanguage)}
                  >
                    <Lock className="w-3 h-3" />
                    <span>{tAdmin('lockedLabel', adminLanguage)}</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default React.memo(AdminCatalogManager);
