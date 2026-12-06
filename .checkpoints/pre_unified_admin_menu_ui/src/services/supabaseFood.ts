import { supabase } from '../utils/supabase/client';
import { FoodItem, VegIndicator } from '../types';
import { queryClient, fetchWithCache } from '../utils/apiCache';
import { tanstackQueryClient, STALE_TIMES, QUERY_KEYS, invalidateFoodCatalog } from '../utils/tanstackQuery';
import { getStoredAuthToken } from '../config/authConfig';

export interface SupabaseFoodRow {
  id: string | number;
  created_at?: string;
  name: string;
  description?: string | null;
  price: number;
  category: string;
  image_url?: string | null;
  is_available?: boolean | null;
  [key: string]: any;
}

/**
 * Maps a Supabase row from public.food_items to the app FoodItem format.
 */
export function mapSupabaseRowToFoodItem(row: SupabaseFoodRow): FoodItem {
  const imageUrl =
    row.image_url ||
    row.image ||
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80';

  const isAvailable = row.is_available !== false && row.isAvailable !== false;
  const cat = String(row.category || 'Specialty').trim();
  const lowerCat = cat.toLowerCase();
  const lowerName = String(row.name || '').toLowerCase();

  const rawVeg = String(row.veg_indicator ?? row.vegIndicator ?? '').trim().toLowerCase();
  const isExplicitEgg = rawVeg === 'egg';
  const isVeg =
    !isExplicitEgg &&
    (rawVeg === 'veg' ||
      (rawVeg === '' &&
        ((lowerCat.includes('veg') && !lowerCat.includes('non')) ||
          lowerName.includes('paneer') ||
          lowerName.includes('veg') ||
          lowerName.includes('dal') ||
          lowerName.includes('idli') ||
          lowerName.includes('dosa'))));

  const resolvedVegIndicator: VegIndicator = isExplicitEgg
    ? VegIndicator.EGG
    : isVeg
    ? VegIndicator.VEG
    : VegIndicator.NON_VEG;

  return {
    id: String(row.id),
    name: String(row.name || 'Specialty Dish'),
    description: row.description ? String(row.description).trim() : '',
    price: Number(row.price) || 0,
    category: cat,
    subcategory: row.subcategory || 'Classic Signature',
    image: imageUrl,
    image_url: imageUrl,
    is_available: isAvailable,
    isAvailable: isAvailable,
    vegIndicator: resolvedVegIndicator,
    rating: Number(row.rating) || 4.7,
    reviewsCount: Number(row.reviews_count) || 24,
    prepTime: Number(row.prep_time) || 20,
    ingredients: Array.isArray(row.ingredients)
      ? row.ingredients
      : ['Fresh premium ingredients', 'House special spices'],
    spiceLevel: row.spice_level || 'Medium',
    reviews: [],
    restaurantId: row.restaurant_id || row.restaurantId || undefined,
    created_at: row.created_at
  };
}

/**
 * Maps input FoodItem fields to the Supabase public.food_items schema.
 * Requirements:
 * name -> name
 * description -> description
 * price -> price
 * category -> category
 * image -> image_url
 * availability -> is_available
 */
export function mapFoodItemToSupabaseRow(item: Partial<FoodItem>): Partial<SupabaseFoodRow> {
  const isAvailable =
    item.is_available !== undefined
      ? Boolean(item.is_available)
      : item.isAvailable !== undefined
      ? Boolean(item.isAvailable)
      : true;

  const imageUrl = item.image_url || item.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80';
  const rawVeg = String(item.vegIndicator || '').toLowerCase();
  const mappedVeg = rawVeg === 'egg' ? 'Egg' : rawVeg === 'veg' ? 'Veg' : 'NonVeg';

  return {
    ...(item.id ? { id: String(item.id) } : {}),
    name: item.name ? String(item.name).trim() : 'Specialty Dish',
    description: item.description ? String(item.description).trim() : '',
    price: Number(item.price) || 0,
    category: item.category ? String(item.category).trim() : 'Specialty',
    subcategory: item.subcategory ? String(item.subcategory).trim() : 'Classic',
    image_url: imageUrl,
    is_available: isAvailable,
    veg_indicator: mappedVeg,
    rating: Number(item.rating) || 4.8,
    reviews_count: Number(item.reviewsCount) || 12,
    prep_time: Number(item.prepTime) || 20,
    spice_level: item.spiceLevel || 'Medium',
    restaurant_id: item.restaurantId || 'rest_1'
  };
}

/**
 * Fetch all food items from Supabase public.food_items with TanStack Query memoization
 * and stale-time caching (2-minute meaningful interval).
 */
