/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Coupon } from '../types';

export function isCouponCurrentlyValid(coupon: Coupon | null | undefined, nowMs = Date.now()): boolean {
  if (!coupon || !coupon.code) return false;
  if (coupon.isActive === false) return false;

  if (coupon.startDate) {
    const startTs = new Date(`${coupon.startDate}T00:00:00`).getTime();
    if (!isNaN(startTs) && nowMs < startTs) {
      return false;
    }
  }

  if (coupon.expiryDate) {
    const expTs = new Date(`${coupon.expiryDate}T23:59:59`).getTime();
    if (!isNaN(expTs) && nowMs > expTs) {
      return false;
    }
  }

  if (
    typeof coupon.maxUses === 'number' &&
    coupon.maxUses > 0 &&
    Number(coupon.usedCount || 0) >= coupon.maxUses
  ) {
    return false;
  }

  return true;
}

export function doesCouponMatchContext(
  coupon: Coupon,
  context?: { restaurantId?: string; foodIds?: string[] }
): boolean {
  if (!isCouponCurrentlyValid(coupon)) return false;
  if (!context) return true;

  const restScope = Array.isArray(coupon.applicableRestaurantIds)
    ? coupon.applicableRestaurantIds.map(String).filter(Boolean)
    : [];
  const foodScope = Array.isArray(coupon.applicableFoodIds)
    ? coupon.applicableFoodIds.map(String).filter(Boolean)
    : [];

  if (context.restaurantId && restScope.length > 0) {
    if (!restScope.includes(String(context.restaurantId))) {
      return false;
    }
  }

  if (Array.isArray(context.foodIds) && context.foodIds.length > 0 && foodScope.length > 0) {
    const foodSet = new Set(context.foodIds.map(String));
    if (!foodScope.some((fid) => foodSet.has(fid))) {
      return false;
    }
  }

  return true;
}

export function filterValidCouponsForContext(
  coupons: Coupon[] | null | undefined,
  context?: { restaurantId?: string; foodIds?: string[] }
): Coupon[] {
  if (!Array.isArray(coupons) || coupons.length === 0) return [];
  return coupons.filter((c) => doesCouponMatchContext(c, context));
}

export function computeCouponDiscountAmount(
  coupon: Coupon | null | undefined,
  subtotal: number,
  matchedItemsSubtotal?: number
): number {
  if (!coupon || subtotal <= 0) return 0;
  const hasFoodScope = Array.isArray(coupon.applicableFoodIds) && coupon.applicableFoodIds.length > 0;
  const basisAmount =
    hasFoodScope && typeof matchedItemsSubtotal === 'number'
      ? Math.max(0, Math.min(subtotal, matchedItemsSubtotal))
      : subtotal;

  if (basisAmount <= 0) return 0;

  let discount =
    coupon.discountType === 'flat'
      ? Number(coupon.value || 0)
      : Math.round(basisAmount * (Number(coupon.value || 0) / 100));

  if (typeof coupon.maxDiscount === 'number' && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }

  return Math.max(0, Math.min(basisAmount, discount));
}

export function formatOfferBadgeText(coupon: Coupon): string {
  const base =
    coupon.discountType === 'flat'
      ? `FLAT ₹${coupon.value} OFF`
      : `${coupon.value}% OFF${coupon.maxDiscount ? ` up to ₹${coupon.maxDiscount}` : ''}`;
  return coupon.minOrder > 0 ? `${base} above ₹${coupon.minOrder}` : base;
}
