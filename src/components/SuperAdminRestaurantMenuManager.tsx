import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { FoodCategoryConfig, FoodItem, Restaurant, VegIndicator } from '../types';
import { isAdminRole, hasActiveAdminJwtSession, isStrictSuperAdminRole, hasStrictSuperAdminJwtSession } from '../config/authConfig';
import { compressAndDedupeImageFile } from '../utils/imageUploadSafe';
import { getDefaultCategoryImage } from '../data/defaultCategoryImages';
import {
  ALL_WEEKDAYS,
  DEFAULT_NUVVO_CLOSING_TIME,
  DEFAULT_NUVVO_OPENING_TIME,
  formatTime12hIST
} from '../utils/operatingHours';
import LazyImage from './LazyImage';
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Edit3,
  ImagePlus,
  Lock,
  Plus,
  Search,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
  AlertCircle,
  Layers,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react';

const DEFAULT_RESTAURANT_IMG =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80';
const DEFAULT_DISH_IMG =
  'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=800&auto=format&fit=crop&q=80';

const BUSINESS_TYPES: Restaurant['businessType'][] = [
  'Family',
  'Biryani & Mandi',
  'Fast Food',
  'Meals & Tiffins',
  'Desserts & Bakery',
  'Juices & Cafe',
  'Seafood',
  'Hotel & Resort',
];

function DietaryBadge({ type }: { type: 'veg' | 'egg' | 'non-veg' | string | undefined }) {
  if (type === 'veg') {
    return (
      <span
        title="Veg"
        className="w-4 h-4 rounded-[4px] border-[1.5px] border-emerald-600 inline-flex items-center justify-center bg-white dark:bg-zinc-900 shrink-0"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-600" />
      </span>
    );
  }
  if (type === 'egg') {
    return (
      <span
        title="Egg"
        className="w-4 h-4 rounded-[4px] border-[1.5px] border-amber-500 inline-flex items-center justify-center bg-white dark:bg-zinc-900 shrink-0"
      >
        <span className="w-2 h-2 rounded-full bg-amber-500" />
      </span>
    );
  }
  return (
    <span
      title="Non-Veg"
      className="w-4 h-4 rounded-[4px] border-[1.5px] border-rose-600 inline-flex items-center justify-center bg-white dark:bg-zinc-900 shrink-0"
    >
      <span className="w-2 h-2 rounded-full bg-rose-600" />
    </span>
  );
}