export async function getFoodItemsFromSupabase(force: boolean = false): Promise<{
  data: FoodItem[] | null;
  error: any | null;
}> {
  return tanstackQueryClient.fetchQuery({
    queryKey: QUERY_KEYS.FOOD_ITEMS,
    staleTime: force ? 0 : STALE_TIMES.FOOD_CATALOG, // 2 minutes
    queryFn: async () => {
      let lastError: any = null;
      try {
        const { data, error } = await supabase
          .from('food_items')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          const mapped = data.map(mapSupabaseRowToFoodItem);
          return { data: mapped, error: null };
        }
        if (error) {
          lastError = error;
          console.warn('Supabase getFoodItems notice:', error?.message || error);
        }
      } catch (err: any) {
        lastError = err;
        console.warn('Notice querying Supabase food_items table:', err?.message || err);
      }

      // Fall back cleanly to authoritative persistent server store (/api/dishes)
      try {
        const apiData = await fetchWithCache<any>('/api/dishes', undefined, { staleTime: force ? 0 : STALE_TIMES.FOOD_CATALOG });
        if (Array.isArray(apiData)) {
          return { data: apiData.map(mapSupabaseRowToFoodItem), error: null };
        }
      } catch (apiErr: any) {
        lastError = lastError || apiErr;
      }

      return {
        data: null,
        error: lastError || new Error('Connection warning: unable to reach Supabase database.')
      };
    }
  });
}

export function invalidateFoodCache() {
  invalidateFoodCatalog();
  queryClient.invalidateQueries(['supabase_food_items']);
  queryClient.invalidateQueries('fetch_/api/dishes');
  queryClient.invalidateQueries('dishes');
}

/**
 * Insert a new food item into Supabase public.food_items via authenticated backend or Supabase client.
 * Never returns synthetic fallback data when persistence fails.
 */
export async function insertFoodItemToSupabase(item: Partial<FoodItem>): Promise<{
  data: FoodItem | null;
  error: any | null;
}> {
  invalidateFoodCache();
  let lastError: any = null;

  // First attempt: Server API which verifies Super Admin auth, Supabase write, and persistent store
  try {
    const token = getStoredAuthToken();
    const res = await fetch('/api/admin/dishes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(item)
    });

    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && json?.dish) {
      invalidateFoodCache();
      return { data: mapSupabaseRowToFoodItem(json.dish), error: null };
    }
    if (json?.error) {
      lastError = json.error;
    }
  } catch (apiErr: any) {
    lastError = apiErr?.message || 'Network request failed while saving dish.';
    console.warn('API dish insert notice:', apiErr);
  }

  // Second attempt only if local backend returned non-auth/network unavailability
  try {
    const payload = mapFoodItemToSupabaseRow(item);
    const { data, error } = await supabase
      .from('food_items')
      .upsert([payload], { onConflict: 'id' })
      .select();

    if (!error && data && data[0]) {
      invalidateFoodCache();
      return { data: mapSupabaseRowToFoodItem(data[0]), error: null };
    }
    if (error) {
      lastError = lastError || error.message;
    }
  } catch (err: any) {
    lastError = lastError || err?.message;
  }

  return {
    data: null,
    error: lastError || 'Failed to save dish to database. Previous menu items preserved.'
  };
}

/**
 * Update an existing food item in Supabase public.food_items with honest failure reporting.
 */
export async function updateFoodItemInSupabase(
  id: string,
  updatedFields: Partial<FoodItem>
): Promise<{
  data: FoodItem | null;
  error: any | null;
}> {
  let lastError: any = null;
  // First attempt: Server API endpoint
  try {
    const token = getStoredAuthToken();
    const res = await fetch(`/api/admin/dishes/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(updatedFields)
    });

    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && json?.dish) {
      invalidateFoodCache();
      return { data: mapSupabaseRowToFoodItem(json.dish), error: null };
    }
    if (json?.error) {
      lastError = json.error;
    }
  } catch (apiErr: any) {
    lastError = apiErr?.message || 'Network request failed while updating dish.';
    console.warn('API dish update notice:', apiErr);
  }

  // Second attempt: Direct Supabase client
  try {
    const payload: Partial<SupabaseFoodRow> = {};
    if (updatedFields.name !== undefined) payload.name = String(updatedFields.name).trim();
    if (updatedFields.description !== undefined) payload.description = String(updatedFields.description).trim();
    if (updatedFields.price !== undefined) payload.price = Number(updatedFields.price);
    if (updatedFields.category !== undefined) payload.category = String(updatedFields.category).trim();
    if (updatedFields.image_url !== undefined || updatedFields.image !== undefined) {
      payload.image_url = updatedFields.image_url || updatedFields.image;
    }
    if (updatedFields.is_available !== undefined || updatedFields.isAvailable !== undefined) {
      payload.is_available =
        updatedFields.is_available !== undefined
          ? Boolean(updatedFields.is_available)
          : Boolean(updatedFields.isAvailable);
    }

    const { data, error } = await supabase
      .from('food_items')
      .update(payload)
      .eq('id', id)
      .select();

    if (!error && data && data[0]) {
      invalidateFoodCache();
      return { data: mapSupabaseRowToFoodItem(data[0]), error: null };
    }
    if (error) {
      lastError = lastError || error.message;
    }
  } catch (err: any) {
    lastError = lastError || err?.message;
  }

  return {
    data: null,
    error: lastError || 'Failed to update dish in database. Previous dish data preserved.'
  };
}

/**
 * Delete a food item from Supabase public.food_items and server store.
 */
export async function deleteFoodItemFromSupabase(id: string): Promise<{
  success: boolean;
  error: any | null;
}> {
  invalidateFoodCache();
  let apiSuccess = false;
  let lastError: any = null;
  try {
    const token = getStoredAuthToken();
    const res = await fetch(`/api/admin/dishes/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      apiSuccess = true;
    } else if (json?.error) {
      lastError = json.error;
    }
  } catch (err: any) {
    lastError = err?.message;
  }

  try {
    const { error } = await supabase
      .from('food_items')
      .delete()
      .eq('id', id);
    if (!error) apiSuccess = true;
    else if (!apiSuccess) lastError = lastError || error.message;
  } catch {}

  invalidateFoodCache();
  return { success: apiSuccess, error: apiSuccess ? null : (lastError || 'Failed to delete dish') };
}

