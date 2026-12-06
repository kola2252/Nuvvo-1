/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Standalone Serverless Handler for /api/dishes.
 * Queries ONLY saved records from Supabase public.food_items.
 * Never restores sample/baseline menus when the catalog is empty or unreachable.
 */

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://bitxmpjuetvfbhdyfvok.supabase.co";

const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_-uXD4j7ITcsUZWT7_IDQ3A_AXLPWBCX";

export default async function handler(req: any, res: any) {
  try {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  } catch {}

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: true }));
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const restUrl = `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/food_items?select=*&order=created_at.desc&limit=500`;
    const response = await fetch(restUrl, {
      method: "GET",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json"
      },
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (response && response.ok) {
      const data = await response.json();
      if (Array.isArray(data)) {
        const mappedDishes = data.map((row: any) => ({
          id: String(row.id),
          name: row.name,
          description: row.description || "",
          price: Number(row.price) || 0,
          category: row.category || "Specialty",
          subcategory: row.subcategory || "Classic",
          image: row.image_url || "",
          image_url: row.image_url || "",
          isAvailable: row.is_available !== false,
          is_available: row.is_available !== false,
          vegIndicator: (() => {
            const v = String(row.veg_indicator || row.vegIndicator || "Veg").toLowerCase();
            if (v === "egg") return "egg";
            if (v === "veg") return "veg";
            return "non-veg";
          })(),
          rating: Number(row.rating) || 4.8,
          reviewsCount: Number(row.reviews_count) || 12,
          prepTime: Number(row.prep_time) || 20,
          spiceLevel: row.spice_level || "Medium",
          restaurantId: row.restaurant_id || row.restaurantId || "rest_1",
          created_at: row.created_at
        }));

        res.statusCode = 200;
        return res.end(JSON.stringify(mappedDishes));
      }
    }

    const upstreamStatus = response?.status || 502;
    res.statusCode = 503;
    return res.end(
      JSON.stringify({
        success: false,
        error: `Supabase connection warning (status ${upstreamStatus}). Last saved local cache should be preserved without restoring sample menus.`
      })
    );
  } catch (err: any) {
    res.statusCode = 503;
    return res.end(
      JSON.stringify({
        success: false,
        error: err?.message || "Database connection unavailable."
      })
    );
  }
}
