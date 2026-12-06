/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nuvvo Order Location, Google Maps Directions & Honest Distance Utilities.
 *
 * Rules:
 * - Never generate fake coordinates or fake distances.
 * - Never call paid Google Maps Distance Matrix / Directions APIs.
 * - Reuse existing routeDistanceKm if stored on the order.
 * - Calculate approximate straight-line Haversine distance ONLY when BOTH real
 *   restaurant coordinates and customer delivery coordinates exist, clearly
 *   labeled as "Estimated distance: X.X km (straight-line)".
 * - Otherwise return "Distance unavailable".
 */

import { Order, Restaurant } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface OrderRestaurantLocationInfo {
  name: string;
  address: string;
  coordinates: LatLngPoint | null;
}

export interface OrderDistanceInfo {
  km: number | null;
  label: string;
  isEstimated: boolean;
  hasActualRoute: boolean;
}

function isValidCoordPair(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function extractCoordinatesFromAny(source: any): LatLngPoint | null {
  if (!source || typeof source !== 'object') return null;

  const candidates = [
    source.gpsCoordinates,
    source.coordinates,
    source.location,
    source
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue;
    const lat = typeof candidate.lat === 'number'
      ? candidate.lat
      : (typeof candidate.latitude === 'number' ? candidate.latitude : NaN);
    const lng = typeof candidate.lng === 'number'
      ? candidate.lng
      : (typeof candidate.longitude === 'number' ? candidate.longitude : NaN);

    if (isValidCoordPair(lat, lng)) {
      return { lat, lng };
    }
  }

  return null;
}

/**
 * Formats complete human-readable delivery address from the saved order.
 */
export function formatOrderCompleteAddress(order: Order): string {
  const addr: any = order?.address;
  if (!addr) return 'Address not specified';
  if (typeof addr === 'string') return addr.trim() || 'Address not specified';

  if (typeof addr === 'object') {
    const rawLandmark = typeof addr.landmark === 'string' ? addr.landmark.trim() : '';
    const landmarkPart = rawLandmark
      ? (/^near\b/i.test(rawLandmark) ? rawLandmark : `Near ${rawLandmark}`)
      : '';

    const parts = [
      addr.houseNumber || addr.flatNo,
      addr.streetName || addr.street,
      addr.area || addr.locality,
      landmarkPart,
      addr.villageTown,
      addr.city,
      addr.district,
      addr.state,
      addr.pincode
    ]
      .map(v => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : ''))
      .filter(Boolean);

    // Deduplicate adjacent identical fragments
    const deduped: string[] = [];
    for (const part of parts) {
      if (!deduped.some(existing => existing.toLowerCase() === part.toLowerCase())) {
        deduped.push(part);
      }
    }

    if (deduped.length > 0) return deduped.join(', ');
    if (typeof addr.fullAddress === 'string' && addr.fullAddress.trim()) {
      return addr.fullAddress.trim();
    }
    if (typeof addr.formatted === 'string' && addr.formatted.trim()) {
      return addr.formatted.trim();
    }
  }

  return 'Address not specified';
}

/**
 * Resolves actual saved restaurant name, address, and real coordinates (if saved).
 */
export function resolveOrderRestaurantLocation(
  order: Order,
  restaurants: Restaurant[] = []
): OrderRestaurantLocationInfo {
  const firstItem: any = Array.isArray(order?.items) && order.items.length > 0 ? order.items[0] : null;
  const targetRestId = order?.restaurantId || firstItem?.foodItem?.restaurantId || firstItem?.restaurantId;

  const matchedRestaurant = targetRestId
    ? restaurants.find(r => String(r.id) === String(targetRestId))
    : (order?.restaurantName
        ? restaurants.find(r => r.name?.trim().toLowerCase() === order.restaurantName?.trim().toLowerCase())
        : undefined);

  const name =
    String(order?.restaurantName || '').trim() ||
    matchedRestaurant?.name ||
    String(firstItem?.foodItem?.restaurantName || '').trim() ||
    'Nuvvo Kitchen Partner';

  const savedCheckoutData = (order?.address as any)?.checkout_data;
  const address =
    String((order as any)?.restaurantLocation || savedCheckoutData?.restaurantLocation || matchedRestaurant?.address || '').trim() ||
    'Location not specified';

  const coordinates =
    extractCoordinatesFromAny((order as any)?.restaurantCoordinates) ||
    extractCoordinatesFromAny(savedCheckoutData?.restaurantCoordinates) ||
    extractCoordinatesFromAny(matchedRestaurant);

  return { name, address, coordinates };
}

/**
 * Extracts customer-approved GPS coordinates if saved during checkout.
 */
export function getCustomerApprovedCoordinates(order: Order): LatLngPoint | null {
  return extractCoordinatesFromAny(order?.address?.gpsCoordinates || order?.address);
}

/**
 * Computes straight-line Haversine distance in km between two valid coordinates.
 */
export function calculateHaversineDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLon * sinDLon;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 100) / 100;
}

/**
 * Resolves delivery distance honestly:
 * 1. Actual saved route distance (if already saved on order/paymentDetails/checkout_data).
 * 2. Straight-line Haversine calculation ONLY when both real restaurant & customer coordinates exist.
 * 3. Otherwise "Distance unavailable".
 */
export function resolveOrderDistanceInfo(
  order: Order,
  restaurants: Restaurant[] = []
): OrderDistanceInfo {
  const checkoutData = (order?.address as any)?.checkout_data || {};
  const rawRouteDist =
    (order as any)?.routeDistanceKm ??
    (order?.paymentDetails as any)?.routeDistanceKm ??
    checkoutData?.routeDistanceKm;

  if (typeof rawRouteDist === 'number' && Number.isFinite(rawRouteDist) && rawRouteDist > 0) {
    const rounded = Math.round(rawRouteDist * 100) / 100;
    return {
      km: rounded,
      label: `${rounded} km (route distance)`,
      isEstimated: false,
      hasActualRoute: true
    };
  }

  const customerCoords = getCustomerApprovedCoordinates(order);
  const restaurantLoc = resolveOrderRestaurantLocation(order, restaurants);

  if (customerCoords && restaurantLoc.coordinates) {
    const straightKm = calculateHaversineDistanceKm(restaurantLoc.coordinates, customerCoords);
    return {
      km: straightKm,
      label: `Estimated distance: ${straightKm} km (straight-line)`,
      isEstimated: true,
      hasActualRoute: false
    };
  }

  return {
    km: null,
    label: 'Distance unavailable',
    isEstimated: false,
    hasActualRoute: false
  };
}

/**
 * Builds an official free Google Maps Directions link for the saved delivery destination.
 * Returns null only if neither coordinates nor meaningful address text exist.
 */
export function buildGoogleMapsDirectionsUrl(
  order: Order,
  restaurants: Restaurant[] = []
): string | null {
  const customerCoords = getCustomerApprovedCoordinates(order);
  const fullAddr = formatOrderCompleteAddress(order);
  const destination = customerCoords
    ? `${customerCoords.lat},${customerCoords.lng}`
    : (fullAddr && fullAddr !== 'Address not specified' ? fullAddr : '');

  if (!destination) return null;

  const params = new URLSearchParams({
    api: '1',
    destination
  });

  const restaurantLoc = resolveOrderRestaurantLocation(order, restaurants);
  if (restaurantLoc.coordinates) {
    params.set('origin', `${restaurantLoc.coordinates.lat},${restaurantLoc.coordinates.lng}`);
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