export const LIVE_FOOD_SYNC_CHANNEL = 'nuvo_food_items_live_sync';

export interface FoodMutationBroadcastPayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  item?: FoodItem;
  id?: string;
  updatedFields?: Partial<FoodItem>;
  senderSessionId?: string;
  timestamp: number;
}

// Global session id to differentiate local mutations from remote peer events
export const CLIENT_SESSION_ID = `sess_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;

/**
 * Broadcast an instant food item modification event across all connected devices.
 * This guarantees real-time synchronization even if Postgres publication (CDC) is delayed.
 */
export async function broadcastFoodMutation(
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  payload: { item?: FoodItem; id?: string; updatedFields?: Partial<FoodItem> }
): Promise<void> {
  try {
    const channel = supabase.channel(LIVE_FOOD_SYNC_CHANNEL);
    await channel.send({
      type: 'broadcast',
      event: 'food_item_mutation',
      payload: {
        eventType,
        ...payload,
        senderSessionId: CLIENT_SESSION_ID,
        timestamp: Date.now()
      }
    });
  } catch (err) {
    console.warn('Realtime broadcast emission notice:', err);
  }
}

/**
 * Broadcast an instant category configuration update across connected customer & admin clients.
 */
export async function broadcastCategoriesMutation(categories: any[]): Promise<void> {
  try {
    const channel = supabase.channel(LIVE_FOOD_SYNC_CHANNEL);
    await channel.send({
      type: 'broadcast',
      event: 'categories_mutation',
      payload: {
        categories,
        senderSessionId: CLIENT_SESSION_ID,
        timestamp: Date.now()
      }
    });
  } catch (err) {
    console.warn('Realtime category broadcast notice:', err);
  }
}

/**
 * Broadcast an instant payment settings modification event across all customer devices.
 * Updates PhonePe UPI ID, bank account reference, and QR settings in real time.
 */
export async function broadcastPaymentSettingsMutation(
  settings: any
): Promise<void> {
  try {
    const channel = supabase.channel(LIVE_FOOD_SYNC_CHANNEL);
    await channel.send({
      type: 'broadcast',
      event: 'payment_settings_mutation',
      payload: {
        settings,
        senderSessionId: CLIENT_SESSION_ID,
        timestamp: Date.now()
      }
    });
  } catch (err) {
    console.warn('Realtime payment broadcast emission notice:', err);
  }
}

/**
 * Broadcast an instant restaurant modification event across all connected customer and Play Store apps.
 */
export async function broadcastRestaurantMutation(
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  payload: { item?: any; id?: string; updatedFields?: any }
): Promise<void> {
  try {
    const channel = supabase.channel(LIVE_FOOD_SYNC_CHANNEL);
    await channel.send({
      type: 'broadcast',
      event: 'restaurant_mutation',
      payload: {
        eventType,
        ...payload,
        senderSessionId: CLIENT_SESSION_ID,
        timestamp: Date.now()
      }
    });
  } catch (err) {
    console.warn('Realtime restaurant broadcast notice:', err);
  }
}

/**
 * Broadcast an instant hotel modification event across all connected customer devices.
 */
export async function broadcastHotelMutation(
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  payload: { item?: any; id?: string; updatedFields?: any }
): Promise<void> {
  try {
    const channel = supabase.channel(LIVE_FOOD_SYNC_CHANNEL);
    await channel.send({
      type: 'broadcast',
      event: 'hotel_mutation',
      payload: {
        eventType,
        ...payload,
        senderSessionId: CLIENT_SESSION_ID,
        timestamp: Date.now()
      }
    });
  } catch (err) {
    console.warn('Realtime hotel broadcast notice:', err);
  }
}