export default function SuperAdminRestaurantMenuManager({ allowEdit = false }: { allowEdit?: boolean } = {}) {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    restaurants,
    foodCatalog,
    categories,
    catalogSyncStatus,
    supabaseConnected,
    addRestaurant,
    updateRestaurant,
    deleteRestaurant,
    addFoodItem,
    addBatchFoodItems,
    transferFoodItems,
    updateFoodItem,
    deleteFoodItem,
    addCategoryConfig,
    updateCategoryConfig,
    deleteCategoryConfig,
    requestAdminSaveConfirmation,
    getRestaurantOpenStatus,
    storeOperationsConfig,
    updateRestaurantForceStatus,
  } = useApp();

  const canManage = Boolean(
    ((isAdmin || isSuperAdmin) && isAdminRole(user?.role)) || hasActiveAdminJwtSession()
  );
  const canSuperAdminEdit = Boolean(
    allowEdit && ((isSuperAdmin && isStrictSuperAdminRole(user?.role)) || hasStrictSuperAdminJwtSession())
  );

  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [directoryTab, setDirectoryTab] = useState<'restaurants' | 'categories'>('restaurants');
  const [restSearch, setRestSearch] = useState('');
  const [restStatusFilter, setRestStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [dishSearch, setDishSearch] = useState('');
  const [dishDietFilter, setDishDietFilter] = useState<'all' | 'veg' | 'egg' | 'non-veg' | 'out_of_stock'>('all');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Category Add/Edit Form State
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    image: '',
    displayOrder: '10',
    isVisible: true,
  });

  // Restaurant Add/Edit Form State
  const [showRestForm, setShowRestForm] = useState(false);
  const [editingRestId, setEditingRestId] = useState<string | null>(null);
  const [restForm, setRestForm] = useState({
    name: '',
    image: DEFAULT_RESTAURANT_IMG,
    cuisinesText: 'Andhra, Biryani, Multi-Cuisine',
    businessType: 'Family' as NonNullable<Restaurant['businessType']>,
    address: 'Chirala Central',
    phone: '',
    deliveryTime: '30',
    costForTwo: '300',
    openingTime: DEFAULT_NUVVO_OPENING_TIME,
    closingTime: DEFAULT_NUVVO_CLOSING_TIME,
    weeklySchedule: [...ALL_WEEKDAYS] as string[],
    holidayScheduleText: '',
    temporaryClosureReason: '',
    dayWiseHours: {} as Record<string, { isOpen?: boolean; openingTime?: string; closingTime?: string }>,
    showDayWiseEditor: false,
    forceStatus: 'auto' as NonNullable<Restaurant['forceStatus']>,
    isActive: true,
    offersText: '',
  });

  // Food Add/Edit Form State
  const [showDishForm, setShowDishForm] = useState(false);
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [dishForm, setDishForm] = useState({
    name: '',
    price: '',
    discountPrice: '',
    category: 'Biryani & Rice',
    subcategory: 'Chef Special',
    vegIndicator: VegIndicator.VEG as VegIndicator,
    description: '',
    image: DEFAULT_DISH_IMG,
    isAvailable: true,
  });

  // Multi-Dish Batch Composer State
  type MultiDishDraft = {
    tempId: string;
    name: string;
    price: string;
    discountPrice: string;
    category: string;
    subcategory: string;
    vegIndicator: VegIndicator;
    description: string;
    image: string;
    isAvailable: boolean;
    error?: string;
  };
  const createBlankMultiDish = (): MultiDishDraft => ({
    tempId: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    price: '',
    discountPrice: '',
    category: 'Biryani & Rice',
    subcategory: 'Chef Special',
    vegIndicator: VegIndicator.VEG,
    description: '',
    image: DEFAULT_DISH_IMG,
    isAvailable: true,
    error: '',
  });
  const [showMultiDishComposer, setShowMultiDishComposer] = useState(false);
  const [multiTargetRestId, setMultiTargetRestId] = useState<string>('');
  const [multiRestSearch, setMultiRestSearch] = useState('');
  const [isEditingMultiRest, setIsEditingMultiRest] = useState(false);
  const [multiEditRestName, setMultiEditRestName] = useState('');
  const [multiEditRestImage, setMultiEditRestImage] = useState('');
  const [savingSingleTempId, setSavingSingleTempId] = useState<string | null>(null);
  const [multiNewRest, setMultiNewRest] = useState({
    name: '',
    cuisinesText: 'Andhra, Biryani, Multi-Cuisine',
    address: 'Chirala Central',
    phone: '',
    image: DEFAULT_RESTAURANT_IMG,
  });
  const [multiDishes, setMultiDishes] = useState<MultiDishDraft[]>(() => [createBlankMultiDish()]);
  const [multiReport, setMultiReport] = useState<{
    createdCount: number;
    failedCount: number;
    createdNames: string[];
    failedItems: Array<{ name: string; reason: string }>;
  } | null>(null);

  // Food Item Transfer State
  const [selectedDishIdsForTransfer, setSelectedDishIdsForTransfer] = useState<string[]>([]);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDestMode, setTransferDestMode] = useState<'existing' | 'new'>('existing');
  const [transferTargetRestId, setTransferTargetRestId] = useState<string>('');
  const [transferNewRest, setTransferNewRest] = useState({
    name: '',
    cuisinesText: 'Andhra, Multi-Cuisine',
    address: 'Chirala Central',
    phone: '',
    image: DEFAULT_RESTAURANT_IMG,
  });
  const [confirmTransferOpen, setConfirmTransferOpen] = useState(false);

  // Live per-restaurant item counts from actual foodCatalog
  const dishCountsByRestaurant = useMemo(() => {
    const counts = new Map<string, number>();
    foodCatalog.forEach((item) => {
      const rId = String(item.restaurantId || 'rest_1');
      counts.set(rId, (counts.get(rId) || 0) + 1);
    });
    return counts;
  }, [foodCatalog]);

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => String(r.id) === String(selectedRestaurantId)) || null,
    [restaurants, selectedRestaurantId]
  );

  const filteredRestaurants = useMemo(() => {
    const q = restSearch.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (restStatusFilter === 'active' && r.isActive === false) return false;
      if (restStatusFilter === 'inactive' && r.isActive !== false) return false;
      if (!q) return true;
      const cuisines = (r.cuisines || []).join(' ').toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        cuisines.includes(q) ||
        (r.address || '').toLowerCase().includes(q) ||
        String(r.id).toLowerCase().includes(q)
      );
    });
  }, [restaurants, restSearch, restStatusFilter]);

  const selectedRestaurantDishes = useMemo(() => {
    if (!selectedRestaurant) return [];
    const rId = String(selectedRestaurant.id);
    const q = dishSearch.trim().toLowerCase();
    return foodCatalog.filter((item) => {
      if (String(item.restaurantId || 'rest_1') !== rId) return false;
      const available = item.isAvailable !== false && item.is_available !== false;
      if (dishDietFilter === 'veg' && item.vegIndicator !== VegIndicator.VEG) return false;
      if (dishDietFilter === 'egg' && item.vegIndicator !== VegIndicator.EGG) return false;
      if (dishDietFilter === 'non-veg' && item.vegIndicator !== VegIndicator.NON_VEG) return false;
      if (dishDietFilter === 'out_of_stock' && available) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        (item.subcategory || '').toLowerCase().includes(q)
      );
    });
  }, [foodCatalog, selectedRestaurant, dishSearch, dishDietFilter]);

  const sortedCategories = useMemo(
    () =>
      [...(Array.isArray(categories) ? categories : [])].sort(
        (a, b) => Number(a.displayOrder ?? 999) - Number(b.displayOrder ?? 999)
      ),
    [categories]
  );

  if (!canManage) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900/50 rounded-3xl p-6 text-center space-y-2">
        <Lock className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className="text-sm font-black text-rose-600 dark:text-rose-400 uppercase">
          Admin Access Required
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Restaurant and food menu management is strictly restricted to authorized Admin access.
        </p>
      </div>
    );
  }

  const openCreateRestaurant = () => {
    setEditingRestId(null);
    const defaultOpen = storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME;
    const defaultClose = storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME;
    setRestForm({
      name: '',
      image: DEFAULT_RESTAURANT_IMG,
      cuisinesText: 'Andhra, Biryani, Multi-Cuisine',
      businessType: 'Family',
      address: 'Chirala Central',
      phone: '',
      deliveryTime: '30',
      costForTwo: '300',
      openingTime: defaultOpen,
      closingTime: defaultClose,
      weeklySchedule: [...ALL_WEEKDAYS],
      holidayScheduleText: '',
      temporaryClosureReason: '',
      dayWiseHours: {},
      showDayWiseEditor: false,
      forceStatus: 'auto',
      isActive: true,
      offersText: '',
    });
    setShowRestForm(true);
    setFeedback(null);
  };

  const openEditRestaurant = (rest: Restaurant) => {
    if (!canSuperAdminEdit) return;
    setEditingRestId(rest.id);
    setRestForm({
      name: rest.name || '',
      image: rest.image || DEFAULT_RESTAURANT_IMG,
      cuisinesText: (rest.cuisines && rest.cuisines.length > 0 ? rest.cuisines : [rest.cuisine || 'Multi-Cuisine']).join(', '),
      businessType: rest.businessType || 'Family',
      address: rest.address || 'Chirala Central',
      phone: rest.phone || '',
      deliveryTime: String(rest.deliveryTime || 30),
      costForTwo: String(rest.costForTwo || 300),
      openingTime: rest.openingTime || storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME,
      closingTime: rest.closingTime || storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME,
      weeklySchedule:
        Array.isArray(rest.weeklySchedule) && rest.weeklySchedule.length > 0
          ? [...rest.weeklySchedule]
          : [...ALL_WEEKDAYS],
      holidayScheduleText: (rest.holidaySchedule || []).join(', '),
      temporaryClosureReason: rest.temporaryClosureReason || '',
      dayWiseHours: rest.dayWiseHours ? { ...rest.dayWiseHours } : {},
      showDayWiseEditor: Boolean(rest.dayWiseHours && Object.keys(rest.dayWiseHours).length > 0),
      forceStatus: rest.forceStatus || 'auto',
      isActive: rest.isActive !== false,
      offersText: (rest.offers || []).join(' | '),
    });
    setShowRestForm(true);
    setFeedback(null);
  };

  const handleSaveRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const cleanName = restForm.name.trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Restaurant name is required.' });
      return;
    }

    const parsedCuisines = restForm.cuisinesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedOffers = restForm.offersText
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedHolidays = restForm.holidayScheduleText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSaving(true);
    setFeedback(null);
    try {
      if (editingRestId) {
        const prevRest = restaurants.find((r) => String(r.id) === String(editingRestId));
        const resolvedImg = restForm.image.trim() || prevRest?.image || DEFAULT_RESTAURANT_IMG;
        const res = await updateRestaurant(editingRestId, {
          name: cleanName,
          image: resolvedImg,
          cuisines: parsedCuisines.length > 0 ? parsedCuisines : ['Multi-Cuisine'],
          cuisine: parsedCuisines[0] || 'Multi-Cuisine',
          businessType: restForm.businessType,
          address: restForm.address.trim() || 'Chirala Central',
          phone: restForm.phone.trim(),
          deliveryTime: Math.max(10, Number(restForm.deliveryTime) || 30),
          costForTwo: Math.max(50, Number(restForm.costForTwo) || 300),
          openingTime: restForm.openingTime || storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME,
          closingTime: restForm.closingTime || storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME,
          weeklySchedule: restForm.weeklySchedule,
          holidaySchedule: parsedHolidays,
          dayWiseHours: restForm.dayWiseHours,
          temporaryClosureReason: restForm.temporaryClosureReason.trim(),
          forceStatus: restForm.forceStatus,
          isActive: restForm.isActive,
          isOpen: restForm.forceStatus === 'force_close' || restForm.forceStatus === 'temp_closed' || restForm.forceStatus === 'emergency_closed' ? false : restForm.isActive,
          offers: parsedOffers,
        });
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to update restaurant.' });
          return;
        }
        setFeedback({
          type: 'success',
          message: `Updated "${cleanName}" cleanly (permanent ID "${editingRestId}" & all food items preserved).`,
        });
        setShowRestForm(false);
        setEditingRestId(null);
      } else {
        const newId = `rest_${Date.now()}`;
        const newRest: Restaurant = {
          id: newId,
          name: cleanName,
          image: restForm.image.trim() || DEFAULT_RESTAURANT_IMG,
          cuisines: parsedCuisines.length > 0 ? parsedCuisines : ['Multi-Cuisine'],
          cuisine: parsedCuisines[0] || 'Multi-Cuisine',
          businessType: restForm.businessType,
          address: restForm.address.trim() || 'Chirala Central',
          phone: restForm.phone.trim(),
          rating: 0,
          reviewsCount: 0,
          deliveryTime: Math.max(10, Number(restForm.deliveryTime) || 30),
          costForTwo: Math.max(50, Number(restForm.costForTwo) || 300),
          openingTime: restForm.openingTime || storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME,
          closingTime: restForm.closingTime || storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME,
          weeklySchedule: restForm.weeklySchedule.length > 0 ? restForm.weeklySchedule : [...ALL_WEEKDAYS],
          holidaySchedule: parsedHolidays,
          dayWiseHours: restForm.dayWiseHours,
          temporaryClosureReason: restForm.temporaryClosureReason.trim() || undefined,
          forceStatus: restForm.forceStatus,
          isApproved: true,
          isActive: restForm.isActive,
          isOpen: restForm.forceStatus === 'force_close' || restForm.forceStatus === 'temp_closed' || restForm.forceStatus === 'emergency_closed' ? false : restForm.isActive,
          offers: parsedOffers,
        };
        const res = await addRestaurant(newRest);
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to add restaurant.' });
          return;
        }
        setFeedback({ type: 'success', message: `Added new restaurant "${cleanName}".` });
        setShowRestForm(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRestaurant = (rest: Restaurant) => {
    const itemCount = dishCountsByRestaurant.get(String(rest.id)) || 0;
    requestAdminSaveConfirmation({
      title: `Delete Restaurant "${rest.name}"?`,
      itemType: 'Restaurant Removal (Admin)',
      actionVariant: 'delete',
      confirmLabel: 'Delete Restaurant',
      description: `This removes "${rest.name}" (ID: ${rest.id}, currently ${itemCount} linked food items) from active listings while preserving historical order records.`,
      onConfirm: async () => {
        const res = await deleteRestaurant(rest.id);
        if (res.success) {
          if (selectedRestaurantId === rest.id) {
            setSelectedRestaurantId(null);
          }
          setFeedback({ type: 'success', message: `Deleted restaurant "${rest.name}".` });
        } else {
          setFeedback({ type: 'error', message: res.error || 'Failed to delete restaurant.' });
        }
        return res;
      },
    });
  };

  const openCreateDish = () => {
    setEditingDishId(null);
    setDishForm({
      name: '',
      price: '',
      discountPrice: '',
      category: 'Biryani & Rice',
      subcategory: 'Chef Special',
      vegIndicator: VegIndicator.VEG,
      description: '',
      image: DEFAULT_DISH_IMG,
      isAvailable: true,
    });
    setShowDishForm(true);
    setFeedback(null);
  };

  const openEditDish = (dish: FoodItem) => {
    if (!canSuperAdminEdit) return;
    setEditingDishId(dish.id);
    setDishForm({
      name: dish.name || '',
      price: String(dish.price ?? ''),
      discountPrice: dish.discountPrice ? String(dish.discountPrice) : '',
      category: dish.category || 'Specialty',
      subcategory: dish.subcategory || 'Classic',
      vegIndicator: (dish.vegIndicator || VegIndicator.VEG) as VegIndicator,
      description: dish.description || '',
      image: dish.image || dish.image_url || DEFAULT_DISH_IMG,
      isAvailable: dish.isAvailable !== false && dish.is_available !== false,
    });
    setShowDishForm(true);
    setFeedback(null);
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurant || isSaving) return;

    const cleanName = dishForm.name.trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Food item name is required.' });
      return;
    }

    const priceNum = Number(dishForm.price);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid positive price.' });
      return;
    }

    const discountNum = dishForm.discountPrice.trim() ? Number(dishForm.discountPrice) : undefined;
    if (discountNum !== undefined && (!Number.isFinite(discountNum) || discountNum <= 0 || discountNum >= priceNum)) {
      setFeedback({ type: 'error', message: 'Discount price must be greater than 0 and lower than regular price.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      if (editingDishId) {
        const existingDish = foodCatalog.find((d) => String(d.id) === String(editingDishId));
        const resolvedImg = dishForm.image.trim() || existingDish?.image || existingDish?.image_url || DEFAULT_DISH_IMG;
        const res = await updateFoodItem(editingDishId, {
          name: cleanName,
          price: priceNum,
          discountPrice: discountNum,
          category: dishForm.category.trim() || 'Specialty',
          subcategory: dishForm.subcategory.trim() || 'Classic',
          vegIndicator: dishForm.vegIndicator,
          description: dishForm.description.trim(), // Optional — saved as "" cleanly
          image: resolvedImg,
          image_url: resolvedImg,
          isAvailable: dishForm.isAvailable,
          is_available: dishForm.isAvailable,
          restaurantId: selectedRestaurant.id,
        });
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to update food item.' });
          return;
        }
        setFeedback({ type: 'success', message: `Saved changes to "${cleanName}".` });
        setShowDishForm(false);
        setEditingDishId(null);
      } else {
        const resolvedImg = dishForm.image.trim() || DEFAULT_DISH_IMG;
        const res = await addFoodItem({
          name: cleanName,
          price: priceNum,
          discountPrice: discountNum,
          category: dishForm.category.trim() || 'Specialty',
          subcategory: dishForm.subcategory.trim() || 'Chef Special',
          vegIndicator: dishForm.vegIndicator,
          description: dishForm.description.trim(), // Optional — saved as "" cleanly
          image: resolvedImg,
          image_url: resolvedImg,
          isAvailable: dishForm.isAvailable,
          is_available: dishForm.isAvailable,
          restaurantId: selectedRestaurant.id,
          rating: 4.8,
          reviewsCount: 0,
          prepTime: 20,
          spiceLevel: 'Medium',
          ingredients: ['Fresh regional ingredients'],
          reviews: [],
          customizations: [],
        });
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to add food item.' });
          return;
        }
        setFeedback({ type: 'success', message: `Added "${cleanName}" to ${selectedRestaurant.name}.` });
        setShowDishForm(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleDishAvailability = async (dish: FoodItem) => {
    const currentlyAvailable = dish.isAvailable !== false && dish.is_available !== false;
    const nextAvailable = !currentlyAvailable;
    const res = await updateFoodItem(dish.id, {
      isAvailable: nextAvailable,
      is_available: nextAvailable,
    });
    if (!res.success) {
      setFeedback({ type: 'error', message: res.error || 'Failed to update stock status.' });
    } else {
      setFeedback({
        type: 'success',
        message: `"${dish.name}" marked as ${nextAvailable ? 'Available' : 'Out of Stock'}.`,
      });
    }
  };

  const handleDeleteDish = (dish: FoodItem) => {
    requestAdminSaveConfirmation({
      title: `Delete Food Item "${dish.name}"?`,
      itemType: 'Food Item Deletion (Admin)',
      actionVariant: 'delete',
      confirmLabel: 'Delete Item',
      description: `Permanently delete "${dish.name}" (₹${dish.price}) from ${selectedRestaurant?.name || 'this restaurant'}? Historical orders will remain preserved.`,
      onConfirm: async () => {
        const res = await deleteFoodItem(dish.id);
        if (res.success) {
          setSelectedDishIdsForTransfer((prev) => prev.filter((id) => String(id) !== String(dish.id)));
          setFeedback({ type: 'success', message: `Deleted "${dish.name}".` });
        } else {
          setFeedback({ type: 'error', message: res.error || 'Failed to delete food item.' });
        }
        return res;
      },
    });
  };

  const openMultiDishComposer = (targetRestId?: string) => {
    setShowDishForm(false);
    setShowRestForm(false);
    setFeedback(null);
    setMultiReport(null);
    setMultiRestSearch('');
    setIsEditingMultiRest(false);
    const fallbackId = targetRestId || selectedRestaurant?.id || restaurants[0]?.id || '__new__';
    const fallbackStr = String(fallbackId);
    setMultiTargetRestId(fallbackStr);
    const targetRest = restaurants.find((r) => String(r.id) === fallbackStr);
    setMultiEditRestName(targetRest?.name || '');
    setMultiEditRestImage(targetRest?.image || DEFAULT_RESTAURANT_IMG);
    setMultiNewRest({
      name: '',
      cuisinesText: 'Andhra, Biryani, Multi-Cuisine',
      address: 'Chirala Central',
      phone: '',
      image: DEFAULT_RESTAURANT_IMG,
    });
    setMultiDishes([createBlankMultiDish()]);
    setShowMultiDishComposer(true);
  };

  const handleSaveInlineRestaurantMeta = async () => {
    if (isSaving || !multiTargetRestId || multiTargetRestId === '__new__') return;
    const targetRest = restaurants.find((r) => String(r.id) === String(multiTargetRestId));
    if (!targetRest) return;
    const cleanName = multiEditRestName.trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Restaurant name cannot be empty.' });
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      const nextImg = multiEditRestImage.trim() || targetRest.image || DEFAULT_RESTAURANT_IMG;
      const res = await updateRestaurant(targetRest.id, {
        name: cleanName,
        image: nextImg,
      });
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error || 'Failed to update restaurant details.' });
        return;
      }
      setIsEditingMultiRest(false);
      setFeedback({
        type: 'success',
        message: `Updated "${cleanName}" while preserving restaurant ID & existing food items.`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSingleMultiDish = async (tempId: string) => {
    if (isSaving || savingSingleTempId) return;
    const row = multiDishes.find((d) => d.tempId === tempId);
    if (!row) return;

    const isCreatingNewRest = multiTargetRestId === '__new__';
    if (isCreatingNewRest && !multiNewRest.name.trim()) {
      setFeedback({ type: 'error', message: 'Please enter the new restaurant name before saving.' });
      return;
    }
    if (!isCreatingNewRest && !multiTargetRestId) {
      setFeedback({ type: 'error', message: 'Please select a restaurant or create a new one.' });
      return;
    }

    const cleanName = row.name.trim();
    const priceNum = Number(row.price);
    const discountNum = row.discountPrice.trim() ? Number(row.discountPrice) : undefined;
    if (!cleanName) {
      setMultiDishes((prev) =>
        prev.map((d) => (d.tempId === tempId ? { ...d, error: 'Food name is required.' } : d))
      );
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setMultiDishes((prev) =>
        prev.map((d) => (d.tempId === tempId ? { ...d, error: 'Valid positive price required.' } : d))
      );
      return;
    }
    if (discountNum !== undefined && (!Number.isFinite(discountNum) || discountNum <= 0 || discountNum >= priceNum)) {
      setMultiDishes((prev) =>
        prev.map((d) => (d.tempId === tempId ? { ...d, error: 'Offer price must be > 0 and lower than regular price.' } : d))
      );
      return;
    }

    setSavingSingleTempId(tempId);
    setFeedback(null);
    try {
      let resolvedRestId = multiTargetRestId;
      let resolvedRestName =
        restaurants.find((r) => String(r.id) === String(multiTargetRestId))?.name || '';

      if (isCreatingNewRest) {
        const newId = `rest_${Date.now()}`;
        const parsedCuisines = multiNewRest.cuisinesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const newRestObj: Restaurant = {
          id: newId,
          name: multiNewRest.name.trim(),
          image: multiNewRest.image.trim() || DEFAULT_RESTAURANT_IMG,
          cuisines: parsedCuisines.length > 0 ? parsedCuisines : ['Multi-Cuisine'],
          cuisine: parsedCuisines[0] || 'Multi-Cuisine',
          businessType: 'Family',
          address: multiNewRest.address.trim() || 'Chirala Central',
          phone: multiNewRest.phone.trim(),
          deliveryTime: 30,
          costForTwo: 300,
          openingTime: storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME,
          closingTime: storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME,
          weeklySchedule: [...ALL_WEEKDAYS],
          forceStatus: 'auto',
          isActive: true,
          isOpen: true,
          isApproved: true,
          rating: 0,
          reviewsCount: 0,
          distance: 1.5,
          offers: [],
        };
        const restRes = await addRestaurant(newRestObj);
        if (!restRes.success) {
          setFeedback({ type: 'error', message: restRes.error || 'Failed to create restaurant.' });
          return;
        }
        const createdRest = restRes.data || newRestObj;
        resolvedRestId = String(createdRest.id);
        resolvedRestName = createdRest.name;
        setMultiTargetRestId(resolvedRestId);
        setMultiEditRestName(createdRest.name);
        setMultiEditRestImage(createdRest.image || DEFAULT_RESTAURANT_IMG);
      }

      const resolvedImg = row.image.trim() || DEFAULT_DISH_IMG;
      const itemRes = await addFoodItem({
        name: cleanName,
        price: priceNum,
        discountPrice: discountNum,
        category: row.category.trim() || 'Specialty',
        subcategory: row.subcategory.trim() || 'Chef Special',
        vegIndicator: row.vegIndicator,
        description: row.description.trim(),
        image: resolvedImg,
        image_url: resolvedImg,
        isAvailable: row.isAvailable,
        is_available: row.isAvailable,
        restaurantId: resolvedRestId,
        rating: 0,
        reviewsCount: 0,
        prepTime: 20,
        spiceLevel: 'Medium',
        ingredients: ['Fresh regional ingredients'],
        reviews: [],
        customizations: [],
      });

      if (!itemRes.success) {
        setMultiDishes((prev) =>
          prev.map((d) =>
            d.tempId === tempId ? { ...d, error: itemRes.error || 'Failed to save item.' } : d
          )
        );
        setFeedback({ type: 'error', message: itemRes.error || 'Failed to save item.' });
        return;
      }

      setMultiReport((prev) => ({
        createdCount: (prev?.createdCount || 0) + 1,
        failedCount: prev?.failedCount || 0,
        createdNames: [...(prev?.createdNames || []), cleanName],
        failedItems: prev?.failedItems || [],
      }));
      setFeedback({
        type: 'success',
        message: `Saved "${cleanName}"${resolvedRestName ? ` to "${resolvedRestName}"` : ''}!`,
      });
      setMultiDishes((prev) => {
        const remaining = prev.filter((d) => d.tempId !== tempId);
        return remaining.length > 0 ? remaining : [createBlankMultiDish()];
      });
    } finally {
      setSavingSingleTempId(null);
    }
  };

  const handleSaveMultiDishes = async (keepOpenAfterSave: boolean) => {
    if (isSaving || savingSingleTempId) return;
    const isCreatingNewRest = multiTargetRestId === '__new__';
    if (isCreatingNewRest && !multiNewRest.name.trim()) {
      setFeedback({ type: 'error', message: 'Please enter the new restaurant name before saving food items.' });
      return;
    }
    if (!isCreatingNewRest && !multiTargetRestId) {
      setFeedback({ type: 'error', message: 'Please select a restaurant or choose Create New Restaurant.' });
      return;
    }

    // Validate rows client-side first
    let hasValidationError = false;
    const validatedDrafts = multiDishes.map((row) => {
      const cleanName = row.name.trim();
      const priceNum = Number(row.price);
      const discountNum = row.discountPrice.trim() ? Number(row.discountPrice) : undefined;
      if (!cleanName) {
        hasValidationError = true;
        return { ...row, error: 'Dish name is required.' };
      }
      if (!Number.isFinite(priceNum) || priceNum <= 0) {
        hasValidationError = true;
        return { ...row, error: 'Valid positive price required.' };
      }
      if (discountNum !== undefined && (!Number.isFinite(discountNum) || discountNum <= 0 || discountNum >= priceNum)) {
        hasValidationError = true;
        return { ...row, error: 'Offer price must be > 0 and less than regular price.' };
      }
      return { ...row, error: '' };
    });

    if (hasValidationError) {
      setMultiDishes(validatedDrafts);
      setFeedback({ type: 'error', message: 'Please fix highlighted food item validation errors before saving.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    setMultiReport(null);

    try {
      const payloadItems = validatedDrafts.map((row) => ({
        name: row.name.trim(),
        price: Number(row.price),
        discountPrice: row.discountPrice.trim() ? Number(row.discountPrice) : undefined,
        category: row.category.trim() || 'Specialty',
        subcategory: row.subcategory.trim() || 'Chef Special',
        vegIndicator: row.vegIndicator,
        description: row.description.trim(),
        image: row.image.trim() || DEFAULT_DISH_IMG,
        image_url: row.image.trim() || DEFAULT_DISH_IMG,
        isAvailable: row.isAvailable,
        is_available: row.isAvailable,
        rating: 0,
        reviewsCount: 0,
        prepTime: 20,
        spiceLevel: 'Medium' as const,
        ingredients: ['Fresh regional ingredients'],
        reviews: [],
        customizations: [],
      }));

      const newRestPayload = isCreatingNewRest
        ? {
            name: multiNewRest.name.trim(),
            image: multiNewRest.image.trim() || DEFAULT_RESTAURANT_IMG,
            cuisines: multiNewRest.cuisinesText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            address: multiNewRest.address.trim() || 'Chirala Central',
            phone: multiNewRest.phone.trim(),
            isActive: true,
            isApproved: true,
          }
        : undefined;

      const res = await addBatchFoodItems(
        isCreatingNewRest ? '' : multiTargetRestId,
        payloadItems,
        newRestPayload
      );

      if (res.restaurant?.id && isCreatingNewRest) {
        setMultiTargetRestId(String(res.restaurant.id));
        setMultiEditRestName(res.restaurant.name);
        setMultiEditRestImage(res.restaurant.image || DEFAULT_RESTAURANT_IMG);
      }

      const failedMap = new Map<number, string>();
      (res.failed || []).forEach((f) => failedMap.set(Number(f.index), f.reason || 'Failed to save item.'));

      const remainingFailedRows = validatedDrafts
        .map((row, idx) => (failedMap.has(idx) ? { ...row, error: failedMap.get(idx) } : null))
        .filter((r): r is NonNullable<typeof r> => r !== null);

      const createdNames = (res.created || []).map((c) => c.name);
      setMultiReport({
        createdCount: res.createdCount,
        failedCount: res.failedCount,
        createdNames,
        failedItems: (res.failed || []).map((f) => ({ name: f.name, reason: f.reason })),
      });

      if (remainingFailedRows.length > 0) {
        // Retain ONLY failed rows so saved dishes cannot be duplicated
        setMultiDishes(remainingFailedRows);
        setFeedback({
          type: 'error',
          message: `Saved ${res.createdCount} item(s). ${res.failedCount} failed — fix remaining rows and retry without duplicating saved items.`,
        });
      } else {
        setFeedback({
          type: 'success',
          message: `Successfully saved ${res.createdCount} food item(s)${res.restaurant ? ` to "${res.restaurant.name}"` : ''}!`,
        });
        if (keepOpenAfterSave) {
          setMultiDishes([createBlankMultiDish()]);
        } else {
          setShowMultiDishComposer(false);
          setMultiDishes([createBlankMultiDish()]);
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const toggleDishTransferSelection = (dishId: string) => {
    const idStr = String(dishId);
    setSelectedDishIdsForTransfer((prev) =>
      prev.includes(idStr) ? prev.filter((id) => id !== idStr) : [...prev, idStr]
    );
  };

  const openTransferWorkflow = () => {
    if (!selectedRestaurant || selectedDishIdsForTransfer.length === 0) return;
    const otherRests = restaurants.filter((r) => String(r.id) !== String(selectedRestaurant.id));
    setTransferDestMode(otherRests.length > 0 ? 'existing' : 'new');
    setTransferTargetRestId(otherRests[0] ? String(otherRests[0].id) : '');
    setTransferNewRest({
      name: '',
      cuisinesText: 'Andhra, Multi-Cuisine',
      address: 'Chirala Central',
      phone: '',
      image: DEFAULT_RESTAURANT_IMG,
    });
    setConfirmTransferOpen(false);
    setShowTransferModal(true);
    setFeedback(null);
  };

  const handleConfirmTransfer = async () => {
    if (!selectedRestaurant || selectedDishIdsForTransfer.length === 0 || isSaving) return;
    if (transferDestMode === 'existing' && !transferTargetRestId) {
      setFeedback({ type: 'error', message: 'Please select a destination restaurant.' });
      return;
    }
    if (transferDestMode === 'new' && !transferNewRest.name.trim()) {
      setFeedback({ type: 'error', message: 'Please enter the new destination restaurant name.' });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await transferFoodItems({
        dishIds: selectedDishIdsForTransfer,
        ...(transferDestMode === 'existing'
          ? { targetRestaurantId: transferTargetRestId }
          : {
              newRestaurant: {
                name: transferNewRest.name.trim(),
                image: transferNewRest.image.trim() || DEFAULT_RESTAURANT_IMG,
                cuisines: transferNewRest.cuisinesText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                address: transferNewRest.address.trim() || 'Chirala Central',
                phone: transferNewRest.phone.trim(),
                isActive: true,
                isApproved: true,
              },
            }),
      });

      if (!res.success) {
        setFeedback({ type: 'error', message: res.error || 'Failed to transfer food items.' });
        return;
      }

      setFeedback({
        type: 'success',
        message: `Transferred ${res.transferredCount ?? selectedDishIdsForTransfer.length} item(s) from "${selectedRestaurant.name}" to "${res.targetRestaurant?.name || 'Destination Restaurant'}". Past orders remain preserved.`,
      });
      setSelectedDishIdsForTransfer([]);
      setShowTransferModal(false);
      setConfirmTransferOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const openCreateCategory = () => {
    setEditingCategoryId(null);
    setCategoryForm({
      name: '',
      image: getDefaultCategoryImage('Biryani') || '',
      displayOrder: String(sortedCategories.length + 1),
      isVisible: true,
    });
    setShowCategoryForm(true);
    setFeedback(null);
  };

  const openEditCategory = (cat: FoodCategoryConfig) => {
    if (!canSuperAdminEdit) return;
    setEditingCategoryId(cat.id);
    setCategoryForm({
      name: cat.name || '',
      image: cat.image || getDefaultCategoryImage(cat.name) || '',
      displayOrder: String(cat.displayOrder ?? 0),
      isVisible: cat.isVisible !== false,
    });
    setShowCategoryForm(true);
    setFeedback(null);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const cleanName = categoryForm.name.trim();
    if (!cleanName) {
      setFeedback({ type: 'error', message: 'Category name is required.' });
      return;
    }
    const orderNum = Math.max(0, Number(categoryForm.displayOrder) || 0);
    setIsSaving(true);
    setFeedback(null);
    try {
      const resolvedImg =
        categoryForm.image.trim() || getDefaultCategoryImage(cleanName) || '';
      if (editingCategoryId) {
        const res = await updateCategoryConfig(editingCategoryId, {
          name: cleanName,
          image: resolvedImg,
          displayOrder: orderNum,
          isVisible: categoryForm.isVisible,
        });
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to update category.' });
          return;
        }
        setFeedback({
          type: 'success',
          message: `Saved category "${cleanName}". Associated food items remain untouched.`,
        });
        setShowCategoryForm(false);
        setEditingCategoryId(null);
      } else {
        const res = await addCategoryConfig({
          name: cleanName,
          image: resolvedImg,
          displayOrder: orderNum,
          isVisible: categoryForm.isVisible,
        });
        if (!res.success) {
          setFeedback({ type: 'error', message: res.error || 'Failed to create category.' });
          return;
        }
        setFeedback({
          type: 'success',
          message: `Created category "${cleanName}" cleanly.`,
        });
        setShowCategoryForm(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = (cat: FoodCategoryConfig) => {
    if (cat.id === 'cat_all' || cat.name.trim().toLowerCase() === 'all') return;
    requestAdminSaveConfirmation({
      title: `Remove Category "${cat.name}"?`,
      itemType: 'Food Category Config',
      actionVariant: 'delete',
      confirmLabel: 'Remove Category',
      description: `This removes "${cat.name}" from the managed category strip. Associated food items in your restaurants will NOT be deleted.`,
      onConfirm: async () => {
        const res = await deleteCategoryConfig(cat.id);
        if (res.success) {
          setFeedback({
            type: 'success',
            message: `Removed category "${cat.name}" (all restaurant food items preserved).`,
          });
        } else {
          setFeedback({ type: 'error', message: res.error || 'Failed to remove category.' });
        }
        return res;
      },
    });
  };

  const formatLastSavedTime = (iso: string | null) => {
    if (!iso) return 'Not saved in this session yet';
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return iso;
    }
  };

  return (
    <div id="superadmin-restaurant-menu-manager" className="space-y-4 text-left">
      {/* Live Save & Sync Status Bar */}
      <div
        data-testid="superadmin-catalog-sync-bar"
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs text-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          {catalogSyncStatus.state === 'saving' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 font-black">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Saving to server...
            </span>
          ) : catalogSyncStatus.state === 'error' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-black">
              <AlertCircle className="w-3.5 h-3.5" />
              Save Failed — Previous valid data preserved
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 font-black">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {catalogSyncStatus.state === 'saved' ? 'Saved & Synced' : 'Persistent Sync Ready'}
            </span>
          )}
          <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
            Last Saved: <strong className="font-mono text-zinc-700 dark:text-zinc-200">{formatLastSavedTime(catalogSyncStatus.lastSavedAt)}</strong>
            {(catalogSyncStatus.target || catalogSyncStatus.message) ? ` (${catalogSyncStatus.target || catalogSyncStatus.message})` : ''}
          </span>
        </div>

        <span
          className={`text-[10.5px] font-black px-2 py-0.5 rounded-lg ${
            supabaseConnected
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300'
          }`}
        >
          {supabaseConnected ? 'Supabase Live' : 'Offline / Server Cache'}
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ADD / EDIT RESTAURANT FORM CARD                                       */}
      {/* ===================================================================== */}
      {showRestForm && (
        <div className="w-full max-w-full bg-white dark:bg-zinc-900 border-2 border-orange-500/30 rounded-3xl p-4 sm:p-5 lg:p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="min-w-0">
              <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                <Store className="w-4 h-4 text-orange-500 shrink-0" />
                {editingRestId ? 'Edit Restaurant Details' : 'Add New Restaurant'}
              </h3>
              {editingRestId && (
                <p className="text-[10px] text-zinc-400 font-mono mt-0.5 break-all">
                  Permanent Restaurant ID: <span className="text-orange-600 font-bold">{editingRestId}</span> — Renaming preserves all linked food items &amp; order history.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowRestForm(false)}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveRestaurant} className="w-full space-y-4">
            <div className="nuvvo-rest-form-grid">
              {/* Large Clear Restaurant Image Upload Preview */}
              <div className="nuvvo-rest-form-media space-y-2.5">
                <label className="block text-[11px] font-black text-zinc-500 uppercase tracking-wider">
                  Restaurant Image Preview
                </label>
                <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shadow-xs">
                  {restForm.image ? (
                    <img
                      src={restForm.image}
                      alt={restForm.name || 'Restaurant preview'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400 gap-1">
                      <ImagePlus className="w-7 h-7" />
                      <span className="text-[11px] font-semibold">No image selected</span>
                    </div>
                  )}
                </div>

                <label className="w-full py-2 px-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:bg-orange-100 transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{editingRestId ? 'Replace Restaurant Image' : 'Upload Restaurant Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (evt) => {
                      const file = evt.target.files?.[0];
                      if (!file) return;
                      const res = await compressAndDedupeImageFile(file, 1080, 0.8);
                      if (res.ok && res.dataUrl) {
                        setRestForm((prev) => ({ ...prev, image: res.dataUrl! }));
                        setFeedback(
                          res.deduplicated
                            ? { type: 'success', message: 'Reused optimized compressed restaurant image.' }
                            : null
                        );
                      } else {
                        setFeedback({
                          type: 'error',
                          message: res.error || 'Image upload failed; previous image preserved.',
                        });
                      }
                    }}
                  />
                </label>

                <input
                  type="text"
                  value={restForm.image.startsWith('data:') ? '' : restForm.image}
                  onChange={(e) => setRestForm((prev) => ({ ...prev, image: e.target.value }))}
                  placeholder="Or paste restaurant image URL"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              {/* Restaurant Fields */}
              <div className="nuvvo-rest-form-fields">
                <div className="nuvvo-rest-form-full">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                    Restaurant Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={restForm.name}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Sri Sivarama Grand Kitchen"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                    Categories / Cuisines (comma separated)
                  </label>
                  <input
                    type="text"
                    value={restForm.cuisinesText}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, cuisinesText: e.target.value }))}
                    placeholder="Biryani, Andhra, Fast Food"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                    Business Category
                  </label>
                  <select
                    value={restForm.businessType}
                    onChange={(e) =>
                      setRestForm((prev) => ({ ...prev, businessType: e.target.value as any }))
                    }
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100"
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Address / Area</label>
                  <input
                    type="text"
                    value={restForm.address}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="Chirala Main Road"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Contact Mobile</label>
                  <input
                    type="tel"
                    value={restForm.phone}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91 90000 00000"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Opening Time</label>
                  <input
                    type="time"
                    value={restForm.openingTime}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, openingTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Closing Time</label>
                  <input
                    type="time"
                    value={restForm.closingTime}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, closingTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Est. Delivery (mins)</label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={restForm.deliveryTime}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, deliveryTime: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">Availability Override</label>
                  <select
                    value={restForm.forceStatus}
                    onChange={(e) =>
                      setRestForm((prev) => ({ ...prev, forceStatus: e.target.value as any }))
                    }
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="auto">Auto (Configured Hours)</option>
                    <option value="force_open">Manual Open (Force Open)</option>
                    <option value="force_close">Manual Closed</option>
                    <option value="temp_closed">Temporarily Closed</option>
                    <option value="emergency_closed">Emergency Closed</option>
                  </select>
                </div>

                {/* Working Days & Weekly Holidays */}
                <div className="nuvvo-rest-form-full p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-zinc-700 dark:text-zinc-200">
                      Weekly Schedule &amp; Day-Wise Timings (IST)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRestForm((prev) => ({ ...prev, showDayWiseEditor: !prev.showDayWiseEditor }))
                      }
                      className="text-[10.5px] font-extrabold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                    >
                      {restForm.showDayWiseEditor ? 'Hide Day-Wise Hours' : 'Customize Day-Wise Hours'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {ALL_WEEKDAYS.map((day) => {
                      const active = restForm.weeklySchedule.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setRestForm((prev) => ({
                              ...prev,
                              weeklySchedule: prev.weeklySchedule.includes(day)
                                ? prev.weeklySchedule.filter((d) => d !== day)
                                : [...prev.weeklySchedule, day],
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold border transition cursor-pointer ${
                            active
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                              : 'bg-white dark:bg-zinc-900 text-zinc-400 border-slate-200 dark:border-zinc-700 line-through'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>

                  {restForm.showDayWiseEditor && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-zinc-700">
                      {ALL_WEEKDAYS.map((day) => {
                        const dayEntry = restForm.dayWiseHours[day] || {};
                        const isDayEnabled =
                          dayEntry.isOpen !== undefined
                            ? dayEntry.isOpen
                            : restForm.weeklySchedule.includes(day);
                        return (
                          <div key={day} className="nuvvo-rest-day-row text-[11px]">
                            <label className="inline-flex items-center gap-1.5 font-bold text-zinc-700 dark:text-zinc-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isDayEnabled}
                                onChange={(e) =>
                                  setRestForm((prev) => ({
                                    ...prev,
                                    dayWiseHours: {
                                      ...prev.dayWiseHours,
                                      [day]: {
                                        ...prev.dayWiseHours[day],
                                        isOpen: e.target.checked,
                                      },
                                    },
                                  }))
                                }
                                className="rounded accent-orange-500"
                              />
                              <span>{day.slice(0, 3)}</span>
                            </label>
                            <input
                              type="time"
                              disabled={!isDayEnabled}
                              value={dayEntry.openingTime || restForm.openingTime}
                              onChange={(e) =>
                                setRestForm((prev) => ({
                                  ...prev,
                                  dayWiseHours: {
                                    ...prev.dayWiseHours,
                                    [day]: {
                                      ...prev.dayWiseHours[day],
                                      isOpen: true,
                                      openingTime: e.target.value,
                                    },
                                  },
                                }))
                              }
                              className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1 font-mono text-[10.5px] disabled:opacity-40"
                            />
                            <input
                              type="time"
                              disabled={!isDayEnabled}
                              value={dayEntry.closingTime || restForm.closingTime}
                              onChange={(e) =>
                                setRestForm((prev) => ({
                                  ...prev,
                                  dayWiseHours: {
                                    ...prev.dayWiseHours,
                                    [day]: {
                                      ...prev.dayWiseHours[day],
                                      isOpen: true,
                                      closingTime: e.target.value,
                                    },
                                  },
                                }))
                              }
                              className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1 font-mono text-[10.5px] disabled:opacity-40"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-500 mb-1">
                        Holiday Closure Dates (YYYY-MM-DD)
                      </label>
                      <input
                        type="text"
                        value={restForm.holidayScheduleText}
                        onChange={(e) =>
                          setRestForm((prev) => ({ ...prev, holidayScheduleText: e.target.value }))
                        }
                        placeholder="2026-01-26, 2026-08-15"
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-[11px] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-500 mb-1">
                        Closure Notice Reason (Optional)
                      </label>
                      <input
                        type="text"
                        value={restForm.temporaryClosureReason}
                        onChange={(e) =>
                          setRestForm((prev) => ({ ...prev, temporaryClosureReason: e.target.value }))
                        }
                        placeholder="e.g. Kitchen maintenance / Festival break"
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-[11px]"
                      />
                    </div>
                  </div>
                </div>

                <div className="nuvvo-rest-form-full">
                  <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                    Offers (Optional, separate multiple with | )
                  </label>
                  <input
                    type="text"
                    value={restForm.offersText}
                    onChange={(e) => setRestForm((prev) => ({ ...prev, offersText: e.target.value }))}
                    placeholder="e.g. 20% OFF above ₹299 | Free Dessert on Combo"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="nuvvo-rest-form-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restForm.isActive}
                      onChange={(e) => setRestForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                      className="rounded accent-orange-500"
                    />
                    <span className="text-zinc-700 dark:text-zinc-300">
                      Restaurant Active &amp; Visible to Customers
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRestForm(false)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs font-bold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer shadow-xs"
                    >
                      {isSaving ? 'Saving...' : editingRestId ? 'Save Restaurant' : 'Create Restaurant'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1: RESTAURANTS DIRECTORY OR FOOD CATEGORIES MANAGER              */}
      {/* ===================================================================== */}
      {!selectedRestaurant && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                {directoryTab === 'categories' ? (
                  <Layers className="w-5 h-5 text-orange-500" />
                ) : (
                  <Store className="w-5 h-5 text-orange-500" />
                )}
                <span>
                  {directoryTab === 'categories'
                    ? 'Food Categories Management'
                    : 'Restaurants & Menu Directory'}
                </span>
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {directoryTab === 'categories'
                  ? `${sortedCategories.length} Categories configured • Edits update Customer Home without deleting any food items.`
                  : `${restaurants.length} Restaurants • ${foodCatalog.length} Total Food Items — Select any restaurant to manage its dishes.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex bg-slate-100 dark:bg-zinc-800 p-1 rounded-2xl gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setDirectoryTab('restaurants');
                    setShowCategoryForm(false);
                  }}
                  data-testid="superadmin-tab-restaurants"
                  className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition ${
                    directoryTab === 'restaurants'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  Restaurants ({restaurants.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirectoryTab('categories');
                    setShowRestForm(false);
                  }}
                  data-testid="superadmin-tab-categories"
                  className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition inline-flex items-center gap-1 ${
                    directoryTab === 'categories'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Categories ({sortedCategories.length})</span>
                </button>
              </div>

              {directoryTab === 'restaurants' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openMultiDishComposer()}
                    data-testid="superadmin-multi-dish-btn"
                    className="px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    <span>Add Dishes</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateRestaurant}
                    data-testid="superadmin-add-restaurant-btn"
                    className="px-4 py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Restaurant</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openCreateCategory}
                  data-testid="superadmin-add-category-btn"
                  className="px-4 py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Category</span>
                </button>
              )}
            </div>
          </div>

          {/* UNIFIED ADD DISHES COMPOSER (DIRECTORY VIEW) */}
          {showMultiDishComposer && !selectedRestaurant && (() => {
            const activeMultiRest = restaurants.find((r) => String(r.id) === String(multiTargetRestId));
            const filteredMultiRestaurants = restaurants.filter((r) =>
              !multiRestSearch.trim() ||
              r.name.toLowerCase().includes(multiRestSearch.trim().toLowerCase()) ||
              (r.address || '').toLowerCase().includes(multiRestSearch.trim().toLowerCase())
            );

            return (
              <div
                data-testid="add-dishes-composer"
                className="p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-zinc-800/70 border-2 border-orange-500/40 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-zinc-700 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                      <UtensilsCrossed className="w-4 h-4 text-orange-500" /> Add Dishes &amp; Manage Target Restaurant
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Select or edit your restaurant at the top, then add unlimited dishes under it and save individually or all at once.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMultiDishComposer(false)}
                    className="p-1.5 rounded-xl bg-white dark:bg-zinc-900 text-zinc-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {multiReport && (
                  <div className="p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs space-y-1">
                    <p className="font-black text-zinc-900 dark:text-zinc-50">
                      Save Summary: {multiReport.createdCount} Saved • {multiReport.failedCount} Failed
                    </p>
                    {multiReport.createdNames.length > 0 && (
                      <p className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                        Saved: {multiReport.createdNames.join(', ')}
                      </p>
                    )}
                    {multiReport.failedItems.map((fi, i) => (
                      <p key={i} className="text-rose-600 dark:text-rose-400 text-[11px]">
                        Failed ({fi.name}): {fi.reason}
                      </p>
                    ))}
                  </div>
                )}

                {/* TOP SECTION: Restaurant Search, Select, Edit Name/Cover, or Create New */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-black text-zinc-500 uppercase tracking-wider">
                      Restaurant Name &amp; Selection *
                    </label>
                    <div className="flex items-center gap-2">
                      {canSuperAdminEdit && multiTargetRestId !== '__new__' && activeMultiRest && (
                        <button
                          type="button"
                          onClick={() => {
                            setMultiEditRestName(activeMultiRest.name);
                            setMultiEditRestImage(activeMultiRest.image || DEFAULT_RESTAURANT_IMG);
                            setIsEditingMultiRest((v) => !v);
                          }}
                          className="px-2.5 py-1 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{isEditingMultiRest ? 'Cancel Edit' : 'Edit Restaurant Name / Photo'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (multiTargetRestId === '__new__') {
                            const firstId = restaurants[0]?.id ? String(restaurants[0].id) : '';
                            setMultiTargetRestId(firstId);
                            const r = restaurants[0];
                            setMultiEditRestName(r?.name || '');
                            setMultiEditRestImage(r?.image || DEFAULT_RESTAURANT_IMG);
                          } else {
                            setMultiTargetRestId('__new__');
                            setIsEditingMultiRest(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{multiTargetRestId === '__new__' ? 'Select Existing Restaurant' : 'Create New Restaurant'}</span>
                      </button>
                    </div>
                  </div>

                  {multiTargetRestId !== '__new__' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-5 relative">
                          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={multiRestSearch}
                            onChange={(e) => setMultiRestSearch(e.target.value)}
                            placeholder="Search existing restaurant..."
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl pl-8 pr-3 py-2 text-xs font-medium text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                        <div className="sm:col-span-7">
                          <select
                            data-testid="add-dishes-rest-select"
                            value={multiTargetRestId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setMultiTargetRestId(nextId);
                              setIsEditingMultiRest(false);
                              const found = restaurants.find((r) => String(r.id) === String(nextId));
                              setMultiEditRestName(found?.name || '');
                              setMultiEditRestImage(found?.image || DEFAULT_RESTAURANT_IMG);
                            }}
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100"
                          >
                            {filteredMultiRestaurants.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({dishCountsByRestaurant.get(String(r.id)) || 0} items)
                              </option>
                            ))}
                            <option value="__new__">+ Create New Custom Restaurant Inline</option>
                          </select>
                        </div>
                      </div>

                      {isEditingMultiRest && activeMultiRest && (
                        <div className="p-3 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/50 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                          <div className="sm:col-span-3 flex items-center gap-2.5">
                            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shrink-0">
                              <img
                                src={multiEditRestImage || DEFAULT_RESTAURANT_IMG}
                                alt={multiEditRestName || activeMultiRest.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <label className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>Cover</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (evt) => {
                                  const file = evt.target.files?.[0];
                                  if (!file) return;
                                  const res = await compressAndDedupeImageFile(file, 1080, 0.8);
                                  if (res.ok && res.dataUrl) {
                                    setMultiEditRestImage(res.dataUrl);
                                  }
                                }}
                              />
                            </label>
                          </div>
                          <div className="sm:col-span-6">
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">
                              Edit Restaurant Name (ID: {activeMultiRest.id})
                            </label>
                            <input
                              type="text"
                              value={multiEditRestName}
                              onChange={(e) => setMultiEditRestName(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                            />
                          </div>
                          <div className="sm:col-span-3 flex justify-end">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={handleSaveInlineRestaurantMeta}
                              className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                            >
                              {isSaving ? 'Saving...' : 'Save Name / Photo'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                      <div className="md:col-span-3 space-y-2">
                        <div className="w-24 h-24 rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                          <img
                            src={multiNewRest.image || DEFAULT_RESTAURANT_IMG}
                            alt={multiNewRest.name || 'Restaurant cover preview'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-black cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>Restaurant Image</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (evt) => {
                              const file = evt.target.files?.[0];
                              if (!file) return;
                              const res = await compressAndDedupeImageFile(file, 1080, 0.8);
                              if (res.ok && res.dataUrl) {
                                setMultiNewRest((p) => ({ ...p, image: res.dataUrl! }));
                              }
                            }}
                          />
                        </label>
                      </div>
                      <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">New Restaurant Name *</label>
                          <input
                            type="text"
                            value={multiNewRest.name}
                            onChange={(e) => setMultiNewRest((p) => ({ ...p, name: e.target.value }))}
                            placeholder="e.g. Chirala Royal Tandoor"
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">Cuisines</label>
                          <input
                            type="text"
                            value={multiNewRest.cuisinesText}
                            onChange={(e) => setMultiNewRest((p) => ({ ...p, cuisinesText: e.target.value }))}
                            placeholder="Andhra, Biryani, Chinese"
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">Address / Area</label>
                          <input
                            type="text"
                            value={multiNewRest.address}
                            onChange={(e) => setMultiNewRest((p) => ({ ...p, address: e.target.value }))}
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 mb-1">Contact Mobile</label>
                          <input
                            type="tel"
                            value={multiNewRest.phone}
                            onChange={(e) => setMultiNewRest((p) => ({ ...p, phone: e.target.value }))}
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* REPEATABLE FOOD ITEM CARDS */}
                <div className="space-y-3">
                  {multiDishes.map((row, idx) => (
                    <div
                      key={row.tempId}
                      className={`p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border ${
                        row.error ? 'border-rose-400' : 'border-slate-200 dark:border-zinc-700'
                      } space-y-3`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-black uppercase text-orange-600">
                          Food Item #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isSaving || savingSingleTempId === row.tempId}
                            onClick={() => handleSaveSingleMultiDish(row.tempId)}
                            className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                          >
                            {savingSingleTempId === row.tempId ? 'Saving...' : 'Save Item'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMultiDishes((prev) =>
                                prev.length > 1
                                  ? prev.filter((item) => item.tempId !== row.tempId)
                                  : [createBlankMultiDish()]
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Remove item row"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>

                      {row.error && (
                        <p className="text-[11px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-xl">
                          {row.error}
                        </p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                        <div className="md:col-span-3 space-y-2">
                          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shadow-2xs">
                            <img
                              src={row.image || DEFAULT_DISH_IMG}
                              alt={row.name || 'Preview'}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-black cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (evt) => {
                                const file = evt.target.files?.[0];
                                if (!file) return;
                                const res = await compressAndDedupeImageFile(file, 960, 0.78);
                                if (res.ok && res.dataUrl) {
                                  setMultiDishes((prev) =>
                                    prev.map((d) => (d.tempId === row.tempId ? { ...d, image: res.dataUrl! } : d))
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>

                        <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Food Name *</label>
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, name: e.target.value, error: '' } : d))
                                )
                              }
                              placeholder="e.g. Chicken Dum Biryani"
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Price (₹) *</label>
                            <input
                              type="number"
                              min={1}
                              value={row.price}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, price: e.target.value, error: '' } : d))
                                )
                              }
                              placeholder="249"
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono font-bold"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Offer Price (₹)</label>
                            <input
                              type="number"
                              min={1}
                              value={row.discountPrice}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, discountPrice: e.target.value, error: '' } : d))
                                )
                              }
                              placeholder="Optional"
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Category *</label>
                            <input
                              type="text"
                              value={row.category}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, category: e.target.value } : d))
                                )
                              }
                              placeholder="e.g. Biryani"
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Subcategory</label>
                            <input
                              type="text"
                              value={row.subcategory}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, subcategory: e.target.value } : d))
                                )
                              }
                              placeholder="e.g. Dum Special"
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Veg / Egg / Non-Veg</label>
                            <select
                              value={row.vegIndicator}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, vegIndicator: e.target.value as VegIndicator } : d))
                                )
                              }
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                            >
                              <option value={VegIndicator.VEG}>Veg</option>
                              <option value={VegIndicator.EGG}>Egg</option>
                              <option value={VegIndicator.NON_VEG}>Non-Veg</option>
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Description (Optional)</label>
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, description: e.target.value } : d))
                                )
                              }
                              placeholder="Optional description..."
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Image URL (Optional)</label>
                            <input
                              type="text"
                              value={row.image.startsWith('data:') ? '' : row.image}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, image: e.target.value } : d))
                                )
                              }
                              placeholder="Paste URL..."
                              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                            />
                          </div>

                          <div className="flex items-end pb-1">
                            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={row.isAvailable}
                                onChange={(e) =>
                                  setMultiDishes((prev) =>
                                    prev.map((d) => (d.tempId === row.tempId ? { ...d, isAvailable: e.target.checked } : d))
                                  )
                                }
                                className="rounded accent-emerald-600 w-4 h-4"
                              />
                              <span className="text-zinc-700 dark:text-zinc-200">
                                {row.isAvailable ? 'Available' : 'Unavailable'}
                              </span>
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setMultiDishes((prev) => [...prev, createBlankMultiDish()])}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-orange-500" />
                    <span>Add Another Food Item</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveMultiDishes(true)}
                      className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? 'Saving...' : 'Save & Add Another'}
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveMultiDishes(false)}
                      className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? 'Saving...' : `Save All Food Items (${multiDishes.length})`}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* FOOD CATEGORIES MANAGEMENT SUBVIEW */}
          {directoryTab === 'categories' && (
            <div className="space-y-4">
              {showCategoryForm && (
                <form
                  onSubmit={handleSaveCategory}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border-2 border-orange-500/30 grid grid-cols-1 md:grid-cols-12 gap-4"
                >
                  <div className="md:col-span-4 space-y-2">
                    <label className="block text-[11px] font-black text-zinc-500 uppercase">
                      Category Thumbnail
                    </label>
                    <div className="w-28 h-28 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700">
                      <img
                        src={
                          categoryForm.image ||
                          getDefaultCategoryImage(categoryForm.name || 'All') ||
                          DEFAULT_DISH_IMG
                        }
                        alt={categoryForm.name || 'Category preview'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-black cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Category Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (evt) => {
                          const file = evt.target.files?.[0];
                          if (!file) return;
                          const res = await compressAndDedupeImageFile(file, 640, 0.8);
                          if (res.ok && res.dataUrl) {
                            setCategoryForm((prev) => ({ ...prev, image: res.dataUrl! }));
                          } else {
                            setFeedback({
                              type: 'error',
                              message: res.error || 'Image upload failed; previous image kept.',
                            });
                          }
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={categoryForm.image.startsWith('data:') ? '' : categoryForm.image}
                      onChange={(e) => setCategoryForm((prev) => ({ ...prev, image: e.target.value }))}
                      placeholder="Or paste category image URL"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
                    <div>
                      <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                        Category Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={categoryForm.name}
                        onChange={(e) => setCategoryForm((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g. Biryani, Starters, Chinese"
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                        Display Order
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={categoryForm.displayOrder}
                        onChange={(e) => setCategoryForm((prev) => ({ ...prev, displayOrder: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                      />
                    </div>

                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                      <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={categoryForm.isVisible}
                          onChange={(e) => setCategoryForm((prev) => ({ ...prev, isVisible: e.target.checked }))}
                          className="rounded accent-orange-500"
                        />
                        <span className="text-zinc-700 dark:text-zinc-200">
                          Visible in Customer Home Category Strip
                        </span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCategoryForm(false)}
                          className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSaving}
                          data-testid="superadmin-save-category-btn"
                          className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                        >
                          {isSaving ? 'Saving...' : editingCategoryId ? 'Save Category' : 'Create Category'}
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sortedCategories.map((cat) => {
                  const previewImg =
                    cat.image?.trim() || getDefaultCategoryImage(cat.name) || DEFAULT_DISH_IMG;
                  const dishUsage = foodCatalog.filter(
                    (d) => (d.category || '').trim().toLowerCase() === cat.name.trim().toLowerCase()
                  ).length;
                  const isAll = cat.id === 'cat_all' || cat.name.trim().toLowerCase() === 'all';
                  return (
                    <div
                      key={cat.id}
                      data-testid={`superadmin-cat-card-${cat.id}`}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shrink-0">
                          <img src={previewImg} alt={cat.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-black text-zinc-900 dark:text-zinc-50 truncate">
                            {cat.name}
                          </h4>
                          <p className="text-[10.5px] text-zinc-500">
                            Order #{cat.displayOrder ?? 0} • {isAll ? `${foodCatalog.length} total` : `${dishUsage} items`}
                          </p>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded text-[9.5px] font-black uppercase ${
                              cat.isVisible !== false
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            {cat.isVisible !== false ? 'Visible' : 'Hidden'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 shrink-0">
                        {canSuperAdminEdit && (
                          <button
                            type="button"
                            onClick={() => openEditCategory(cat)}
                            className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-orange-500 cursor-pointer"
                            title="Edit category"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!isAll && (
                          <button
                            type="button"
                            onClick={() => updateCategoryConfig(cat.id, { isVisible: cat.isVisible === false })}
                            className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-emerald-500 cursor-pointer"
                            title={cat.isVisible !== false ? 'Hide category' : 'Show category'}
                          >
                            {cat.isVisible !== false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        {!isAll && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                            title="Delete category"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {directoryTab === 'restaurants' && (
            <>

          {/* Search & Status Filter */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={restSearch}
                onChange={(e) => setRestSearch(e.target.value)}
                placeholder="Search restaurants by name, cuisine, area, or ID..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl pl-10 pr-3 py-2.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-zinc-800 p-1 rounded-2xl shrink-0">
              {([
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'inactive', label: 'Hidden / Closed' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRestStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                    restStatusFilter === tab.id
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Restaurant Cards Grid */}
          {filteredRestaurants.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 dark:bg-zinc-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-700 space-y-2">
              <Store className="w-8 h-8 text-zinc-400 mx-auto" />
              <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">No restaurants match this filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRestaurants.map((rest) => {
                const dishCount = dishCountsByRestaurant.get(String(rest.id)) || 0;
                const openInfo = getRestaurantOpenStatus(rest);
                return (
                  <div
                    key={rest.id}
                    data-testid={`superadmin-rest-card-${rest.id}`}
                    className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 overflow-hidden flex flex-col justify-between shadow-2xs hover:border-orange-300 dark:hover:border-orange-800/60 transition"
                  >
                    <div>
                      <div className="relative h-40 w-full bg-slate-200 dark:bg-zinc-800">
                        <LazyImage
                          src={rest.image}
                          alt={rest.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black shadow-xs ${
                              rest.isActive !== false
                                ? 'bg-emerald-600 text-white'
                                : 'bg-zinc-800 text-zinc-200'
                            }`}
                          >
                            {rest.isActive !== false ? 'Active' : 'Hidden'}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-black/75 text-white text-[10px] font-black backdrop-blur-xs">
                            {dishCount} {dishCount === 1 ? 'Food Item' : 'Food Items'}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50 truncate">
                              {rest.name}
                            </h3>
                            <p className="text-[10px] font-mono text-zinc-400 truncate">
                              ID: {rest.id}
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${openInfo.color}`}>
                            {openInfo.label}
                          </span>
                        </div>

                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {(rest.cuisines || []).join(', ') || rest.cuisine || 'Multi-Cuisine'}
                        </p>

                        <div className="flex items-center justify-between text-[10.5px] text-zinc-500 dark:text-zinc-400 pt-1">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-orange-500" />
                            {formatTime12hIST(rest.openingTime || storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME)} – {formatTime12hIST(rest.closingTime || storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME)}
                          </span>
                          <span>{rest.address || 'Chirala'}</span>
                        </div>
                        {openInfo.nextOpeningText && (
                          <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300 truncate">
                            {openInfo.nextOpeningText}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="p-3 pt-0 space-y-2">
                      {/* Quick Manual Open / Close / Auto Controls */}
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          data-testid={`rest-manual-open-${rest.id}`}
                          onClick={() => updateRestaurantForceStatus(rest.id, 'force_open')}
                          className={`py-1 px-2 rounded-lg text-[10px] font-black border cursor-pointer transition ${
                            rest.forceStatus === 'force_open'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          Open Now
                        </button>
                        <button
                          type="button"
                          data-testid={`rest-manual-close-${rest.id}`}
                          onClick={() => updateRestaurantForceStatus(rest.id, 'force_close')}
                          className={`py-1 px-2 rounded-lg text-[10px] font-black border cursor-pointer transition ${
                            rest.forceStatus === 'force_close' || rest.forceStatus === 'temp_closed' || rest.forceStatus === 'emergency_closed'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                          }`}
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          data-testid={`rest-manual-auto-${rest.id}`}
                          onClick={() => updateRestaurantForceStatus(rest.id, 'auto')}
                          className={`py-1 px-2 rounded-lg text-[10px] font-black border cursor-pointer transition ${
                            !rest.forceStatus || rest.forceStatus === 'auto'
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                              : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:border-zinc-400'
                          }`}
                        >
                          Auto Hours
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRestaurantId(rest.id);
                          setSelectedDishIdsForTransfer([]);
                          setShowTransferModal(false);
                          setShowMultiDishComposer(false);
                          setShowDishForm(false);
                          setShowRestForm(false);
                          setDishSearch('');
                          setDishDietFilter('all');
                          setFeedback(null);
                        }}
                        data-testid={`manage-food-btn-${rest.id}`}
                        className="w-full py-2.5 px-3 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition"
                      >
                        <UtensilsCrossed className="w-3.5 h-3.5" />
                        <span>Manage Food Items ({dishCount})</span>
                      </button>

                      <div className={`grid ${canSuperAdminEdit ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
                        {canSuperAdminEdit && (
                          <button
                            type="button"
                            onClick={() => openEditRestaurant(rest)}
                            data-testid={`edit-rest-btn-${rest.id}`}
                            className="py-1.5 px-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 hover:border-orange-500 inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3 text-orange-500" />
                            <span>Edit</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            updateRestaurant(rest.id, { isActive: rest.isActive === false })
                          }
                          className="py-1.5 px-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                        >
                          {rest.isActive !== false ? 'Hide' : 'Activate'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteRestaurant(rest)}
                          className="py-1.5 px-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: SELECTED RESTAURANT → MANAGE FOOD ITEMS                       */}
      {/* ===================================================================== */}
      {selectedRestaurant && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          {/* Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedRestaurantId(null);
                  setShowDishForm(false);
                  setFeedback(null);
                }}
                className="p-2.5 rounded-2xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
                title="Back to Restaurants"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="w-12 h-12 rounded-2xl overflow-hidden bg-slate-200 dark:bg-zinc-800 shrink-0 border border-slate-200 dark:border-zinc-700">
                <LazyImage
                  src={selectedRestaurant.image}
                  alt={selectedRestaurant.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black text-zinc-900 dark:text-zinc-50 truncate">
                  {selectedRestaurant.name}
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="font-mono">{selectedRestaurant.id}</span> •{' '}
                  <strong className="text-orange-600 dark:text-orange-400">
                    {dishCountsByRestaurant.get(String(selectedRestaurant.id)) || 0} Food Items
                  </strong>{' '}
                  • {selectedRestaurant.openingTime || '09:00'}–{selectedRestaurant.closingTime || '23:00'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {canSuperAdminEdit && (
                <button
                  type="button"
                  onClick={() => openEditRestaurant(selectedRestaurant)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-zinc-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                  <span>Edit Restaurant</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openMultiDishComposer(selectedRestaurant.id)}
                className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UtensilsCrossed className="w-3.5 h-3.5" />
                <span>Add Dishes</span>
              </button>

              <button
                type="button"
                onClick={openCreateDish}
                data-testid="superadmin-add-dish-btn"
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Food Item</span>
              </button>
            </div>
          </div>

          {/* ADD DISHES BATCH COMPOSER INSIDE SELECTED RESTAURANT */}
          {showMultiDishComposer && (
            <div className="p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-zinc-800/70 border-2 border-orange-500/40 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-zinc-700 pb-3">
                <div>
                  <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                    <UtensilsCrossed className="w-4 h-4 text-orange-500" /> Add Dishes to {selectedRestaurant.name}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Add unlimited food items under {selectedRestaurant.name} and save individually or all at once.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMultiDishComposer(false)}
                  className="p-1.5 rounded-xl bg-white dark:bg-zinc-900 text-zinc-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {multiReport && (
                <div className="p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs space-y-1">
                  <p className="font-black text-zinc-900 dark:text-zinc-50">
                    Save Summary: {multiReport.createdCount} Saved • {multiReport.failedCount} Failed
                  </p>
                  {multiReport.createdNames.length > 0 && (
                    <p className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                      Saved: {multiReport.createdNames.join(', ')}
                    </p>
                  )}
                  {multiReport.failedItems.map((fi, i) => (
                    <p key={i} className="text-rose-600 dark:text-rose-400 text-[11px]">
                      Failed ({fi.name}): {fi.reason}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                {multiDishes.map((row, idx) => (
                  <div
                    key={row.tempId}
                    className={`p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border ${
                      row.error ? 'border-rose-400' : 'border-slate-200 dark:border-zinc-700'
                    } space-y-3`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-black uppercase text-orange-600">
                        Food Item #{idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSaving || savingSingleTempId === row.tempId}
                          onClick={() => handleSaveSingleMultiDish(row.tempId)}
                          className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                        >
                          {savingSingleTempId === row.tempId ? 'Saving...' : 'Save Item'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMultiDishes((prev) =>
                              prev.length > 1
                                ? prev.filter((item) => item.tempId !== row.tempId)
                                : [createBlankMultiDish()]
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                    {row.error && (
                      <p className="text-[11px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 rounded-xl">
                        {row.error}
                      </p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                      <div className="md:col-span-3 space-y-2">
                        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shadow-2xs">
                          <img src={row.image || DEFAULT_DISH_IMG} alt={row.name || 'Preview'} className="w-full h-full object-cover" />
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-[11px] font-black cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (evt) => {
                              const file = evt.target.files?.[0];
                              if (!file) return;
                              const res = await compressAndDedupeImageFile(file, 960, 0.78);
                              if (res.ok && res.dataUrl) {
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, image: res.dataUrl! } : d))
                                );
                              }
                            }}
                          />
                        </label>
                      </div>
                      <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Food Name *</label>
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, name: e.target.value, error: '' } : d))
                              )
                            }
                            placeholder="e.g. Chicken Dum Biryani"
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Price (₹) *</label>
                          <input
                            type="number"
                            min={1}
                            value={row.price}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, price: e.target.value, error: '' } : d))
                              )
                            }
                            placeholder="249"
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Offer Price (₹)</label>
                          <input
                            type="number"
                            min={1}
                            value={row.discountPrice}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, discountPrice: e.target.value, error: '' } : d))
                              )
                            }
                            placeholder="Optional"
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Category *</label>
                          <input
                            type="text"
                            value={row.category}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, category: e.target.value } : d))
                              )
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Subcategory</label>
                          <input
                            type="text"
                            value={row.subcategory}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, subcategory: e.target.value } : d))
                              )
                            }
                            placeholder="e.g. Dum Special"
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Veg / Egg / Non-Veg</label>
                          <select
                            value={row.vegIndicator}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, vegIndicator: e.target.value as VegIndicator } : d))
                              )
                            }
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                          >
                            <option value={VegIndicator.VEG}>Veg</option>
                            <option value={VegIndicator.EGG}>Egg</option>
                            <option value={VegIndicator.NON_VEG}>Non-Veg</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Description (Optional)</label>
                          <input
                            type="text"
                            value={row.description}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, description: e.target.value } : d))
                              )
                            }
                            placeholder="Optional description..."
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-zinc-500 mb-1">Image URL (Optional)</label>
                          <input
                            type="text"
                            value={row.image.startsWith('data:') ? '' : row.image}
                            onChange={(e) =>
                              setMultiDishes((prev) =>
                                prev.map((d) => (d.tempId === row.tempId ? { ...d, image: e.target.value } : d))
                              )
                            }
                            placeholder="Paste URL..."
                            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="flex items-end pb-1">
                          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={row.isAvailable}
                              onChange={(e) =>
                                setMultiDishes((prev) =>
                                  prev.map((d) => (d.tempId === row.tempId ? { ...d, isAvailable: e.target.checked } : d))
                                )
                              }
                              className="rounded accent-emerald-600 w-4 h-4"
                            />
                            <span className="text-zinc-700 dark:text-zinc-200">
                              {row.isAvailable ? 'Available' : 'Unavailable'}
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMultiDishes((prev) => [...prev, createBlankMultiDish()])}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-700 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-orange-500" />
                  <span>Add Another Food Item</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveMultiDishes(true)}
                    className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? 'Saving...' : 'Save & Add Another'}
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveMultiDishes(false)}
                    className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? 'Saving...' : `Save All Food Items (${multiDishes.length})`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TRANSFER MODAL */}
          {showTransferModal && (
            <div className="p-4 sm:p-5 rounded-3xl bg-indigo-50/70 dark:bg-indigo-950/30 border-2 border-indigo-400/50 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-indigo-200 dark:border-indigo-900 pb-2">
                <h3 className="text-sm font-black text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-indigo-600" /> Transfer {selectedDishIdsForTransfer.length} Selected Food Item(s)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowTransferModal(false);
                    setConfirmTransferOpen(false);
                  }}
                  className="p-1.5 rounded-xl bg-white dark:bg-zinc-900 text-zinc-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTransferDestMode('existing');
                    setConfirmTransferOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                    transferDestMode === 'existing'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border'
                  }`}
                >
                  Transfer to Existing Restaurant
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTransferDestMode('new');
                    setConfirmTransferOpen(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                    transferDestMode === 'new'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border'
                  }`}
                >
                  Create New Custom Restaurant
                </button>
              </div>

              {transferDestMode === 'existing' ? (
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 mb-1">
                    Select Destination Restaurant *
                  </label>
                  <select
                    value={transferTargetRestId}
                    onChange={(e) => {
                      setTransferTargetRestId(e.target.value);
                      setConfirmTransferOpen(false);
                    }}
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    <option value="">-- Choose Destination Restaurant --</option>
                    {restaurants
                      .filter((r) => String(r.id) !== String(selectedRestaurant.id))
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({dishCountsByRestaurant.get(String(r.id)) || 0} items)
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 mb-1">
                      New Restaurant Name *
                    </label>
                    <input
                      type="text"
                      value={transferNewRest.name}
                      onChange={(e) => {
                        setTransferNewRest((p) => ({ ...p, name: e.target.value }));
                        setConfirmTransferOpen(false);
                      }}
                      placeholder="e.g. Nuvvo Express Kitchen"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 mb-1">Cuisines</label>
                    <input
                      type="text"
                      value={transferNewRest.cuisinesText}
                      onChange={(e) => setTransferNewRest((p) => ({ ...p, cuisinesText: e.target.value }))}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 mb-1">Address / Area</label>
                    <input
                      type="text"
                      value={transferNewRest.address}
                      onChange={(e) => setTransferNewRest((p) => ({ ...p, address: e.target.value }))}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={transferNewRest.phone}
                      onChange={(e) => setTransferNewRest((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              {!confirmTransferOpen ? (
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(false)}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (transferDestMode === 'existing' && !transferTargetRestId) {
                        setFeedback({ type: 'error', message: 'Select a destination restaurant.' });
                        return;
                      }
                      if (transferDestMode === 'new' && !transferNewRest.name.trim()) {
                        setFeedback({ type: 'error', message: 'Enter the new destination restaurant name.' });
                        return;
                      }
                      setConfirmTransferOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
                  >
                    Review &amp; Confirm Transfer
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-indigo-300 dark:border-indigo-800 space-y-2.5">
                  <p className="text-xs font-black text-zinc-900 dark:text-zinc-50">
                    Confirm Food Item Transfer
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                    Source: <strong>{selectedRestaurant.name}</strong> → Destination:{' '}
                    <strong>
                      {transferDestMode === 'new'
                        ? transferNewRest.name.trim()
                        : restaurants.find((r) => String(r.id) === String(transferTargetRestId))?.name || transferTargetRestId}
                    </strong>{' '}
                    ({selectedDishIdsForTransfer.length} item{selectedDishIdsForTransfer.length > 1 ? 's' : ''}). Historical orders will remain preserved.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmTransferOpen(false)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs font-bold cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleConfirmTransfer}
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? 'Transferring...' : 'Confirm Transfer'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add / Edit Food Item Form */}
          {showDishForm && (
            <div className="p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-zinc-800/70 border-2 border-orange-500/30 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                  {editingDishId ? 'Edit Food Item' : `Add New Food Item to ${selectedRestaurant.name}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowDishForm(false)}
                  className="p-1.5 rounded-xl bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveDish} className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Large & Clear Food Image Upload Preview */}
                <div className="md:col-span-4 space-y-2.5">
                  <label className="block text-[11px] font-black text-zinc-500 uppercase tracking-wider">
                    Food Image Preview
                  </label>
                  <div className="relative aspect-square max-w-[220px] w-full rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 shadow-xs">
                    {dishForm.image ? (
                      <img
                        src={dishForm.image}
                        alt={dishForm.name || 'Dish preview'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400 gap-1">
                        <ImagePlus className="w-8 h-8" />
                        <span className="text-[11px] font-semibold">No food photo yet</span>
                      </div>
                    )}
                  </div>

                  <label className="max-w-[220px] w-full py-2 px-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:bg-orange-100 transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{editingDishId ? 'Replace Food Image' : 'Upload Food Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (evt) => {
                        const file = evt.target.files?.[0];
                        if (!file) return;
                        const res = await compressAndDedupeImageFile(file, 960, 0.78);
                        if (res.ok && res.dataUrl) {
                          setDishForm((prev) => ({ ...prev, image: res.dataUrl! }));
                          setFeedback(
                            res.deduplicated
                              ? { type: 'success', message: 'Reused optimized compressed food image.' }
                              : null
                          );
                        } else {
                          setFeedback({
                            type: 'error',
                            message: res.error || 'Image processing failed; previous image preserved.',
                          });
                        }
                      }}
                    />
                  </label>

                  <input
                    type="text"
                    value={dishForm.image.startsWith('data:') ? '' : dishForm.image}
                    onChange={(e) => setDishForm((prev) => ({ ...prev, image: e.target.value }))}
                    placeholder="Or paste food image URL"
                    className="max-w-[220px] w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                {/* Dish Fields */}
                <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      Food Item Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={dishForm.name}
                      onChange={(e) => setDishForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Special Hyderabadi Chicken Biryani"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">Price (₹) *</label>
                    <input
                      type="number"
                      min={1}
                      step="1"
                      required
                      value={dishForm.price}
                      onChange={(e) => setDishForm((prev) => ({ ...prev, price: e.target.value }))}
                      placeholder="249"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      Offer / Discount Price (₹, Optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="1"
                      value={dishForm.discountPrice}
                      onChange={(e) => setDishForm((prev) => ({ ...prev, discountPrice: e.target.value }))}
                      placeholder="Optional"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">Category *</label>
                    <input
                      type="text"
                      required
                      value={dishForm.category}
                      onChange={(e) => setDishForm((prev) => ({ ...prev, category: e.target.value }))}
                      placeholder="e.g. Biryani & Rice, Starters, Tiffins"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">Subcategory</label>
                    <input
                      type="text"
                      value={dishForm.subcategory}
                      onChange={(e) => setDishForm((prev) => ({ ...prev, subcategory: e.target.value }))}
                      placeholder="e.g. Chef Special, Combos, Curries"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1.5">
                      Dietary Type (Veg / Egg / Non-Veg)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {([
                        { id: VegIndicator.VEG, label: 'Veg', cls: 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' },
                        { id: VegIndicator.EGG, label: 'Egg', cls: 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' },
                        { id: VegIndicator.NON_VEG, label: 'Non-Veg', cls: 'border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDishForm((prev) => ({ ...prev, vegIndicator: opt.id }))}
                          className={`px-3 py-2 rounded-xl border-2 text-xs font-black inline-flex items-center gap-2 cursor-pointer transition ${
                            dishForm.vegIndicator === opt.id
                              ? opt.cls
                              : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-500'
                          }`}
                        >
                          <DietaryBadge type={opt.id} />
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      Description (Optional — Leave blank if not needed)
                    </label>
                    <textarea
                      rows={2}
                      value={dishForm.description}
                      onChange={(e) => setDishForm((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Optional ingredients, portion size, or spice notes..."
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dishForm.isAvailable}
                        onChange={(e) =>
                          setDishForm((prev) => ({ ...prev, isAvailable: e.target.checked }))
                        }
                        className="rounded accent-orange-500"
                      />
                      <span className="text-zinc-700 dark:text-zinc-200">
                        Available (Uncheck to mark Out of Stock)
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDishForm(false)}
                        className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSaving}
                        data-testid="superadmin-save-dish-btn"
                        className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer shadow-xs"
                      >
                        {isSaving ? 'Saving...' : editingDishId ? 'Save Dish Changes' : 'Add Food Item'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Filter Bar for Dishes */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dishSearch}
                onChange={(e) => setDishSearch(e.target.value)}
                placeholder={`Search menu items inside ${selectedRestaurant.name}...`}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl pl-10 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-2xl flex-wrap">
              {([
                { id: 'all', label: 'All' },
                { id: 'veg', label: 'Veg' },
                { id: 'egg', label: 'Egg' },
                { id: 'non-veg', label: 'Non-Veg' },
                { id: 'out_of_stock', label: 'Out of Stock' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDishDietFilter(f.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                    dishDietFilter === f.id
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Transfer Bulk Selection Toolbar */}
          {selectedRestaurantDishes.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDishIdsForTransfer(selectedRestaurantDishes.map((d) => String(d.id)))
                  }
                  className="px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDishIdsForTransfer([])}
                  className="px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold cursor-pointer"
                >
                  Deselect All
                </button>
                <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">
                  {selectedDishIdsForTransfer.length} selected for transfer
                </span>
              </div>

              <button
                type="button"
                disabled={selectedDishIdsForTransfer.length === 0}
                onClick={openTransferWorkflow}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Transfer Selected ({selectedDishIdsForTransfer.length})</span>
              </button>
            </div>
          )}

          {/* Dishes List */}
          {selectedRestaurantDishes.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 dark:bg-zinc-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-700 space-y-2.5">
              <UtensilsCrossed className="w-8 h-8 text-zinc-400 mx-auto" />
              <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                No food items found for {selectedRestaurant.name}.
              </p>
              <button
                type="button"
                onClick={openCreateDish}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-black cursor-pointer"
              >
                + Add First Food Item
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {selectedRestaurantDishes.map((dish) => {
                const available = dish.isAvailable !== false && dish.is_available !== false;
                const isSelectedForTransfer = selectedDishIdsForTransfer.includes(String(dish.id));
                return (
                  <div
                    key={dish.id}
                    data-testid={`superadmin-dish-card-${dish.id}`}
                    className={`p-3.5 rounded-2xl border ${
                      isSelectedForTransfer
                        ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60'
                    } flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isSelectedForTransfer}
                        onChange={() => toggleDishTransferSelection(String(dish.id))}
                        aria-label={`Select ${dish.name} for transfer`}
                        className="rounded accent-indigo-600 w-4 h-4 shrink-0 cursor-pointer"
                      />
                      <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-200 dark:bg-zinc-800 shrink-0 border border-slate-200 dark:border-zinc-700">
                        <LazyImage
                          src={dish.image || dish.image_url}
                          alt={dish.name}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <DietaryBadge type={dish.vegIndicator} />
                          <h4 className="text-xs sm:text-sm font-black text-zinc-900 dark:text-zinc-50 truncate">
                            {dish.name}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span className="font-black text-zinc-900 dark:text-zinc-100">
                            ₹{dish.discountPrice && dish.discountPrice < dish.price ? dish.discountPrice : dish.price}
                          </span>
                          {dish.discountPrice && dish.discountPrice < dish.price && (
                            <span className="line-through text-[11px] text-zinc-400">₹{dish.price}</span>
                          )}
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            • {dish.category || 'Specialty'}
                            {dish.subcategory ? ` / ${dish.subcategory}` : ''}
                          </span>
                        </div>

                        {dish.description && dish.description.trim() ? (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1">
                            {dish.description}
                          </p>
                        ) : (
                          <p className="text-[10px] italic text-zinc-400">No description</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDishAvailability(dish)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition ${
                          available
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        }`}
                      >
                        {available ? 'Available' : 'Out of Stock'}
                      </button>

                      <div className="flex items-center gap-1">
                        {canSuperAdminEdit && (
                          <button
                            type="button"
                            onClick={() => openEditDish(dish)}
                            className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-orange-500 hover:text-orange-600 cursor-pointer"
                            title="Edit food item"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteDish(dish)}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                          title="Delete food item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
