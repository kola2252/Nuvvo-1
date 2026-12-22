/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import { 
  User, FoodItem, Restaurant, CartItem, Order, OrderStatus, 
  DeliveryPartnerProfile, FranchiseApplication, Address, Coupon, AuditLog,
  AppNotification, Banner, PointsTransaction, RestaurantReview, ScheduledNotification,
  RiderEarningRecord, RiderPayout, SimulatedEmail, MerchantPayout, AppTheme,
  DesignatedAdmin, AdminPermissions, PaymentMethodType, VegIndicator, AppLanguage, ReferralSettings,
  PaymentStatusType, StorePaymentSettings, StaffSalaryPayment, StoreOperationsConfig, SupportTicket,
  FoodCategoryConfig, CatalogSyncStatus, AppLayoutConfig
} from '../types';
import { createDefaultAppLayout, normalizeAppLayoutConfig } from '../utils/appLayoutCustomizer';
import { FOOD_CATALOG, RESTAURANTS, MOCK_COUPONS } from '../data/catalog';
import { generatePreloadedChiralaRestaurants } from '../data/chiralaPartners';
import { APP_THEMES } from '../data/themes';
import {
  isCouponCurrentlyValid,
  doesCouponMatchContext,
  computeCouponDiscountAmount
} from '../utils/offers';
import {
  ALL_WEEKDAYS,
  DEFAULT_NUVVO_CLOSING_TIME,
  DEFAULT_NUVVO_OPENING_TIME,
  DEFAULT_NUVVO_TIMEZONE,
  evaluateOrderAvailability,
  getRestaurantAvailabilityStatus
} from '../utils/operatingHours';
import { isAdminRole, isSuperAdminRole, normalizePhoneNumber, normalizeAdminPhoneDigits, isAuthorizedAdminPhone, hasActiveAdminJwtSession, hasActiveSuperAdminJwtSession, getStoredAuthToken } from '../config/authConfig';
import { getClientAppOrigin, getClientRecoveryRedirectUrl } from '../utils/appUrl';
import { 
  getFoodItemsFromSupabase, 
  insertFoodItemToSupabase, 
  updateFoodItemInSupabase, 
  deleteFoodItemFromSupabase, 
  mapFoodItemToSupabaseRow,
  mapSupabaseRowToFoodItem,
  LIVE_FOOD_SYNC_CHANNEL,
  broadcastFoodMutation,
  broadcastCategoriesMutation,
  broadcastPaymentSettingsMutation,
  broadcastRestaurantMutation,
  broadcastHotelMutation,
  CLIENT_SESSION_ID
} from '../services/supabaseFood';
import {
  supabase,
  getInitialAuthRedirectState,
  setAuthPersistencePreference,
  getAuthPersistencePreference,
  clearAllSupabaseAuthStorage,
  getActiveAuthToken
} from '../utils/supabase/client';
import {
  saveOrderToSupabase,
  updateOrderInSupabase,
  fetchUserOrdersFromSupabase,
  fetchAllOrdersFromSupabase,
  LIVE_ORDERS_CHANNEL,
  mapSupabaseRowToOrder
} from '../services/supabaseOrders';
import { getAppSettingFromSupabase, saveAppSettingToSupabase } from '../services/supabaseSettings';
import { fetchWithCache, queryClient } from '../utils/apiCache';
import { tanstackQueryClient } from '../utils/tanstackQuery';
import {
  getUserScopedItem,
  setUserScopedItem,
  clearCustomerScopedCache,
  clearUnscopedLegacyCustomerCache
} from '../utils/userScopedStorage';
import { logEmailOtpAttempt } from '../services/supabaseEmailLogs';
import {
  getAdminOrderSoundEnabled,
  setAdminOrderSoundEnabledStorage,
  playAdminOrderAlertSound,
  unlockAdminOrderAudio,
  loadPersistedAlertedOrderIds,
  persistAlertedOrderIds,
  getAdminLastOrderSyncAt,
  setAdminLastOrderSyncAt,
  loadAdminNotificationHistoryMeta,
  persistAdminNotificationHistoryMeta,
  AdminNotificationHistoryMeta
} from '../utils/adminOrderAlerts';

function safeParse<T>(key: string, fallback: T): T {
  const stored = localStorage.getItem(key);
  if (!stored || stored === 'null' || stored === 'undefined') return fallback;
  try {
    const parsed = JSON.parse(stored);
    if (parsed === null || parsed === undefined) {
      return fallback;
    }
    // If fallback is an array, ensure parsed is also an array
    if (Array.isArray(fallback) && !Array.isArray(parsed)) {
      return fallback;
    }
    // If fallback is an object (and not null), ensure parsed is also an object
    if (typeof fallback === 'object' && fallback !== null && (typeof parsed !== 'object' || parsed === null)) {
      return fallback;
    }
    return parsed as T;
  } catch (e) {
    console.error(`Error parsing localStorage key "${key}":`, e);
    return fallback;
  }
}

export interface AdminSaveConfirmationRequest {
  title: string;
  description?: string;
  itemType?: string; // 'Dish' | 'Restaurant' | 'Payment Gateway' | 'Territory' | 'Profile' | 'System Setting'
  details?: Record<string, any> | string;
  actionVariant?: 'save' | 'delete';
  confirmLabel?: string;
  onConfirm: () => any | Promise<any>;
  onCancel?: () => void;
}

export interface AdminSaveNotification {
  id: string;
  title: string;
  itemType: string;
  timestamp: string;
  adminName: string;
  summary: string;
  isError?: boolean;
}

interface AppContextProps {
  // Theme & App Settings
  darkMode: boolean;
  toggleDarkMode: () => void;
  slowInternetMode: boolean;
  toggleSlowInternetMode: () => void;
  currentTheme: AppTheme;
  setThemeId: (id: string) => void;
  themesList: AppTheme[];
  currentPage: string;
  setCurrentPage: (page: string) => void;
  pageHistory: string[];
  goBack: () => void;
  closePage: () => void;
  selectedFoodItem: FoodItem | null;
  setSelectedFoodItem: (item: FoodItem | null) => void;
  cartSuccessAnimation: boolean;
  setCartSuccessAnimation: React.Dispatch<React.SetStateAction<boolean>>;
  
  // Authentication & Profile
  user: User | null;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  adminLanguage: AppLanguage;
  setAdminLanguage: (lang: AppLanguage) => void;
  otpCode: string;
  setOtpCode: (code: string) => void;
  isPasswordRecoveryMode: boolean;
  authRecoveryError: string | null;
  clearAuthRecoveryError: () => void;
  cancelPasswordRecoveryMode: () => void;
  loginWithPhone: (phone: string, role?: string) => Promise<{ success: boolean; error?: string; sessionOtp?: string; devOtp?: string; isDevTesting?: boolean; setupNotice?: string; smsConfigured?: boolean; expiresInSeconds?: number }>;
  verifyOtpAndLogin: (phone: string, otp: string, role?: string) => Promise<{ success: boolean; role?: string; isAuthorizedAdmin?: boolean; error?: string }>;
  directLoginWithPhone: (phone: string, role?: string, masterPin?: string) => Promise<{ success: boolean; role?: string; isAuthorizedAdmin?: boolean; error?: string }>;
  sendCustomerEmailOtp: (email: string, fullName: string, location: string, retryCount?: number) => Promise<{ success: boolean; message?: string; challengeToken?: string; retry_count?: number; error?: string }>;
  verifyCustomerEmailOtp: (email: string, otp: string, challengeToken?: string) => Promise<{ success: boolean; token?: string; error?: string }>;
  setupCustomerProfile: (data: { username: string; password: string; mobile: string; whatsappNumber?: string; whatsappOptIn?: boolean; location: string; deliveryAddress: string; landmark?: string; fullName?: string; email?: string }) => Promise<{ success: boolean; user?: any; error?: string }>;
  registerCustomerWithPassword: (data: { fullName: string; username: string; email: string; mobile: string; location: string; deliveryAddress: string; password: string; confirmPassword: string; landmark?: string; city?: string; whatsappNumber?: string; whatsappOptIn?: boolean; rememberMe?: boolean }) => Promise<{ success: boolean; code?: string; email?: string; requiresEmailVerification?: boolean; emailVerified?: boolean; user?: any; message?: string; error?: string }>;
  loginCustomerWithPassword: (identifier: string, password: string, rememberMe?: boolean) => Promise<{ success: boolean; user?: any; role?: string; token?: string; requiresEmailVerification?: boolean; email?: string; error?: string }>;
  resendCustomerVerificationEmail: (identifierOrEmail: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  requestCustomerPasswordReset: (identifierOrEmail: string) => Promise<{ success: boolean; message?: string; error?: string; retryAfterSeconds?: number; cooldownSeconds?: number }>;
  completeCustomerPasswordRecovery: (newPassword: string) => Promise<{ success: boolean; email?: string; message?: string; error?: string }>;
  changeCustomerPassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  resetCustomerPassword: (email: string, otp: string, newPassword: string) => Promise<{ success: boolean; error?: string; message?: string }>;
  deleteCustomerAccount: (password: string) => Promise<{ success: boolean; error?: string; message?: string }>;
  recordStaffSalaryPayment: (staffId: string, payment: { monthYear: string; amount: number; paymentDate: string; paymentMode: 'Bank Transfer' | 'UPI' | 'Cash' | 'Cheque'; referenceId: string; notes?: string }) => { success: boolean; error?: string };
  adminCheckPhone: (phone: string) => Promise<{ success: boolean; promptForPin: boolean; maskedPhone?: string; error?: string }>;
  adminVerifyPin: (phone: string, pin: string) => Promise<{ success: boolean; role?: string; token?: string; error?: string }>;
  completeUserProfile: (name: string, email: string, address: Address, preferredLanguage?: AppLanguage, phone?: string) => void;
  updateUserProfile: (name: string, email: string, avatar?: string, phone?: string, addresses?: Address[], preferredLanguage?: AppLanguage, whatsappPrefs?: { whatsappNumber?: string; whatsappOptIn?: boolean; whatsappOptInAt?: string; whatsappOptInSource?: 'registration' | 'checkout' | 'profile' }, extraProfile?: { location?: string; deliveryAddress?: string }) => Promise<{ success: boolean; error?: string }>;
  logoutUser: () => void;
  updateUserAddresses: (addresses: Address[]) => void;
  currentAddress: Address | null;
  setCurrentAddress: (address: Address | null) => void;

  // Admin-Only Referral Points Management
  referralSettings: ReferralSettings;
  updateReferralSettings: (settings: Partial<ReferralSettings>) => boolean;
  resetAllReferralPoints: () => boolean;
  resetUserReferralPoints: (userPhone: string) => boolean;
  adjustUserReferralPoints: (userPhone: string, newPointsAmount: number) => boolean;

  // Admin-Configured PhonePe & Bank Payment Settings
  storePaymentSettings: StorePaymentSettings;
  updateStorePaymentSettings: (settings: Partial<StorePaymentSettings>) => boolean;

  // Food Catalog & Searches (Supabase public.food_items — Permanent Persistence, Zero Seeding)
  foodCatalog: FoodItem[];
  foodLoading: boolean;
  foodError: string | null;
  supabaseConnected: boolean;
  refetchFoodCatalog: () => Promise<void>;
  addFoodItem: (item: Omit<FoodItem, 'id'>) => Promise<{ success: boolean; data?: FoodItem; error?: string }>;
  addBatchFoodItems: (
    restaurantId: string,
    items: Array<Omit<FoodItem, 'id' | 'restaurantId'>>,
    newRestaurant?: Partial<Restaurant>
  ) => Promise<{
    success: boolean;
    createdCount: number;
    failedCount: number;
    created: FoodItem[];
    failed: Array<{ index: number; name: string; reason: string }>;
    restaurant?: Restaurant;
    error?: string;
  }>;
  transferFoodItems: (params: {
    dishIds: string[];
    targetRestaurantId?: string;
    newRestaurant?: Partial<Restaurant>;
  }) => Promise<{
    success: boolean;
    transferredCount?: number;
    targetRestaurant?: Restaurant;
    error?: string;
  }>;
  updateFoodItem: (id: string, updatedFields: Partial<FoodItem>) => Promise<{ success: boolean; data?: FoodItem; error?: string }>;
  deleteFoodItem: (id: string) => Promise<{ success: boolean; error?: string }>;
  categories: FoodCategoryConfig[];
  fetchCategories: () => Promise<void>;
  addCategoryConfig: (cat: { name: string; image?: string; displayOrder?: number; isVisible?: boolean }) => Promise<{ success: boolean; data?: FoodCategoryConfig; error?: string }>;
  updateCategoryConfig: (id: string, fields: Partial<FoodCategoryConfig>) => Promise<{ success: boolean; data?: FoodCategoryConfig; error?: string }>;
  deleteCategoryConfig: (id: string) => Promise<{ success: boolean; error?: string }>;
  catalogSyncStatus: CatalogSyncStatus;
  setCatalogSyncStatus: React.Dispatch<React.SetStateAction<CatalogSyncStatus>>;
  restaurants: Restaurant[];
  addRestaurant: (restaurant: Restaurant) => Promise<{ success: boolean; data?: Restaurant; error?: string }>;
  updateRestaurant: (id: string, updatedFields: Partial<Restaurant>) => Promise<{ success: boolean; data?: Restaurant; error?: string }>;
  deleteRestaurant: (id: string) => Promise<{ success: boolean; error?: string }>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Favorites & Bookmarks
  favoriteFoods: string[];
  favoriteRestaurants: string[];
  bookmarkedFoods: string[];
  toggleFavoriteFood: (foodId: string) => void;
  toggleFavoriteRestaurant: (restId: string) => void;
  toggleBookmarkFood: (foodId: string) => void;

  // Cart
  cart: CartItem[];
  addToCart: (food: FoodItem, customizations?: { [cat: string]: any }) => void;
  removeFromCart: (foodId: string, customKeys?: string) => void;
  updateCartQuantity: (foodId: string, delta: number) => void;
  clearCart: () => void;
  appliedCoupon: Coupon | null;
  applyCouponCode: (code: string) => { success: boolean; message: string };
  removeCouponCode: () => void;
  deliveryPartnerTip: number;
  setDeliveryPartnerTip: (tip: number) => void;
  orderInstructions: string;
  setOrderInstructions: (instructions: string) => void;

  // Orders
  orders: Order[];
  createNewOrder: (
    paymentMethod?: PaymentMethodType | string,
    phonePeNoOrDetails?: any,
    scheduledTime?: string,
    checkoutWhatsapp?: { customerWhatsappNumber?: string; whatsappOptIn?: boolean; customerEmail?: string }
  ) => Order | null;
  placeOrderAndConfirm: (
    paymentMethod?: PaymentMethodType | string,
    phonePeNoOrDetails?: any,
    scheduledTime?: string,
    checkoutWhatsapp?: { customerWhatsappNumber?: string; whatsappOptIn?: boolean; customerEmail?: string },
    idempotencyKeyOverride?: string
  ) => Promise<{
    success: boolean;
    order?: Order;
    error?: string;
    pushNotificationStatus?: 'granted' | 'denied_or_default' | 'unsupported';
  }>;
  reorderItems: (order: Order, freshCatalogOverride?: FoodItem[]) => {
    addedCount: number;
    skippedNames: string[];
    priceAdjustedCount: number;
    priceAdjustedNames: string[];
  };
  reorderWithLiveValidation: (order: Order) => Promise<{
    addedCount: number;
    skippedNames: string[];
    priceAdjustedCount: number;
    priceAdjustedNames: string[];
  }>;
  changeOrderStatus: (orderId: string, status: OrderStatus, isSystemSimulation?: boolean, cancellationReason?: string) => void;
  cancelOrder: (orderId: string, clearFromHistory?: boolean) => Promise<{ success: boolean; cleared?: boolean; error?: string }>;
  removeOrder: (orderId: string) => Promise<{ success: boolean; error?: string }>;
  clearOrderHistory: (phone?: string) => Promise<{ success: boolean; count?: number; error?: string }>;
  refreshOrders: () => Promise<{ success: boolean; error?: string }>;
  archiveOrderReceipts: (orderIds: string[]) => Promise<{
    success: boolean;
    archivedIds?: string[];
    failed?: Array<{ id: string; reason: string }>;
    supabaseSynced?: boolean;
    blocker?: boolean;
    error?: string;
  }>;
  restoreOrderReceipts: (orderIds: string[]) => Promise<{
    success: boolean;
    restoredIds?: string[];
    failed?: Array<{ id: string; reason: string }>;
    supabaseSynced?: boolean;
    blocker?: boolean;
    error?: string;
  }>;
  archiveReportOrders: (orderIds: string[]) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  restoreReportOrders: (orderIds: string[]) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  archiveTerritoryOrders: (orderIds: string[]) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  restoreTerritoryOrders: (orderIds: string[]) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  archiveCompletedOrders: (orderIds: string[], clearAll?: boolean) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  restoreCompletedOrders: (orderIds: string[]) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  archiveCancelledOrders: (orderIds: string[], clearAll?: boolean) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  restoreCancelledOrders: (orderIds: string[]) => Promise<{ success: boolean; updatedIds?: string[]; error?: string }>;
  submitOrderRating: (orderId: string, rating: number, feedback?: string) => void;
  submitDeliveryPartnerRating: (orderId: string, rating: number, feedback?: string, tags?: string[]) => void;
  updateOrderPaymentStatus: (orderId: string, paymentStatus: PaymentStatusType | string, notes?: string) => void;

  // Live Track State
  activeTrackingOrder: Order | null;
  setActiveTrackingOrder: (order: Order | null) => void;
  deliveryRouteProgress: number; // 0 to 100 representing moving vehicle coordinates

  // Delivery Partner Section
  deliveryPartner: DeliveryPartnerProfile | null;
  registerAsPartner: (name: string, phone: string, docs: any) => void;
  partnerOtpVerify: (phone: string) => boolean;
  updatePartnerAvailability: (available: boolean) => void;
  partnerAcceptOrder: (orderId: string) => void;
  partnerRejectOrder: (orderId: string) => void;
  partnerCompleteDelivery: (orderId: string, customTip?: number) => void;
  deliveryPartners: DeliveryPartnerProfile[];
  addDeliveryPartner: (
    name: string, 
    phone: string, 
    initialBalance?: number, 
    bikeNumber?: string,
    whatsAppPhone?: string,
    address?: string,
    vehicleType?: 'Bike' | 'Scooter' | 'Cycle' | 'Auto' | 'Other',
    aadhaar?: string,
    drivingLicense?: string,
    avatar?: string,
    isApproved?: boolean,
    monthlySalary?: number,
    serviceArea?: string,
    joiningDate?: string
  ) => void;
  removeDeliveryPartner: (id: string) => Promise<{ success: boolean; error?: string }>;
  toggleDeliveryPartnerAvailability: (id: string) => void;
  updateRiderStatus: (id: string, isApproved: boolean, status: DeliveryPartnerProfile['status']) => Promise<{ success: boolean; error?: string }>;
  adminUpdateDeliveryPartner: (id: string, updates: Partial<DeliveryPartnerProfile>) => Promise<{ success: boolean; error?: string }>;
  assignOrderToDeliveryPartner: (orderId: string, partnerId: string) => boolean;
  updateOrderDeliveryPartner: (orderId: string, partnerId: string) => Promise<boolean>;
  resetAdminData: (scope?: 'all_admin_data' | 'catalog' | 'delivery_partners') => Promise<{ success: boolean; message: string }>;

  // Rider Earnings & Payouts API
  incentiveSettings: {
    peakHourBonus: number;
    festivalBonus: number;
    rainBonus: number;
    weekendBonus: number;
    referralBonus: number;
  };
  updateIncentiveSettings: (settings: {
    peakHourBonus: number;
    festivalBonus: number;
    rainBonus: number;
    weekendBonus: number;
    referralBonus: number;
  }) => void;
  approvePayout: (payoutId: string) => void;
  requestPayout: (riderId: string, amount: number) => void;
  addRiderEarningRecord: (riderId: string, record: Omit<RiderEarningRecord, 'id' | 'date'>) => void;

  // Franchise Settings
  franchiseApplications: FranchiseApplication[];
  submitFranchiseForm: (formData: any) => void;
  updateFranchiseStatus: (id: string, status: FranchiseApplication['status']) => void;

  // Admin & Super Admin Controls
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSuperAdminAuthenticated: boolean;
  verifySuperAdminOtp: (otp: string, phone?: string) => Promise<boolean>;
  setSuperAdminAuthenticated: (auth: boolean) => void;
  authenticateSuperAdmin: () => void;
  wipeAllData: () => void;
  clearSystemCache: () => void;
  clearStats: () => void;
  seedSampleOrders: () => void;
  couponsList: Coupon[];
  addNewCoupon: (coupon: Coupon) => void;
  updateCoupon: (originalCode: string, coupon: Coupon) => Promise<{ success: boolean; error?: string }>;
  deleteCoupon: (code: string) => Promise<{ success: boolean; error?: string }>;
  toggleCouponActive: (code: string) => void;
  clearAllCoupons: () => Promise<{ success: boolean; error?: string }>;
  resetDefaultCoupons: () => void;
  clearAllBanners: () => Promise<{ success: boolean; error?: string }>;
  resetDefaultBanners: () => void;
  logs: AuditLog[];
  addAuditLog: (action: string, details: string) => void;
  clearLogs: () => void;
  designatedAdmins: DesignatedAdmin[];
  toggleAdminPermission: (adminId: string, permissionKey: keyof AdminPermissions) => Promise<{ success: boolean; error?: string }>;
  addDesignatedAdmin: (name: string, phone: string, email: string, role: string) => Promise<{ success: boolean; error?: string }>;
  deleteDesignatedAdmin: (id: string) => Promise<{ success: boolean; error?: string }>;
  
  // Administrative & Onboarding Updates
  toggleRestaurantActiveStatus: (id: string) => void;
  approveRestaurant: (id: string) => void;
  registerNewRestaurantRequest: (name: string, cuisines: string[], costForTwo: number, phone: string, businessType: any, image?: string) => { success: boolean; id: string };


  // Support & WhatsApp Food Bookings
  clickToWhatsAppSupport: (message: string) => void;
  clickToWhatsAppFoodBooking: (details: {
    restaurantName?: string;
    items?: Array<{ name: string; quantity: number; price: number }>;
    totalAmount?: number;
    deliveryAddress?: string;
    customerName?: string;
    customerPhone?: string;
    customNote?: string;
  } | string) => void;

  // Dynamic Banner Management & Click Action System
  banners: Banner[];
  addBanner: (banner: Omit<Banner, 'id'>) => void;
  updateBanner: (id: string, updatedFields: Partial<Banner>) => void;
  deleteBanner: (id: string) => Promise<{ success: boolean; error?: string }>;
  enableBanner: (id: string, enabled: boolean) => void;
  reorderBanners: (reordered: Banner[]) => void;

  // Real-time Push Notifications
  notifications: AppNotification[];
  markNotificationAsRead: (id: string) => void;
  clearAllNotifications: () => void;
  requestNotificationPermission: () => Promise<boolean>;
  notificationPermission: NotificationPermission;
  orderUpdatesEnabled: boolean;
  promotionalAlertsEnabled: boolean;
  deliveryUpdatesEnabled: boolean;
  setOrderUpdatesEnabled: (enabled: boolean) => void;
  setPromotionalAlertsEnabled: (enabled: boolean) => void;
  setDeliveryUpdatesEnabled: (enabled: boolean) => void;
  triggerPromoAlert: (title: string, body: string) => void;
  triggerOrderUpdateAlert: (title: string, body: string) => void;
  triggerDeliveryUpdateAlert: (title: string, body: string) => void;
  
  // Swiggy & Zomato Spec Push Notification Methods
  broadcastNotification: (
    target: 'all' | 'customers' | 'riders' | 'restaurants' | 'admin', 
    title: string, 
    body: string, 
    imageUrl?: string, 
    isPromo?: boolean
  ) => void;
  deleteNotification: (id: string) => void;
  scheduledNotifications: ScheduledNotification[];
  addScheduledNotification: (sched: Omit<ScheduledNotification, 'id' | 'status'>) => void;
  deleteScheduledNotification: (id: string) => Promise<{ success: boolean; error?: string }>;
  triggerPushNotification: (
    orderId: string, 
    status: OrderStatus | string, 
    title: string, 
    body: string, 
    isPromo?: boolean,
    targetAudience?: 'all' | 'customers' | 'riders' | 'restaurants' | 'admin',
    imageUrl?: string
  ) => void;

  // Manual Delivery Location System Database replicas & validation helper
  addresses: Address[];
  customer_addresses: Address[];
  delivery_locations: Array<{ id: string; label: string; lat: number; lng: number; radiusKm: number }>;
  saved_addresses: Address[];
  validateDeliveryLocation: (lat: number, lng: number) => boolean;

  // Nuvvo Points Loyalty Rewards
  nuvvoPoints: number;
  pointsToRedeem: number;
  pointsHistory: PointsTransaction[];
  redeemPointsForDiscount: (points: number) => { success: boolean; message: string };
  cancelPointsRedemption: () => void;
  awardPointsBonus: (amount: number, description: string, type?: 'spin_bonus' | 'welcome') => void;
  
  // Restaurant Reviews System
  restaurantReviews: RestaurantReview[];
  submitRestaurantReview: (review: Omit<RestaurantReview, 'id' | 'date'>) => void;
  hideRestaurantReview: (reviewId: string) => void;
  deleteRestaurantReview: (reviewId: string) => Promise<{ success: boolean; error?: string }>;
  
  // Restaurant Open/Closed Operating Schedules and manual override
  getRestaurantOpenStatus: (restaurant: Restaurant) => {
    status: 'open' | 'opening_soon' | 'closed' | 'temp_closed' | 'emergency_closed';
    isOpen?: boolean;
    isClosingSoon?: boolean;
    closingSoonMinutes?: number | null;
    openingSoonMinutes?: number | null;
    label: string;
    color: string;
    message: string;
    nextOpeningText?: string | null;
  };
  updateRestaurantOperatingHours: (
    id: string, 
    openingTime: string, 
    closingTime: string, 
    weeklySchedule: string[],
    holidaySchedule?: string[],
    dayWiseHours?: Record<string, { isOpen?: boolean; openingTime?: string; closingTime?: string }>,
    temporaryClosureReason?: string
  ) => void;
  updateRestaurantForceStatus: (
    id: string, 
    forceStatus: 'auto' | 'force_open' | 'force_close' | 'temp_closed' | 'emergency_closed',
    temporaryClosureReason?: string
  ) => void;

  isOffline: boolean;

  // Automated Notification Summary Email API
  payoutEmails: SimulatedEmail[];
  sendPayoutSummaryEmail: (params: {
    recipientType: 'rider' | 'restaurant_owner';
    recipientName: string;
    to: string;
    amount: number;
    payoutId: string;
    subject: string;
    bodyHtml: string;
  }) => void;
  processMerchantPayout: (restaurantId: string, amount: number) => void;
  merchantPayouts: MerchantPayout[];
  approveMerchantPayout: (payoutId: string) => void;

  // Admin Save Warning Confirmation & Notification Alert System
  adminSaveConfirmation: AdminSaveConfirmationRequest | null;
  requestAdminSaveConfirmation: (req: AdminSaveConfirmationRequest) => void;
  confirmAdminSave: () => Promise<void>;
  cancelAdminSave: () => void;
  isSavingConfirmedAction: boolean;
  adminSaveAlert: AdminSaveNotification | null;
  dismissAdminSaveAlert: () => void;
  triggerAdminSaveWarningNotice: (title: string, itemType: string, summary?: string) => void;

  // Store Operations & Customer Support Tickets
  storeOperationsConfig: StoreOperationsConfig;
  updateStoreOperationsConfig: (config: Partial<StoreOperationsConfig>) => Promise<boolean>;
  supportTickets: SupportTicket[];
  fetchSupportTickets: () => Promise<void>;
  submitSupportTicket: (ticket: { category: SupportTicket['category']; orderId?: string; subject: string; description: string }) => Promise<{ success: boolean; ticket?: SupportTicket; error?: string }>;
  updateSupportTicket: (id: string, updates: { status?: SupportTicket['status']; adminReply?: string }) => Promise<{ success: boolean; error?: string }>;

  // Real-Time Admin Order Alerts & Complete Details Navigation
  unreadAdminOrders: Order[];
  unreadAdminOrderCount: number;
  adminOrderNotificationHistory: { orderId: string; order: Order; receivedAt: string; read: boolean }[];
  markAdminOrderAlertRead: (orderId: string) => void;
  clearAllAdminOrderAlerts: () => void;
  clearAdminOrderNotificationHistory: () => void;
  focusedAdminOrderId: string | null;
  setFocusedAdminOrderId: (orderId: string | null) => void;
  requestedAdminTab: 'settings' | 'whatsapp' | 'analytics' | 'catalog' | 'payments' | 'coupons' | 'franchise' | null;
  setRequestedAdminTab: (tab: 'settings' | 'whatsapp' | 'analytics' | 'catalog' | 'payments' | 'coupons' | 'franchise' | null) => void;
  adminOrderSoundEnabled: boolean;
  setAdminOrderSoundEnabled: (enabled: boolean) => void;
  adminAudioBlocked: boolean;
  enableAdminOrderSound: () => Promise<boolean>;
  testAdminOrderSound: () => Promise<{ played: boolean; blocked: boolean; reason?: string }>;
  lastConfirmedPlacementOrderId: string | null;
  clearConfirmedPlacementOrderId: () => void;

  // Nuvvo Smart App Customizer (Published Layout State)
  publishedAppLayout: AppLayoutConfig;
  setPublishedAppLayout: (layout: AppLayoutConfig) => void;
  refreshPublishedAppLayout: () => Promise<AppLayoutConfig | null>;
}

const AppContext = createContext<AppContextProps | undefined>(undefined);
const DeliveryRouteProgressContext = createContext<number>(0);

export const useDeliveryRouteProgress = () => useContext(DeliveryRouteProgressContext);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Theme & Page states
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nuvvo_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [currentThemeId, setCurrentThemeId] = useState<string>(() => {
    return localStorage.getItem('nuvvo_current_theme_id') || 'classic-orange';
  });
  const currentTheme = APP_THEMES.find(t => t.id === currentThemeId) || APP_THEMES[0];
  const setThemeId = (id: string) => {
    setCurrentThemeId(id);
    localStorage.setItem('nuvvo_current_theme_id', id);
  };
  const themesList = APP_THEMES;

  const [currentPage, setCurrentPageRaw] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('nuvvo_current_page');
      if (saved && saved !== 'splash') return saved;
    } catch {}
    return 'home';
  });
  const [pageHistory, setPageHistory] = useState<string[]>(['home']);

  const setCurrentPage = (page: string) => {
    if (page === currentPage) return;
    try {
      localStorage.setItem('nuvvo_current_page', page);
    } catch {}
    setPageHistory(prev => {
      if (prev[prev.length - 1] === page) return prev;
      return [...prev, page];
    });
    setCurrentPageRaw(page);
  };

  const goBack = () => {
    if (pageHistory.length > 1) {
      const newHistory = [...pageHistory];
      newHistory.pop(); // Pop current page
      const prevPage = newHistory[newHistory.length - 1];
      setPageHistory(newHistory);
      setCurrentPageRaw(prevPage);
    } else {
      setCurrentPageRaw('home');
      setPageHistory(['home']);
    }
  };

  const closePage = () => {
    setCurrentPageRaw('home');
    setPageHistory(['home']);
  };
  const [selectedFoodItem, setSelectedFoodItem] = useState<FoodItem | null>(null);
  const [cartSuccessAnimation, setCartSuccessAnimation] = useState<boolean>(false);

  // Network online/offline status observer
  const [isOffline, setIsOffline] = useState<boolean>(() => !navigator.onLine);

  // Real-Time Admin Order Alert States & Sound Governance
  const [unreadAdminOrders, setUnreadAdminOrders] = useState<Order[]>([]);
  const [adminOrderNotificationHistory, setAdminOrderNotificationHistory] = useState<
    { orderId: string; order: Order; receivedAt: string; read: boolean }[]
  >([]);
  const [focusedAdminOrderId, setFocusedAdminOrderId] = useState<string | null>(null);
  const [requestedAdminTab, setRequestedAdminTab] = useState<'settings' | 'whatsapp' | 'analytics' | 'catalog' | 'payments' | 'coupons' | 'franchise' | null>(null);
  const [adminOrderSoundEnabled, setAdminOrderSoundEnabledState] = useState<boolean>(() => getAdminOrderSoundEnabled());
  const [adminAudioBlocked, setAdminAudioBlocked] = useState<boolean>(false);
  const [lastConfirmedPlacementOrderId, setLastConfirmedPlacementOrderId] = useState<string | null>(null);

  const adminSoundEnabledRef = useRef<boolean>(adminOrderSoundEnabled);
  useEffect(() => {
    adminSoundEnabledRef.current = adminOrderSoundEnabled;
  }, [adminOrderSoundEnabled]);

  const knownAdminOrderIdsRef = useRef<Set<string>>(new Set());
  const alertedAdminOrderIdsRef = useRef<Set<string>>(new Set(loadPersistedAlertedOrderIds()));
  const hasInitializedAdminBaselineRef = useRef<boolean>(false);
  const lastOrderCreationRef = useRef<{ fingerprint: string; order: Order; createdAt: number } | null>(null);
  const deletingKeysRef = useRef<Set<string>>(new Set());
  const hasHydratedDeliveryPartnersRef = useRef<boolean>(false);

  const [publishedAppLayout, setPublishedAppLayoutState] = useState<AppLayoutConfig>(() => {
    try {
      const saved = localStorage.getItem('nuvvo_published_app_layout');
      if (saved) {
        return normalizeAppLayoutConfig(JSON.parse(saved));
      }
    } catch {}
    return createDefaultAppLayout(0);
  });

  const setPublishedAppLayout = (nextLayout: AppLayoutConfig) => {
    const normalized = normalizeAppLayoutConfig(nextLayout);
    setPublishedAppLayoutState(normalized);
    try {
      localStorage.setItem('nuvvo_published_app_layout', JSON.stringify(normalized));
    } catch {}
  };

  const refreshPublishedAppLayout = async (): Promise<AppLayoutConfig | null> => {
    try {
      const resp = await fetch('/api/app-layout', { cache: 'no-store' });
      if (!resp.ok) return null;
      const json = await resp.json().catch(() => null);
      if (json?.success && json?.layout) {
        const normalized = normalizeAppLayoutConfig(json.layout);
        setPublishedAppLayoutState(prev => {
          // Never overwrite a newer published layout with an uninitialized default if server wasn't configured yet
          if (json.isDefault && prev.revision > 0) return prev;
          try {
            localStorage.setItem('nuvvo_published_app_layout', JSON.stringify(normalized));
          } catch {}
          return normalized;
        });
        return normalized;
      }
    } catch {}
    return null;
  };

  const setAdminOrderSoundEnabled = (enabled: boolean) => {
    setAdminOrderSoundEnabledState(enabled);
    setAdminOrderSoundEnabledStorage(enabled);
    if (!enabled) {
      setAdminAudioBlocked(false);
    }
  };

  const enableAdminOrderSound = async (): Promise<boolean> => {
    setAdminOrderSoundEnabled(true);
    const res = await unlockAdminOrderAudio();
    setAdminAudioBlocked(res.blocked);
    return res.played;
  };

  const testAdminOrderSound = async () => {
    const res = await playAdminOrderAlertSound();
    setAdminAudioBlocked(res.blocked);
    return res;
  };

  const markAdminOrderAlertRead = (orderId: string) => {
    setUnreadAdminOrders(prev => prev.filter(o => String(o.id) !== String(orderId)));
    setAdminOrderNotificationHistory(prev => {
      const next = prev.map(entry =>
        String(entry.orderId) === String(orderId) ? { ...entry, read: true } : entry
      );
      persistAdminNotificationHistoryMeta(
        next.map(e => ({ orderId: e.orderId, receivedAt: e.receivedAt, read: e.read }))
      );
      return next;
    });
  };

  const clearAllAdminOrderAlerts = () => {
    setUnreadAdminOrders([]);
    setAdminOrderNotificationHistory(prev => {
      const next = prev.map(entry => ({ ...entry, read: true }));
      persistAdminNotificationHistoryMeta(
        next.map(e => ({ orderId: e.orderId, receivedAt: e.receivedAt, read: e.read }))
      );
      return next;
    });
  };

  const clearAdminOrderNotificationHistory = () => {
    setAdminOrderNotificationHistory([]);
    persistAdminNotificationHistoryMeta([]);
  };

  const clearConfirmedPlacementOrderId = () => {
    setLastConfirmedPlacementOrderId(null);
  };

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Authentication
  const [user, setUser] = useState<User | null>(() => {
    let existing = safeParse<User | null>('nuvvo_user', null);
    if (!existing && typeof window !== 'undefined') {
      try {
        const sRaw = window.sessionStorage.getItem('nuvvo_user');
        if (sRaw) existing = JSON.parse(sRaw);
      } catch {}
    }
    if (existing && existing.phone !== '9999911111') {
      // Preserve verified Admin/Franchise UI cache synchronously while Customer sessions
      // are strictly verified against Supabase Auth on mount below.
      if (existing.role && existing.role !== 'Customer') {
        return existing;
      }
      const hasToken = Boolean(getStoredAuthToken());
      if (hasToken) {
        return existing;
      }
    }
    try {
      if (existing?.phone === '9999911111') {
        localStorage.removeItem('nuvvo_user');
      }
    } catch {}
    return null;
  });
  const [otpCode, setOtpCode] = useState<string>(''); // Clean OTP state
  const initialAuthRedirect = React.useMemo(() => getInitialAuthRedirectState(), []);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState<boolean>(() => initialAuthRedirect.isRecoveryRedirect);
  const [authRecoveryError, setAuthRecoveryError] = useState<string | null>(() => initialAuthRedirect.authErrorDescription);
  const clearAuthRecoveryError = () => setAuthRecoveryError(null);
  const passwordRecoveryRef = React.useRef(isPasswordRecoveryMode);
  useEffect(() => {
    passwordRecoveryRef.current = isPasswordRecoveryMode;
  }, [isPasswordRecoveryMode]);

  const cancelPasswordRecoveryMode = () => {
    setIsPasswordRecoveryMode(false);
    setAuthRecoveryError(null);
    try {
      if (typeof window !== 'undefined' && (window.location.hash.includes('type=recovery') || window.location.hash.includes('error='))) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {}
    supabase.auth.signOut().catch(() => {});
  };

  const checkSuperAdminPermission = (actionName: string): boolean => {
    if (!isSuperAdminRole(user?.role)) {
      setAdminSaveAlert({
        id: `perm_err_${Date.now()}`,
        title: actionName,
        itemType: 'Authorization',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        adminName: user?.name || 'Unauthorized User',
        summary: `Access Denied: Only Super Admin has authority to perform "${actionName}".`,
        isError: true
      });
      return false;
    }
    return true;
  };

  // App Language State (English, Telugu, Hindi)
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('nuvvo_app_language') as AppLanguage;
    if (saved === 'en' || saved === 'te' || saved === 'hi') return saved;
    const userLang = safeParse<User | null>('nuvvo_user', null)?.preferredLanguage;
    if (userLang === 'en' || userLang === 'te' || userLang === 'hi') return userLang;
    return 'te'; // Default to Telugu as requested in prompt
  });

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    localStorage.setItem('nuvvo_app_language', lang);
    if (user) {
      setUser(prev => prev ? { ...prev, preferredLanguage: lang } : null);
    }
  };

  // Independent Admin Panel Language State (English, Telugu, Hindi) persisted per-Admin
  const resolveAdminLangStorageKey = (u: User | null | undefined): string => {
    const rawId = u?.id || u?.phone || u?.email || '';
    const clean = String(rawId).trim().toLowerCase().replace(/[^a-z0-9_@.-]/g, '_');
    return clean ? `nuvvo_admin_language_${clean}` : 'nuvvo_admin_language';
  };

  const readSavedAdminLanguage = (u: User | null | undefined): AppLanguage => {
    try {
      const specificKey = resolveAdminLangStorageKey(u);
      const specificVal = localStorage.getItem(specificKey) as AppLanguage | null;
      if (specificVal === 'en' || specificVal === 'te' || specificVal === 'hi') return specificVal;
      const globalAdminVal = localStorage.getItem('nuvvo_admin_language') as AppLanguage | null;
      if (globalAdminVal === 'en' || globalAdminVal === 'te' || globalAdminVal === 'hi') return globalAdminVal;
    } catch {}
    return 'en';
  };

  const [adminLanguage, setAdminLanguageState] = useState<AppLanguage>(() => {
    const initialUser = safeParse<User | null>('nuvvo_user', null);
    return readSavedAdminLanguage(initialUser);
  });

  useEffect(() => {
    if (!user) return;
    const saved = readSavedAdminLanguage(user);
    setAdminLanguageState(saved);
  }, [user?.id, user?.phone, user?.email, user?.role]);

  const setAdminLanguage = (lang: AppLanguage) => {
    const validLang: AppLanguage = lang === 'te' || lang === 'hi' ? lang : 'en';
    setAdminLanguageState(validLang);
    try {
      localStorage.setItem('nuvvo_admin_language', validLang);
      localStorage.setItem(resolveAdminLangStorageKey(user), validLang);
    } catch {}
  };

  // Admin-Only Referral Settings & Control
  const [referralSettings, setReferralSettings] = useState<ReferralSettings>(() => {
    return safeParse<ReferralSettings>('nuvvo_referral_settings', {
      referrerBonusPoints: 150,
      refereeBonusPoints: 100,
      pointsToRupeeRatio: 1,
      isReferralProgramActive: true
    });
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_referral_settings', JSON.stringify(referralSettings));
  }, [referralSettings]);

  const updateReferralSettings = (settings: Partial<ReferralSettings>): boolean => {
    if (!checkSuperAdminPermission('Change Referral Points Configuration')) {
      return false;
    }
    setReferralSettings(prev => {
      const updated = { ...prev, ...settings };
      localStorage.setItem('nuvvo_referral_settings', JSON.stringify(updated));
      return updated;
    });
    addAuditLog('Referral Settings Updated', `Super Admin updated referral rules: Referrer Bonus: ${settings.referrerBonusPoints ?? referralSettings.referrerBonusPoints}, Referee Bonus: ${settings.refereeBonusPoints ?? referralSettings.refereeBonusPoints}`);
    return true;
  };

  // Store Operations Configuration (preserves Chirala baseline fees & custom timings; defaults to 07:00-23:00 Asia/Kolkata)
  const DEFAULT_STORE_OPERATIONS_CONFIG: StoreOperationsConfig = {
    isCustomConfigActive: false,
    pauseNewOrders: false,
    acceptNewOrders: true,
    pauseReason: '',
    deliveryFee: 39,
    freeDeliveryAbove: 400,
    minOrderAmount: 0,
    taxRatePercent: 5,
    packagingFee: 0,
    openingTime: DEFAULT_NUVVO_OPENING_TIME,
    closingTime: DEFAULT_NUVVO_CLOSING_TIME,
    timezone: DEFAULT_NUVVO_TIMEZONE,
    weeklySchedule: [...ALL_WEEKDAYS],
    holidaySchedule: [],
    dayWiseHours: {},
    openingHoursLabel: '07:00 AM - 11:00 PM',
    deliveryRadiusKm: 15,
    baseDeliveryDistanceKm: 3,
    perKmDeliveryFee: 0,
    estimatedDeliveryMins: 30,
    supportPhone: '',
    supportWhatsapp: '',
    serviceableAreas: ['Chirala Town', 'Perala', 'Kothapet', 'Ramapuram Beach', 'Vodarevu', 'Vetapalem']
  };

  const [storeOperationsConfig, setStoreOperationsConfig] = useState<StoreOperationsConfig>(() => {
    const parsed = safeParse<StoreOperationsConfig>('nuvvo_store_operations_config', DEFAULT_STORE_OPERATIONS_CONFIG);
    return { ...DEFAULT_STORE_OPERATIONS_CONFIG, ...parsed };
  });

  useEffect(() => {
    fetch('/api/store-operations')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data && data.config && typeof data.config === 'object') {
          setStoreOperationsConfig(prev => ({ ...prev, ...data.config }));
          try {
            localStorage.setItem('nuvvo_store_operations_config', JSON.stringify({ ...DEFAULT_STORE_OPERATIONS_CONFIG, ...data.config }));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const updateStoreOperationsConfig = async (config: Partial<StoreOperationsConfig>): Promise<boolean> => {
    const previous = storeOperationsConfig;
    const merged: StoreOperationsConfig = {
      ...storeOperationsConfig,
      ...config,
      lastUpdated: new Date().toISOString()
    };
    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Store Operations', message: 'Saving store configuration...' }));

    try {
      const adminTok =
        (typeof window !== 'undefined' && (window.localStorage.getItem('nuvvo_auth_token') || window.sessionStorage.getItem('nuvvo_auth_token'))) ||
        (await getActiveAuthToken());
      if (!adminTok) {
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Store Operations', message: 'Admin authentication required.' }));
        return false;
      }
      const res = await fetch('/api/admin/store-operations', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminTok}`
        },
        body: JSON.stringify(merged)
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        console.warn('[StoreOps] Server rejected store operations update:', json?.error || res.status);
        setStoreOperationsConfig(previous);
        setCatalogSyncStatus(prev => ({
          ...prev,
          state: 'error',
          target: 'Store Operations',
          message: json?.error || 'Save failed; previous store configuration preserved.'
        }));
        return false;
      }
      const savedConfig = json?.config || merged;
      setStoreOperationsConfig(savedConfig);
      try {
        localStorage.setItem('nuvvo_store_operations_config', JSON.stringify(savedConfig));
      } catch {}
      const nowIso = new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', nowIso); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: nowIso,
        target: 'Store Operations',
        message: 'Store operations saved & synced',
        supabaseSynced: true
      });
      return true;
    } catch (err: any) {
      console.warn('[StoreOps] Failed persisting store operations to backend:', err);
      setStoreOperationsConfig(previous);
      setCatalogSyncStatus(prev => ({
        ...prev,
        state: 'error',
        target: 'Store Operations',
        message: err?.message || 'Save failed; previous configuration preserved.'
      }));
      return false;
    }
  };

  // Customer Support Tickets state
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);

  const fetchSupportTickets = async (): Promise<void> => {
    try {
      const tok =
        (user && user.role !== 'Customer'
          ? (typeof window !== 'undefined' && (window.localStorage.getItem('nuvvo_auth_token') || window.sessionStorage.getItem('nuvvo_auth_token')))
          : null) || (await getActiveAuthToken());
      if (!tok) return;
      const res = await fetch('/api/support-tickets', {
        headers: { Authorization: `Bearer ${tok}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.tickets)) {
          setSupportTickets(json.tickets);
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (user?.id) {
      fetchSupportTickets();
    } else {
      setSupportTickets([]);
    }
  }, [user?.id, user?.role]);

  const submitSupportTicket = async (ticket: {
    category: SupportTicket['category'];
    orderId?: string;
    subject: string;
    description: string;
  }): Promise<{ success: boolean; ticket?: SupportTicket; error?: string }> => {
    try {
      const tok = await getActiveAuthToken();
      if (!tok) return { success: false, error: 'Please sign in to submit a support ticket.' };
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify(ticket)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        return { success: false, error: json?.error || 'Could not submit support ticket.' };
      }
      if (json.ticket) {
        setSupportTickets(prev => [json.ticket, ...prev]);
      }
      return { success: true, ticket: json.ticket };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error submitting ticket.' };
    }
  };

  const updateSupportTicket = async (
    id: string,
    updates: { status?: SupportTicket['status']; adminReply?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const tok =
        (typeof window !== 'undefined' && (window.localStorage.getItem('nuvvo_auth_token') || window.sessionStorage.getItem('nuvvo_auth_token'))) ||
        (await getActiveAuthToken());
      if (!tok) return { success: false, error: 'Admin session required.' };
      const res = await fetch(`/api/admin/support-tickets/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify(updates)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        return { success: false, error: json?.error || 'Failed to update ticket.' };
      }
      if (json.ticket) {
        setSupportTickets(prev => prev.map(t => (t.id === id ? json.ticket : t)));
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error updating ticket.' };
    }
  };

  // Default Store Admin PhonePe and Bank details (Pre-configured with verified Karur Vysya Bank - PhonePe Merchant)
  const DEFAULT_STORE_PAYMENT_SETTINGS: StorePaymentSettings = {
    upiId: 'arjun.gorrepati@axl',
    merchantName: 'Nuvvo Food & Hospitality',
    bankName: 'Karur Vysya Bank - 4761',
    phonePeNumber: '9876543210',
    accountHolderName: 'Arjun Gorrepati (Nuvvo Foods)',
    qrNote: 'Food bill amount directly deposited to PhonePe connected Bank Account',
    enableStaticQrFallback: false,
    staticQrImage: '',
    enableUpi: true,
    enableCod: true,
    customerInstructions: 'Please complete payment using your preferred method. For UPI, scan QR code or send to our business UPI ID. For Cash on Delivery, please keep exact cash ready upon delivery.',
    isLive: true
  };

  // Admin-Configured PhonePe & Bank Payment Settings State
  const [storePaymentSettings, setStorePaymentSettings] = useState<StorePaymentSettings>(() => {
    return safeParse<StorePaymentSettings>('nuvvo_store_payment_settings', DEFAULT_STORE_PAYMENT_SETTINGS);
  });

  // Hydrate payment configuration from Supabase app_settings table
  useEffect(() => {
    getAppSettingFromSupabase<Partial<StorePaymentSettings>>('payment_config').then(supabaseConfig => {
      if (supabaseConfig && typeof supabaseConfig === 'object') {
        setStorePaymentSettings(prev => ({
          ...prev,
          ...supabaseConfig
        }));
      }
    }).catch(err => {
      console.warn('[AppSettings] Notice synchronizing initial payment settings:', err?.message);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('nuvvo_store_payment_settings', JSON.stringify(storePaymentSettings));
    } catch (e) {
      console.warn('Failed saving payment settings to localStorage', e);
    }
  }, [storePaymentSettings]);

  const updateStorePaymentSettings = (settings: Partial<StorePaymentSettings>): boolean => {
    const updated: StorePaymentSettings = {
      ...storePaymentSettings,
      ...settings,
      lastUpdated: new Date().toISOString()
    };
    setStorePaymentSettings(updated);
    try {
      localStorage.setItem('nuvvo_store_payment_settings', JSON.stringify(updated));
    } catch {}

    // Persist to Supabase public.app_settings table
    saveAppSettingToSupabase(
      'payment_config',
      updated,
      'Customer payment options, COD & UPI configuration'
    ).catch(err => {
      console.warn('[AppSettings] Error saving payment_config to Supabase:', err);
    });

    // Broadcast realtime update to all customer devices and checkouts
    broadcastPaymentSettingsMutation(updated);
    addAuditLog('Payment Settings Updated', `Admin updated COD: ${updated.enableCod ? 'Enabled' : 'Disabled'}, UPI ID: ${updated.upiId}`);
    return true;
  };

  const resetAllReferralPoints = (): boolean => {
    if (!checkSuperAdminPermission('Reset All Users Referral Points')) {
      return false;
    }
    try {
      if (user?.id) {
        setUserScopedItem(user.id, 'referral_credits', 0);
      }
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('nuvvo_registered_')) {
          const userStr = localStorage.getItem(key);
          if (userStr) {
            try {
              const u = JSON.parse(userStr);
              u.referralCredits = 0;
              localStorage.setItem(key, JSON.stringify(u));
            } catch (e) {}
          }
        }
      }
      setUser(prev => prev ? { ...prev, referralCredits: 0 } : null);
      addAuditLog('Referral Points Reset', 'Super Admin reset all customer referral points to zero.');
      return true;
    } catch (err) {
      console.error('Error resetting referral points:', err);
      return false;
    }
  };

  const resetUserReferralPoints = (userPhone: string): boolean => {
    if (!checkSuperAdminPermission(`Reset Referral Points for User ${userPhone}`)) {
      return false;
    }
    try {
      const stored = localStorage.getItem(`nuvvo_registered_${userPhone}`);
      if (stored) {
        const u = JSON.parse(stored);
        u.referralCredits = 0;
        localStorage.setItem(`nuvvo_registered_${userPhone}`, JSON.stringify(u));
      }
      if (user?.phone === userPhone && user?.id) {
        setUserScopedItem(user.id, 'referral_credits', 0);
        setUser(prev => prev ? { ...prev, referralCredits: 0 } : null);
      }
      addAuditLog('User Referral Points Reset', `Super Admin reset referral credits for user ${userPhone}`);
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const adjustUserReferralPoints = (userPhone: string, newPointsAmount: number): boolean => {
    if (!checkSuperAdminPermission(`Adjust Referral Points for User ${userPhone}`)) {
      return false;
    }
    try {
      const stored = localStorage.getItem(`nuvvo_registered_${userPhone}`);
      if (stored) {
        const u = JSON.parse(stored);
        u.referralCredits = newPointsAmount;
        localStorage.setItem(`nuvvo_registered_${userPhone}`, JSON.stringify(u));
      }
      if (user?.phone === userPhone && user?.id) {
        setUserScopedItem(user.id, 'referral_credits', newPointsAmount);
        setUser(prev => prev ? { ...prev, referralCredits: newPointsAmount } : null);
      }
      addAuditLog('User Referral Points Adjusted', `Super Admin adjusted referral points to ${newPointsAmount} for ${userPhone}`);
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  // Address (strictly scoped per authenticated customer)
  const [currentAddress, setCurrentAddress] = useState<Address | null>(() => {
    return getUserScopedItem<Address | null>(user?.id, 'address', null);
  });

  // Favorites & Bookmarks (strictly scoped per authenticated customer)
  const [favoriteFoods, setFavoriteFoods] = useState<string[]>(() => {
    return getUserScopedItem<string[]>(user?.id, 'fav_foods', []);
  });
  const [favoriteRestaurants, setFavoriteRestaurants] = useState<string[]>(() => {
    return getUserScopedItem<string[]>(user?.id, 'fav_rests', []);
  });
  const [bookmarkedFoods, setBookmarkedFoods] = useState<string[]>(() => {
    return getUserScopedItem<string[]>(user?.id, 'bookmarked_foods', []);
  });

  // Cart (strictly scoped per authenticated customer)
  const [cart, setCart] = useState<CartItem[]>(() => {
    return getUserScopedItem<CartItem[]>(user?.id, 'cart', []);
  });
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(() => {
    return getUserScopedItem<Coupon | null>(user?.id, 'applied_coupon', null);
  });
  const [deliveryPartnerTip, setDeliveryPartnerTip] = useState<number>(0);
  const [orderInstructions, setOrderInstructions] = useState<string>('');

  // Orders (strictly scoped per authenticated customer; never pre-seeded across users)
  const [orders, setOrders] = useState<Order[]>(() => {
    return getUserScopedItem<Order[]>(user?.id, 'orders', []);
  });

  // Nuvvo Points Loyalty Rewards program states (strictly scoped per customer)
  const [nuvvoPoints, setNuvvoPoints] = useState<number>(() => {
    return getUserScopedItem<number>(user?.id, 'points', 0);
  });

  const [pointsToRedeem, setPointsToRedeem] = useState<number>(0);

  const [pointsHistory, setPointsHistory] = useState<PointsTransaction[]>(() => {
    return getUserScopedItem<PointsTransaction[]>(user?.id, 'points_history', []);
  });

  const [restaurantReviews, setRestaurantReviews] = useState<RestaurantReview[]>(() => {
    return safeParse<RestaurantReview[]>('nuvvo_restaurant_reviews', []);
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_restaurant_reviews', JSON.stringify(restaurantReviews));
  }, [restaurantReviews]);

  // Live simulation GPS Tracking parameters
  const [activeTrackingOrder, setActiveTrackingOrder] = useState<Order | null>(null);
  const [deliveryRouteProgress, setDeliveryRouteProgress] = useState<number>(0);
  const activeTrackingOrderRef = useRef<Order | null>(null);
  activeTrackingOrderRef.current = activeTrackingOrder;

  // Helper generators for high-quality Rider Earnings and Payout history
  const generateRiderMockData = (partnerId: string): RiderEarningRecord[] => {
    const records: RiderEarningRecord[] = [];
    const startDay = new Date("2026-05-24T12:00:00Z"); // Approx 30 days ago
    
    const restaurants = ['Sri Sivarama Food Court', 'Perala Spice Bowl', 'Bapatla Biryani Point', 'Coastal Delights', 'Chirala Bakers'];
    const areas = ['Perala Bypass', 'Chirala Beach Road', 'RTC Bus Stand Area', 'ILTD Colony', 'Kothapet'];
    
    for (let i = 0; i < 22; i++) {
      const orderDate = new Date(startDay.getTime() + i * 1.35 * 24 * 3600 * 1000);
      const rIdx = i % restaurants.length;
      const aIdx = i % areas.length;
      
      const deliveryFee = 55 + (i % 3) * 10;
      const peakHour = (i % 3 === 0) ? 15 : 0;
      const festival = (i % 5 === 0) ? 25 : 0;
      const rain = (i % 7 === 0) ? 20 : 0;
      const weekend = (orderDate.getDay() === 0 || orderDate.getDay() === 6) ? 15 : 0;
      const referral = (i === 12) ? 100 : 0; 
      
      const tip = (i % 4 === 0) ? 20 : (i % 4 === 1) ? 10 : (i % 4 === 2) ? 30 : 0;
      const totalEarned = deliveryFee + peakHour + festival + rain + weekend + referral + tip;
      
      records.push({
        id: `earn_${partnerId}_${i}`,
        orderId: `ord_mock_${1010 + i}`,
        restaurantName: restaurants[rIdx],
        customerArea: areas[aIdx],
        deliveryFee,
        bonus: {
          peakHour,
          festival,
          rain,
          weekend,
          referral
        },
        tip,
        totalEarned,
        date: orderDate.toISOString()
      });
    }
    
    // Sort records descending by date so latest is first
    return records.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  const generateRiderMockPayouts = (partnerId: string, riderName: string): RiderPayout[] => {
    return [
      {
        id: `payout_${partnerId}_1`,
        riderId: partnerId,
        riderName,
        amount: 850,
        status: 'Paid',
        requestDate: '2026-06-08T10:00:00Z',
        payoutDate: '2026-06-09T14:30:00Z',
        bankAccount: '918273645012',
        bankIfsc: 'SBIN0001234',
        referenceId: 'REF-TXN-283421'
      },
      {
        id: `payout_${partnerId}_2`,
        riderId: partnerId,
        riderName,
        amount: 1120,
        status: 'Paid',
        requestDate: '2026-06-15T09:15:00Z',
        payoutDate: '2026-06-16T11:00:00Z',
        bankAccount: '918273645012',
        bankIfsc: 'SBIN0001234',
        referenceId: 'REF-TXN-948210'
      },
      {
        id: `payout_${partnerId}_pending`,
        riderId: partnerId,
        riderName,
        amount: 320,
        status: 'Pending',
        requestDate: '2026-06-22T08:00:00Z',
        bankAccount: '918273645012',
        bankIfsc: 'SBIN0001234'
      }
    ];
  };

  // Global Incentive Settings state for Super Admin adjustments
  const [incentiveSettings, setIncentiveSettings] = useState(() => {
    return safeParse('nuvvo_incentives', {
      peakHourBonus: 15,
      festivalBonus: 25,
      rainBonus: 20,
      weekendBonus: 15,
      referralBonus: 100
    });
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_incentives', JSON.stringify(incentiveSettings));
  }, [incentiveSettings]);

  const updateIncentiveSettings = (settings: typeof incentiveSettings) => {
    if (!checkSuperAdminPermission('Configure Payout Incentives')) return;
    setIncentiveSettings(settings);
    addAuditLog('Incentives Configured', `Super Admin updated standard rider bonus rules: Peak: ₹${settings.peakHourBonus}, Rain: ₹${settings.rainBonus}`);
  };

  // Delivery Partner Dashboard states
  const [deliveryPartner, setDeliveryPartner] = useState<DeliveryPartnerProfile | null>(() => {
    const parsed = safeParse<DeliveryPartnerProfile | null>('nuvvo_partner', null);
    if (parsed) {
      if (!parsed.earningRecords) parsed.earningRecords = [];
      if (!parsed.payouts) parsed.payouts = [];
      return parsed;
    }
    return null;
  });

  const [deliveryPartners, setDeliveryPartners] = useState<DeliveryPartnerProfile[]>(() => {
    const stored = safeParse<DeliveryPartnerProfile[]>('nuvvo_delivery_partners', []);
    // Zero default rule: do NOT automatically create fake/default delivery boys.
    // Strip out any legacy mock partner IDs from previous tests.
    const legacyMockIds = ['partner_suresh', 'partner_ramu', 'partner_raju', 'partner_anji'];
    const valid = (stored || []).filter(p => !legacyMockIds.includes(p.id));
    return valid;
  });

  // Hydrate & sync delivery partners with authenticated backend store for Admin/Super Admin
  useEffect(() => {
    if (!(user && isAuthorizedAdminPhone(user.phone) && isAdminRole(user.role))) {
      hasHydratedDeliveryPartnersRef.current = false;
      return;
    }
    const tok =
      (typeof window !== 'undefined' && (window.localStorage.getItem('nuvvo_auth_token') || window.sessionStorage.getItem('nuvvo_auth_token'))) ||
      '';
    if (!tok) return;
    fetch('/api/delivery-partners', { headers: { Authorization: `Bearer ${tok}` }, cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(rows => {
        if (Array.isArray(rows)) {
          setDeliveryPartners(rows);
        }
      })
      .catch(() => {})
      .finally(() => {
        hasHydratedDeliveryPartnersRef.current = true;
      });
  }, [user?.phone, user?.role]);

  useEffect(() => {
    if (!hasHydratedDeliveryPartnersRef.current) return;
    if (!(user && isAuthorizedAdminPhone(user.phone) && isAdminRole(user.role))) return;
    const tok =
      (typeof window !== 'undefined' && (window.localStorage.getItem('nuvvo_auth_token') || window.sessionStorage.getItem('nuvvo_auth_token'))) ||
      '';
    if (!tok) return;
    const timer = setTimeout(() => {
      fetch('/api/admin/delivery-partners/sync', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({ partners: deliveryPartners })
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [deliveryPartners, user?.phone, user?.role]);

  // Franchise states
  const [franchiseApplications, setFranchiseApplications] = useState<FranchiseApplication[]>(() => {
    return safeParse<FranchiseApplication[]>('nuvvo_franchise', []);
  });

  // Sync franchise applications with Supabase app_settings table
  useEffect(() => {
    getAppSettingFromSupabase<FranchiseApplication[]>('franchise_applications').then(data => {
      if (Array.isArray(data) && data.length > 0) {
        setFranchiseApplications(data);
      }
    }).catch(err => {
      console.warn('[Franchise] Initial fetch notice:', err?.message);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('nuvvo_franchise', JSON.stringify(franchiseApplications));
    } catch {}
  }, [franchiseApplications]);

  // Admin and Super Admin
  const [isSuperAdminAuthenticated, setSuperAdminAuthenticated] = useState<boolean>(() => hasActiveAdminJwtSession());
  const [designatedAdmins, setDesignatedAdmins] = useState<DesignatedAdmin[]>(() => {
    return safeParse<DesignatedAdmin[]>('nuvvo_designated_admins', [
      {
        id: 'admin_master',
        name: 'Master Admin',
        phone: '9999900000',
        email: 'admin@nuvvo.cloud',
        role: 'Master Admin / Owner',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        joinedAt: '2026-01-01T00:00:00Z',
        permissions: {
          canDeleteRestaurants: true,
          canProcessRefunds: true,
          canEditFoodItems: true,
          canManageCoupons: true,
          canBroadcastCampaigns: true,
          canApproveFranchise: true,
          canOnboardRiders: true,
        }
      },
      {
        id: 'admin_rajesh',
        name: 'Rajesh Kumar',
        phone: '9848022338',
        email: 'rajesh.support@chirala.in',
        role: 'Support Lead',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        joinedAt: '2026-01-10T08:30:00Z',
        permissions: {
          canDeleteRestaurants: false,
          canProcessRefunds: true,
          canEditFoodItems: true,
          canManageCoupons: false,
          canBroadcastCampaigns: true,
          canApproveFranchise: false,
          canOnboardRiders: false,
        }
      },
      {
        id: 'admin_sita',
        name: 'Sita Mahalakshmi',
        phone: '9440511220',
        email: 'sita.audit@chirala.in',
        role: 'Franchise Auditor',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
        joinedAt: '2026-02-15T09:45:00Z',
        permissions: {
          canDeleteRestaurants: false,
          canProcessRefunds: false,
          canEditFoodItems: false,
          canManageCoupons: true,
          canBroadcastCampaigns: false,
          canApproveFranchise: true,
          canOnboardRiders: false,
        }
      },
      {
        id: 'admin_ravi',
        name: 'Ravi Shankar',
        phone: '8008123456',
        email: 'ravi.logistics@chirala.in',
        role: 'Logistics Manager',
        avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150&auto=format&fit=crop&q=80',
        joinedAt: '2026-03-20T14:20:00Z',
        permissions: {
          canDeleteRestaurants: true,
          canProcessRefunds: true,
          canEditFoodItems: false,
          canManageCoupons: false,
          canBroadcastCampaigns: false,
          canApproveFranchise: false,
          canOnboardRiders: true,
        }
      }
    ]);
  });

  // Strict admin authorization: exclusively granted via active server-signed Admin/Super-Admin JWT
  const isAuthorizedPhone = hasActiveAdminJwtSession();
  const isSuperAdmin = isSuperAdminRole(user?.role) && isAuthorizedPhone;
  const isAdmin = (isAdminRole(user?.role) && isAuthorizedPhone) || isSuperAdmin;

  // Hydrate designated operators from authoritative backend store
  useEffect(() => {
    if (!isSuperAdmin) return;
    const tok = getStoredAuthToken();
    if (!tok || !tok.startsWith('nuvvo_jwt_')) return;
    fetch('/api/admin/operators', {
      headers: { Authorization: `Bearer ${tok}` },
      cache: 'no-store'
    })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data?.success && Array.isArray(data.operators)) {
          setDesignatedAdmins(data.operators);
          try {
            localStorage.setItem('nuvvo_designated_admins', JSON.stringify(data.operators));
          } catch {}
        }
      })
      .catch(() => {});
  }, [isSuperAdmin]);

  // Verify server session role on startup and hydrate Customer session from Supabase Auth
  useEffect(() => {
    const token = getStoredAuthToken();
    if (token && token.startsWith('nuvvo_jwt_')) {
      queryClient.fetchQuery<{ isAuthorizedAdmin?: boolean; role?: string; phone?: string; maskedPhone?: string; revoked?: boolean }>({
        queryKey: ['verify_role', token],
        staleTime: 60_000,
        queryFn: async () => {
          const res = await fetch('/api/auth/verify-role', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ token })
          });
          if (res.status === 401) {
            return { isAuthorizedAdmin: false, role: 'normal_user', revoked: true };
          }
          if (!res.ok) throw new Error('Role verification failed');
          return res.json();
        }
      })
        .then(data => {
          if (data && data.isAuthorizedAdmin) {
            const mappedRole = data.role === 'super_admin' ? 'Super Admin' : 'Admin';
            const maskedPhone = data.maskedPhone || data.phone || 'Protected (Server-Verified)';
            setUser(prev => {
              if (!prev) {
                return {
                  id: 'usr_admin_root',
                  name: mappedRole === 'Super Admin' ? 'Nuvvo Super Admin' : 'Nuvvo Admin',
                  phone: maskedPhone,
                  email: 'admin@nuvvo.delivery',
                  addresses: [],
                  favoriteFoods: [],
                  favoriteRestaurants: [],
                  role: mappedRole,
                  isProfileComplete: true,
                  createdAt: new Date().toISOString()
                };
              }
              return {
                ...prev,
                role: mappedRole,
                phone: maskedPhone
              };
            });
            setSuperAdminAuthenticated(true);
          } else if (data && !data.isAuthorizedAdmin) {
            if (data.revoked) {
              try {
                localStorage.removeItem('nuvvo_auth_token');
                localStorage.removeItem('nuvvo_user');
                window.sessionStorage.removeItem('nuvvo_auth_token');
                window.sessionStorage.removeItem('nuvvo_user');
              } catch {}
              setUser(null);
              setSuperAdminAuthenticated(false);
              setAdminSaveAlert({
                id: `revoked_${Date.now()}`,
                title: 'Access Revoked',
                itemType: 'Security',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                adminName: 'System Security',
                summary: 'Your administrator operator access has been revoked.',
                isError: true
              });
            } else {
              setUser(prev => (prev && isAdminRole(prev.role) ? { ...prev, role: 'Customer' } : prev));
              setSuperAdminAuthenticated(false);
            }
          }
        })
        .catch(err => {
          console.warn('Session verification notice:', err);
        });
    }

    const resetInMemoryCustomerState = () => {
      setOrders([]);
      setCart([]);
      setAppliedCoupon(null);
      setDeliveryPartnerTip(0);
      setOrderInstructions('');
      setActiveTrackingOrder(null);
      setFavoriteFoods([]);
      setFavoriteRestaurants([]);
      setNuvvoPoints(0);
      setPointsToRedeem(0);
      setPointsHistory([]);
      setCurrentAddress(null);
    };

    const persistSessionUserCache = (uObj: User, tokenValue: string) => {
      try {
        const useLocal = uObj.role !== 'Customer' || getAuthPersistencePreference();
        const primary = useLocal ? window.localStorage : window.sessionStorage;
        const secondary = useLocal ? window.sessionStorage : window.localStorage;
        primary.setItem('nuvvo_auth_token', tokenValue);
        primary.setItem('nuvvo_user', JSON.stringify(uObj));
        secondary.removeItem('nuvvo_auth_token');
        secondary.removeItem('nuvvo_user');
      } catch {}
    };

    const applyHydratedCustomer = (u: any, accessToken: string) => {
      try {
        const activeToken =
          window.localStorage.getItem('nuvvo_auth_token') ||
          window.sessionStorage.getItem('nuvvo_auth_token') ||
          '';
        const activeUser =
          safeParse<User | null>('nuvvo_user', null) ||
          (() => {
            try {
              const raw = window.sessionStorage.getItem('nuvvo_user');
              return raw ? (JSON.parse(raw) as User) : null;
            } catch {
              return null;
            }
          })();
        if (activeToken.startsWith('nuvvo_jwt_') && activeUser?.role && activeUser.role !== 'Customer') {
          return;
        }
      } catch {}

      const scopedFavFoods = getUserScopedItem<string[]>(u.id, 'fav_foods', []);
      const scopedFavRests = getUserScopedItem<string[]>(u.id, 'fav_rests', []);
      const mappedCustomer: User = {
        id: u.id,
        name: u.name,
        username: u.username,
        phone: u.phone || '',
        email: u.email,
        location: u.location || '',
        addresses: Array.isArray(u.addresses) ? u.addresses : [],
        avatar: u.avatar,
        preferredLanguage: u.preferredLanguage || 'te',
        role: 'Customer', // Customer auth never grants Admin or Franchise
        isProfileComplete: true,
        isEmailVerified: Boolean(u.isEmailVerified),
        emailVerifiedAt: u.emailVerifiedAt,
        whatsappNumber: u.whatsappNumber,
        whatsappOptIn: Boolean(u.whatsappOptIn),
        whatsappOptInAt: u.whatsappOptInAt,
        whatsappOptInSource: u.whatsappOptInSource,
        favoriteFoods: scopedFavFoods,
        favoriteRestaurants: scopedFavRests,
        createdAt: u.createdAt || new Date().toISOString()
      };

      let switchedCustomer = false;
      setUser(prev => {
        if (prev && prev.role && prev.role !== 'Customer') {
          return prev;
        }
        if (!prev || prev.id !== mappedCustomer.id) {
          switchedCustomer = true;
        }
        return mappedCustomer;
      });

      if (switchedCustomer) {
        // Hydrate strictly from the new customer's scoped storage; never leak prior user's state
        setOrders(getUserScopedItem<Order[]>(mappedCustomer.id, 'orders', []));
        setCart(getUserScopedItem<CartItem[]>(mappedCustomer.id, 'cart', []));
        setAppliedCoupon(getUserScopedItem<Coupon | null>(mappedCustomer.id, 'applied_coupon', null));
        setFavoriteFoods(scopedFavFoods);
        setFavoriteRestaurants(scopedFavRests);
        setNuvvoPoints(getUserScopedItem<number>(mappedCustomer.id, 'points', 0));
        setPointsHistory(getUserScopedItem<PointsTransaction[]>(mappedCustomer.id, 'points_history', []));
        setActiveTrackingOrder(null);
        setDeliveryPartnerTip(0);
        setOrderInstructions('');
        setPointsToRedeem(0);
      }

      persistSessionUserCache(mappedCustomer, accessToken);

      const savedScopedAddr = getUserScopedItem<Address | null>(mappedCustomer.id, 'address', null);
      if (savedScopedAddr) {
        setCurrentAddress(savedScopedAddr);
      } else if (mappedCustomer.addresses.length > 0) {
        const defAddr = mappedCustomer.addresses.find(a => a.isDefault) || mappedCustomer.addresses[0];
        setCurrentAddress(defAddr);
      } else {
        setCurrentAddress(null);
      }
    };

    const hydrateCustomerFromSession = async (accessToken: string) => {
      try {
        const res = await fetch('/api/auth/customer-profile', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data?.user) {
          applyHydratedCustomer(data.user, accessToken);
          return;
        }
        if (res.status === 401) {
          clearAllSupabaseAuthStorage();
          try {
            localStorage.removeItem('nuvvo_user');
            localStorage.removeItem('nuvvo_auth_token');
            window.sessionStorage.removeItem('nuvvo_user');
            window.sessionStorage.removeItem('nuvvo_auth_token');
          } catch {}
          setUser(prev => (prev && prev.role && prev.role !== 'Customer' ? prev : null));
          resetInMemoryCustomerState();
          return;
        }
      } catch (err) {
        console.warn('Customer profile API hydration fallback engaged:', err);
      }

      // Direct Supabase fallback if backend API is temporarily unavailable
      try {
        const { data: userData } = await supabase.auth.getUser(accessToken);
        const authUser = userData?.user;
        if (authUser?.id) {
          const meta = authUser.user_metadata || {};
          applyHydratedCustomer(
            {
              id: authUser.id,
              name: meta.full_name || meta.username || authUser.email?.split('@')[0] || 'Customer',
              username: meta.username || undefined,
              email: authUser.email || '',
              phone: meta.mobile || '',
              location: meta.location || '',
              addresses: Array.isArray(meta.addresses) ? meta.addresses : [],
              preferredLanguage: meta.preferred_language || 'te',
              isEmailVerified: Boolean(authUser.email_confirmed_at),
              emailVerifiedAt: authUser.email_confirmed_at || undefined,
              whatsappNumber: meta.whatsapp_number || undefined,
              whatsappOptIn: Boolean(meta.whatsapp_consent),
              whatsappOptInAt: meta.whatsapp_opt_in_at || undefined,
              whatsappOptInSource: meta.whatsapp_opt_in_source || undefined,
              createdAt: authUser.created_at || new Date().toISOString()
            },
            accessToken
          );
        }
      } catch {}
    };

    const stripAuthQueryAndHash = () => {
      try {
        if (typeof window === 'undefined') return;
        const url = new URL(window.location.href);
        ['type', 'code', 'token_hash', 'error', 'error_code', 'error_description'].forEach(param => {
          url.searchParams.delete(param);
        });
        const cleanSearch = url.searchParams.toString();
        const nextUrl = url.pathname + (cleanSearch ? `?${cleanSearch}` : '');
        window.history.replaceState(null, '', nextUrl);
      } catch {}
    };

    // Hydrate existing Supabase Auth session on page refresh / app restart
    (async () => {
      try {
        const redirectState = getInitialAuthRedirectState();
        if (redirectState.authErrorDescription) {
          setIsPasswordRecoveryMode(false);
          passwordRecoveryRef.current = false;
          setAuthRecoveryError(redirectState.authErrorDescription);
          setCurrentPage('auth');
          stripAuthQueryAndHash();
        }

        let { data: { session } } = await supabase.auth.getSession();

        // Handle PKCE code recovery/confirmation links
        if (!session && typeof window !== 'undefined' && window.location.search.includes('code=')) {
          const { data: exchData, error: exchErr } = await supabase.auth.exchangeCodeForSession(window.location.href);
          if (exchData?.session) {
            session = exchData.session;
          } else if (exchErr && !redirectState.authErrorDescription) {
            const { data: retryData } = await supabase.auth.getSession();
            if (retryData?.session) {
              session = retryData.session;
            } else {
              setIsPasswordRecoveryMode(false);
              passwordRecoveryRef.current = false;
              setAuthRecoveryError(exchErr.message || 'Your verification or password reset link is invalid or has expired.');
              setCurrentPage('auth');
              stripAuthQueryAndHash();
            }
          }
        }

        // Handle token_hash recovery links (e.g. ?token_hash=...&type=recovery)
        if (!session && typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const tokenHash = searchParams.get('token_hash');
          const linkType = searchParams.get('type');
          if (tokenHash && linkType === 'recovery') {
            const { data: otpData, error: otpErr } = await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type: 'recovery'
            });
            if (otpData?.session) {
              session = otpData.session;
              passwordRecoveryRef.current = true;
              setIsPasswordRecoveryMode(true);
            } else if (otpErr && !redirectState.authErrorDescription) {
              setIsPasswordRecoveryMode(false);
              passwordRecoveryRef.current = false;
              setAuthRecoveryError(otpErr.message || 'Your password reset link is invalid or has expired.');
              setCurrentPage('auth');
              stripAuthQueryAndHash();
            }
          }
        }

        const latestRedirectState = getInitialAuthRedirectState();
        if (passwordRecoveryRef.current || latestRedirectState.isRecoveryRedirect) {
          if (session?.access_token) {
            passwordRecoveryRef.current = true;
            setIsPasswordRecoveryMode(true);
            setCurrentPage('auth');
            return;
          }
          // Recovery URL was opened without a valid/unexpired Supabase recovery session
          passwordRecoveryRef.current = false;
          setIsPasswordRecoveryMode(false);
          if (!redirectState.authErrorDescription) {
            setAuthRecoveryError('Your password reset link is invalid or has expired. Please request a new password reset link.');
          }
          setCurrentPage('auth');
          stripAuthQueryAndHash();
          return;
        }

        if (session?.access_token) {
          await hydrateCustomerFromSession(session.access_token);
        } else {
          // If no Supabase Auth session, check signed server JWT (`nuvvo_jwt_*`) before clearing Customer state
          const cached = safeParse<User | null>('nuvvo_user', null) || (() => {
            try {
              const sRaw = window.sessionStorage.getItem('nuvvo_user');
              return sRaw ? (JSON.parse(sRaw) as User) : null;
            } catch {
              return null;
            }
          })();
          const storedTok = getStoredAuthToken();
          if (storedTok.startsWith('nuvvo_jwt_') && (!cached || !cached.role || cached.role === 'Customer')) {
            await hydrateCustomerFromSession(storedTok);
          } else if ((!cached || !cached.role || cached.role === 'Customer') && !storedTok.startsWith('nuvvo_jwt_')) {
            localStorage.removeItem('nuvvo_user');
            localStorage.removeItem('nuvvo_auth_token');
            try {
              window.sessionStorage.removeItem('nuvvo_user');
              window.sessionStorage.removeItem('nuvvo_auth_token');
            } catch {}
            setUser(null);
            resetInMemoryCustomerState();
          }
        }
      } catch {}
    })();

    const { data: authSubscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        passwordRecoveryRef.current = true;
        setIsPasswordRecoveryMode(true);
        setAuthRecoveryError(null);
        setCurrentPage('auth');
        return;
      }

      if (event === 'SIGNED_OUT') {
        try {
          const activeToken =
            window.localStorage.getItem('nuvvo_auth_token') ||
            window.sessionStorage.getItem('nuvvo_auth_token') ||
            '';
          if (activeToken.startsWith('nuvvo_jwt_')) {
            return;
          }
        } catch {}
        setUser(prev => {
          if (prev && prev.role && prev.role !== 'Customer') return prev;
          try {
            localStorage.removeItem('nuvvo_user');
            localStorage.removeItem('nuvvo_auth_token');
            window.sessionStorage.removeItem('nuvvo_user');
            window.sessionStorage.removeItem('nuvvo_auth_token');
          } catch {}
          resetInMemoryCustomerState();
          return null;
        });
        return;
      }

      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && session?.access_token) {
        if (!passwordRecoveryRef.current) {
          hydrateCustomerFromSession(session.access_token);
        }
      }
    });

    return () => {
      authSubscription?.subscription?.unsubscribe();
    };
  }, []);

  // Security Route Guard: Direct URL or state navigation to admin/super-admin
  // by unauthorized users must be immediately bounced to the Settings ('account') page
  useEffect(() => {
    if (currentPage === 'admin' || currentPage === 'super-admin') {
      let storedPhone = '';
      let storedRole = '';
      try {
        const storedUser = localStorage.getItem('nuvvo_user');
        if (storedUser) {
          const parsed = JSON.parse(storedUser);
          storedPhone = parsed.phone || '';
          storedRole = parsed.role || '';
        }
      } catch {}

      const effectivePhone = user?.phone || storedPhone;
      const effectiveRole = user?.role || storedRole;

      if (!isAdminRole(effectiveRole) || !isAuthorizedAdminPhone(effectivePhone)) {
        setCurrentPage('account');
      }
    }
  }, [currentPage, user?.role, user?.phone]);
  const [couponsList, setCouponsList] = useState<Coupon[]>(() => {
    return safeParse<Coupon[]>('nuvvo_coupons', []);
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_coupons', JSON.stringify(couponsList));
  }, [couponsList]);

  useEffect(() => {
    let active = true;
    fetch('/api/coupons', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (active && data?.success && Array.isArray(data.coupons)) {
          setCouponsList(data.coupons);
          try {
            localStorage.setItem('nuvvo_coupons', JSON.stringify(data.coupons));
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [logs, setLogs] = useState<AuditLog[]>(() => {
    return safeParse<AuditLog[]>('nuvvo_audit_logs', []);
  });

  // Automated notification summary email logs
  const [payoutEmails, setPayoutEmails] = useState<SimulatedEmail[]>(() => {
    return safeParse<SimulatedEmail[]>('nuvvo_payout_emails', []);
  });

  const [merchantPayouts, setMerchantPayouts] = useState<MerchantPayout[]>(() => {
    return safeParse<MerchantPayout[]>('nuvvo_merchant_payouts', []);
  });

  // Dynamic Banner Management & Click Action System
  const INITIAL_BANNERS: Banner[] = [
    {
      id: 'b_biryani',
      title: '🔥 Biryani Festival',
      description: 'Sizzling aromatic claypot dum biryanis at 50% discount flat.',
      image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-orange-600 to-red-650',
      actionType: 'category',
      actionValue: 'Biryani',
      enabled: true,
      order: 1,
      startDate: '2026-06-20',
      endDate: '2026-07-20'
    },
    {
      id: 'b_pizza',
      title: '🍕 Pizza Mania',
      description: 'Double cheesy slice loaded with woodfired toppings starting from ₹149.',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-yellow-500 to-amber-600',
      actionType: 'category',
      actionValue: 'Pizza',
      enabled: true,
      order: 2
    },
    {
      id: 'b_burger',
      title: '🍔 Burger Combo Offers',
      description: 'Custom patty burgers with loaded peri-peri fries & premium milkshakes.',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-red-500 to-orange-500',
      actionType: 'category',
      actionValue: 'Burgers',
      enabled: true,
      order: 3
    },
    {
      id: 'b_icecream',
      title: '🍨 Ice Cream Specials',
      description: 'Brainfreeze fruit sundaes, waffle cones & decadent rich scoops.',
      image: 'https://images.unsplash.com/photo-1576107232684-1279f390859f?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-pink-500 to-purple-500',
      actionType: 'category',
      actionValue: 'Ice Cream',
      enabled: true,
      order: 4
    },
    {
      id: 'b_meals',
      title: '🥘 Andhra Meals Festival',
      description: 'Royal unlimited thalis with organic spice podi & pure ghee.',
      image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-emerald-600 to-teal-600',
      actionType: 'category',
      actionValue: 'South Indian',
      enabled: true,
      order: 5
    },
    {
      id: 'b_seafood',
      title: '🐟 Seafood Specials',
      description: 'Tangy Pulasa fish curries & golden crisp prawns caught fresh!',
      image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-blue-500 to-cyan-500',
      actionType: 'category',
      actionValue: 'Seafood',
      enabled: true,
      order: 6
    },
    {
      id: 'b_freedel',
      title: '🚚 Free Delivery Offer',
      description: 'Savour hot meals delivered absolutely free over ₹199!',
      image: '',
      color: 'bg-gradient-to-r from-teal-500 to-emerald-500',
      actionType: 'custom',
      actionValue: 'free_delivery',
      enabled: true,
      order: 7
    },
    {
      id: 'b_first_order',
      title: '🎉 First Order Discount',
      description: 'Enjoy Flat 50% OFF on your very first order! Code: NUVVO50',
      image: '',
      color: 'bg-gradient-to-r from-amber-500 to-orange-600',
      actionType: 'coupon',
      actionValue: 'NUVVO50',
      enabled: true,
      order: 8,
      couponCode: 'NUVVO50',
      discount: '50% OFF',
      expiryDate: 'Valid for new purchase'
    },
    {
      id: 'b_cashback',
      title: '💰 Cashback Offers',
      description: 'Spend securely via PhonePe for flat ₹55 cashback into wallet.',
      image: '',
      color: 'bg-gradient-to-r from-violet-600 to-indigo-600',
      actionType: 'coupon',
      actionValue: 'PHONEPE55',
      enabled: true,
      order: 9,
      couponCode: 'PHONEPE55',
      discount: '₹55 Cashback',
      expiryDate: 'Limited Period Only'
    },
    {
      id: 'b_toprated',
      title: '🏆 Top Rated Restaurants',
      description: 'Authentic five-star delicacies with flawless delivery speed records.',
      image: '',
      color: 'bg-gradient-to-r from-amber-600 to-yellow-500',
      actionType: 'custom',
      actionValue: 'top_rated',
      enabled: true,
      order: 10
    },
    // Restaurant Specific Banners
    {
      id: 'b_rest_aromas',
      title: 'CHIRALA AROMAS',
      description: 'Indulge in our exquisite gourmet Continental, BBQ star platters, and luxury treats.',
      image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-rose-500 to-red-500',
      actionType: 'restaurant',
      actionValue: 'CHIRALA AROMAS RESTAURANT',
      enabled: true,
      order: 11
    },
    {
      id: 'b_rest_missamma',
      title: 'Missamma Family Restaurant',
      description: 'Authentic local dining, traditional Andhra meals, and premium high-quality tiffins.',
      image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-green-600 to-teal-600',
      actionType: 'restaurant',
      actionValue: 'Missamma Family Restaurant',
      enabled: true,
      order: 12
    },
    {
      id: 'b_rest_rao',
      title: 'Rao Gari Biryani House',
      description: 'Royal Dum Biryanis, hot spicy pulovs, and customized family portions.',
      image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-red-650 to-amber-600',
      actionType: 'restaurant',
      actionValue: 'Raos Biryani House',
      enabled: true,
      order: 13
    },
    {
      id: 'b_rest_dineplay',
      title: 'Dine N Play',
      description: 'Sizzling burgers, crisp garlic sliders, shakes, and gaming boards.',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-blue-600 to-cyan-600',
      actionType: 'restaurant',
      actionValue: 'Dine N Play',
      enabled: true,
      order: 14
    },
    {
      id: 'b_rest_tempt',
      title: 'Temptations',
      description: 'Iceberg chocolate cakes, brownies, thick fruit shakes, & baked goods.',
      image: 'https://images.unsplash.com/photo-1576107232684-1279f390859f?auto=format&fit=crop&q=80&w=400',
      color: 'bg-gradient-to-r from-fuchsia-600 to-pink-500',
      actionType: 'restaurant',
      actionValue: 'Temptations',
      enabled: true,
      order: 15
    }
  ];

  const [banners, setBanners] = useState<Banner[]>(() => {
    return safeParse<Banner[]>('nuvvo_banners', []);
  });

  // Sync banners with authoritative backend endpoint & Supabase app_settings
  useEffect(() => {
    let active = true;
    fetch('/api/banners', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (active && data?.success && Array.isArray(data.banners)) {
          setBanners(data.banners);
          try {
            localStorage.setItem('nuvvo_banners', JSON.stringify(data.banners));
          } catch {}
          return;
        }
        return getAppSettingFromSupabase<Banner[]>('banners').then(sbData => {
          if (active && Array.isArray(sbData)) {
            setBanners(sbData);
          }
        });
      })
      .catch(err => {
        console.warn('[Banners] Initial fetch notice:', err?.message);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('nuvvo_banners', JSON.stringify(banners));
  }, [banners]);

  const syncBannersToServer = async (nextBanners: Banner[]): Promise<{ success: boolean; banners?: Banner[]; error?: string }> => {
    const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
    if (!token) {
      return { success: false, error: 'Missing active Admin session token.' };
    }
    try {
      const resp = await fetch('/api/admin/banners', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ banners: nextBanners })
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to persist banners (HTTP ${resp.status}).` };
      }
      saveAppSettingToSupabase('banners', nextBanners, 'Promotional carousel banners').catch(() => {});
      return { success: true, banners: Array.isArray(json?.banners) ? json.banners : nextBanners };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while saving banners.' };
    }
  };

  const addBanner = (newB: Omit<Banner, 'id'>) => {
    const bannerWithId: Banner = {
      ...newB,
      id: `banner_${Date.now()}`
    };
    const nextSorted = [...banners, bannerWithId].sort((a, b) => a.order - b.order);
    setBanners(nextSorted);
    try { localStorage.setItem('nuvvo_banners', JSON.stringify(nextSorted)); } catch {}
    syncBannersToServer(nextSorted).catch(() => {});
    addAuditLog('Banner Operation', `Added banner: "${newB.title}" with action: ${newB.actionType}`);
  };

  const updateBanner = (id: string, updatedFields: Partial<Banner>) => {
    const nextSorted = banners
      .map(b => (b.id === id ? { ...b, ...updatedFields } : b))
      .sort((a, b) => a.order - b.order);
    setBanners(nextSorted);
    try { localStorage.setItem('nuvvo_banners', JSON.stringify(nextSorted)); } catch {}
    syncBannersToServer(nextSorted).catch(() => {});
    addAuditLog('Banner Operation', `Updated banner ID: ${id}`);
  };

  const isStrictAdminSession = (): boolean => {
    return (isAdmin && isAdminRole(user?.role)) || (isSuperAdmin && isSuperAdminRole(user?.role)) || hasActiveAdminJwtSession();
  };

  const deleteBanner = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      const err = 'Access Denied: Only authorized Admin can delete banners.';
      console.warn(err);
      return { success: false, error: err };
    }
    const opKey = `banner:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Deletion already in progress for this banner.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/banners/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to delete banner (HTTP ${resp.status}).` };
      }
      const nextList: Banner[] = Array.isArray(json?.banners)
        ? json.banners
        : banners.filter(b => b.id !== id);
      setBanners(nextList);
      try { localStorage.setItem('nuvvo_banners', JSON.stringify(nextList)); } catch {}
      saveAppSettingToSupabase('banners', nextList, 'Promotional carousel banners').catch(() => {});
      addAuditLog('Banner Operation', `Deleted banner ID: ${id}`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while deleting banner.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const clearAllBanners = async (): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      const err = 'Access Denied: Only authorized Admin can clear all banners.';
      console.warn(err);
      return { success: false, error: err };
    }
    const opKey = 'banners:clear_all';
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Banner clear operation is already in progress.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch('/api/admin/banners', {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to clear all banners (HTTP ${resp.status}).` };
      }
      setBanners([]);
      try { localStorage.setItem('nuvvo_banners', JSON.stringify([])); } catch {}
      saveAppSettingToSupabase('banners', [], 'Promotional carousel banners').catch(() => {});
      addAuditLog('Banner Operation', 'Admin cleared all promotional banners');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while clearing banners.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const resetDefaultBanners = () => {
    if (!isStrictAdminSession()) {
      console.warn('Access Denied: Only authorized Admin can reset default banners.');
      return;
    }
    setBanners(INITIAL_BANNERS);
    try { localStorage.setItem('nuvvo_banners', JSON.stringify(INITIAL_BANNERS)); } catch {}
    syncBannersToServer(INITIAL_BANNERS).catch(() => {});
    addAuditLog('Banner Operation', 'Admin restored default promotional banners');
  };

  const enableBanner = (id: string, enabled: boolean) => {
    const nextList = banners.map(b => (b.id === id ? { ...b, enabled } : b));
    setBanners(nextList);
    try { localStorage.setItem('nuvvo_banners', JSON.stringify(nextList)); } catch {}
    syncBannersToServer(nextList).catch(() => {});
    addAuditLog('Banner Operation', `${enabled ? 'Enabled' : 'Disabled'} banner ID: ${id}`);
  };

  const reorderBanners = (reordered: Banner[]) => {
    const sequentiallyOrdered = reordered.map((b, idx) => ({
      ...b,
      order: idx + 1
    }));
    setBanners(sequentiallyOrdered);
    try { localStorage.setItem('nuvvo_banners', JSON.stringify(sequentiallyOrdered)); } catch {}
    syncBannersToServer(sequentiallyOrdered).catch(() => {});
    addAuditLog('Banner Operation', `Reordered banners sequence`);
  };

  // Real-time Push Notifications State
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    return safeParse<AppNotification[]>('nuvvo_notifications', []);
  });

  const [orderUpdatesEnabled, setOrderUpdatesEnabledState] = useState<boolean>(() => {
    return safeParse<boolean>('nuvvo_order_updates_enabled', true);
  });

  const [promotionalAlertsEnabled, setPromotionalAlertsEnabledState] = useState<boolean>(() => {
    return safeParse<boolean>('nuvvo_promotional_alerts_enabled', true);
  });

  const [deliveryUpdatesEnabled, setDeliveryUpdatesEnabledState] = useState<boolean>(() => {
    return safeParse<boolean>('nuvvo_delivery_updates_enabled', true);
  });

  const setOrderUpdatesEnabled = (enabled: boolean) => {
    setOrderUpdatesEnabledState(enabled);
    localStorage.setItem('nuvvo_order_updates_enabled', JSON.stringify(enabled));
    addAuditLog('Settings Toggle', `Push notifications for Order Updates: ${enabled ? 'ENABLED' : 'DISABLED'}`);
  };

  const setPromotionalAlertsEnabled = (enabled: boolean) => {
    setPromotionalAlertsEnabledState(enabled);
    localStorage.setItem('nuvvo_promotional_alerts_enabled', JSON.stringify(enabled));
    addAuditLog('Settings Toggle', `Push notifications for Promotional Alerts: ${enabled ? 'ENABLED' : 'DISABLED'}`);
  };

  const setDeliveryUpdatesEnabled = (enabled: boolean) => {
    setDeliveryUpdatesEnabledState(enabled);
    localStorage.setItem('nuvvo_delivery_updates_enabled', JSON.stringify(enabled));
    addAuditLog('Settings Toggle', `Push notifications for Delivery Updates: ${enabled ? 'ENABLED' : 'DISABLED'}`);
  };

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_notifications', JSON.stringify(notifications));
  }, [notifications]);

  const playPushChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.15);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
      gain2.gain.setValueAtTime(0.12, ctx.currentTime + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc2.start(ctx.currentTime + 0.1);
      osc2.stop(ctx.currentTime + 0.25);
    } catch (e) {
      console.warn('Audio chime failed to play:', e);
    }
  };

  const triggerNativeBrowserNotification = (title: string, body: string, status: OrderStatus | string) => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          const iconUrl = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=128&q=80';
          const nativeNotif = new Notification(title, {
            body: body,
            icon: iconUrl,
            tag: `${status}-${Date.now()}`,
            requireInteraction: false
          });
          
          nativeNotif.onclick = () => {
            window.focus();
            setCurrentPage('orders');
          };
        } catch (err) {
          console.error('Failed to trigger native notification:', err);
        }
      }
    }
  };

  const [scheduledNotifications, setScheduledNotifications] = useState<ScheduledNotification[]>(() => {
    return safeParse<ScheduledNotification[]>('nuvvo_scheduled_notifications', []);
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_scheduled_notifications', JSON.stringify(scheduledNotifications));
  }, [scheduledNotifications]);

  // Periodic FCM scheduler loop looking for pending scheduled pushes
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      setScheduledNotifications(prev => {
        if (!prev || prev.length === 0 || !prev.some(item => item.status === 'pending')) {
          return prev;
        }
        const now = new Date();
        let changed = false;
        const mapped = prev.map(item => {
          if (item.status === 'pending') {
            const schedDate = new Date(item.scheduledAt);
            if (schedDate <= now) {
              changed = true;
              // Dispatch actual push
              triggerPushNotification(
                'scheduled_' + Date.now(),
                'accepted',
                item.title,
                item.body,
                true, // isPromo
                item.targetAudience,
                item.imageUrl
              );
              addAuditLog('FCM Scheduled Dispatch', `Auto-broadcasted scheduled alert "${item.title}" to target "${item.targetAudience}"`);
              return { ...item, status: 'sent' as const };
            }
          }
          return item;
        });
        return changed ? mapped : prev;
      });
    }, 4000); // Check every 4 seconds dynamically
    return () => clearInterval(interval);
  }, []);

  const addScheduledNotification = (sched: Omit<ScheduledNotification, 'id' | 'status'>) => {
    if (!checkSuperAdminPermission('Add Scheduled Notification')) return;
    const newSched: ScheduledNotification = {
      ...sched,
      id: `scheduled_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      status: 'pending'
    };
    setScheduledNotifications(prev => [...prev, newSched]);
    addAuditLog('FCM Scheduled Created', `Approved queue for dynamic push "${newSched.title}" for audience "${newSched.targetAudience}"`);
  };

  const deleteScheduledNotification = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!checkSuperAdminPermission('Delete Scheduled Notification')) {
      return { success: false, error: 'Access Denied: Only Super Admin can cancel scheduled notifications.' };
    }
    const opKey = `sched_notif:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Cancellation already in progress for this campaign.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/scheduled-notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to cancel scheduled notification (HTTP ${resp.status}).` };
      }
      setScheduledNotifications(prev => prev.filter(item => item.id !== id));
      addAuditLog('FCM Schedule Purged', `Deleted scheduled notification reference: "${id}"`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while cancelling scheduled notification.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const deleteNotification = (id: string) => {
    if (!checkSuperAdminPermission('Delete Notification')) return;
    setNotifications(prev => prev.filter(item => item.id !== id));
    addAuditLog('Notification Cleared', `Deleted live alert reference: "${id}"`);
  };

  const broadcastNotification = (
    target: 'all' | 'customers' | 'riders' | 'restaurants' | 'admin', 
    title: string, 
    body: string, 
    imageUrl?: string, 
    isPromo: boolean = false
  ) => {
    if (!checkSuperAdminPermission('Broadcast Notification')) return;
    triggerPushNotification(
      'broadcast_' + Date.now(),
      'accepted',
      title,
      body,
      isPromo,
      target,
      imageUrl
    );
    addAuditLog('FCM Broadcast Transmitted', `Admin manually transmitted push alert: "${title}" targeting audience: "${target}"`);
  };

  const triggerPushNotification = (
    orderId: string, 
    status: OrderStatus | string, 
    title: string, 
    body: string, 
    isPromo: boolean = false,
    targetAudience: 'all' | 'customers' | 'riders' | 'restaurants' | 'admin' = 'customers',
    imageUrl?: string
  ) => {
    const isDelivery = status === 'picked' || status === 'on_the_way' || status === 'delivered';
    
    if (isPromo && !promotionalAlertsEnabled) {
      addAuditLog('Notification Suppressed', `Promotional Alert ("${title}") blocked because promotional alerts setting is disabled.`);
      return;
    }
    if (isDelivery && !deliveryUpdatesEnabled) {
      addAuditLog('Notification Suppressed', `Delivery Update Alert ("${title}") blocked because delivery updates are disabled.`);
      return;
    }
    if (!isPromo && !isDelivery && !orderUpdatesEnabled) {
      addAuditLog('Notification Suppressed', `Order State Alert ("${title}") blocked because purchase state updates are disabled.`);
      return;
    }

    setNotifications(prev => {
      // Avoid duplicate live status updates for the exact same order & state transition
      const isOrderAlert = orderId && !orderId.includes('promo') && !orderId.includes('broadcast') && !orderId.includes('scheduled') && !orderId.includes('permission');
      if (isOrderAlert) {
        const isDuplicate = prev.some(n => n.orderId === orderId && n.status === status);
        if (isDuplicate) return prev;
      }

      playPushChime();
      triggerNativeBrowserNotification(title, body, status);

      const newNotif: AppNotification = {
        id: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        title,
        body,
        read: false,
        timestamp: new Date().toISOString(),
        orderId,
        status,
        isPromo,
        targetAudience,
        imageUrl
      };
      
      return [newNotif, ...prev].slice(0, 50); // Increased maximum history limit to 50 for robust debugging
    });

    addAuditLog('Push Notification Dispatch', `FCM successfully synchronized notification "${title}" (target: "${targetAudience}")`);
  };

  const triggerPromoAlert = (title: string, body: string) => {
    triggerPushNotification('promo_broadcast', 'accepted', title, body, true, 'all');
  };

  const triggerOrderUpdateAlert = (title: string, body: string) => {
    triggerPushNotification('order_update_test', 'preparing', title, body, false, 'customers');
  };

  const triggerDeliveryUpdateAlert = (title: string, body: string) => {
    triggerPushNotification('delivery_update_test', 'on_the_way', title, body, false, 'customers');
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const requestNotificationPermission = async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return false;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    if (permission === 'granted') {
      playPushChime();
      triggerPushNotification(
        'permission_check',
        'accepted',
        '🔔 Notifications Enabled!',
        'Real-time culinary updates are now successfully live on this browser device.'
      );
      return true;
    }
    return false;
  };

  // Automatic Save & Sync Status Indicator State
  const [catalogSyncStatus, setCatalogSyncStatus] = useState<CatalogSyncStatus>(() => ({
    state: 'idle',
    lastSavedAt: typeof window !== 'undefined' ? localStorage.getItem('nuvvo_last_sync_at') : null
  }));

  // Food Categories Configuration State (persisted on server/Supabase; never deletes dishes)
  const DEFAULT_APP_CATEGORIES: FoodCategoryConfig[] = [
    { id: 'cat_all', name: 'All', image: '', displayOrder: 0, isVisible: true },
    { id: 'cat_biryani', name: 'Biryani', image: '', displayOrder: 1, isVisible: true },
    { id: 'cat_starters', name: 'Starters', image: '', displayOrder: 2, isVisible: true },
    { id: 'cat_fastfood', name: 'Fast Food', image: '', displayOrder: 3, isVisible: true },
    { id: 'cat_thali', name: 'Thali', image: '', displayOrder: 4, isVisible: true },
    { id: 'cat_desserts', name: 'Desserts', image: '', displayOrder: 5, isVisible: true },
    { id: 'cat_beverages', name: 'Beverages', image: '', displayOrder: 6, isVisible: true }
  ];

  const [categoriesList, setCategoriesList] = useState<FoodCategoryConfig[]>(() => {
    const cached = safeParse<FoodCategoryConfig[]>('nuvvo_cached_categories', []);
    return cached.length > 0
      ? [...cached].sort((a, b) => Number(a.displayOrder ?? 99) - Number(b.displayOrder ?? 99))
      : DEFAULT_APP_CATEGORIES;
  });

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.categories) && json.categories.length > 0) {
          const sorted = [...json.categories].sort(
            (a: FoodCategoryConfig, b: FoodCategoryConfig) => Number(a.displayOrder ?? 99) - Number(b.displayOrder ?? 99)
          );
          setCategoriesList(sorted);
          try {
            localStorage.setItem('nuvvo_cached_categories', JSON.stringify(sorted));
          } catch {}
        }
      }
    } catch {}
  };

  // Food Catalog State - Permanently persisted in Supabase & server store (NEVER restores sample baseline menus)
  const [foodCatalogList, setFoodCatalogList] = useState<FoodItem[]>(() => {
    const storedDeleted = new Set<string>(safeParse<string[]>('nuvvo_deleted_dish_ids', []));
    const cached = safeParse<FoodItem[]>('nuvvo_cached_food_catalog', []);
    return cached.filter(d => d && d.id && !storedDeleted.has(String(d.id)));
  });
  const [foodLoading, setFoodLoading] = useState<boolean>(true);
  const [foodError, setFoodError] = useState<string | null>(null);
  const [supabaseConnected, setSupabaseConnected] = useState<boolean>(false);
  const hasFetchedCatalogRef = useRef<boolean>(false);

  // Sync catalog updates to local cache cleanly after authoritative fetch/edit
  useEffect(() => {
    if (hasFetchedCatalogRef.current || foodCatalogList.length > 0) {
      try {
        localStorage.setItem('nuvvo_cached_food_catalog', JSON.stringify(foodCatalogList));
      } catch {}
    }
  }, [foodCatalogList]);

  const catalogFetchInFlightRef = useRef<Promise<void> | null>(null);
  const lastCatalogFetchAtRef = useRef<number>(0);

  // Fetch food items from Supabase / authoritative backend with connection warning on failure (never injects sample menus)
  const fetchSupabaseCatalog = async (silent: boolean = false) => {
    if (catalogFetchInFlightRef.current) {
      return catalogFetchInFlightRef.current;
    }

    const now = Date.now();
    if (silent && now - lastCatalogFetchAtRef.current < 60_000) {
      return;
    }

    if (!silent) setFoodLoading(true);

    const task = (async () => {
      try {
        let fetchedItems: FoodItem[] | null = null;
        let fetchSucceeded = false;
        let lastErrMessage: string | null = null;

        // Run authoritative catalog, restaurants, categories, and layout requests concurrently (eliminates 3-step waterfall)
        const fetchDishesTask = async () => {
          try {
            const { data, error } = await getFoodItemsFromSupabase(false);
            if (!error && Array.isArray(data)) {
              fetchedItems = data;
              fetchSucceeded = true;
            } else if (error) {
              lastErrMessage = typeof error === 'string' ? error : error?.message || 'Supabase query failed';
            }
          } catch (err: any) {
            lastErrMessage = err?.message || 'Supabase fetch error';
          }

          if (!fetchSucceeded || (fetchedItems && fetchedItems.length === 0)) {
            try {
              const resp = await fetch('/api/dishes', { cache: 'no-store' });
              if (resp.ok) {
                const serverData = await resp.json();
                if (Array.isArray(serverData)) {
                  fetchedItems = serverData.map(mapSupabaseRowToFoodItem);
                  fetchSucceeded = true;
                }
              } else {
                const errJson = await resp.json().catch(() => null);
                lastErrMessage = errJson?.error || lastErrMessage || `Server returned ${resp.status}`;
              }
            } catch (err: any) {
              lastErrMessage = lastErrMessage || err?.message || 'Could not reach server menu API';
            }
          }
        };

        const fetchRestaurantsTask = async () => {
          try {
            const restResp = await fetch('/api/restaurants', { cache: 'no-store' });
            if (restResp.ok) {
              const serverRestaurants = await restResp.json();
              if (Array.isArray(serverRestaurants)) {
                const deletedRestIds = new Set<string>(safeParse<string[]>('nuvvo_deleted_restaurant_ids', []));
                const cleaned = serverRestaurants.filter(
                  (r: Restaurant) => r && r.id && !deletedRestIds.has(String(r.id))
                );
                setRestaurantsList(cleaned);
                try {
                  localStorage.setItem('nuvvo_restaurants', JSON.stringify(cleaned));
                } catch {}
              }
            }
          } catch (restErr) {
            console.warn('Could not sync /api/restaurants:', restErr);
          }
        };

        await Promise.allSettled([
          fetchDishesTask(),
          fetchRestaurantsTask(),
          fetchCategories(),
          refreshPublishedAppLayout()
        ]);

        lastCatalogFetchAtRef.current = Date.now();

        if (fetchSucceeded && fetchedItems !== null) {
          const storedDeleted = new Set<string>(safeParse<string[]>('nuvvo_deleted_dish_ids', []));
          const filtered = fetchedItems.filter(d => d && d.id && !storedDeleted.has(String(d.id)));
          hasFetchedCatalogRef.current = true;
          setFoodCatalogList(filtered);
          setSupabaseConnected(true);
          setFoodError(null);
        } else {
          // Connection warning ONLY: keep last saved local data intact and never restore sample menus
          setSupabaseConnected(false);
          setFoodError(
            lastErrMessage
              ? `Connection warning: ${lastErrMessage}. Showing last saved data.`
              : 'Connection warning: Unable to reach Supabase. Showing last saved menu.'
          );
        }
      } catch (err: any) {
        console.warn('Supabase catalog fetch exception:', err);
        setSupabaseConnected(false);
        setFoodError('Connection warning: Live catalog sync failed. Last saved items preserved.');
      } finally {
        catalogFetchInFlightRef.current = null;
        if (!silent) setFoodLoading(false);
      }
    })();

    catalogFetchInFlightRef.current = task;
    return task;
  };

  // APK & Web Update Cache Migration (version 1.1.0): bust stale menu/API caches while preserving accounts, sessions, cart, addresses & preferences
  useEffect(() => {
    const CURRENT_APP_BUILD_VERSION = '1.1.0';
    try {
      const prevVersion = localStorage.getItem('nuvvo_app_build_version');
      if (prevVersion !== CURRENT_APP_BUILD_VERSION) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('nuvvo_api_cache_')) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
        localStorage.removeItem('nuvo_cached_food_catalog');
        localStorage.setItem('nuvvo_app_build_version', CURRENT_APP_BUILD_VERSION);
      }
    } catch {}
  }, []);

  // Initial load, Realtime Postgres Changes & Broadcast Fallback listener
  useEffect(() => {
    fetchSupabaseCatalog(false);

    // Channel for both Postgres CDC changes AND instant Broadcast fallback across all mobile customer devices
    const channel = supabase
      .channel(LIVE_FOOD_SYNC_CHANNEL, {
        config: {
          broadcast: { self: false }
        }
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'food_items' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const newItem = mapSupabaseRowToFoodItem(payload.new as any);
            setFoodCatalogList(prev => {
              if (prev.some(d => String(d.id) === String(newItem.id))) {
                return prev.map(d => String(d.id) === String(newItem.id) ? newItem : d);
              }
              return [newItem, ...prev];
            });

            // Trigger silent catalog refresh with a notification toast for customers
            triggerPushNotification(
              `menu_new_${newItem.id}_${Date.now()}`,
              'menu_update',
              '🍽️ Fresh Dish Added!',
              `"${newItem.name}" (₹${newItem.price}) is now available on Nuvo Menu!`,
              false,
              'customers',
              newItem.image || newItem.image_url
            );
            playPushChime();
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = mapSupabaseRowToFoodItem(payload.new as any);
            setFoodCatalogList(prev => prev.map(d => String(d.id) === String(updated.id) ? updated : d));
          } else if (payload.eventType === 'DELETE' && payload.old) {
            const delId = String((payload.old as any).id);
            setFoodCatalogList(prev => prev.filter(d => String(d.id) !== delId));
          }
        }
      )
      .on(
        'broadcast',
        { event: 'food_item_mutation' },
        ({ payload }) => {
          if (!payload) return;
          const { eventType, item, id, updatedFields, senderSessionId } = payload;
          // Skip if from this exact device session to avoid duplicate echo
          if (senderSessionId === CLIENT_SESSION_ID) return;

          if (eventType === 'INSERT' && item) {
            const newItem = item as FoodItem;
            setFoodCatalogList(prev => {
              if (prev.some(d => String(d.id) === String(newItem.id))) {
                return prev.map(d => String(d.id) === String(newItem.id) ? newItem : d);
              }
              return [newItem, ...prev];
            });

            // Silent catalog refresh with a notification toast
            triggerPushNotification(
              `menu_broadcast_${newItem.id}_${Date.now()}`,
              'menu_update',
              '🍽️ Fresh Dish Added!',
              `"${newItem.name}" (₹${newItem.price}) was just added to the menu!`,
              false,
              'customers',
              newItem.image || newItem.image_url
            );
            playPushChime();
          } else if (eventType === 'UPDATE') {
            const targetId = id || item?.id;
            if (targetId) {
              setFoodCatalogList(prev => prev.map(d => {
                if (String(d.id) === String(targetId)) {
                  return { ...d, ...(updatedFields || item) };
                }
                return d;
              }));
            }
          } else if (eventType === 'DELETE') {
            const delId = id || item?.id;
            if (delId) {
              setFoodCatalogList(prev => prev.filter(d => String(d.id) !== String(delId)));
            }
          }
        }
      )
      .on(
        'broadcast',
        { event: 'payment_settings_mutation' },
        ({ payload }) => {
          if (!payload) return;
          const { settings, senderSessionId } = payload;
          if (senderSessionId === CLIENT_SESSION_ID) return;
          if (settings && typeof settings === 'object') {
            setStorePaymentSettings(prev => ({ ...prev, ...settings }));
            try {
              localStorage.setItem('nuvvo_store_payment_settings', JSON.stringify(settings));
            } catch {}
          }
        }
      )
      .on(
        'broadcast',
        { event: 'restaurant_mutation' },
        ({ payload }) => {
          if (!payload) return;
          const { eventType, item, id, updatedFields, senderSessionId } = payload;
          if (senderSessionId === CLIENT_SESSION_ID) return;

          if (eventType === 'INSERT' && item) {
            setRestaurantsList(prev => {
              if (prev.some(r => String(r.id) === String(item.id))) {
                return prev.map(r => String(r.id) === String(item.id) ? { ...r, ...item } : r);
              }
              const nextList = [item, ...prev];
              try {
                localStorage.setItem('nuvvo_restaurants', JSON.stringify(nextList));
              } catch {}
              return nextList;
            });

            // Instant push chime and notification toast for customer app (Play Store app)
            triggerPushNotification(
              `rest_broadcast_${item.id}_${Date.now()}`,
              'accepted',
              '🏢 New Restaurant Live!',
              `"${item.name}" is now on Nuvvo! Fresh dishes and doorstep delivery ready.`,
              false,
              'customers',
              item.image
            );
            playPushChime();
          } else if (eventType === 'UPDATE') {
            const targetId = id || item?.id;
            if (targetId) {
              setRestaurantsList(prev => {
                const nextList = prev.map(r => {
                  if (String(r.id) === String(targetId)) {
                    return { ...r, ...(updatedFields || item) };
                  }
                  return r;
                });
                try {
                  localStorage.setItem('nuvvo_restaurants', JSON.stringify(nextList));
                } catch {}
                return nextList;
              });
            }
          } else if (eventType === 'DELETE') {
            const delId = id || item?.id;
            if (delId) {
              setRestaurantsList(prev => {
                const nextList = prev.filter(r => String(r.id) !== String(delId));
                try {
                  localStorage.setItem('nuvvo_restaurants', JSON.stringify(nextList));
                } catch {}
                return nextList;
              });
            }
          }
        }
      )
      .on(
        'broadcast',
        { event: 'hotel_mutation' },
        ({ payload }) => {
          if (!payload) return;
          const { eventType, item, id, updatedFields, senderSessionId } = payload;
          if (senderSessionId === CLIENT_SESSION_ID) return;
          if (eventType === 'INSERT' && item) {
            setRestaurantsList(prev => {
              if (prev.some(r => String(r.id) === String(item.id))) {
                return prev.map(r => String(r.id) === String(item.id) ? { ...r, ...item } : r);
              }
              return [item, ...prev];
            });
          } else if (eventType === 'UPDATE' && (id || item?.id)) {
            const targetId = id || item?.id;
            setRestaurantsList(prev => prev.map(r => String(r.id) === String(targetId) ? { ...r, ...(updatedFields || item) } : r));
          }
        }
      )
      .on(
        'broadcast',
        { event: 'categories_mutation' },
        ({ payload }) => {
          if (!payload || payload.senderSessionId === CLIENT_SESSION_ID) return;
          if (Array.isArray(payload.categories)) {
            setCategoriesList(payload.categories);
            try {
              localStorage.setItem('nuvvo_cached_categories', JSON.stringify(payload.categories));
            } catch {}
          }
        }
      )
      .subscribe();

    // App Resume / Network Reconnect Listeners with 2-minute focus throttling (prevents rate limits)
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && queryClient.shouldRefetchOnFocus('app_catalog_focus', 120_000)) {
        fetchSupabaseCatalog(true);
      }
    };
    const handleOnline = () => {
      if (queryClient.shouldRefetchOnFocus('app_catalog_online', 60_000)) {
        fetchSupabaseCatalog(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);

    // Silent periodic background poll every 5 minutes (safety fallback in case mobile OS pauses WebSockets)
    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchSupabaseCatalog(true);
      }
    }, 300_000);

    // Server-Sent Events listener for real-time restaurant, category & dish updates
    let catalogSse: EventSource | null = null;
    if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
      try {
        catalogSse = new EventSource('/api/catalog/stream');
        catalogSse.addEventListener('restaurant_created', (evt: MessageEvent) => {
          try {
            const rest = JSON.parse(evt.data);
            if (!rest?.id) return;
            setRestaurantsList(prev => {
              const filtered = prev.filter(r => String(r.id) !== String(rest.id));
              return [rest, ...filtered];
            });
          } catch {}
        });
        catalogSse.addEventListener('restaurant_updated', (evt: MessageEvent) => {
          try {
            const rest = JSON.parse(evt.data);
            if (!rest?.id) return;
            setRestaurantsList(prev =>
              prev.map(r => (String(r.id) === String(rest.id) ? { ...r, ...rest, id: r.id } : r))
            );
          } catch {}
        });
        catalogSse.addEventListener('restaurant_deleted', (evt: MessageEvent) => {
          try {
            const payload = JSON.parse(evt.data);
            if (!payload?.id) return;
            setRestaurantsList(prev => prev.filter(r => String(r.id) !== String(payload.id)));
          } catch {}
        });
        catalogSse.addEventListener('categories_updated', (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            const cats = parsed?.categories || parsed?.payload?.categories;
            if (Array.isArray(cats)) {
              setCategoriesList(cats);
              try {
                localStorage.setItem('nuvvo_cached_categories', JSON.stringify(cats));
              } catch {}
            }
          } catch {}
        });
        catalogSse.addEventListener('backup_restored', () => {
          fetchSupabaseCatalog(false);
        });
        catalogSse.addEventListener('app_layout_updated', (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (parsed?.layout) {
              setPublishedAppLayout(parsed.layout);
            }
          } catch {}
        });
        catalogSse.addEventListener('dish_created', (evt: MessageEvent) => {
          try {
            const dish = JSON.parse(evt.data);
            if (!dish?.id) return;
            setFoodCatalogList(prev => [dish, ...prev.filter(d => String(d.id) !== String(dish.id))]);
          } catch {}
        });
        catalogSse.addEventListener('dish_updated', (evt: MessageEvent) => {
          try {
            const dish = JSON.parse(evt.data);
            if (!dish?.id) return;
            setFoodCatalogList(prev =>
              prev.map(d => (String(d.id) === String(dish.id) ? { ...d, ...dish, id: d.id } : d))
            );
          } catch {}
        });
        catalogSse.addEventListener('dish_deleted', (evt: MessageEvent) => {
          try {
            const payload = JSON.parse(evt.data);
            if (!payload?.id) return;
            setFoodCatalogList(prev => prev.filter(d => String(d.id) !== String(payload.id)));
          } catch {}
        });
        catalogSse.addEventListener('store_operations_updated', (evt: MessageEvent) => {
          try {
            const cfg = JSON.parse(evt.data);
            if (!cfg || typeof cfg !== 'object') return;
            setStoreOperationsConfig(prev => {
              const next = { ...prev, ...cfg };
              try {
                localStorage.setItem('nuvvo_store_operations_config', JSON.stringify(next));
              } catch {}
              return next;
            });
          } catch {}
        });
        catalogSse.addEventListener('banners_updated', (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (Array.isArray(parsed?.banners)) {
              setBanners(parsed.banners);
              try {
                localStorage.setItem('nuvvo_banners', JSON.stringify(parsed.banners));
              } catch {}
            }
          } catch {}
        });
        catalogSse.addEventListener('coupons_updated', (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (Array.isArray(parsed?.coupons)) {
              setCouponsList(parsed.coupons);
              try {
                localStorage.setItem('nuvvo_coupons', JSON.stringify(parsed.coupons));
              } catch {}
            }
          } catch {}
        });
        catalogSse.addEventListener('delivery_partners_updated', (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (Array.isArray(parsed?.partners)) {
              setDeliveryPartners(parsed.partners);
              try {
                localStorage.setItem('nuvvo_delivery_partners', JSON.stringify(parsed.partners));
              } catch {}
            }
          } catch {}
        });
        catalogSse.addEventListener('operators_updated', (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (Array.isArray(parsed?.operators)) {
              setDesignatedAdmins(parsed.operators);
              try {
                localStorage.setItem('nuvvo_designated_admins', JSON.stringify(parsed.operators));
              } catch {}
            }
            const tok = getStoredAuthToken();
            if (tok && tok.startsWith('nuvvo_jwt_')) {
              fetch('/api/auth/verify-role', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
                body: JSON.stringify({ token: tok })
              })
                .then(r => (r.ok ? r.json() : { isAuthorizedAdmin: false, revoked: true }))
                .then(v => {
                  if (v && !v.isAuthorizedAdmin) {
                    try {
                      localStorage.removeItem('nuvvo_auth_token');
                      localStorage.removeItem('nuvvo_user');
                      window.sessionStorage.removeItem('nuvvo_auth_token');
                      window.sessionStorage.removeItem('nuvvo_user');
                    } catch {}
                    setUser(null);
                    setSuperAdminAuthenticated(false);
                  }
                })
                .catch(() => {});
            }
          } catch {}
        });
      } catch {}
    }

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
      clearInterval(pollTimer);
      if (catalogSse) {
        catalogSse.close();
      }
    };
  }, []);

  // --- Real-time Orders Synchronization with Supabase Database (Strictly Customer-Isolated + Admin Order Alerts) ---
  useEffect(() => {
    let isMounted = true;
    const activeUserId = user?.id || '';
    const activeUserPhone = user?.phone || '';
    const hasAdminAccess = Boolean(
      user &&
      ((isAdmin && isAdminRole(user.role)) || (isSuperAdmin && isSuperAdminRole(user.role)))
    );

    if (!hasAdminAccess) {
      hasInitializedAdminBaselineRef.current = false;
      knownAdminOrderIdsRef.current.clear();
      setUnreadAdminOrders([]);
      setAdminOrderNotificationHistory([]);
    }

    const isVisibleToCurrentUser = (ord: Order) => {
      if (isAdmin || isSuperAdmin) return true;
      if (!activeUserId) return false;
      if (ord.customerId) return ord.customerId === activeUserId;
      return Boolean(activeUserPhone && ord.customerPhone === activeUserPhone);
    };

    const appendHistoryForOrders = (incoming: Order[], markUnread: boolean) => {
      if (!incoming.length) return;
      const nowIso = new Date().toISOString();
      setAdminOrderNotificationHistory(prev => {
        const byId = new Map<string, { orderId: string; order: Order; receivedAt: string; read: boolean }>();
        for (const existing of prev) {
          byId.set(String(existing.orderId), existing);
        }
        for (const ord of incoming) {
          const oid = String(ord.id);
          const prevEntry = byId.get(oid);
          byId.set(oid, {
            orderId: oid,
            order: ord,
            receivedAt: prevEntry?.receivedAt || ord.date || nowIso,
            read: prevEntry ? (markUnread ? false : prevEntry.read) : !markUnread
          });
        }
        const merged = Array.from(byId.values())
          .sort((a, b) => {
            const ta = new Date(a.order?.date || a.receivedAt || 0).getTime();
            const tb = new Date(b.order?.date || b.receivedAt || 0).getTime();
            return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
          })
          .slice(0, 50);
        persistAdminNotificationHistoryMeta(
          merged.map(e => ({ orderId: e.orderId, receivedAt: e.receivedAt, read: e.read }))
        );
        return merged;
      });
    };

    const notifyAdminForIncomingOrders = (incomingOrders: Order[], allowAlert: boolean) => {
      if (!hasAdminAccess || !Array.isArray(incomingOrders) || incomingOrders.length === 0) return;

      const brandNewOrders: Order[] = [];
      for (const ord of incomingOrders) {
        const oid = String(ord?.id || '').trim();
        if (!oid) continue;
        if (!knownAdminOrderIdsRef.current.has(oid)) {
          knownAdminOrderIdsRef.current.add(oid);
          if (allowAlert && !alertedAdminOrderIdsRef.current.has(oid)) {
            alertedAdminOrderIdsRef.current.add(oid);
            brandNewOrders.push(ord);
          }
        }
      }

      if (brandNewOrders.length > 0) {
        persistAlertedOrderIds(alertedAdminOrderIdsRef.current);
        appendHistoryForOrders(brandNewOrders, true);
        setUnreadAdminOrders(prev => {
          const existingIds = new Set(prev.map(o => String(o.id)));
          const uniqueIncoming = brandNewOrders.filter(o => !existingIds.has(String(o.id)));
          return uniqueIncoming.length > 0 ? [...uniqueIncoming, ...prev] : prev;
        });

        if (adminSoundEnabledRef.current) {
          playAdminOrderAlertSound().then(res => {
            if (isMounted && res.blocked) {
              setAdminAudioBlocked(true);
            }
          }).catch(() => {});
        }
      }
    };

    const loadOrdersFromSupabase = async () => {
      try {
        if (!activeUserId && !activeUserPhone && !isAdmin && !isSuperAdmin) {
          if (isMounted) setOrders([]);
          return;
        }

        let result: { data: Order[] | null; error: any; fromSupabase: boolean };
        if (isAdmin || isSuperAdmin) {
          result = await fetchAllOrdersFromSupabase(true);
        } else {
          result = await fetchUserOrdersFromSupabase(activeUserPhone, true, activeUserId);
        }

        if (!isMounted || !result.data) return;

        if (hasAdminAccess) {
          if (!hasInitializedAdminBaselineRef.current) {
            const lastSyncAt = getAdminLastOrderSyncAt();
            const nowTs = Date.now();
            const recentWindowMs = 24 * 60 * 60 * 1000;
            const missedOrdersToRecover: Order[] = [];

            // Hydrate saved non-PII notification history metadata against real fetched orders
            const savedMeta = loadAdminNotificationHistoryMeta();
            const metaById = new Map<string, AdminNotificationHistoryMeta>(
              savedMeta.map(m => [String(m.orderId), m])
            );
            const hydratedHistory: { orderId: string; order: Order; receivedAt: string; read: boolean }[] = [];

            for (const ord of result.data) {
              const oid = String(ord?.id || '').trim();
              if (!oid) continue;
              const ordTs = ord?.date ? new Date(ord.date).getTime() : 0;
              const isMissedSinceLastSync =
                lastSyncAt > 0 &&
                Number.isFinite(ordTs) &&
                ordTs > lastSyncAt &&
                nowTs - ordTs <= recentWindowMs &&
                !alertedAdminOrderIdsRef.current.has(oid) &&
                (ord.status === 'placed' || ord.status === 'accepted' || ord.status === 'preparing');

              if (isMissedSinceLastSync) {
                missedOrdersToRecover.push(ord);
              } else {
                knownAdminOrderIdsRef.current.add(oid);
              }

              const meta = metaById.get(oid);
              if (meta) {
                hydratedHistory.push({
                  orderId: oid,
                  order: ord,
                  receivedAt: meta.receivedAt,
                  read: meta.read
                });
              }
            }

            if (hydratedHistory.length > 0) {
              setAdminOrderNotificationHistory(hydratedHistory);
              const unreadFromHistory = hydratedHistory
                .filter(h => !h.read)
                .map(h => h.order);
              if (unreadFromHistory.length > 0) {
                setUnreadAdminOrders(prev => {
                  const existingIds = new Set(prev.map(o => String(o.id)));
                  const extra = unreadFromHistory.filter(o => !existingIds.has(String(o.id)));
                  return extra.length > 0 ? [...prev, ...extra] : prev;
                });
              }
            }

            hasInitializedAdminBaselineRef.current = true;
            if (missedOrdersToRecover.length > 0) {
              notifyAdminForIncomingOrders(missedOrdersToRecover, true);
            }
          } else {
            notifyAdminForIncomingOrders(result.data, true);
          }
          setAdminLastOrderSyncAt(Date.now());
        }

        setOrders(prev => {
          const map = new Map<string, Order>();
          // Add authoritative server/Supabase orders first
          for (const ord of result.data!) {
            if (isVisibleToCurrentUser(ord)) {
              map.set(String(ord.id), ord);
            }
          }
          // Preserve ONLY uncommitted local orders belonging strictly to the current user
          for (const ord of prev) {
            if (!map.has(String(ord.id)) && isVisibleToCurrentUser(ord)) {
              map.set(String(ord.id), ord);
            }
          }
          const merged = Array.from(map.values()).sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          if (activeUserId) {
            setUserScopedItem(activeUserId, 'orders', merged);
          }
          return merged;
        });
      } catch (err) {
        console.warn('Notice: Order sync with Supabase deferred:', err);
      }
    };

    loadOrdersFromSupabase();

    const applyOrderMutation = (eventType: 'INSERT' | 'UPDATE' | 'DELETE', mutOrder: Order) => {
      if (!isMounted || !mutOrder) return;
      if (!isVisibleToCurrentUser(mutOrder)) return;

      if (hasAdminAccess && eventType === 'INSERT') {
        notifyAdminForIncomingOrders([mutOrder], hasInitializedAdminBaselineRef.current);
        hasInitializedAdminBaselineRef.current = true;
      }

      setOrders(prev => {
        let next: Order[];
        if (eventType === 'INSERT') {
          if (prev.some(o => String(o.id) === String(mutOrder.id))) {
            next = prev.map(o => String(o.id) === String(mutOrder.id) ? { ...o, ...mutOrder } : o);
          } else {
            next = [mutOrder, ...prev];
          }
        } else if (eventType === 'UPDATE') {
          next = prev.map(o => String(o.id) === String(mutOrder.id) ? { ...o, ...mutOrder } : o);
        } else {
          next = prev.filter(o => String(o.id) !== String(mutOrder.id));
        }
        if (activeUserId) setUserScopedItem(activeUserId, 'orders', next);
        return next;
      });
    };

    // Listen for Realtime Postgres Changes on orders table
    const ordersChannel = supabase
      .channel(`nuvvo_orders_db_feed_${activeUserId || 'anon'}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (!isMounted) return;
          if (payload.eventType === 'INSERT' && payload.new) {
            applyOrderMutation('INSERT', mapSupabaseRowToOrder(payload.new));
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            applyOrderMutation('UPDATE', mapSupabaseRowToOrder(payload.new));
          }
        }
      )
      .subscribe((status) => {
        // Recover missed orders when Realtime reconnects
        if (isMounted && status === 'SUBSCRIBED' && hasAdminAccess && hasInitializedAdminBaselineRef.current) {
          loadOrdersFromSupabase();
        }
      });

    // Listen on matching LIVE_ORDERS_CHANNEL for immediate broadcast order mutations
    const liveOrdersBroadcastChannel = supabase
      .channel(LIVE_ORDERS_CHANNEL)
      .on(
        'broadcast',
        { event: 'order_mutation' },
        ({ payload }) => {
          if (!isMounted || !payload?.order) return;
          applyOrderMutation(payload.eventType, payload.order);
        }
      )
      .subscribe();

    // Lightweight polling fallback (~15s) for Admin/SuperAdmin if Realtime drops or is unavailable
    const adminPollingInterval = hasAdminAccess
      ? setInterval(() => {
          if (isMounted && (typeof document === 'undefined' || document.visibilityState === 'visible')) {
            loadOrdersFromSupabase();
          }
        }, 15_000)
      : null;

    const handleWindowFocusRefresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadOrdersFromSupabase();
      }
    };
    const handleReconnectRefresh = () => {
      if (isMounted) {
        loadOrdersFromSupabase();
      }
    };

    window.addEventListener('focus', handleWindowFocusRefresh);
    window.addEventListener('online', handleReconnectRefresh);
    document.addEventListener('visibilitychange', handleWindowFocusRefresh);

    return () => {
      isMounted = false;
      if (hasAdminAccess) setAdminLastOrderSyncAt(Date.now());
      if (adminPollingInterval) clearInterval(adminPollingInterval);
      window.removeEventListener('focus', handleWindowFocusRefresh);
      window.removeEventListener('online', handleReconnectRefresh);
      document.removeEventListener('visibilitychange', handleWindowFocusRefresh);
      supabase.removeChannel(ordersChannel);
      supabase.removeChannel(liveOrdersBroadcastChannel);
    };
  }, [user?.id, user?.phone, isAdmin, isSuperAdmin]);

  // Add Food Item: Persist to Supabase public.food_items & server BEFORE UI confirmation
  const addFoodItem = async (item: Omit<FoodItem, 'id'>): Promise<{ success: boolean; data?: FoodItem; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      const err = 'Access Denied: Only an authorized Super Admin can add new dishes.';
      console.warn(err);
      return { success: false, error: err };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: `Dish: ${item.name}`, message: 'Saving dish...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';

      const fallbackId = `dish_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
      const resolvedImage = (item.image || item.image_url || '').trim() || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600';
      const newDishItem: FoodItem = {
        ...item,
        id: (item as any).id || fallbackId,
        name: item.name.trim(),
        description: (item.description || '').trim(),
        price: Number(item.price),
        category: (item.category || 'Specialty').trim(),
        subcategory: (item.subcategory || 'Signature').trim(),
        vegIndicator: item.vegIndicator || VegIndicator.VEG,
        rating: item.rating ?? 4.8,
        reviewsCount: item.reviewsCount ?? 15,
        prepTime: item.prepTime || 20,
        image: resolvedImage,
        image_url: resolvedImage,
        ingredients: item.ingredients || ['Fresh regional ingredients'],
        spiceLevel: item.spiceLevel || 'Medium',
        reviews: item.reviews || [],
        restaurantId: item.restaurantId || 'rest_1',
        is_available: item.is_available !== false && item.isAvailable !== false,
        isAvailable: item.isAvailable !== false && item.is_available !== false,
        created_at: new Date().toISOString()
      };

      // Server API persistence (authoritative database write verification)
      const apiRes = await fetch('/api/admin/dishes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(newDishItem)
      });
      const apiJson = await apiRes.json().catch(() => null);
      if (!apiRes.ok || apiJson?.success === false) {
        const errMsg = apiJson?.error || `Failed to save dish to server (HTTP ${apiRes.status}).`;
        setFoodError(errMsg);
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: `Dish: ${item.name}`, message: errMsg }));
        return { success: false, error: errMsg };
      }

      const serverSaved = apiJson?.dish || apiJson?.item;
      const savedDish: FoodItem = serverSaved
        ? {
            ...newDishItem,
            ...serverSaved,
            image: serverSaved.image || serverSaved.image_url || newDishItem.image,
            image_url: serverSaved.image_url || serverSaved.image || newDishItem.image_url,
          }
        : newDishItem;

      // Update state & persist cache only AFTER confirmed save
      setFoodCatalogList(prev => {
        const next = [savedDish, ...prev.filter(d => String(d.id) !== String(savedDish.id))];
        try {
          localStorage.setItem('nuvvo_cached_food_catalog', JSON.stringify(next));
        } catch {}
        return next;
      });
      broadcastFoodMutation('INSERT', { item: savedDish });
      addAuditLog('Menu Updated', `Super Admin added dish "${savedDish.name}" (₹${savedDish.price}).`);
      setFoodError(null);
      const savedAt = apiJson?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Dish: ${savedDish.name}`,
        message: 'Saved Successfully',
        supabaseSynced: Boolean(apiJson?.supabaseSaved)
      });
      return { success: true, data: savedDish };
    } catch (err: any) {
      console.error('Exception during addFoodItem:', err);
      const errMsg = err?.message || 'Failed to add dish';
      setFoodError(errMsg);
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: `Dish: ${item.name}`, message: errMsg }));
      return { success: false, error: errMsg };
    }
  };

  // Batch Multi-Dish Add (partial failure isolated; zero duplication)
  const addBatchFoodItems = async (
    restaurantId: string,
    items: Array<Omit<FoodItem, 'id' | 'restaurantId'>>,
    newRestaurant?: Partial<Restaurant>
  ) => {
    const hasAdminPerm =
      (isAdmin && isAdminRole(user?.role)) ||
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveAdminJwtSession();
    if (!hasAdminPerm) {
      return {
        success: false,
        createdCount: 0,
        failedCount: items.length,
        created: [],
        failed: items.map((d, idx) => ({ index: idx, name: d.name || '', reason: 'Access Denied: Authorized Admin required.' })),
        error: 'Access Denied: Authorized Admin required.'
      };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: `Batch Menu (${items.length})`, message: 'Saving food items...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch('/api/admin/dishes/batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ restaurantId, items, newRestaurant })
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok && !Array.isArray(json?.created)) {
        const errMsg = json?.error || `Failed to save food items (HTTP ${resp.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Batch Menu', message: errMsg }));
        return {
          success: false,
          createdCount: 0,
          failedCount: items.length,
          created: [],
          failed: items.map((d, idx) => ({ index: idx, name: d.name || '', reason: errMsg })),
          error: errMsg
        };
      }

      if (json?.restaurant) {
        const addedRest: Restaurant = json.restaurant;
        setRestaurantsList(prev => [addedRest, ...prev.filter(r => String(r.id) !== String(addedRest.id))]);
        broadcastRestaurantMutation('INSERT', { item: addedRest });
      }

      const createdDishes: FoodItem[] = Array.isArray(json?.created)
        ? json.created.map((d: any) => ({
            ...d,
            image: d.image || d.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600',
            image_url: d.image_url || d.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600'
          }))
        : [];

      if (createdDishes.length > 0) {
        setFoodCatalogList(prev => {
          const createdIds = new Set(createdDishes.map(d => String(d.id)));
          const next = [...createdDishes, ...prev.filter(p => !createdIds.has(String(p.id)))];
          try {
            localStorage.setItem('nuvvo_cached_food_catalog', JSON.stringify(next));
          } catch {}
          return next;
        });
        createdDishes.forEach(d => broadcastFoodMutation('INSERT', { item: d }));
        addAuditLog('Batch Menu Added', `Admin added ${createdDishes.length} dish(es) to restaurant.`);
      }

      const savedAt = new Date().toISOString();
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Batch Menu (${createdDishes.length} saved)`,
        message: `${createdDishes.length} saved`,
        supabaseSynced: true
      });

      return {
        success: Boolean(json?.success ?? createdDishes.length > 0),
        createdCount: Number(json?.createdCount ?? createdDishes.length),
        failedCount: Number(json?.failedCount ?? (Array.isArray(json?.failed) ? json.failed.length : 0)),
        created: createdDishes,
        failed: Array.isArray(json?.failed) ? json.failed : [],
        restaurant: json?.restaurant
      };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while saving batch items.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Batch Menu', message: errMsg }));
      return {
        success: false,
        createdCount: 0,
        failedCount: items.length,
        created: [],
        failed: items.map((d, idx) => ({ index: idx, name: d.name || '', reason: errMsg })),
        error: errMsg
      };
    }
  };

  // Transfer food items between restaurants (preserves dish IDs, prices, and past orders)
  const transferFoodItems = async (params: {
    dishIds: string[];
    targetRestaurantId?: string;
    newRestaurant?: Partial<Restaurant>;
  }): Promise<{
    success: boolean;
    transferredCount?: number;
    targetRestaurant?: Restaurant;
    error?: string;
  }> => {
    const hasAdminPerm =
      (isAdmin && isAdminRole(user?.role)) ||
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveAdminJwtSession();
    if (!hasAdminPerm) {
      return { success: false, error: 'Access Denied: Authorized Admin required to transfer food items.' };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Transfer Items', message: 'Transferring dishes...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch('/api/admin/dishes/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(params)
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success) {
        const errMsg = json?.error || `Failed to transfer items (HTTP ${resp.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Transfer Items', message: errMsg }));
        return { success: false, error: errMsg };
      }

      const destRest: Restaurant | undefined = json.targetRestaurant;
      if (destRest) {
        setRestaurantsList(prev => {
          const exists = prev.some(r => String(r.id) === String(destRest.id));
          const next = exists ? prev.map(r => (String(r.id) === String(destRest.id) ? { ...r, ...destRest } : r)) : [destRest, ...prev];
          try {
            localStorage.setItem('nuvvo_restaurants', JSON.stringify(next));
          } catch {}
          return next;
        });
      }

      const idSet = new Set<string>((json.transferredIds || params.dishIds).map((id: any) => String(id)));
      const destId = destRest?.id || params.targetRestaurantId || '';
      if (destId && idSet.size > 0) {
        setFoodCatalogList(prev => {
          const next = prev.map(item =>
            idSet.has(String(item.id)) ? { ...item, restaurantId: destId } : item
          );
          try {
            localStorage.setItem('nuvvo_cached_food_catalog', JSON.stringify(next));
          } catch {}
          return next;
        });
        Array.from(idSet).forEach(did => broadcastFoodMutation('UPDATE', { id: did, updatedFields: { restaurantId: destId } }));
      }

      addAuditLog('Food Items Transferred', `Admin transferred ${idSet.size} dish(es) to "${destRest?.name || destId}".`);
      const savedAt = new Date().toISOString();
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: 'Food Transfer',
        message: 'Transferred Successfully',
        supabaseSynced: true
      });
      return {
        success: true,
        transferredCount: Number(json.transferredCount || idSet.size),
        targetRestaurant: destRest
      };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while transferring food items.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Transfer Items', message: errMsg }));
      return { success: false, error: errMsg };
    }
  };

  // Update Food Item: Update in Supabase public.food_items with strict Super Admin guard
  const updateFoodItem = async (id: string, updatedFields: Partial<FoodItem>): Promise<{ success: boolean; data?: FoodItem; error?: string }> => {
    // Strict RBAC: Only Super Admin can modify dishes
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      const err = 'Access Denied: Only an authorized Super Admin can modify dishes.';
      console.warn(err);
      return { success: false, error: err };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Dish Update', message: 'Saving dish changes...' }));
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';

      // Sanitize fields so omitted/blank image never wipes an existing dish image
      const sanitizedFields: Partial<FoodItem> = { ...updatedFields };
      const candidateImg = typeof sanitizedFields.image === 'string'
        ? sanitizedFields.image.trim()
        : typeof sanitizedFields.image_url === 'string'
        ? sanitizedFields.image_url.trim()
        : undefined;
      if (!candidateImg) {
        delete sanitizedFields.image;
        delete sanitizedFields.image_url;
      } else {
        sanitizedFields.image = candidateImg;
        sanitizedFields.image_url = candidateImg;
      }

      // Server API update (authoritative DB verification BEFORE modifying local state)
      const apiRes = await fetch(`/api/admin/dishes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(sanitizedFields)
      });
      const apiJson = await apiRes.json().catch(() => null);
      if (!apiRes.ok || apiJson?.success === false) {
        const errMsg = apiJson?.error || `Failed to update dish (HTTP ${apiRes.status}).`;
        setFoodError(errMsg);
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Dish Update', message: errMsg }));
        return { success: false, error: errMsg };
      }

      const serverDish = apiJson?.dish || apiJson?.item;
      const mergedFields: Partial<FoodItem> = {
        ...sanitizedFields,
        ...(serverDish || {}),
      };
      if (!mergedFields.image && !mergedFields.image_url) {
        delete mergedFields.image;
        delete mergedFields.image_url;
      }

      let updatedDishRecord: FoodItem | undefined;
      setFoodCatalogList(prev => {
        const next = prev.map(item => {
          if (String(item.id) === String(id)) {
            updatedDishRecord = {
              ...item,
              ...mergedFields,
              image: mergedFields.image || item.image,
              image_url: mergedFields.image_url || mergedFields.image || item.image_url,
            };
            return updatedDishRecord;
          }
          return item;
        });
        try {
          localStorage.setItem('nuvvo_cached_food_catalog', JSON.stringify(next));
        } catch {}
        return next;
      });

      broadcastFoodMutation('UPDATE', { id, updatedFields: mergedFields });
      addAuditLog('Menu Updated', `Super Admin updated dish ID ${id}.`);
      setFoodError(null);
      const savedAt = apiJson?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Dish: ${updatedDishRecord?.name || id}`,
        message: 'Saved Successfully',
        supabaseSynced: Boolean(apiJson?.supabaseSaved)
      });
      return { success: true, data: updatedDishRecord };
    } catch (err: any) {
      console.error('Exception during updateFoodItem:', err);
      const errMsg = err?.message || 'Failed to update dish';
      setFoodError(errMsg);
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Dish Update', message: errMsg }));
      return { success: false, error: errMsg };
    }
  };

  // Delete Food Item: Strictly restricted to authorized Super Admin role
  const deleteFoodItem = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();

    if (!hasSuperAdminPermission) {
      const err = 'Access Denied: Only an authorized Super Admin role can delete dishes.';
      console.warn(err);
      return { success: false, error: err };
    }

    const opKey = `dish:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Deletion already in progress for this dish.' };
    }
    deletingKeysRef.current.add(opKey);

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Delete Dish', message: 'Removing dish...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || localStorage.getItem('nuvvo_admin_session_token') || localStorage.getItem('session_token') || '';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      let res = await fetch(`/api/admin/dishes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers
      });

      if (res.status === 404) {
        res = await fetch(`/api/dishes/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers
        });
      }

      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to delete dish (HTTP ${res.status}).`;
        setFoodError(errMsg);
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Delete Dish', message: errMsg }));
        return { success: false, error: errMsg };
      }

      try {
        await supabase
          .from('food_items')
          .delete()
          .eq('id', id);
      } catch {}

      try {
        const storedDeleted = safeParse<string[]>('nuvvo_deleted_dish_ids', []);
        if (!storedDeleted.includes(String(id))) {
          storedDeleted.push(String(id));
          localStorage.setItem('nuvvo_deleted_dish_ids', JSON.stringify(storedDeleted));
        }
      } catch {}

      setFoodCatalogList(prev => {
        const filtered = prev.filter(item => String(item.id) !== String(id));
        try {
          localStorage.setItem('nuvvo_cached_food_catalog', JSON.stringify(filtered));
        } catch {}
        return filtered;
      });
      broadcastFoodMutation('DELETE', { id });
      addAuditLog('Menu Updated', `Admin/SuperAdmin permanently deleted dish ID ${id}.`);
      setFoodError(null);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: 'Dish Deletion',
        message: 'Deleted & Synced',
        supabaseSynced: Boolean(json?.supabaseDeleted)
      });
      return { success: true };
    } catch (err: any) {
      console.error('Exception during deleteFoodItem:', err);
      const errMsg = err?.message || 'Failed to delete dish';
      setFoodError(errMsg);
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Delete Dish', message: errMsg }));
      return { success: false, error: errMsg };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  // Category CRUD (Super Admin Only — NEVER deletes or modifies food items)
  const addCategoryConfig = async (cat: { name: string; image?: string; displayOrder?: number; isVisible?: boolean }): Promise<{ success: boolean; data?: FoodCategoryConfig; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      return { success: false, error: 'Access Denied: Only Super Admin can manage food categories.' };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: `Category: ${cat.name}`, message: 'Saving category...' }));
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(cat)
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to save category (HTTP ${res.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: `Category: ${cat.name}`, message: errMsg }));
        return { success: false, error: errMsg };
      }
      const nextCats: FoodCategoryConfig[] = Array.isArray(json?.categories) ? json.categories : [...categoriesList, json.category];
      setCategoriesList(nextCats);
      try { localStorage.setItem('nuvvo_cached_categories', JSON.stringify(nextCats)); } catch {}
      broadcastCategoriesMutation(nextCats);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Category: ${cat.name}`,
        message: 'Saved Successfully',
        supabaseSynced: Boolean(json?.supabaseSynced)
      });
      return { success: true, data: json.category };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while saving category.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: `Category: ${cat.name}`, message: errMsg }));
      return { success: false, error: errMsg };
    }
  };

  const updateCategoryConfig = async (id: string, fields: Partial<FoodCategoryConfig>): Promise<{ success: boolean; data?: FoodCategoryConfig; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      return { success: false, error: 'Access Denied: Only Super Admin can modify food categories.' };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Category Update', message: 'Saving category...' }));
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const res = await fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(fields)
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to update category (HTTP ${res.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Category Update', message: errMsg }));
        return { success: false, error: errMsg };
      }
      const nextCats: FoodCategoryConfig[] = Array.isArray(json?.categories)
        ? json.categories
        : categoriesList.map(c => (c.id === id ? { ...c, ...fields } : c));
      setCategoriesList(nextCats);
      try { localStorage.setItem('nuvvo_cached_categories', JSON.stringify(nextCats)); } catch {}
      broadcastCategoriesMutation(nextCats);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Category: ${json?.category?.name || id}`,
        message: 'Saved Successfully',
        supabaseSynced: Boolean(json?.supabaseSynced)
      });
      return { success: true, data: json?.category };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while updating category.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Category Update', message: errMsg }));
      return { success: false, error: errMsg };
    }
  };

  const deleteCategoryConfig = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      return { success: false, error: 'Access Denied: Only Super Admin can remove food categories.' };
    }

    const opKey = `category:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Deletion already in progress for this category.' };
    }
    deletingKeysRef.current.add(opKey);

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Category Removal', message: 'Updating categories...' }));
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const res = await fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to delete category (HTTP ${res.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Category Removal', message: errMsg }));
        return { success: false, error: errMsg };
      }
      const nextCats: FoodCategoryConfig[] = Array.isArray(json?.categories)
        ? json.categories
        : categoriesList.filter(c => c.id !== id);
      setCategoriesList(nextCats);
      try { localStorage.setItem('nuvvo_cached_categories', JSON.stringify(nextCats)); } catch {}
      broadcastCategoriesMutation(nextCats);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: 'Category Removal',
        message: 'Saved (dishes preserved)',
        supabaseSynced: Boolean(json?.supabaseSynced)
      });
      return { success: true };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while deleting category.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Category Removal', message: errMsg }));
      return { success: false, error: errMsg };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  // Search query
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Restaurants State (uses previously saved persistent list when available; never overrides deletions or renames)
  const [restaurantsList, setRestaurantsList] = useState<Restaurant[]>(() => {
    const deletedRestIds = new Set<string>(safeParse<string[]>('nuvvo_deleted_restaurant_ids', []));
    const stored = localStorage.getItem('nuvvo_restaurants');
    if (stored && stored !== 'null' && stored !== 'undefined') {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(r => r && r.id && !deletedRestIds.has(String(r.id)))
            .map(r => ({
              ...r,
              phone: r.phone || '+91 98480 22338',
              openingTime: r.openingTime || '09:00',
              closingTime: r.closingTime || '23:00',
              weeklySchedule: r.weeklySchedule || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
              holidaySchedule: r.holidaySchedule || [],
              forceStatus: r.forceStatus || 'auto'
            }));
        }
      } catch {}
    }
    const chiralaList = generatePreloadedChiralaRestaurants();
    const initial = [...chiralaList.slice(0, 13), ...RESTAURANTS, ...chiralaList.slice(13)];
    return initial
      .filter(r => r && r.id && !deletedRestIds.has(String(r.id)))
      .map(r => ({
        ...r,
        phone: r.phone || '+91 98480 22338',
        openingTime: r.openingTime || '09:00',
        closingTime: r.closingTime || '23:00',
        weeklySchedule: r.weeklySchedule || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        holidaySchedule: r.holidaySchedule || [],
        forceStatus: r.forceStatus || 'auto'
      }));
  });

  useEffect(() => {
    localStorage.setItem('nuvvo_restaurants', JSON.stringify(restaurantsList));
  }, [restaurantsList]);

  // Restaurant Open/Closed status calculator (Asia/Kolkata IST + Nuvvo schedule defaults)
  const getRestaurantOpenStatus = (restaurant: Restaurant) => {
    return getRestaurantAvailabilityStatus(restaurant, storeOperationsConfig);
  };

  const formatTime12Hrs = (time24: string) => {
    try {
      const [h, m] = time24.split(':').map(Number);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      const minStr = m < 10 ? `0${m}` : m;
      return `${hour12}:${minStr} ${ampm}`;
    } catch {
      return time24;
    }
  };

  // Submit dynamic Reviews system (restricted to genuinely delivered orders belonging to customer)
  const submitRestaurantReview = (review: Omit<RestaurantReview, 'id' | 'date'>) => {
    const targetOrder = orders.find(o => o.id === review.orderId);
    if (!targetOrder || targetOrder.status !== 'delivered') {
      console.warn('[Reviews] Blocked review submission: reviews are restricted to genuinely delivered orders.');
      return;
    }
    if (user?.id && targetOrder.customerId && targetOrder.customerId !== user.id) {
      console.warn('[Reviews] Blocked review submission: customer does not own the target order.');
      return;
    }

    const newId = `rev_${Date.now()}`;
    const newDate = new Date().toISOString();
    const newReview: RestaurantReview = {
      ...review,
      id: newId,
      date: newDate,
      hidden: false
    };

    setRestaurantReviews(prev => [newReview, ...prev]);

    // Recalculate restaurant ratings inline
    setRestaurantsList(prev => prev.map(r => {
      if (r.id === review.restaurantId) {
        const matches = restaurantReviews.filter(rev => rev.restaurantId === r.id && !rev.hidden);
        const ratings = [...matches.map(m => m.restaurantRating), review.restaurantRating];
        const sum = ratings.reduce((a, b) => a + b, 0);
        const avg = parseFloat((sum / ratings.length).toFixed(1));
        return {
          ...r,
          rating: avg,
          reviewsCount: r.reviewsCount + 1
        };
      }
      return r;
    }));

    const targetRest = restaurantsList.find(r => r.id === review.restaurantId);
    triggerPushNotification(
      newId,
      'accepted',
      '⭐ New Review Received!',
      `Customer left a ${review.restaurantRating}⭐ review for restaurant "${targetRest?.name || 'Your Kitchen'}": ${review.comment ? `"${review.comment}"` : 'No written feedback.'}`,
      false,
      'restaurants'
    );

    addAuditLog('Feedback Submitted', `Order review logged: food ${review.foodRating}⭐, rest ${review.restaurantRating}⭐, rider ${review.deliveryRating}⭐`);
  };

  const hideRestaurantReview = (reviewId: string) => {
    if (!checkSuperAdminPermission('Toggle Review Visibility')) return;
    setRestaurantReviews(prev => prev.map(r => r.id === reviewId ? { ...r, hidden: !r.hidden } : r));
    addAuditLog('Review Visibility', `Super Admin toggled visibility of review ID ${reviewId}.`);
  };

  const deleteRestaurantReview = async (reviewId: string): Promise<{ success: boolean; error?: string }> => {
    if (!checkSuperAdminPermission('Delete Review')) {
      return { success: false, error: 'Access Denied: Only Super Admin can delete reviews.' };
    }
    const opKey = `review:${reviewId}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Deletion already in progress for this review.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to delete review (HTTP ${resp.status}).` };
      }
      setRestaurantReviews(prev => prev.filter(r => r.id !== reviewId));
      addAuditLog('Review Deleted', `Super Admin deleted review ID ${reviewId}.`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while deleting review.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const updateRestaurantOperatingHours = (
    id: string, 
    openingTime: string, 
    closingTime: string, 
    weeklySchedule: string[],
    holidaySchedule?: string[],
    dayWiseHours?: Record<string, { isOpen?: boolean; openingTime?: string; closingTime?: string }>,
    temporaryClosureReason?: string
  ) => {
    if (!checkSuperAdminPermission('Update Restaurant Operating Hours')) return;
    const updatedFields: Partial<Restaurant> = {
      openingTime,
      closingTime,
      weeklySchedule,
      holidaySchedule: holidaySchedule || [],
      ...(dayWiseHours !== undefined ? { dayWiseHours } : {}),
      ...(temporaryClosureReason !== undefined ? { temporaryClosureReason } : {}),
    };
    const token = getStoredAuthToken();
    if (token) {
      fetch(`/api/admin/restaurants/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(updatedFields)
      }).catch(() => {});
    }
    setRestaurantsList(prev => prev.map(r => {
      if (r.id === id) {
        return {
          ...r,
          ...updatedFields
        };
      }
      return r;
    }));
    broadcastRestaurantMutation('UPDATE', { id, updatedFields });
    addAuditLog('Hours Updated', `Admin adjusted operational schedule for Kitchen ID ${id}.`);
  };

  const updateRestaurantForceStatus = (
    id: string, 
    forceStatus: 'auto' | 'force_open' | 'force_close' | 'temp_closed' | 'emergency_closed',
    temporaryClosureReason?: string
  ) => {
    if (!checkSuperAdminPermission('Update Restaurant Forced Online/Offline Status')) return;
    const targetRest = restaurantsList.find(r => r.id === id);
    const updatedFields: Partial<Restaurant> = {
      forceStatus,
      ...(temporaryClosureReason !== undefined ? { temporaryClosureReason } : {}),
    };
    const token = getStoredAuthToken();
    if (token) {
      fetch(`/api/admin/restaurants/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(updatedFields)
      }).catch(() => {});
    }
    setRestaurantsList(prev => prev.map(r => r.id === id ? { ...r, ...updatedFields } : r));
    broadcastRestaurantMutation('UPDATE', { id, updatedFields });
    
    if (forceStatus === 'force_close' || forceStatus === 'temp_closed' || forceStatus === 'emergency_closed') {
      triggerPushNotification(
        `rest_offline_${id}_${Date.now()}`,
        'accepted',
        '🚨 Restaurant Went Offline',
        `Eatery "${targetRest?.name || id}" is now offline (Reason: ${temporaryClosureReason || forceStatus}).`,
        false,
        'admin'
      );
    }

    addAuditLog('Force Status Set', `Admin set availability status of Kitchen ID ${id} to ${forceStatus}.`);
  };

  const toggleRestaurantActiveStatus = (id: string) => {
    if (!checkSuperAdminPermission('Toggle Restaurant Visibility Status')) return;
    const targetRest = restaurantsList.find(r => r.id === id);
    const nextStatus = targetRest?.isActive === false ? true : false;
    const token = getStoredAuthToken();
    if (token) {
      fetch(`/api/admin/restaurants/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive: nextStatus })
      }).catch(() => {});
    }
    setRestaurantsList(prev => prev.map(r => r.id === id ? { ...r, isActive: nextStatus } : r));
    broadcastRestaurantMutation('UPDATE', { id, updatedFields: { isActive: nextStatus } });
    addAuditLog('Vendor Toggled', `Vendor ID ${id} visibility toggled.`);
  };

  const approveRestaurant = (id: string) => {
    if (!checkSuperAdminPermission('Approve Restaurant Registration')) return;
    const token = getStoredAuthToken();
    if (token) {
      fetch(`/api/admin/restaurants/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isApproved: true, isActive: true })
      }).catch(() => {});
    }
    setRestaurantsList(prev => prev.map(r => r.id === id ? { ...r, isApproved: true, isActive: true } : r));
    broadcastRestaurantMutation('UPDATE', { id, updatedFields: { isApproved: true, isActive: true } });
    addAuditLog('Vendor Approved', `Super Admin approved registration of Vendor ID ${id}.`);
  };

  const registerNewRestaurantRequest = (
    name: string,
    cuisines: string[],
    costForTwo: number,
    phone: string,
    businessType: any,
    image?: string
  ) => {
    const newId = `chirala_rest_self_${Date.now()}`;
    const newRest: Restaurant = {
      id: newId,
      name,
      rating: 4.2,
      cuisines,
      reviewsCount: 12,
      deliveryTime: 30,
      costForTwo,
      image: image || 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&q=80&w=400',
      isApproved: false, // Must be approved by Super Admin
      isActive: false,   // Default inactive until approved
      businessType,
      phone,
      distance: parseFloat((1.2 + Math.random() * 6).toFixed(1)),
      offers: []
    };
    setRestaurantsList(prev => [...prev, newRest]);
    broadcastRestaurantMutation('INSERT', { item: newRest });
    
    // Trigger notification
    triggerPushNotification(
      newId,
      'accepted',
      '🆕 New Restaurant Onboarding Request',
      `Merchant "${name}" (${phone}) has self-registered and is waiting for Super Admin authorization.`,
      false,
      'admin'
    );

    addAuditLog('Self Registration Requested', `Vendor "${name}" with phone ${phone} filed onboarding interest.`);
    return { success: true, id: newId };
  };

  // Direct Restaurant CRUD with strict Super Admin guard, permanent ID preservation, sync tracking & realtime broadcast
  const addRestaurant = async (restaurant: Restaurant): Promise<{ success: boolean; data?: Restaurant; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      const err = 'Access Denied: Only an authorized Super Admin can add restaurants.';
      console.warn(err);
      return { success: false, error: err };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: `Restaurant: ${restaurant.name}`, message: 'Saving restaurant...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const res = await fetch('/api/admin/restaurants', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(restaurant)
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to save restaurant (HTTP ${res.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: `Restaurant: ${restaurant.name}`, message: errMsg }));
        return {
          success: false,
          error: errMsg
        };
      }

      const savedRest: Restaurant = json?.restaurant ? { ...restaurant, ...json.restaurant } : restaurant;
      setRestaurantsList(prev => {
        const filtered = prev.filter(r => String(r.id) !== String(savedRest.id));
        const next = [savedRest, ...filtered];
        try {
          localStorage.setItem('nuvvo_restaurants', JSON.stringify(next));
        } catch {}
        return next;
      });
      broadcastRestaurantMutation('INSERT', { item: savedRest });
      triggerPushNotification(
        `rest_new_${savedRest.id}_${Date.now()}`,
        'accepted',
        '🏢 New Restaurant Available!',
        `"${savedRest.name}" is now live in Chirala!`,
        false,
        'customers',
        savedRest.image
      );
      addAuditLog('Restaurant Added', `Super Admin added restaurant "${savedRest.name}" (ID: ${savedRest.id}).`);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Restaurant: ${savedRest.name}`,
        message: 'Saved Successfully',
        supabaseSynced: Boolean(json?.supabaseSynced)
      });
      return { success: true, data: savedRest };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while saving restaurant.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: `Restaurant: ${restaurant.name}`, message: errMsg }));
      return {
        success: false,
        error: errMsg
      };
    }
  };

  const updateRestaurant = async (id: string, updatedFields: Partial<Restaurant>): Promise<{ success: boolean; data?: Restaurant; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();
    if (!hasSuperAdminPermission) {
      const err = 'Access Denied: Only an authorized Super Admin can modify restaurants.';
      console.warn(err);
      return { success: false, error: err };
    }

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Restaurant Update', message: 'Saving restaurant...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const safePayload: Partial<Restaurant> = { ...updatedFields };
      delete safePayload.id; // Permanent restaurant_id never changes on edit/rename
      if (typeof safePayload.image === 'string' && !safePayload.image.trim()) {
        delete safePayload.image;
      }

      const res = await fetch(`/api/admin/restaurants/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(safePayload)
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to update restaurant (HTTP ${res.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Restaurant Update', message: errMsg }));
        return {
          success: false,
          error: errMsg
        };
      }

      const serverRest = json?.restaurant;
      const mergedFields: Partial<Restaurant> = {
        ...safePayload,
        ...(serverRest || {}),
        id
      };

      let updatedRecord: Restaurant | undefined;
      setRestaurantsList(prev => {
        const next = prev.map(r => {
          if (String(r.id) === String(id)) {
            updatedRecord = {
              ...r,
              ...mergedFields,
              id: r.id,
              image: mergedFields.image || r.image
            };
            return updatedRecord;
          }
          return r;
        });
        try {
          localStorage.setItem('nuvvo_restaurants', JSON.stringify(next));
        } catch {}
        return next;
      });
      broadcastRestaurantMutation('UPDATE', { id, updatedFields: mergedFields });
      addAuditLog('Restaurant Updated', `Super Admin updated restaurant "${mergedFields.name || id}" (ID: ${id}).`);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: `Restaurant: ${updatedRecord?.name || id}`,
        message: 'Saved Successfully',
        supabaseSynced: Boolean(json?.supabaseSynced)
      });
      return { success: true, data: updatedRecord };
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while updating restaurant.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Restaurant Update', message: errMsg }));
      return {
        success: false,
        error: errMsg
      };
    }
  };

  const deleteRestaurant = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const hasSuperAdminPermission =
      (isSuperAdmin && isSuperAdminRole(user?.role)) ||
      hasActiveSuperAdminJwtSession();

    if (!hasSuperAdminPermission) {
      const err = 'Access Denied: Only an authorized Super Admin role can delete restaurants.';
      console.warn(err);
      return { success: false, error: err };
    }

    const opKey = `restaurant:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Deletion already in progress for this restaurant.' };
    }
    deletingKeysRef.current.add(opKey);

    setCatalogSyncStatus(prev => ({ ...prev, state: 'saving', target: 'Delete Restaurant', message: 'Removing restaurant...' }));

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';

      const res = await fetch(`/api/admin/restaurants/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        const errMsg = json?.error || `Failed to delete restaurant (HTTP ${res.status}).`;
        setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Delete Restaurant', message: errMsg }));
        return {
          success: false,
          error: errMsg
        };
      }

      try {
        const storedDeleted = safeParse<string[]>('nuvvo_deleted_restaurant_ids', []);
        if (!storedDeleted.includes(String(id))) {
          storedDeleted.push(String(id));
          localStorage.setItem('nuvvo_deleted_restaurant_ids', JSON.stringify(storedDeleted));
        }
      } catch {}

      setRestaurantsList(prev => {
        const next = prev.filter(r => r.id !== id);
        try {
          localStorage.setItem('nuvvo_restaurants', JSON.stringify(next));
        } catch {}
        return next;
      });
      broadcastRestaurantMutation('DELETE', { id });
      addAuditLog('Restaurant Deleted', `Super Admin permanently removed restaurant ID ${id}.`);
      const savedAt = json?.lastSavedAt || new Date().toISOString();
      try { localStorage.setItem('nuvvo_last_sync_at', savedAt); } catch {}
      setCatalogSyncStatus({
        state: 'saved',
        lastSavedAt: savedAt,
        target: 'Restaurant Deletion',
        message: 'Removed & Synced',
        supabaseSynced: Boolean(json?.supabaseSynced)
      });
      return { success: true };
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to delete restaurant.';
      setCatalogSyncStatus(prev => ({ ...prev, state: 'error', target: 'Delete Restaurant', message: errMsg }));
      return {
        success: false,
        error: errMsg
      };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  // Save changes to localStorage regularly
  useEffect(() => {
    try {
      localStorage.setItem('nuvvo_theme', darkMode ? 'dark' : 'light');
    } catch {}
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (user) {
      const useLocal = user.role !== 'Customer' || getAuthPersistencePreference();
      try {
        if (useLocal) {
          localStorage.setItem('nuvvo_user', JSON.stringify(user));
          sessionStorage.removeItem('nuvvo_user');
        } else {
          sessionStorage.setItem('nuvvo_user', JSON.stringify(user));
          localStorage.removeItem('nuvvo_user');
        }
      } catch {}
    } else {
      localStorage.removeItem('nuvvo_user');
      try {
        sessionStorage.removeItem('nuvvo_user');
      } catch {}
    }
  }, [user]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'fav_foods', favoriteFoods);
    }
  }, [favoriteFoods, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'fav_rests', favoriteRestaurants);
    }
  }, [favoriteRestaurants, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'bookmarked_foods', bookmarkedFoods);
    }
  }, [bookmarkedFoods, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'cart', cart);
    }
  }, [cart, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'applied_coupon', appliedCoupon);
    }
  }, [appliedCoupon, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'orders', orders);
    }
  }, [orders, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'address', currentAddress);
    }
  }, [currentAddress, user?.id]);

  useEffect(() => {
    if (deliveryPartner) {
      localStorage.setItem('nuvvo_partner', JSON.stringify(deliveryPartner));
    } else {
      localStorage.removeItem('nuvvo_partner');
    }
  }, [deliveryPartner]);

  useEffect(() => {
    localStorage.setItem('nuvvo_delivery_partners', JSON.stringify(deliveryPartners));
  }, [deliveryPartners]);

  useEffect(() => {
    localStorage.setItem('nuvvo_franchise', JSON.stringify(franchiseApplications));
  }, [franchiseApplications]);

  useEffect(() => {
    localStorage.setItem('nuvvo_audit_logs', JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem('nuvvo_payout_emails', JSON.stringify(payoutEmails));
  }, [payoutEmails]);

  useEffect(() => {
    localStorage.setItem('nuvvo_merchant_payouts', JSON.stringify(merchantPayouts));
  }, [merchantPayouts]);

  useEffect(() => {
    localStorage.setItem('nuvvo_designated_admins', JSON.stringify(designatedAdmins));
  }, [designatedAdmins]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'points', nuvvoPoints);
    }
  }, [nuvvoPoints, user?.id]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'points_history', pointsHistory);
    }
  }, [pointsHistory, user?.id]);

  // Toggle Dark Mode
  const toggleDarkMode = () => {
    setDarkMode(prev => {
      const next = !prev;
      try {
        localStorage.setItem('nuvvo_theme', next ? 'dark' : 'light');
      } catch {}
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  };

  const [slowInternetMode, setSlowInternetMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('nuvvo_slow_internet_mode');
      if (saved === 'true' || saved === 'false') return saved === 'true';
      const conn = (navigator as any)?.connection;
      if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g')) {
        return true;
      }
    } catch {}
    return false;
  });

  const toggleSlowInternetMode = () => {
    setSlowInternetMode(prev => {
      const next = !prev;
      try {
        window.localStorage.setItem('nuvvo_slow_internet_mode', next ? 'true' : 'false');
      } catch {}
      return next;
    });
  };

  // General Logging (records actual actor role, phone, action, and ISO timestamp)
  const addAuditLog = (action: string, details: string) => {
    const newLog: AuditLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      userPhone: user?.phone || user?.email || 'Guest Operator',
      userRole: user?.role || 'Guest',
      action,
      timestamp: new Date().toISOString(),
      details
    };
    setLogs(prev => {
      const updated = [newLog, ...prev];
      return updated.slice(0, 100);
    });
  };

  const ESSENTIAL_AUDIT_PATTERN = /(master code|auth|payment|receipt|order|export|stats|refund|wallet|franchise|admin)/i;

  const clearLogs = () => {
    if (!isStrictAdminSession()) {
      console.warn('Access Denied: Only authorized Admin can clear activity audit logs.');
      return;
    }
    // Preserve essential security and financial audit records while removing non-critical operational UI logs
    setLogs(prev => {
      const retained = prev.filter(
        lg => ESSENTIAL_AUDIT_PATTERN.test(lg.action) || ESSENTIAL_AUDIT_PATTERN.test(lg.details)
      );
      try {
        localStorage.setItem('nuvvo_audit_logs', JSON.stringify(retained));
      } catch {}
      return retained;
    });
  };

  // --- ADMIN & SUPER ADMIN SAVE WARNING SYSTEM ---
  const [adminSaveConfirmation, setAdminSaveConfirmation] = useState<AdminSaveConfirmationRequest | null>(null);
  const [adminSaveAlert, setAdminSaveAlert] = useState<AdminSaveNotification | null>(null);
  const [isSavingConfirmedAction, setIsSavingConfirmedAction] = useState<boolean>(false);

  const requestAdminSaveConfirmation = (req: AdminSaveConfirmationRequest) => {
    setAdminSaveConfirmation(req);
  };

  const cancelAdminSave = () => {
    if (adminSaveConfirmation?.onCancel) {
      try {
        adminSaveConfirmation.onCancel();
      } catch (err) {
        console.error('Error in onCancel:', err);
      }
    }
    setAdminSaveConfirmation(null);
  };

  const confirmAdminSave = async () => {
    if (!adminSaveConfirmation || isSavingConfirmedAction) return;
    setIsSavingConfirmedAction(true);
    const currentAdminIdentity = user?.name || 'Authorized Super Admin';
    try {
      const result = await adminSaveConfirmation.onConfirm();
      if (result && typeof result === 'object' && result.success === false) {
        const errMsg = result.error || 'Operation could not be completed or was rejected by server.';
        setAdminSaveAlert({
          id: `err_notice_${Date.now()}`,
          title: adminSaveConfirmation.title,
          itemType: adminSaveConfirmation.itemType || 'Operation Error',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          adminName: currentAdminIdentity,
          summary: errMsg,
          isError: true
        });
        return;
      }
      const alertItem: AdminSaveNotification = {
        id: `save_notice_${Date.now()}`,
        title: adminSaveConfirmation.title,
        itemType: adminSaveConfirmation.itemType || 'Configuration',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        adminName: currentAdminIdentity,
        summary: adminSaveConfirmation.description || `Successfully committed and published live to database.`
      };
      setAdminSaveAlert(alertItem);
      addAuditLog(
        adminSaveConfirmation.actionVariant === 'delete'
          ? '🗑️ Admin Delete Confirmed'
          : '⚠️ Admin Save Warning Confirmed',
        `[${adminSaveConfirmation.itemType || 'Record'}] "${adminSaveConfirmation.title}" was confirmed and committed by ${currentAdminIdentity}.`
      );
    } catch (e: any) {
      console.error('Error executing confirmed save:', e);
      setAdminSaveAlert({
        id: `err_notice_${Date.now()}`,
        title: adminSaveConfirmation.title,
        itemType: adminSaveConfirmation.itemType || 'Operation Error',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        adminName: currentAdminIdentity,
        summary: e?.message || 'Unexpected error occurred while committing operation.',
        isError: true
      });
    } finally {
      setIsSavingConfirmedAction(false);
      setAdminSaveConfirmation(null);
    }
  };

  const dismissAdminSaveAlert = () => {
    setAdminSaveAlert(null);
  };

  const triggerAdminSaveWarningNotice = (title: string, itemType: string, summary?: string) => {
    const currentAdminIdentity = user?.name || 'Authorized Super Admin';
    const alertItem: AdminSaveNotification = {
      id: `save_notice_${Date.now()}`,
      title,
      itemType,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      adminName: currentAdminIdentity,
      summary: summary || `Configuration saved and broadcast live to database.`
    };
    setAdminSaveAlert(alertItem);
    addAuditLog(
      '⚠️ Live Save Alert',
      `[${itemType}] "${title}" was saved live. Operator: ${currentAdminIdentity}.`
    );
  };

  const loginWithPhone = async (phone: string, role: string = 'Customer'): Promise<{ success: boolean; error?: string; sessionOtp?: string; devOtp?: string; isDevTesting?: boolean; setupNotice?: string; smsConfigured?: boolean; expiresInSeconds?: number }> => {
    const cleanPhone = normalizePhoneNumber(phone);
    try {
      const resp = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });

      const contentType = resp.headers.get('content-type') || '';
      let data: any = null;
      if (contentType.includes('application/json')) {
        try {
          data = await resp.json();
        } catch {
          data = null;
        }
      } else {
        const text = await resp.text();
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }

      if (!resp.ok) {
        if (role === 'Admin') {
          return {
            success: false,
            error: data?.error || 'Administrator access requires Master Code authentication on the Admin login tab.'
          };
        }

        if (resp.status === 404) {
          return {
            success: false,
            error: 'Authentication service endpoint not found (HTTP 404). Please verify API routing.'
          };
        }
        const errorMsg = data?.error || (resp.status >= 500 ? `Authentication server error (HTTP ${resp.status}).` : `Server request failed (HTTP ${resp.status}).`);
        addAuditLog('OTP Failed', `Failed OTP generation for ${cleanPhone}: ${errorMsg}`);
        return { success: false, error: errorMsg };
      }

      if (!data || !data.success) {
        if (role === 'Admin') {
          return {
            success: false,
            error: data?.error || 'Administrator access requires Master Code authentication on the Admin login tab.'
          };
        }

        const errorMsg = data?.error || 'Failed to transmit OTP. Please try again.';
        addAuditLog('OTP Failed', `Failed OTP generation for ${cleanPhone}: ${errorMsg}`);
        return { success: false, error: errorMsg };
      }

      if (data.challengeToken) {
        try {
          sessionStorage.setItem('nuvvo_otp_challenge', data.challengeToken);
        } catch {}
      }

      const activeOtp = data.devOtp || data.sessionOtp || '';
      setOtpCode(activeOtp);
      addAuditLog('OTP Request', `Security OTP issued for user cell ${cleanPhone}`);
      return { 
        success: true, 
        sessionOtp: activeOtp, 
        devOtp: data.devOtp,
        isDevTesting: Boolean(data.isDevTesting),
        setupNotice: data.message,
        smsConfigured: data.smsConfigured,
        expiresInSeconds: data.expiresInSeconds
      };
    } catch (e: any) {
      console.warn('Authentication server OTP fetch notice:', e?.message || e);
      if (role === 'Admin') {
        return {
          success: false,
          error: 'Network error contacting authentication server. Please retry Admin Master Code sign in.'
        };
      }

      // Client session OTP fallback for Franchise/Customer when server is temporarily unreachable
      const clientSessionOtp = Math.floor(100000 + Math.random() * 900000).toString();
      setOtpCode(clientSessionOtp);
      try {
        sessionStorage.setItem('nuvvo_client_fallback_otp', JSON.stringify({
          phone: cleanPhone,
          otp: clientSessionOtp,
          expiresAt: Date.now() + 5 * 60 * 1000
        }));
      } catch {}

      return {
        success: true,
        sessionOtp: clientSessionOtp,
        devOtp: clientSessionOtp,
        isDevTesting: true,
        setupNotice: 'Verification code issued. You can also click "Skip OTP & Enter Directly" to enter immediately.',
        smsConfigured: false,
        expiresInSeconds: 300
      };
    }
  };

  const verifyOtpAndLogin = async (phone: string, otp: string, role: string = 'Customer'): Promise<{ success: boolean; role?: string; isAuthorizedAdmin?: boolean; error?: string }> => {
    const cleanPhone = normalizePhoneNumber(phone);

    if (role === 'Admin') {
      return await adminVerifyPin(cleanPhone, String(otp || '').trim());
    }

    try {
      const challengeToken = (() => {
        try {
          return sessionStorage.getItem('nuvvo_otp_challenge') || undefined;
        } catch {
          return undefined;
        }
      })();

      const resp = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          phone: cleanPhone, 
          otp: String(otp).trim(), 
          requestedRole: role, 
          challengeToken
        })
      });

      const contentType = resp.headers.get('content-type') || '';
      let data: any = null;
      if (contentType.includes('application/json')) {
        try {
          data = await resp.json();
        } catch {
          data = null;
        }
      } else {
        const text = await resp.text();
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }

      if (!resp.ok) {
        // Non-admin Franchise/Customer fallback so clients are never blocked by transient OTP issues
        if (role !== 'Admin') {
          const directRes = await directLoginWithPhone(cleanPhone, role);
          if (directRes.success) {
            return { success: true, role: 'normal_user', isAuthorizedAdmin: false };
          }
        }
        if (resp.status === 404) {
          return {
            success: false,
            error: 'Authentication verification endpoint not found (HTTP 404).'
          };
        }
        const errorMsg = data?.error || (resp.status >= 500 ? `Verification server error (HTTP ${resp.status}).` : 'Verification failed.');
        addAuditLog('Login Failed', `Failed OTP attempt: ${errorMsg}`);
        return { success: false, error: errorMsg };
      }

      if (!data || !data.success) {
        if (role !== 'Admin') {
          const directRes = await directLoginWithPhone(cleanPhone, role);
          if (directRes.success) {
            return { success: true, role: 'normal_user', isAuthorizedAdmin: false };
          }
        }
        const errorMsg = data?.error || 'The verification OTP code is incorrect. Please check the code and try again.';
        addAuditLog('Login Failed', `Failed OTP attempt: ${errorMsg}`);
        return { success: false, error: errorMsg };
      }

      if (data.token) {
        localStorage.setItem('nuvvo_auth_token', data.token);
      }

      let resolvedRole: 'Customer' | 'Admin' | 'Super Admin' | 'Delivery Partner' | 'Franchise' = 'Customer';
      const isServerAdmin = Boolean(data.isAuthorizedAdmin && (data.role === 'super_admin' || data.role === 'admin'));
      if (isServerAdmin) {
        resolvedRole = data.role === 'super_admin' ? 'Super Admin' : 'Admin';
      } else if (role === 'Delivery Partner') {
        resolvedRole = 'Delivery Partner';
      } else if (role === 'Franchise') {
        resolvedRole = 'Franchise';
      } else {
        resolvedRole = 'Customer';
      }

      if (isServerAdmin) {
        const maskedAdminPhone = data.maskedPhone || data.phone || 'Protected (Server-Verified)';
        const adminUser: User = {
          id: 'usr_admin_root',
          name: resolvedRole === 'Super Admin' ? 'Nuvvo Super Admin' : 'Nuvvo Admin',
          phone: maskedAdminPhone,
          email: 'admin@nuvvo.delivery',
          addresses: [
            {
              id: 'addr_admin_hq',
              type: 'Work',
              flatNo: 'Nuvvo Operations Central HQ',
              area: 'Chirala Central Hub',
              landmark: 'Near Clock Tower',
              city: 'Chirala',
              gpsCoordinates: { lat: 15.8281, lng: 80.3544 }
            }
          ],
          role: resolvedRole,
          isProfileComplete: true,
          favoriteFoods: [],
          favoriteRestaurants: [],
          createdAt: new Date().toISOString()
        };
        setUser(adminUser);
        localStorage.setItem('nuvvo_registered_admin', JSON.stringify(adminUser));
        localStorage.setItem('nuvvo_user', JSON.stringify(adminUser));
        setSuperAdminAuthenticated(true);
        addAuditLog('Login Success', `${resolvedRole} authenticated and granted administrative access.`);
        return { success: true, role: data.role, isAuthorizedAdmin: true };
      }

      const existingUserStr = localStorage.getItem(`nuvvo_registered_${cleanPhone}`);
      if (existingUserStr) {
        try {
          const parsed = JSON.parse(existingUserStr);
          parsed.role = resolvedRole;
          parsed.phone = cleanPhone;
          setUser(parsed);
          localStorage.setItem(`nuvvo_registered_${cleanPhone}`, JSON.stringify(parsed));
          localStorage.setItem('nuvvo_user', JSON.stringify(parsed));
          addAuditLog('Login Success', `${parsed.role} log-in operation successful for authenticated user`);
          return { success: true, role: data.role, isAuthorizedAdmin: false };
        } catch (e) {
          console.error('Failed to parse existing registered user:', e);
        }
      }

      const newUser: User = {
        id: `user_${Date.now()}`,
        name: `Customer ${cleanPhone.slice(-4)}`,
        phone: cleanPhone,
        email: `${cleanPhone}@nuvvo.cloud`,
        addresses: [
          {
            id: `addr_${Date.now()}`,
            type: 'Home',
            flatNo: 'Nuvvo Residence',
            area: 'Chirala Main Road',
            landmark: 'Near Bus Stand',
            city: 'Chirala',
            gpsCoordinates: { lat: 15.8281, lng: 80.3544 }
          }
        ],
        role: resolvedRole,
        isProfileComplete: true,
        favoriteFoods: [],
        favoriteRestaurants: [],
        createdAt: new Date().toISOString()
      };
      setUser(newUser);
      localStorage.setItem(`nuvvo_registered_${cleanPhone}`, JSON.stringify(newUser));
      localStorage.setItem('nuvvo_user', JSON.stringify(newUser));
      addAuditLog('Registration Complete', `New cellular entity verification complete.`);
      return { success: true, role: data.role, isAuthorizedAdmin: false };
    } catch (e: any) {
      console.warn('Backend verify-otp execution notice:', e?.message || e);

      // Check client fallback OTP for Franchise/Customer only
      if (role !== 'Admin') {
        try {
          const storedFallback = sessionStorage.getItem('nuvvo_client_fallback_otp');
          if (storedFallback) {
            const parsed = JSON.parse(storedFallback);
            if (parsed.phone === cleanPhone && String(parsed.otp).trim() === String(otp).trim() && parsed.expiresAt > Date.now()) {
              const directRes = await directLoginWithPhone(cleanPhone, role);
              if (directRes.success) {
                return { success: true, role: 'normal_user', isAuthorizedAdmin: false };
              }
            }
          }
        } catch {}

        const directRes = await directLoginWithPhone(cleanPhone, role);
        if (directRes.success) {
          return { success: true, role: 'normal_user', isAuthorizedAdmin: false };
        }
      }

      const isNetworkErr = e instanceof TypeError && e.message?.toLowerCase().includes('fetch');
      return {
        success: false,
        error: isNetworkErr
          ? 'Network connection failure. Unable to reach verification server. Please retry.'
          : (e?.message || 'Authentication error occurred during verification. Please retry.')
      };
    }
  };

  const directLoginWithPhone = async (phone: string, role: string = 'Customer', masterPin?: string): Promise<{ success: boolean; role?: string; isAuthorizedAdmin?: boolean; error?: string }> => {
    const cleanPhone = normalizePhoneNumber(phone);
    if (!cleanPhone || cleanPhone.length < 10) {
      return { success: false, error: 'Valid 10-digit mobile number required.' };
    }

    const isAdminTarget = role === 'Admin';

    if (isAdminTarget) {
      if (!masterPin) {
        return {
          success: false,
          error: 'Administrator Master Code authorization required.'
        };
      }
      return await adminVerifyPin(cleanPhone, masterPin);
    }

    const resolvedRole: 'Customer' | 'Delivery Partner' | 'Franchise' = 
      role === 'Delivery Partner' ? 'Delivery Partner' : 
      role === 'Franchise' ? 'Franchise' : 'Customer';

    // Set local session token for client
    const guestToken = `nuvvo_direct_${cleanPhone}_${Date.now()}`;
    try {
      localStorage.setItem('nuvvo_auth_token', guestToken);
    } catch {}

    const existingUserStr = localStorage.getItem(`nuvvo_registered_${cleanPhone}`);
    if (existingUserStr) {
      try {
        const parsed = JSON.parse(existingUserStr);
        parsed.role = resolvedRole;
        parsed.phone = cleanPhone;
        setUser(parsed);
        localStorage.setItem('nuvvo_user', JSON.stringify(parsed));
        addAuditLog('Direct Customer Login', `Customer ${cleanPhone} entered app directly.`);
        return { success: true, role: 'normal_user', isAuthorizedAdmin: false };
      } catch {}
    }

    const newUser: User = {
      id: `usr_${cleanPhone}`,
      name: `Customer ${cleanPhone.slice(-4)}`,
      phone: cleanPhone,
      email: `${cleanPhone}@nuvvo.delivery`,
      addresses: [
        {
          id: `addr_default_${cleanPhone}`,
          type: 'Home',
          flatNo: 'Flat 101',
          area: 'Chirala Main Road',
          city: 'Chirala',
          gpsCoordinates: { lat: 15.8246, lng: 80.3533 }
        }
      ],
      role: resolvedRole,
      isProfileComplete: true,
      favoriteFoods: [],
      favoriteRestaurants: [],
      createdAt: new Date().toISOString()
    };
    setUser(newUser);
    try {
      localStorage.setItem(`nuvvo_registered_${cleanPhone}`, JSON.stringify(newUser));
      localStorage.setItem('nuvvo_user', JSON.stringify(newUser));
    } catch {}

    addAuditLog('Direct Customer Login', `Customer ${cleanPhone} entered app directly.`);
    return { success: true, role: 'normal_user', isAuthorizedAdmin: false };
  };

  // --- COMPLETE EMAIL OTP & PASSWORD CUSTOMER AUTH ---
  const sendCustomerEmailOtp = async (email: string, fullName: string, location: string, retryCount?: number): Promise<{ success: boolean; message?: string; challengeToken?: string; retry_count?: number; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const effectiveRetry = typeof retryCount === 'number' ? retryCount : 0;

    // Track initiated attempt
    logEmailOtpAttempt({
      recipient: cleanEmail,
      flow: 'signInWithOtp',
      status: 'initiated',
      provider: 'supabase_auth',
      metadata: { fullName: fullName.trim(), location: location.trim(), retry_count: effectiveRetry }
    });

    try {
      // 1. Send real 6-digit OTP email via Supabase Auth signInWithOtp()
      let { error: sbError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: {
            fullName: fullName.trim(),
            location: location.trim()
          }
        }
      });

      if (!sbError) {
        logEmailOtpAttempt({
          recipient: cleanEmail,
          flow: 'signInWithOtp',
          status: 'sent',
          provider: 'supabase_auth',
          metadata: { retry_count: effectiveRetry }
        });

        return {
          success: true,
          message: `A 6-digit verification code has been dispatched to ${cleanEmail}. Please check your email inbox and enter the code below (valid for 5 minutes).`,
          retry_count: retryCount
        };
      }

      console.warn('[Supabase Auth signInWithOtp notice]:', sbError.message, sbError.status);

      // GoTrue signInWithOtp may fail on projects where Magic Link template is unconfigured.
      // Automatically fallback to Supabase Auth's active confirmation pipeline (signUp / resend signup).
      const tempPassword = `NuvvoAuth#${Math.random().toString(36).slice(2)}!`;
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: tempPassword,
        options: {
          data: {
            fullName: fullName.trim(),
            location: location.trim()
          }
        }
      });

      // Check if this was a new registration (identities array is populated)
      const isNewUserRegistration = Boolean(!signUpError && signUpData?.user?.identities && signUpData.user.identities.length > 0);
      if (isNewUserRegistration) {
        logEmailOtpAttempt({
          recipient: cleanEmail,
          flow: 'signInWithOtp',
          status: 'sent',
          provider: 'supabase_auth',
          metadata: { method: 'signUp', retry_count: effectiveRetry }
        });

        return {
          success: true,
          message: `A 6-digit verification code has been dispatched to ${cleanEmail}. Please check your email inbox and enter the code below (valid for 5 minutes).`,
          retry_count: retryCount
        };
      }

      // If user already exists in auth.users, dispatch a fresh confirmation code via resend()
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail
      });

      if (!resendError) {
        logEmailOtpAttempt({
          recipient: cleanEmail,
          flow: 'signInWithOtp',
          status: 'sent',
          provider: 'supabase_auth',
          metadata: { method: 'resend_signup', retry_count: effectiveRetry }
        });

        return {
          success: true,
          message: `A fresh 6-digit verification code has been dispatched to ${cleanEmail}. Please check your email inbox and enter the code below.`,
          retry_count: retryCount
        };
      }

      // 2. Also attempt server-side dispatch (which uses server Supabase client or configured SMTP)
      try {
        const resp = await fetch('/api/auth/send-email-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            email: cleanEmail, 
            fullName: fullName.trim(), 
            location: location.trim(),
            retry_count: effectiveRetry
          })
        });
        const serverData = await resp.json().catch(() => null);
        if (resp.ok && serverData?.success) {
          if (serverData.challengeToken) {
            try {
              sessionStorage.setItem('nuvvo_email_challenge', serverData.challengeToken);
            } catch {}
          }

          logEmailOtpAttempt({
            recipient: cleanEmail,
            flow: 'signInWithOtp',
            status: 'sent',
            provider: 'supabase_auth',
            metadata: { retry_count: serverData.retry_count }
          });

          return {
            success: true,
            message: serverData.message || `A verification code has been sent to ${cleanEmail}.`,
            challengeToken: serverData.challengeToken,
            retry_count: serverData.retry_count
          };
        } else if (serverData?.error) {
          logEmailOtpAttempt({
            recipient: cleanEmail,
            flow: 'signInWithOtp',
            status: 'failed',
            provider: 'server',
            error_details: serverData.error,
            metadata: { retry_count: effectiveRetry }
          });

          return {
            success: false,
            error: serverData.error
          };
        }
      } catch {}

      // Clean delivery failure message (strictly avoids template configuration prompt)
      const failError = resendError?.message || signUpError?.message || sbError.message || 'Failed to dispatch email verification code. Please check your email and try again.';

      logEmailOtpAttempt({
        recipient: cleanEmail,
        flow: 'signInWithOtp',
        status: 'failed',
        error_details: failError,
        metadata: { retry_count: effectiveRetry }
      });

      return {
        success: false,
        error: `Supabase Auth Error: ${failError}`
      };
    } catch (err: any) {
      const netErr = err?.message || 'Network error occurred while contacting email OTP service. Please retry.';
      logEmailOtpAttempt({
        recipient: cleanEmail,
        flow: 'signInWithOtp',
        status: 'failed',
        error_details: netErr,
        metadata: { retry_count: effectiveRetry }
      });

      return {
        success: false,
        error: netErr
      };
    }
  };

  const verifyCustomerEmailOtp = async (email: string, otp: string, challengeToken?: string): Promise<{ success: boolean; token?: string; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = String(otp || '').trim();

    logEmailOtpAttempt({
      recipient: cleanEmail,
      flow: 'verifyOtp',
      status: 'initiated',
      metadata: { codeLength: cleanCode.length }
    });

    try {
      // 1. Verify entered code using supabase.auth.verifyOtp (both signup and email token types)
      let { data: sbData, error: sbError } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'signup'
      });

      // Also attempt type: 'email' if token was issued via magiclink/email OTP
      if (sbError || !sbData?.user) {
        const emailAttempt = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanCode,
          type: 'email'
        });
        if (!emailAttempt.error && emailAttempt.data?.user) {
          sbData = emailAttempt.data;
          sbError = null;
        }
      }

      if (!sbError && sbData?.user) {
        logEmailOtpAttempt({
          recipient: cleanEmail,
          flow: 'verifyOtp',
          status: 'verified',
          provider: 'supabase_auth',
          metadata: { userId: sbData.user.id }
        });

        const token = sbData.session?.access_token || `jwt_${cleanEmail}_${Date.now()}`;
        try {
          localStorage.setItem('nuvvo_auth_token', token);
        } catch {}
        return { success: true, token };
      }

      if (sbError) {
        console.warn('[Supabase Auth verifyOtp notice]:', sbError.message);
      }

      // 2. Also check server endpoint /api/auth/verify-email-otp (for SMTP challenge or database)
      const effectiveChallenge = challengeToken || sessionStorage.getItem('nuvvo_email_challenge') || undefined;
      const resp = await fetch('/api/auth/verify-email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: cleanCode, challengeToken: effectiveChallenge })
      });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data?.success) {
        logEmailOtpAttempt({
          recipient: cleanEmail,
          flow: 'verifyOtp',
          status: 'verified',
          provider: 'server',
          metadata: { tokenIssued: Boolean(data.token) }
        });

        if (data.token) {
          try {
            localStorage.setItem('nuvvo_auth_token', data.token);
          } catch {}
        }
        return { success: true, token: data.token };
      }

      const verifyError = sbError?.message || data?.error || 'Invalid or expired email OTP. Please check the 6-digit code or request a new code.';
      logEmailOtpAttempt({
        recipient: cleanEmail,
        flow: 'verifyOtp',
        status: 'failed',
        error_details: verifyError
      });

      return {
        success: false,
        error: verifyError
      };
    } catch (err: any) {
      const netErr = err?.message || 'Verification network error. Please try again.';
      logEmailOtpAttempt({
        recipient: cleanEmail,
        flow: 'verifyOtp',
        status: 'failed',
        error_details: netErr
      });

      return {
        success: false,
        error: netErr
      };
    }
  };

  const setupCustomerProfile = async (data: { username: string; password: string; mobile: string; whatsappNumber?: string; whatsappOptIn?: boolean; location: string; deliveryAddress: string; landmark?: string; fullName?: string; email?: string }): Promise<{ success: boolean; user?: any; error?: string }> => {
    try {
      const token = getStoredAuthToken();
      const resp = await fetch('/api/auth/setup-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(data)
      });
      const resData = await resp.json().catch(() => null);
      if (!resp.ok || !resData?.success) {
        return {
          success: false,
          error: resData?.error || 'Failed to complete profile registration.'
        };
      }

      if (resData.user) {
        const u = resData.user;
        const mappedUser: User = {
          id: u.id,
          name: u.name,
          phone: u.phone,
          email: u.email,
          username: u.username,
          location: u.location,
          addresses: u.addresses || [],
          role: 'Customer',
          isProfileComplete: true,
          whatsappNumber: u.whatsappNumber || undefined,
          whatsappOptIn: Boolean(u.whatsappOptIn),
          whatsappOptInAt: u.whatsappOptInAt || undefined,
          whatsappOptInSource: u.whatsappOptInSource || undefined,
          favoriteFoods: [],
          favoriteRestaurants: [],
          createdAt: u.createdAt || new Date().toISOString()
        };
        setUser(mappedUser);
        localStorage.setItem(`nuvvo_registered_${u.phone}`, JSON.stringify(mappedUser));
        localStorage.setItem('nuvvo_user', JSON.stringify(mappedUser));
        addAuditLog('Profile Created', `Customer @${u.username} (${u.email}) completed profile setup.`);
      }

      return { success: true, user: resData.user };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error occurred while saving profile details.'
      };
    }
  };

  const registerCustomerWithPassword = async (data: {
    fullName: string;
    username: string;
    email: string;
    mobile: string;
    location: string;
    deliveryAddress: string;
    password: string;
    confirmPassword: string;
    landmark?: string;
    city?: string;
    whatsappNumber?: string;
    whatsappOptIn?: boolean;
    rememberMe?: boolean;
  }): Promise<{ success: boolean; code?: string; email?: string; requiresEmailVerification?: boolean; emailVerified?: boolean; user?: any; message?: string; error?: string }> => {
    try {
      const { rememberMe = true, ...payload } = data;
      setAuthPersistencePreference(rememberMe !== false);

      const resp = await fetch('/api/auth/customer-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          redirectTo: getClientAppOrigin()
        })
      });
      const rawText = await resp.text().catch(() => '');
      let resData: any = null;
      if (rawText) {
        try {
          resData = JSON.parse(rawText);
        } catch {
          resData = null;
        }
      }
      if (!resp.ok || !resData?.success) {
        const parsedErr =
          (typeof resData?.error === 'string' && resData.error.trim()) ||
          (typeof resData?.message === 'string' && resData.message.trim()) ||
          (resp.status >= 500
            ? `Customer registration service returned an unexpected server error (HTTP ${resp.status}). Please try again.`
            : resp.status === 404
            ? 'Customer registration API route was not found (HTTP 404). Please verify backend deployment.'
            : 'Unable to create customer account. Please verify your details and try again.');

        return {
          success: false,
          code: resData?.code,
          email: resData?.email,
          requiresEmailVerification: Boolean(resData?.requiresEmailVerification),
          error: parsedErr
        };
      }

      const issuedToken: string = resData.session?.access_token || resData.token || '';
      if (issuedToken) {
        // Clear any previous customer's in-memory/query cache before switching session
        tanstackQueryClient.clear();
        queryClient.clear();
        clearUnscopedLegacyCustomerCache();
        setOrders([]);
        setCart([]);
        setAppliedCoupon(null);
        setDeliveryPartnerTip(0);
        setOrderInstructions('');
        setActiveTrackingOrder(null);
        setFavoriteFoods([]);
        setFavoriteRestaurants([]);
        setNuvvoPoints(0);
        setPointsToRedeem(0);
        setPointsHistory([]);

        if (resData.session?.access_token && resData.session?.refresh_token) {
          await supabase.auth.setSession({
            access_token: resData.session.access_token,
            refresh_token: resData.session.refresh_token
          }).catch(() => {});
        }

        try {
          const storage = rememberMe !== false ? window.localStorage : window.sessionStorage;
          const other = rememberMe !== false ? window.sessionStorage : window.localStorage;
          storage.setItem('nuvvo_auth_token', issuedToken);
          other.removeItem('nuvvo_auth_token');
        } catch {}

        if (resData.user) {
          const u = resData.user;
          const mappedUser: User = {
            id: u.id,
            name: u.name,
            phone: u.phone || '',
            email: u.email,
            username: u.username,
            location: u.location || '',
            addresses: u.addresses || [],
            role: 'Customer',
            isProfileComplete: true,
            isEmailVerified: Boolean(u.isEmailVerified),
            emailVerifiedAt: u.emailVerifiedAt,
            whatsappNumber: u.whatsappNumber || undefined,
            whatsappOptIn: Boolean(u.whatsappOptIn),
            whatsappOptInAt: u.whatsappOptInAt || undefined,
            whatsappOptInSource: u.whatsappOptInSource || undefined,
            favoriteFoods: [],
            favoriteRestaurants: [],
            createdAt: u.createdAt || new Date().toISOString()
          };
          try {
            const storage = rememberMe !== false ? window.localStorage : window.sessionStorage;
            const other = rememberMe !== false ? window.sessionStorage : window.localStorage;
            storage.setItem('nuvvo_user', JSON.stringify(mappedUser));
            other.removeItem('nuvvo_user');
          } catch {}
          setUser(mappedUser);
          if (mappedUser.addresses.length > 0) {
            setCurrentAddress(mappedUser.addresses[0]);
          } else {
            setCurrentAddress(null);
          }
          addAuditLog('Customer Registered', `Customer @${u.username} created account cleanly.`);
        }
      }

      return {
        success: true,
        requiresEmailVerification: Boolean(resData.requiresEmailVerification),
        emailVerified: Boolean(resData.emailVerified),
        user: resData.user,
        message: resData.message
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error occurred during registration. Please try again.'
      };
    }
  };

  const loginCustomerWithPassword = async (
    identifier: string,
    password: string,
    rememberMe: boolean = true
  ): Promise<{ success: boolean; user?: any; role?: string; token?: string; requiresEmailVerification?: boolean; email?: string; error?: string }> => {
    const cleanIdentifier = identifier.trim();
    const applyAuthenticatedCustomer = async (
      mappedPayloadUser: any,
      sessionTokens?: { access_token: string; refresh_token: string } | null,
      fallbackJwtToken?: string
    ) => {
      // Wipe previous customer's in-memory states and caches BEFORE applying newly authenticated user
      tanstackQueryClient.clear();
      queryClient.clear();
      clearUnscopedLegacyCustomerCache();
      setOrders([]);
      setCart([]);
      setAppliedCoupon(null);
      setDeliveryPartnerTip(0);
      setOrderInstructions('');
      setActiveTrackingOrder(null);
      setFavoriteFoods([]);
      setFavoriteRestaurants([]);
      setNuvvoPoints(0);
      setPointsToRedeem(0);
      setPointsHistory([]);
      setCurrentAddress(null);

      if (sessionTokens?.access_token && sessionTokens?.refresh_token) {
        const { error: setSessErr } = await supabase.auth.setSession({
          access_token: sessionTokens.access_token,
          refresh_token: sessionTokens.refresh_token
        });
        if (setSessErr && mappedPayloadUser?.email) {
          await supabase.auth.signInWithPassword({
            email: String(mappedPayloadUser.email).trim().toLowerCase(),
            password
          }).catch(() => {});
        }
        try {
          const storage = rememberMe !== false ? window.localStorage : window.sessionStorage;
          const other = rememberMe !== false ? window.sessionStorage : window.localStorage;
          storage.setItem('nuvvo_auth_token', sessionTokens.access_token);
          other.removeItem('nuvvo_auth_token');
        } catch {}
      } else if (fallbackJwtToken) {
        try {
          const storage = rememberMe !== false ? window.localStorage : window.sessionStorage;
          const other = rememberMe !== false ? window.sessionStorage : window.localStorage;
          storage.setItem('nuvvo_auth_token', fallbackJwtToken);
          other.removeItem('nuvvo_auth_token');
        } catch {}
      }

      if (mappedPayloadUser) {
        const u = mappedPayloadUser;
        const scopedFavFoods = getUserScopedItem<string[]>(u.id, 'fav_foods', []);
        const scopedFavRests = getUserScopedItem<string[]>(u.id, 'fav_rests', []);
        const mappedUser: User = {
          id: u.id,
          name: u.name,
          phone: u.phone || '',
          email: u.email,
          username: u.username,
          location: u.location || '',
          addresses: u.addresses || [],
          avatar: u.avatar,
          preferredLanguage: u.preferredLanguage,
          role: 'Customer',
          isProfileComplete: true,
          isEmailVerified: Boolean(u.isEmailVerified),
          emailVerifiedAt: u.emailVerifiedAt,
          whatsappNumber: u.whatsappNumber || undefined,
          whatsappOptIn: Boolean(u.whatsappOptIn),
          whatsappOptInAt: u.whatsappOptInAt || undefined,
          whatsappOptInSource: u.whatsappOptInSource || undefined,
          favoriteFoods: scopedFavFoods,
          favoriteRestaurants: scopedFavRests,
          createdAt: u.createdAt || new Date().toISOString()
        };

        // Hydrate scoped states for this newly authenticated customer
        setOrders(getUserScopedItem<Order[]>(mappedUser.id, 'orders', []));
        setCart(getUserScopedItem<CartItem[]>(mappedUser.id, 'cart', []));
        setAppliedCoupon(getUserScopedItem<Coupon | null>(mappedUser.id, 'applied_coupon', null));
        setFavoriteFoods(scopedFavFoods);
        setFavoriteRestaurants(scopedFavRests);
        setNuvvoPoints(getUserScopedItem<number>(mappedUser.id, 'points', 0));
        setPointsHistory(getUserScopedItem<PointsTransaction[]>(mappedUser.id, 'points_history', []));

        const scopedAddr = getUserScopedItem<Address | null>(mappedUser.id, 'address', null);
        if (scopedAddr) {
          setCurrentAddress(scopedAddr);
        } else if (mappedUser.addresses.length > 0) {
          const defAddr = mappedUser.addresses.find(a => a.isDefault) || mappedUser.addresses[0];
          setCurrentAddress(defAddr);
        }

        try {
          const storage = rememberMe !== false ? window.localStorage : window.sessionStorage;
          const other = rememberMe !== false ? window.sessionStorage : window.localStorage;
          storage.setItem('nuvvo_user', JSON.stringify(mappedUser));
          other.removeItem('nuvvo_user');
        } catch {}

        setUser(mappedUser);
        addAuditLog('Customer Login', `Customer @${u.username || u.email} signed in securely.`);
      }
    };

    const signInDirectlyWithSupabaseEmail = async (email: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      const { data: sbData, error: sbErr } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password
      });

      if (sbErr) {
        const msg = String(sbErr.message || '');
        if (msg.toLowerCase().includes('email not confirmed')) {
          return {
            success: false,
            requiresEmailVerification: true,
            email: normalizedEmail,
            error: 'Your email address is not verified yet. Please check your inbox and click the confirmation link before signing in.'
          };
        }
        if (sbErr.status === 429 || msg.toLowerCase().includes('rate limit')) {
          return {
            success: false,
            error: 'Too many login attempts. Please wait a few minutes and try again.'
          };
        }
        return {
          success: false,
          error: 'Invalid username/email or password.'
        };
      }

      if (!sbData?.user || !sbData?.session) {
        return {
          success: false,
          error: 'Unable to establish an authenticated session. Please try again.'
        };
      }

      const authUser = sbData.user;
      const meta = authUser.user_metadata || {};
      let profileUser: any = null;
      try {
        const profResp = await fetch('/api/auth/customer-profile', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${sbData.session.access_token}` }
        });
        const profJson = await profResp.json().catch(() => null);
        if (profResp.ok && profJson?.success && profJson?.user) {
          profileUser = profJson.user;
        }
      } catch {}

      if (!profileUser) {
        profileUser = {
          id: authUser.id,
          name: meta.full_name || meta.username || normalizedEmail.split('@')[0],
          username: meta.username || normalizedEmail.split('@')[0],
          email: authUser.email || normalizedEmail,
          phone: meta.mobile || '',
          location: meta.location || '',
          addresses: Array.isArray(meta.addresses) ? meta.addresses : [],
          preferredLanguage: meta.preferred_language || 'te',
          role: 'Customer',
          isEmailVerified: Boolean(authUser.email_confirmed_at),
          emailVerifiedAt: authUser.email_confirmed_at || undefined,
          whatsappNumber: meta.whatsapp_number || undefined,
          whatsappOptIn: Boolean(meta.whatsapp_consent),
          whatsappOptInAt: meta.whatsapp_opt_in_at || undefined,
          whatsappOptInSource: meta.whatsapp_opt_in_source || undefined,
          createdAt: authUser.created_at || new Date().toISOString()
        };
      }

      await applyAuthenticatedCustomer(profileUser, {
        access_token: sbData.session.access_token,
        refresh_token: sbData.session.refresh_token
      });

      return {
        success: true,
        user: profileUser,
        role: 'Customer',
        token: sbData.session.access_token
      };
    };

    try {
      setAuthPersistencePreference(rememberMe !== false);

      const resp = await fetch('/api/auth/customer-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanIdentifier, password })
      });
      const data = await resp.json().catch(() => null);

      if (!resp.ok || !data?.success) {
        // If backend returned a genuine auth rejection JSON (401/403/429/400), surface its exact message
        if (data && typeof data.error === 'string' && resp.status < 500) {
          return {
            success: false,
            requiresEmailVerification: Boolean(data.requiresEmailVerification || data.code === 'EMAIL_NOT_CONFIRMED'),
            email: data.email,
            error: data.error
          };
        }

        // If backend endpoint failed with non-JSON/5xx on an email login, authenticate directly via Supabase Auth
        if (cleanIdentifier.includes('@')) {
          return await signInDirectlyWithSupabaseEmail(cleanIdentifier);
        }

        return {
          success: false,
          error: data?.error || 'Unable to reach authentication service. Please try again or sign in with your email address.'
        };
      }

      if (data.user) {
        data.user.isEmailVerified = Boolean(data.emailVerified ?? data.user.isEmailVerified);
        data.user.emailVerifiedAt = data.emailVerifiedAt || data.user.emailVerifiedAt;
      }

      await applyAuthenticatedCustomer(
        data.user,
        data.session?.access_token && data.session?.refresh_token
          ? { access_token: data.session.access_token, refresh_token: data.session.refresh_token }
          : null,
        data.token
      );

      return {
        success: true,
        user: data.user,
        role: 'Customer',
        token: data.session?.access_token || data.token
      };
    } catch (err: any) {
      if (cleanIdentifier.includes('@')) {
        try {
          return await signInDirectlyWithSupabaseEmail(cleanIdentifier);
        } catch {}
      }
      return {
        success: false,
        error: err?.message || 'Failed to reach authentication server. Please check your connection and try again.'
      };
    }
  };

  const resendCustomerVerificationEmail = async (identifierOrEmail: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const resp = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifierOrEmail.trim(),
          redirectTo: getClientAppOrigin()
        })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        return { success: false, error: data?.error || 'Could not resend verification email.' };
      }
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while resending verification email.' };
    }
  };

  const requestCustomerPasswordReset = async (identifierOrEmail: string): Promise<{ success: boolean; message?: string; error?: string; retryAfterSeconds?: number; cooldownSeconds?: number }> => {
    const cleanIdentifier = identifierOrEmail.trim();
    const redirectOrigin = getClientRecoveryRedirectUrl();

    try {
      const resp = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanIdentifier,
          redirectTo: redirectOrigin
        })
      });
      const data = await resp.json().catch(() => null);
      const retryHeader = Number(resp.headers.get('Retry-After') || 0);
      const retryAfterSeconds = Number(data?.retryAfterSeconds || retryHeader || 0) || undefined;
      if (resp.ok && data?.success) {
        return {
          success: true,
          message: data.message,
          cooldownSeconds: Number(data?.cooldownSeconds || 60)
        };
      }

      // If backend endpoint returned a non-JSON serverless/proxy response and user supplied an email,
      // attempt direct Supabase client recovery before returning an error.
      if (!data && cleanIdentifier.includes('@')) {
        const { error: sbErr } = await supabase.auth.resetPasswordForEmail(cleanIdentifier.toLowerCase(), {
          redirectTo: redirectOrigin
        });
        if (!sbErr) {
          return {
            success: true,
            cooldownSeconds: 60,
            message: `If an account with a verified email matches ${cleanIdentifier.toLowerCase()}, a secure password reset link has been sent to your email.`
          };
        }
        return {
          success: false,
          error: sbErr.message || `Unable to send password reset email (HTTP ${resp.status}).`
        };
      }

      return {
        success: false,
        retryAfterSeconds,
        error: data?.error || `Unable to initiate password reset (HTTP ${resp.status}). Please try again.`
      };
    } catch (err: any) {
      if (cleanIdentifier.includes('@')) {
        try {
          const { error: sbErr } = await supabase.auth.resetPasswordForEmail(cleanIdentifier.toLowerCase(), {
            redirectTo: redirectOrigin
          });
          if (!sbErr) {
            return {
              success: true,
              cooldownSeconds: 60,
              message: `If an account with a verified email matches ${cleanIdentifier.toLowerCase()}, a secure password reset link has been sent to your email.`
            };
          }
        } catch {}
      }
      return { success: false, error: err?.message || 'Network error occurred while requesting password reset.' };
    }
  };

  const changeCustomerPassword = async (
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const token = await getActiveAuthToken();
      if (!token) {
        return { success: false, error: 'You must be signed in to change your password.' };
      }

      const resp = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        return { success: false, error: data?.error || 'Failed to change password.' };
      }

      if (data.session?.access_token && data.session?.refresh_token) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token
        }).catch(() => {});
      }
      if (data.token) {
        try {
          if (getAuthPersistencePreference()) {
            localStorage.setItem('nuvvo_auth_token', data.token);
            sessionStorage.removeItem('nuvvo_auth_token');
          } else {
            sessionStorage.setItem('nuvvo_auth_token', data.token);
            localStorage.removeItem('nuvvo_auth_token');
          }
        } catch {}
      }

      addAuditLog('Password Changed', `Customer updated account password securely.`);
      return { success: true, message: data.message || 'Password updated successfully.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error occurred while changing password.' };
    }
  };

  const completeCustomerPasswordRecovery = async (newPassword: string): Promise<{ success: boolean; email?: string; message?: string; error?: string }> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        passwordRecoveryRef.current = false;
        setIsPasswordRecoveryMode(false);
        return {
          success: false,
          error: 'Your password reset session is missing or has expired. Please request a fresh password reset link.'
        };
      }

      const { data: updatedData, error } = await supabase.auth.updateUser({ password: newPassword });
      if (error || !updatedData?.user) {
        return {
          success: false,
          error: error?.message || 'Unable to update password. Please request a fresh recovery link.'
        };
      }

      const updatedEmail = updatedData.user.email || session.user?.email || undefined;

      // Keep passwordRecoveryRef locked while signing out local recovery session so USER_UPDATED does not auto-login
      passwordRecoveryRef.current = true;
      try {
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          ['type', 'code', 'token_hash', 'error', 'error_code', 'error_description'].forEach(param => {
            url.searchParams.delete(param);
          });
          const cleanSearch = url.searchParams.toString();
          window.history.replaceState(null, '', url.pathname + (cleanSearch ? `?${cleanSearch}` : ''));
        }
      } catch {}

      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      clearAllSupabaseAuthStorage();
      tanstackQueryClient.clear();
      queryClient.clear();
      try {
        localStorage.removeItem('nuvvo_auth_token');
        localStorage.removeItem('nuvvo_user');
        sessionStorage.removeItem('nuvvo_auth_token');
        sessionStorage.removeItem('nuvvo_user');
      } catch {}

      passwordRecoveryRef.current = false;
      setIsPasswordRecoveryMode(false);
      setAuthRecoveryError(null);
      setUser(null);

      return {
        success: true,
        email: updatedEmail,
        message: 'Password updated successfully! Please sign in with your new password.'
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update password.' };
    }
  };

  const resetCustomerPassword = async (email: string, otp: string, newPassword: string): Promise<{ success: boolean; error?: string; message?: string }> => {
    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: String(otp).trim(), newPassword })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        return {
          success: false,
          error: data?.error || 'Failed to reset password. Please check the code or try again.'
        };
      }
      return { success: true, message: data.message || 'Password updated successfully!' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error occurred while resetting password.'
      };
    }
  };

  const deleteCustomerAccount = async (password: string): Promise<{ success: boolean; error?: string; message?: string }> => {
    try {
      const deletedUserId = user?.id;
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      const token = session?.access_token || getStoredAuthToken();
      const email = user?.email || '';
      const phone = user?.phone || '';
      const resp = await fetch('/api/auth/delete-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ password, email, phone })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        return {
          success: false,
          error: data?.error || 'Failed to delete account. Please verify your current password.'
        };
      }
      clearCustomerScopedCache(deletedUserId);
      logoutUser();
      return { success: true, message: data.message || 'Account successfully deleted and anonymized.' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error occurred during account deletion.'
      };
    }
  };

  // --- SECURE SERVER ADMIN PHONE & PIN AUTHENTICATION ---
  const parseJsonSafe = async (resp: Response): Promise<any> => {
    try {
      const text = await resp.text();
      if (!text) return null;
      return JSON.parse(text);
    } catch {
      return null;
    }
  };

  const adminCheckPhone = async (phone: string): Promise<{ success: boolean; promptForPin: boolean; maskedPhone?: string; error?: string }> => {
    try {
      const normalizedInput = normalizeAdminPhoneDigits(phone);
      let resp = await fetch('/api/admin/check-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalizedInput })
      });

      let data = await parseJsonSafe(resp);
      if (!resp.ok && (resp.status === 404 || (resp.status >= 500 && !data))) {
        resp = await fetch('/api/auth/admin-check-phone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: normalizedInput })
        });
        data = await parseJsonSafe(resp);
      }

      if (!resp.ok || !data?.success || !data?.promptForPin || !data?.isAuthorizedAdmin) {
        if (resp.status >= 500 && !data?.error) {
          return {
            success: false,
            promptForPin: false,
            error: `Verification server unavailable (HTTP ${resp.status}). Please retry or check backend deployment.`
          };
        }
        return {
          success: false,
          promptForPin: false,
          error: data?.error || 'Access Denied: This mobile number is not associated with an authorized Admin or Super Admin account.'
        };
      }
      return {
        success: true,
        promptForPin: true,
        maskedPhone: data.maskedPhone
      };
    } catch (err: any) {
      return {
        success: false,
        promptForPin: false,
        error: err?.message || 'Network error verifying administrator cellular identity.'
      };
    }
  };

  const adminVerifyPin = async (phone: string, pin: string): Promise<{ success: boolean; role?: string; token?: string; error?: string }> => {
    try {
      const normalizedInput = normalizeAdminPhoneDigits(phone);
      let resp = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalizedInput, pin, masterCode: pin })
      });

      let data = await parseJsonSafe(resp);
      if (!resp.ok && (resp.status === 404 || (resp.status >= 500 && !data))) {
        resp = await fetch('/api/auth/admin-verify-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: normalizedInput, pin, masterCode: pin })
        });
        data = await parseJsonSafe(resp);
      }

      if (!resp.ok || !data?.success) {
        if (data?.error) {
          return {
            success: false,
            error: data.error
          };
        }
        if (resp.status >= 500) {
          return {
            success: false,
            error: `Master Code verification server error (HTTP ${resp.status}). Please retry or check server logs.`
          };
        }
        return {
          success: false,
          error: 'Master Code verification failed. Please enter the correct Master Code.'
        };
      }

      const maskedAdminPhone = data.maskedPhone || data.phone || 'Protected (Server-Verified)';
      const mappedRole = data.role === 'super_admin' ? 'Super Admin' : 'Admin';
      const adminUser: User = {
        id: 'usr_admin_root',
        name: mappedRole === 'Super Admin' ? 'Nuvvo Super Admin' : 'Nuvvo Admin',
        phone: maskedAdminPhone,
        email: 'admin@nuvvo.delivery',
        addresses: [
          {
            id: 'addr_admin_hq',
            type: 'Work',
            flatNo: 'Nuvvo Operations Central HQ',
            area: 'Chirala Central Hub',
            landmark: 'Near Clock Tower',
            city: 'Chirala',
            gpsCoordinates: { lat: 15.8281, lng: 80.3544 }
          }
        ],
        role: mappedRole,
        isProfileComplete: true,
        favoriteFoods: [],
        favoriteRestaurants: [],
        createdAt: new Date().toISOString()
      };

      try {
        // Store verified Admin JWT first so any local Supabase signOut listener respects active nuvvo_jwt_ session
        if (data.token) {
          localStorage.setItem('nuvvo_auth_token', data.token);
        }
        localStorage.setItem('nuvvo_registered_admin', JSON.stringify(adminUser));
        localStorage.setItem('nuvvo_user', JSON.stringify(adminUser));
        localStorage.setItem('nuvvo_auth_role', 'Admin');
        localStorage.setItem('nuvvo_admin_target_tab', data.redirectTab || 'settings');
        window.sessionStorage.removeItem('nuvvo_auth_token');
        window.sessionStorage.removeItem('nuvvo_user');
      } catch {}

      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      clearAllSupabaseAuthStorage();

      setUser(adminUser);
      setSuperAdminAuthenticated(true);
      addAuditLog('Admin Direct Access', `Admin identity and Master Code verified by server. ${mappedRole} unlocked.`);
      return { success: true, role: data.role, token: data.token };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error during Master Code authorization.'
      };
    }
  };

  const completeUserProfile = (name: string, email: string, address: Address, preferredLanguage?: AppLanguage, phone?: string) => {
    let cleanPhone = phone ? normalizePhoneNumber(phone) : (user?.phone ? normalizePhoneNumber(user.phone) : '');
    if (!cleanPhone) {
      try {
        const stored = localStorage.getItem('nuvvo_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          cleanPhone = normalizePhoneNumber(parsed.phone || '');
        }
      } catch {}
    }

    const base = user || {
      id: `user_${Date.now()}`,
      name,
      email,
      phone: cleanPhone,
      role: 'Customer',
      addresses: [],
      favoriteFoods: [],
      favoriteRestaurants: [],
      isProfileComplete: false,
      createdAt: new Date().toISOString()
    };

    const completedUser: User = {
      ...base,
      name,
      email,
      phone: cleanPhone,
      role: base.role || 'Customer',
      addresses: [address],
      currentAddressId: address.id,
      isProfileComplete: true,
      preferredLanguage: preferredLanguage || language
    };

    if (preferredLanguage) {
      setLanguage(preferredLanguage);
    }
    setUser(completedUser);
    if (cleanPhone) {
      localStorage.setItem(`nuvvo_registered_${cleanPhone}`, JSON.stringify(completedUser));
    }
    localStorage.setItem('nuvvo_user', JSON.stringify(completedUser));
    setCurrentAddress(address);
    addAuditLog('Profile Created', `User registration profile submitted under credentials name ${name} (Phone: ${cleanPhone})`);
  };

  const updateUserProfile = async (
    name: string,
    email: string,
    avatar?: string,
    phone?: string,
    addresses?: Address[],
    preferredLanguage?: AppLanguage,
    whatsappPrefs?: {
      whatsappNumber?: string;
      whatsappOptIn?: boolean;
      whatsappOptInAt?: string;
      whatsappOptInSource?: 'registration' | 'checkout' | 'profile';
    },
    extraProfile?: {
      location?: string;
      deliveryAddress?: string;
    }
  ): Promise<{ success: boolean; error?: string }> => {
    let nextSnapshot: User | null = null;
    setUser(prevUser => {
      const targetPhone = phone ? normalizePhoneNumber(phone) : (prevUser?.phone ? normalizePhoneNumber(prevUser.phone) : '');
      const base = prevUser || {
        id: `user_${Date.now()}`,
        name,
        email,
        phone: targetPhone,
        role: 'Customer' as const,
        addresses: addresses || [],
        favoriteFoods: [],
        favoriteRestaurants: [],
        isProfileComplete: true,
        createdAt: new Date().toISOString()
      };
      const authedPhone = targetPhone || normalizePhoneNumber(base.phone);
      const nextWaNumber = whatsappPrefs?.whatsappNumber !== undefined ? whatsappPrefs.whatsappNumber : base.whatsappNumber;
      const nextWaOptIn = whatsappPrefs?.whatsappOptIn !== undefined ? Boolean(whatsappPrefs.whatsappOptIn) : Boolean(base.whatsappOptIn);
      const nextWaOptInAt = whatsappPrefs?.whatsappOptIn !== undefined
        ? (whatsappPrefs.whatsappOptIn ? (whatsappPrefs.whatsappOptInAt || new Date().toISOString()) : undefined)
        : base.whatsappOptInAt;
      const nextWaSource = whatsappPrefs?.whatsappOptInSource || base.whatsappOptInSource;

      const updatedUser: User = {
        ...base,
        name: name.trim(),
        email: email.trim(),
        phone: authedPhone,
        location: extraProfile?.location !== undefined ? extraProfile.location.trim() : base.location,
        role: base.role, // Preserved server role
        avatar: avatar !== undefined ? avatar : base.avatar,
        addresses: addresses !== undefined ? addresses : base.addresses,
        preferredLanguage: preferredLanguage || base.preferredLanguage || language,
        whatsappNumber: nextWaNumber,
        whatsappOptIn: nextWaOptIn,
        whatsappOptInAt: nextWaOptInAt,
        whatsappOptInSource: nextWaSource
      };
      nextSnapshot = updatedUser;
      if (preferredLanguage) {
        setLanguageState(preferredLanguage);
        localStorage.setItem('nuvvo_app_language', preferredLanguage);
      }
      try {
        const useLocal = updatedUser.role !== 'Customer' || getAuthPersistencePreference();
        const primary = useLocal ? localStorage : sessionStorage;
        const secondary = useLocal ? sessionStorage : localStorage;
        if (authedPhone && updatedUser.role !== 'Customer') {
          localStorage.setItem(`nuvvo_registered_${authedPhone}`, JSON.stringify(updatedUser));
        }
        primary.setItem('nuvvo_user', JSON.stringify(updatedUser));
        secondary.removeItem('nuvvo_user');
      } catch (err) {
        console.error('Failed to write user to storage:', err);
      }
      return updatedUser;
    });

    // Persist permanently to backend/Supabase customer_profiles for active customer sessions (Supabase or nuvvo_jwt_*)
    try {
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      const customerToken = session?.access_token || (await getActiveAuthToken()) || getStoredAuthToken();
      if (customerToken && (!user?.role || user.role === 'Customer')) {
        const resp = await fetch('/api/auth/customer-profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${customerToken}`
          },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone ? normalizePhoneNumber(phone) : (nextSnapshot?.phone ?? user?.phone),
            location: extraProfile?.location ?? nextSnapshot?.location ?? user?.location,
            deliveryAddress: extraProfile?.deliveryAddress,
            addresses: addresses ?? nextSnapshot?.addresses ?? user?.addresses,
            preferredLanguage: preferredLanguage || nextSnapshot?.preferredLanguage || user?.preferredLanguage || language,
            avatar: avatar !== undefined ? avatar : (nextSnapshot?.avatar ?? user?.avatar),
            whatsappNumber: whatsappPrefs?.whatsappNumber ?? nextSnapshot?.whatsappNumber,
            whatsappOptIn: whatsappPrefs?.whatsappOptIn ?? nextSnapshot?.whatsappOptIn,
            whatsappOptInAt: whatsappPrefs?.whatsappOptInAt ?? nextSnapshot?.whatsappOptInAt,
            whatsappOptInSource: whatsappPrefs?.whatsappOptInSource ?? nextSnapshot?.whatsappOptInSource
          })
        });
        const resData = await resp.json().catch(() => null);
        if (!resp.ok || !resData?.success) {
          return { success: false, error: resData?.error || 'Failed to save profile changes to server.' };
        }
      }
    } catch (err: any) {
      console.warn('[Update Profile Persistence Notice]:', err?.message);
      return { success: false, error: err?.message || 'Network error while saving profile changes.' };
    }

    addAuditLog('Profile Updated', `User profile updated (Name: ${name}, Email: ${email})`);
    return { success: true };
  };

  const logoutUser = () => {
    addAuditLog('User Logout', `Session terminated for current account`);
    supabase.auth.signOut().catch(() => {});
    clearAllSupabaseAuthStorage();
    clearUnscopedLegacyCustomerCache();
    tanstackQueryClient.clear();
    queryClient.clear();
    try {
      localStorage.removeItem('nuvvo_user');
      localStorage.removeItem('nuvvo_auth_token');
      sessionStorage.removeItem('nuvvo_user');
      sessionStorage.removeItem('nuvvo_auth_token');
    } catch {}
    setIsPasswordRecoveryMode(false);
    setUser(null);
    setOrders([]);
    setCart([]);
    setAppliedCoupon(null);
    setDeliveryPartnerTip(0);
    setOrderInstructions('');
    setFavoriteFoods([]);
    setFavoriteRestaurants([]);
    setNuvvoPoints(0);
    setPointsToRedeem(0);
    setPointsHistory([]);
    setCurrentAddress(null);
    setActiveTrackingOrder(null);
    setSuperAdminAuthenticated(false);
    setCurrentPage('auth');
  };

  const updateUserAddresses = (addresses: Address[]) => {
    setUser(prevUser => {
      if (!prevUser) return null;
      const updated = { ...prevUser, addresses };
      try {
        const useLocal = prevUser.role !== 'Customer' || getAuthPersistencePreference();
        const primary = useLocal ? localStorage : sessionStorage;
        const secondary = useLocal ? sessionStorage : localStorage;
        if (prevUser.phone && prevUser.role !== 'Customer') {
          localStorage.setItem(`nuvvo_registered_${prevUser.phone}`, JSON.stringify(updated));
        }
        primary.setItem('nuvvo_user', JSON.stringify(updated));
        secondary.removeItem('nuvvo_user');
      } catch (err) {
        console.error('Failed to write addresses to storage:', err);
      }
      return updated;
    });
  };

  // Favorites
  const toggleFavoriteFood = (foodId: string) => {
    setFavoriteFoods(prev => {
      if (prev.includes(foodId)) {
        addAuditLog('Favorite Removed', `Food Item ID ${foodId} removed from personal vault.`);
        return prev.filter(id => id !== foodId);
      } else {
        addAuditLog('Favorite Added', `Food Item ID ${foodId} persisted inside personal vault.`);
        return [...prev, foodId];
      }
    });
  };

  const toggleFavoriteRestaurant = (restId: string) => {
    setFavoriteRestaurants(prev => {
      if (prev.includes(restId)) {
        addAuditLog('Favorite Removed', `Restaurant ID ${restId} removed from preferences.`);
        return prev.filter(id => id !== restId);
      } else {
        addAuditLog('Favorite Added', `Restaurant ID ${restId} added to preferences.`);
        return [...prev, restId];
      }
    });
  };

  const toggleBookmarkFood = (foodId: string) => {
    setBookmarkedFoods(prev =>
      prev.includes(foodId) ? prev.filter(id => id !== foodId) : [...prev, foodId]
    );
  };

  // Cart operations
  const addToCart = (food: FoodItem, selectedCustomizations = {}) => {
    if (food.isAvailable === false || food.is_available === false) {
      addAuditLog('Cart Blocked (Unavailable)', `Attempted to add unavailable dish: ${food.name}`);
      return;
    }
    const rest = food.restaurantId ? restaurantsList.find(r => r.id === food.restaurantId) : undefined;
    const availability = evaluateOrderAvailability(storeOperationsConfig, rest);
    if (!availability.canOrder) {
      addAuditLog('Cart Blocked (Closed)', `Attempted to add dish "${food.name}" when unavailable: ${availability.reason}`);
      return;
    }
    setCart(prev => {
      const existingRestId = prev[0]?.foodItem?.restaurantId ? String(prev[0].foodItem.restaurantId) : '';
      const nextRestId = food.restaurantId ? String(food.restaurantId) : '';
      const isSwitchingRestaurant = Boolean(prev.length > 0 && existingRestId && nextRestId && existingRestId !== nextRestId);
      if (isSwitchingRestaurant) {
        return [{ foodItem: food, quantity: 1, selectedCustomizations }];
      }
      const existing = prev.find(item => item.foodItem.id === food.id);
      if (existing) {
        return prev.map(item => 
          item.foodItem.id === food.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [...prev, { foodItem: food, quantity: 1, selectedCustomizations }];
      }
    });
    addAuditLog('Cart Added', `Added ${food.name} to cart.`);
    
    // Smooth, performance-optimized "✔ Added To Cart" success animation flag lasting 300ms
    setCartSuccessAnimation(true);
    setTimeout(() => {
      setCartSuccessAnimation(false);
    }, 300);
  };

  const removeFromCart = (foodId: string) => {
    setCart(prev => prev.filter(item => item.foodItem.id !== foodId));
    addAuditLog('Cart Removed', `Discarded food Item ID ${foodId} from local shopping cache.`);
  };

  const updateCartQuantity = (foodId: string, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.foodItem.id === foodId) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean) as CartItem[];
    });
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    setDeliveryPartnerTip(0);
    setOrderInstructions('');
  };

  const applyCouponCode = (code: string) => {
    const coupon = couponsList.find(c => c.code.toUpperCase() === code.trim().toUpperCase());
    if (!coupon) {
      return { success: false, message: 'Invalid or expired offer code.' };
    }
    if (!isCouponCurrentlyValid(coupon)) {
      if (coupon.isActive === false) {
        return { success: false, message: 'This offer is currently inactive.' };
      }
      if (coupon.startDate && new Date(`${coupon.startDate}T00:00:00`).getTime() > Date.now()) {
        return { success: false, message: `Offer ${coupon.code} starts on ${coupon.startDate}.` };
      }
      if (coupon.expiryDate && new Date(`${coupon.expiryDate}T23:59:59`).getTime() < Date.now()) {
        return { success: false, message: `Offer ${coupon.code} expired on ${coupon.expiryDate}.` };
      }
      return { success: false, message: `Offer ${coupon.code} has reached its redemption limit.` };
    }
    const cartRestIds = Array.from(new Set(cart.map(c => c.foodItem?.restaurantId).filter(Boolean) as string[]));
    const cartFoodIds = cart.map(c => c.foodItem?.id).filter(Boolean) as string[];
    if (cart.length > 0 && !doesCouponMatchContext(coupon, { restaurantId: cartRestIds[0], foodIds: cartFoodIds })) {
      if (Array.isArray(coupon.applicableFoodIds) && coupon.applicableFoodIds.length > 0) {
        return { success: false, message: `Offer ${coupon.code} applies only to eligible food items.` };
      }
      return { success: false, message: `Offer ${coupon.code} is not valid for the selected restaurant.` };
    }
    const cartSubtotal = cart.reduce((sum, item) => sum + (item.foodItem.discountPrice || item.foodItem.price) * item.quantity, 0);
    if (cartSubtotal < coupon.minOrder) {
      return { success: false, message: `Minimum order requirement is ₹${coupon.minOrder}. Current subtotal is ₹${cartSubtotal}.` };
    }
    setAppliedCoupon(coupon);
    addAuditLog('Coupon Applied', `Applied Admin offer ${coupon.code}`);
    return { success: true, message: 'Offer applied successfully!' };
  };

  const removeCouponCode = () => {
    setAppliedCoupon(null);
  };

  const redeemPointsForDiscount = (points: number) => {
    if (points <= 0) {
      return { success: false, message: "Please specify a positive points amount to redeem." };
    }
    if (points > nuvvoPoints) {
      return { success: false, message: `Insufficient points balance. You have ${nuvvoPoints} Nuvvo Points.` };
    }
    setPointsToRedeem(points);
    return { success: true, message: `Successfully staged ₹${points} discount using ${points} points!` };
  };

  const cancelPointsRedemption = () => {
    setPointsToRedeem(0);
  };

  const awardPointsBonus = (amount: number, description: string, type: 'spin_bonus' | 'welcome' = 'spin_bonus') => {
    setNuvvoPoints(prev => prev + amount);
    const newTx: PointsTransaction = {
      id: `pts_${Date.now()}`,
      type,
      amount,
      description,
      date: new Date().toLocaleDateString()
    };
    setPointsHistory(prev => [newTx, ...prev]);
    addAuditLog('Loyalty Points Awarded', `Credited +${amount} Nuvvo Points: ${description}`);
  };

  // Create New Order
  const createNewOrder = (
    paymentMethod: PaymentMethodType | string = 'UPI', 
    phonePeNoOrDetails?: any, 
    scheduledTime?: string,
    checkoutWhatsapp?: { customerWhatsappNumber?: string; whatsappOptIn?: boolean; customerEmail?: string }
  ): Order | null => {
    if (!user || cart.length === 0 || !currentAddress) return null;

    // 4-second idempotent duplicate guard for accidental rapid double-taps
    const cartFingerprint = `${user.id}|${paymentMethod}|${cart.map(c => `${c.foodItem.id}:${c.quantity}`).join(',')}`;
    const lastCreated = lastOrderCreationRef.current;
    if (lastCreated && lastCreated.fingerprint === cartFingerprint && Date.now() - lastCreated.createdAt < 4000) {
      return lastCreated.order;
    }

    const subtotal = cart.reduce((sum, item) => sum + (item.foodItem.discountPrice || item.foodItem.price) * item.quantity, 0);
    const matchedOfferSub = appliedCoupon && Array.isArray(appliedCoupon.applicableFoodIds) && appliedCoupon.applicableFoodIds.length > 0
      ? cart
          .filter(it => appliedCoupon.applicableFoodIds!.map(String).includes(String(it.foodItem.id)))
          .reduce((s, it) => s + (it.foodItem.discountPrice || it.foodItem.price) * it.quantity, 0)
      : undefined;
    const discount = computeCouponDiscountAmount(appliedCoupon, subtotal, matchedOfferSub);

    // Points discount value deduction
    let pointsDiscount = 0;
    if (pointsToRedeem > 0) {
      pointsDiscount = Math.min(subtotal - discount, pointsToRedeem);
    }
    
    const isPhonePeStr = typeof phonePeNoOrDetails === 'string';
    const paymentDetailsObj = typeof phonePeNoOrDetails === 'object' ? phonePeNoOrDetails : undefined;
    const maskedOrPhone = isPhonePeStr ? phonePeNoOrDetails : (paymentDetailsObj?.maskedInfo || paymentDetailsObj?.provider || undefined);

    const subtotalAfterCoupon = subtotal - discount;
    const finalAmountAfterPoints = Math.max(0, subtotalAfterCoupon - pointsDiscount);

    const useCustomOps = Boolean(storeOperationsConfig?.isCustomConfigActive);
    const opsDeliveryFee = useCustomOps ? Number(storeOperationsConfig.deliveryFee ?? 39) : 39;
    const opsFreeAbove = useCustomOps ? Number(storeOperationsConfig.freeDeliveryAbove ?? 400) : 400;
    const opsPackagingFee = useCustomOps ? Number(storeOperationsConfig.packagingFee ?? 0) : 0;
    const opsTaxRate = useCustomOps ? Number(storeOperationsConfig.taxRatePercent ?? 5) : 5;
    const baseDistKm = Math.max(0, Number(storeOperationsConfig?.baseDeliveryDistanceKm ?? 3));
    const perKmRate = Math.max(0, Number(storeOperationsConfig?.perKmDeliveryFee ?? 0));
    let distanceExtraFee = 0;
    if (useCustomOps && perKmRate > 0 && currentAddress?.gpsCoordinates) {
      const { lat, lng } = currentAddress.gpsCoordinates;
      if (lat && lng && !(Math.abs(lat - 17.4483) < 0.5 && Math.abs(lng - 78.3741) < 0.5)) {
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const dLat = toRad(lat - 15.8270);
        const dLng = toRad(lng - 80.3551);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(15.8270)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
        const distKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        if (distKm > baseDistKm) {
          distanceExtraFee = Math.round((distKm - baseDistKm) * perKmRate);
        }
      }
    }

    const deliveryFee = paymentDetailsObj?.deliveryFee !== undefined
      ? paymentDetailsObj.deliveryFee
      : (subtotal > opsFreeAbove ? 0 : opsDeliveryFee + distanceExtraFee);
    const packagingFee = opsPackagingFee;
    const tax = Math.round(subtotal * (opsTaxRate / 100));
    const calculatedFinalAmount = finalAmountAfterPoints + deliveryFee + packagingFee + tax + deliveryPartnerTip;
    const finalAmount = typeof paymentDetailsObj?.amount === 'number'
      ? paymentDetailsObj.amount
      : calculatedFinalAmount;

    const orderId = `order_${Date.now()}`;
    const earnedPoints = Math.round(subtotal / 10); // Earning 1 loyalty point per 10 rupees spent

    // Zero-default delivery partner assignment:
    const availableRiders = deliveryPartners.filter(p => p.isApproved && p.isAvailable && p.status === 'Available');
    const assignedRider = availableRiders.length > 0 ? availableRiders[0] : null;

    // Payment lifecycle & status:
    const isCodOrPayOnDelivery = 
      paymentMethod === 'COD' || 
      paymentMethod === 'Pay on Delivery' || 
      paymentMethod === 'Pay After Delivery' ||
      String(paymentMethod).toLowerCase().includes('delivery') ||
      String(paymentMethod).toLowerCase().includes('cash');

    let initialPaymentStatus: PaymentStatusType | string = 'pending';
    if (paymentDetailsObj?.paymentStatus) {
      initialPaymentStatus = paymentDetailsObj.paymentStatus;
    } else if (paymentMethod === 'UPI') {
      initialPaymentStatus = 'awaiting_confirmation';
    } else if (isCodOrPayOnDelivery) {
      initialPaymentStatus = 'pending';
    }

    const resolvedOrderId = paymentDetailsObj?.orderId || orderId;
    const firstRestId = cart[0]?.foodItem?.restaurantId;
    const resolvedRestaurantName =
      restaurantsList.find(r => r.id === firstRestId)?.name ||
      (cart[0]?.foodItem as any)?.restaurantName ||
      'Nuvvo Kitchen Partner';
    const resolvedCustomerEmail = checkoutWhatsapp?.customerEmail || user.email || (user as any).customerEmail || '';
    const resolvedCustomerWhatsapp = (checkoutWhatsapp?.customerWhatsappNumber || user.whatsappNumber || '').trim();
    const resolvedWhatsappOptIn = checkoutWhatsapp?.whatsappOptIn !== undefined
      ? Boolean(checkoutWhatsapp.whatsappOptIn)
      : Boolean(user.whatsappOptIn);

    const newOrder: Order = {
      id: resolvedOrderId,
      customerId: user.id,
      customerPhone: user.phone,
      customerName: user.name,
      customerEmail: resolvedCustomerEmail || undefined,
      customerWhatsappNumber: resolvedCustomerWhatsapp && !resolvedCustomerWhatsapp.includes('@') ? resolvedCustomerWhatsapp : undefined,
      whatsappOptIn: resolvedWhatsappOptIn,
      whatsappOptInAt: resolvedWhatsappOptIn ? (user.whatsappOptInAt || new Date().toISOString()) : undefined,
      restaurantId: firstRestId,
      restaurantName: resolvedRestaurantName,
      items: [...cart],
      subtotal,
      discount: discount + pointsDiscount,
      deliveryFee,
      packagingFee,
      tax,
      tip: deliveryPartnerTip,
      finalAmount,
      status: 'accepted',
      address: currentAddress,
      instructions: orderInstructions,
      deliveryInstructions: orderInstructions,
      couponUsed: appliedCoupon?.code,
      paymentMethod,
      paymentStatus: initialPaymentStatus,
      deliveryPartnerStatus: assignedRider ? 'Assigned' : 'Awaiting Delivery Partner Assignment',
      phonePeNumber: maskedOrPhone,
      paymentDetails: paymentDetailsObj,
      upiDetails: paymentDetailsObj?.upiDetails,
      date: new Date().toISOString(),
      eta: Math.max(10, Number(storeOperationsConfig?.estimatedDeliveryMins ?? 30)),
      trackingHistory: [
        { status: 'accepted', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ],
      deliveryPartnerId: assignedRider ? assignedRider.id : undefined,
      deliveryPartnerName: assignedRider ? assignedRider.name : undefined,
      deliveryPartnerPhone: assignedRider ? assignedRider.phone : undefined,
      deliveryPartnerAvatar: assignedRider ? assignedRider.avatar : undefined,
      deliveryPartnerVehicle: assignedRider ? `${assignedRider.vehicleType || 'Bike'} (${assignedRider.bikeNumber || ''})` : undefined,
      deliveryPartnerRating: assignedRider ? assignedRider.rating : undefined,
      deliveryPartnerLocation: assignedRider ? assignedRider.currentLocation : undefined,
      scheduledTime,
      pointsEarned: earnedPoints,
      pointsRedeemed: pointsToRedeem > 0 ? pointsToRedeem : undefined,
      idempotencyKey: `idem_${resolvedOrderId}`
    };

    // If payment was completed using Nuvvo Wallet, deduct and log under customer-scoped storage
    if (paymentMethod === 'Wallet' || (paymentMethod as string).toLowerCase().includes('wallet')) {
      try {
        const currentBal = getUserScopedItem<number>(user.id, 'wallet_balance', 0);
        const newBal = Math.max(0, currentBal - finalAmount);
        setUserScopedItem(user.id, 'wallet_balance', newBal);

        const historyList = getUserScopedItem<any[]>(user.id, 'wallet_history', []);
        const walletDebitTx = {
          id: `w_tx_${Date.now()}`,
          type: 'debit',
          amount: finalAmount,
          description: `Paid for Order #${orderId.slice(-6).toUpperCase()}`,
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        };
        setUserScopedItem(user.id, 'wallet_history', [walletDebitTx, ...historyList]);
      } catch (err) {
        console.warn('Error syncing wallet debit:', err);
      }
    }

    // Loyalty Ledger points adjustments
    let nextPoints = nuvvoPoints;
    const txRecords: PointsTransaction[] = [];
    
    if (pointsToRedeem > 0) {
      nextPoints -= pointsToRedeem;
      txRecords.push({
        id: `pts_red_${Date.now()}_1`,
        orderId,
        type: 'redeem',
        amount: pointsToRedeem,
        description: `Redeemed points on order #${orderId}`,
        date: new Date().toLocaleDateString()
      });
    }

    if (earnedPoints > 0) {
      nextPoints += earnedPoints;
      txRecords.push({
        id: `pts_earn_${Date.now()}_2`,
        orderId,
        type: 'earn',
        amount: earnedPoints,
        description: `Points reward for order #${orderId}`,
        date: new Date().toLocaleDateString()
      });
    }

    if (txRecords.length > 0) {
      setNuvvoPoints(nextPoints);
      setPointsHistory(prev => [...txRecords, ...prev]);
    }

    setPointsToRedeem(0);

    lastOrderCreationRef.current = {
      fingerprint: cartFingerprint,
      order: newOrder,
      createdAt: Date.now()
    };

    setOrders(prev => {
      const next = [newOrder, ...prev.filter(o => String(o.id) !== String(newOrder.id))];
      setUserScopedItem(user.id, 'orders', next);
      return next;
    });
    saveOrderToSupabase(newOrder).then(res => {
      if (res.success) {
        console.log('[Supabase] Checkout order successfully stored in database:', newOrder.id);
        if (res.supabaseSaved) {
          setLastConfirmedPlacementOrderId(newOrder.id);
        } else {
          console.warn('[WhatsApp] Skipped automatic WhatsApp open because Supabase order save was not confirmed:', newOrder.id);
        }
        if (res.order) {
          const syncedOrder = { ...newOrder, ...res.order };
          setOrders(prev => {
            const next = prev.map(o => String(o.id) === String(newOrder.id) ? syncedOrder : o);
            setUserScopedItem(user.id, 'orders', next);
            return next;
          });
          setActiveTrackingOrder(curr => (curr && String(curr.id) === String(newOrder.id) ? syncedOrder : curr));
        }
      } else {
        console.warn('[Supabase] Checkout order storage notice:', res.error);
      }
    }).catch(err => {
      console.error('[Supabase] Checkout order storage exception:', err);
    });
    if (appliedCoupon) {
      setCouponsList(prev =>
        prev.map(c =>
          c.code.toUpperCase() === appliedCoupon.code.toUpperCase()
            ? { ...c, usedCount: (c.usedCount || 0) + 1 }
            : c
        )
      );
    }
    clearCart();
    setActiveTrackingOrder(newOrder);

    // Dispatch professional HTML email order confirmation & itemized receipt via SMTP (with active Bearer token)
    const customerEmailToUse = user.email || (user as any).customerEmail || (newOrder.address as any)?.customerEmail;
    if (customerEmailToUse && customerEmailToUse.includes('@')) {
      getActiveAuthToken().then(token => {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        return fetch('/api/email/order-confirmation', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            orderId: newOrder.id,
            customerId: user.id,
            customerName: user.name || 'Valued Customer',
            customerEmail: customerEmailToUse,
            customerPhone: user.phone || newOrder.customerPhone,
            items: (Array.isArray(newOrder?.items) ? newOrder.items : []).map(item => ({
              name: item?.foodItem?.name || 'Item',
              quantity: Number(item?.quantity) || 1,
              price: item?.foodItem?.discountPrice || item?.foodItem?.price || 0,
              restaurantName: restaurantsList.find(r => r.id === item?.foodItem?.restaurantId)?.name || 'Nuvvo Kitchen',
              isVeg: item?.foodItem?.vegIndicator === 'veg'
            })),
            subtotal: newOrder.subtotal,
            discount: newOrder.discount,
            deliveryFee: newOrder.deliveryFee,
            packagingFee: newOrder.packagingFee,
            tax: newOrder.tax,
            tip: newOrder.tip,
            finalAmount: newOrder.finalAmount,
            paymentMethod: newOrder.paymentMethod,
            paymentStatus: newOrder.paymentStatus,
            deliveryAddress: {
              flatNo: newOrder.address.flatNo,
              area: newOrder.address.area,
              landmark: newOrder.address.landmark,
              city: newOrder.address.city,
              fullAddress: (newOrder.address as any).fullAddress
            },
            deliveryInstructions: newOrder.deliveryInstructions || newOrder.instructions,
            date: newOrder.date,
            eta: newOrder.eta || 25
          })
        });
      }).then(res => res.json()).then(receiptRes => {
        if (receiptRes?.success) {
          console.log(`[Order Email] Confirmation receipt successfully emailed to ${customerEmailToUse}`);
        } else {
          console.warn(`[Order Email Notice] Email delivery status:`, receiptRes?.error || 'Pending SMTP configuration');
        }
      }).catch(emailErr => {
        console.warn(`[Order Email Notice] Non-blocking dispatch caught:`, emailErr?.message || emailErr);
      });
    }

    // Multi-Persona Notification dispatcher for order creation
    const subId = orderId.replace('order_', '');
    triggerPushNotification(
      orderId,
      'accepted',
      '📦 Order Placed Successfully!',
      `Your order #${subId} totaling ₹${finalAmount} has been placed successfully. Sitting tight for chef acceptance!`,
      false,
      'customers'
    );

    const isFirstOrder = user ? (orders.filter(o => o.customerId === user.id).length === 0) : true;
    if (isFirstOrder && user) {
      triggerPushNotification(
        'welcome_promo',
        'accepted',
        '🎉 Welcome to NUVVO!',
        `Nice to meet you, ${user.name}! Enjoy secure payments, loyalty rewards, and rapid home delivery.`,
        false,
        'customers'
      );
    }

    triggerPushNotification(
      orderId,
      'accepted',
      '📦 New Order Received!',
      `Kitchen Alert: A new order #${subId} has been submitted by customer for preparation.`,
      false,
      'restaurants'
    );

    triggerPushNotification(
      orderId,
      'accepted',
      '💰 Daily Revenue Update (New Trade)',
      `Financial Audit: order #${subId} added ₹${finalAmount} to system transaction nodes.`,
      false,
      'admin'
    );

    addAuditLog('Order Created', `Receipt reference of ₹${finalAmount} filed on database. Stage: accepted.${scheduledTime ? ` Scheduled delivery for ${scheduledTime}` : ''}. Earned ${earnedPoints} Nuvvo Points!`);
    return newOrder;
  };

  // Server-validated & persistence-guaranteed order confirmation workflow
  const placeOrderAndConfirm = async (
    paymentMethod: PaymentMethodType | string = 'COD',
    phonePeNoOrDetails?: any,
    scheduledTime?: string,
    checkoutWhatsapp?: { customerWhatsappNumber?: string; whatsappOptIn?: boolean; customerEmail?: string },
    idempotencyKeyOverride?: string
  ): Promise<{
    success: boolean;
    order?: Order;
    error?: string;
    pushNotificationStatus?: 'granted' | 'denied_or_default' | 'unsupported';
  }> => {
    if (!user) {
      return { success: false, error: 'Please sign in to confirm your order.' };
    }
    if (cart.length === 0) {
      return { success: false, error: 'Your cart is empty.' };
    }
    if (!currentAddress) {
      return { success: false, error: 'Please select a delivery address before confirming your order.' };
    }

    const distinctRestIds = Array.from(
      new Set(cart.map(c => c.foodItem?.restaurantId).filter(Boolean).map(String))
    );
    if (distinctRestIds.length > 1) {
      return { success: false, error: 'Cart contains dishes from multiple restaurants. Keep dishes from one restaurant per order.' };
    }

    const unavailableDish = cart.find(c => c.foodItem.isAvailable === false || c.foodItem.is_available === false);
    if (unavailableDish) {
      return { success: false, error: `"${unavailableDish.foodItem.name}" is currently unavailable.` };
    }

    const targetRest = distinctRestIds[0]
      ? restaurantsList.find(r => String(r.id) === distinctRestIds[0])
      : undefined;
    const availability = evaluateOrderAvailability(storeOperationsConfig, targetRest);
    if (!availability.canOrder) {
      return { success: false, error: availability.reason };
    }

    const subtotal = cart.reduce((sum, item) => sum + (item.foodItem.discountPrice || item.foodItem.price) * item.quantity, 0);

    // Re-validate applied offer against server before creating order payload
    let validatedCoupon = appliedCoupon;
    if (appliedCoupon) {
      try {
        const valResp = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: appliedCoupon.code,
            subtotal,
            restaurantId: distinctRestIds[0],
            foodIds: cart.map(c => String(c.foodItem.id)),
            items: cart,
          }),
        });
        const valJson = await valResp.json().catch(() => null);
        if (!valResp.ok || !valJson?.success) {
          return {
            success: false,
            error: valJson?.message || `Offer ${appliedCoupon.code} is no longer valid or has expired.`,
          };
        }
        if (valJson.coupon) {
          validatedCoupon = valJson.coupon;
        }
      } catch {
        // Offline / local fallback check still verifies dates & active flag
        if (!doesCouponMatchContext(appliedCoupon, { restaurantId: distinctRestIds[0], foodIds: cart.map(c => String(c.foodItem.id)) })) {
          return { success: false, error: `Offer ${appliedCoupon.code} is no longer valid.` };
        }
      }
    }

    const matchedOfferSub = validatedCoupon && Array.isArray(validatedCoupon.applicableFoodIds) && validatedCoupon.applicableFoodIds.length > 0
      ? cart
          .filter(it => validatedCoupon!.applicableFoodIds!.map(String).includes(String(it.foodItem.id)))
          .reduce((s, it) => s + (it.foodItem.discountPrice || it.foodItem.price) * it.quantity, 0)
      : undefined;
    const discount = computeCouponDiscountAmount(validatedCoupon, subtotal, matchedOfferSub);
    const pointsDiscount = pointsToRedeem > 0 ? Math.min(subtotal - discount, pointsToRedeem) : 0;

    const isPhonePeStr = typeof phonePeNoOrDetails === 'string';
    const paymentDetailsObj = typeof phonePeNoOrDetails === 'object' ? phonePeNoOrDetails : undefined;
    const maskedOrPhone = isPhonePeStr ? phonePeNoOrDetails : (paymentDetailsObj?.maskedInfo || paymentDetailsObj?.provider || undefined);

    const subtotalAfterCoupon = subtotal - discount;
    const finalAmountAfterPoints = Math.max(0, subtotalAfterCoupon - pointsDiscount);
    const useCustomOps = Boolean(storeOperationsConfig?.isCustomConfigActive);
    const opsDeliveryFee = useCustomOps ? Number(storeOperationsConfig.deliveryFee ?? 39) : 39;
    const opsFreeAbove = useCustomOps ? Number(storeOperationsConfig.freeDeliveryAbove ?? 400) : 400;
    const opsPackagingFee = useCustomOps ? Number(storeOperationsConfig.packagingFee ?? 0) : 0;
    const opsTaxRate = useCustomOps ? Number(storeOperationsConfig.taxRatePercent ?? 5) : 5;
    const baseDistKm = Math.max(0, Number(storeOperationsConfig?.baseDeliveryDistanceKm ?? 3));
    const perKmRate = Math.max(0, Number(storeOperationsConfig?.perKmDeliveryFee ?? 0));
    let distanceExtraFee = 0;
    if (useCustomOps && perKmRate > 0 && currentAddress?.gpsCoordinates) {
      const { lat, lng } = currentAddress.gpsCoordinates;
      if (lat && lng && !(Math.abs(lat - 17.4483) < 0.5 && Math.abs(lng - 78.3741) < 0.5)) {
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const dLat = toRad(lat - 15.8270);
        const dLng = toRad(lng - 80.3551);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(15.8270)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
        const distKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        if (distKm > baseDistKm) distanceExtraFee = Math.round((distKm - baseDistKm) * perKmRate);
      }
    }

    const deliveryFee = paymentDetailsObj?.deliveryFee !== undefined
      ? paymentDetailsObj.deliveryFee
      : (subtotal > opsFreeAbove ? 0 : opsDeliveryFee + distanceExtraFee);
    const packagingFee = opsPackagingFee;
    const tax = Math.round(subtotal * (opsTaxRate / 100));
    const finalAmount = typeof paymentDetailsObj?.amount === 'number'
      ? paymentDetailsObj.amount
      : (finalAmountAfterPoints + deliveryFee + packagingFee + tax + deliveryPartnerTip);

    const orderId = paymentDetailsObj?.orderId || `order_${Date.now()}`;
    const earnedPoints = Math.round(subtotal / 10);
    const availableRiders = deliveryPartners.filter(p => p.isApproved && p.isAvailable && p.status === 'Available');
    const assignedRider = availableRiders.length > 0 ? availableRiders[0] : null;
    const isCod =
      paymentMethod === 'COD' ||
      paymentMethod === 'Pay on Delivery' ||
      paymentMethod === 'Pay After Delivery' ||
      String(paymentMethod).toLowerCase().includes('delivery') ||
      String(paymentMethod).toLowerCase().includes('cash');

    let initialPaymentStatus: PaymentStatusType | string = 'pending';
    if (paymentDetailsObj?.paymentStatus) initialPaymentStatus = paymentDetailsObj.paymentStatus;
    else if (paymentMethod === 'UPI') initialPaymentStatus = 'awaiting_confirmation';
    else if (isCod) initialPaymentStatus = 'pending';

    const firstRestId = distinctRestIds[0] || cart[0]?.foodItem?.restaurantId;
    const resolvedRestaurantName =
      restaurantsList.find(r => r.id === firstRestId)?.name ||
      (cart[0]?.foodItem as any)?.restaurantName ||
      'Nuvvo Kitchen Partner';
    const resolvedCustomerEmail = checkoutWhatsapp?.customerEmail || user.email || (user as any).customerEmail || '';
    const resolvedCustomerWhatsapp = (checkoutWhatsapp?.customerWhatsappNumber || user.whatsappNumber || '').trim();
    const resolvedWhatsappOptIn = checkoutWhatsapp?.whatsappOptIn !== undefined
      ? Boolean(checkoutWhatsapp.whatsappOptIn)
      : Boolean(user.whatsappOptIn);

    const candidateOrder: Order = {
      id: orderId,
      customerId: user.id,
      customerPhone: user.phone,
      customerName: user.name,
      customerEmail: resolvedCustomerEmail || undefined,
      customerWhatsappNumber: resolvedCustomerWhatsapp && !resolvedCustomerWhatsapp.includes('@') ? resolvedCustomerWhatsapp : undefined,
      whatsappOptIn: resolvedWhatsappOptIn,
      whatsappOptInAt: resolvedWhatsappOptIn ? (user.whatsappOptInAt || new Date().toISOString()) : undefined,
      restaurantId: firstRestId,
      restaurantName: resolvedRestaurantName,
      items: [...cart],
      subtotal,
      discount: discount + pointsDiscount,
      deliveryFee,
      packagingFee,
      tax,
      tip: deliveryPartnerTip,
      finalAmount,
      status: 'accepted',
      address: currentAddress,
      instructions: orderInstructions,
      deliveryInstructions: orderInstructions,
      couponUsed: validatedCoupon?.code,
      paymentMethod,
      paymentStatus: initialPaymentStatus,
      deliveryPartnerStatus: assignedRider ? 'Assigned' : 'Awaiting Delivery Partner Assignment',
      phonePeNumber: maskedOrPhone,
      paymentDetails: paymentDetailsObj,
      upiDetails: paymentDetailsObj?.upiDetails,
      date: new Date().toISOString(),
      eta: Math.max(10, Number(storeOperationsConfig?.estimatedDeliveryMins ?? 30)),
      trackingHistory: [
        { status: 'accepted', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ],
      deliveryPartnerId: assignedRider ? assignedRider.id : undefined,
      deliveryPartnerName: assignedRider ? assignedRider.name : undefined,
      deliveryPartnerPhone: assignedRider ? assignedRider.phone : undefined,
      deliveryPartnerAvatar: assignedRider ? assignedRider.avatar : undefined,
      deliveryPartnerVehicle: assignedRider ? `${assignedRider.vehicleType || 'Bike'} (${assignedRider.bikeNumber || ''})` : undefined,
      deliveryPartnerRating: assignedRider ? assignedRider.rating : undefined,
      deliveryPartnerLocation: assignedRider ? assignedRider.currentLocation : undefined,
      scheduledTime,
      pointsEarned: earnedPoints,
      pointsRedeemed: pointsToRedeem > 0 ? pointsToRedeem : undefined,
      idempotencyKey: idempotencyKeyOverride || `idem_${orderId}`,
    };

    // Persist to authoritative server + Supabase BEFORE showing confirmation or clearing cart
    const saveRes = await saveOrderToSupabase(candidateOrder);
    if (!saveRes.success) {
      return {
        success: false,
        error: saveRes.error || 'Unable to confirm and persist order on server. Your cart items are preserved.',
      };
    }

    const persistedOrder: Order = saveRes.order
      ? { ...candidateOrder, ...saveRes.order, items: saveRes.order.items?.length ? saveRes.order.items : candidateOrder.items }
      : candidateOrder;

    // Update wallet debit & loyalty points only after persistence succeeds
    if (paymentMethod === 'Wallet' || String(paymentMethod).toLowerCase().includes('wallet')) {
      try {
        const currentBal = getUserScopedItem<number>(user.id, 'wallet_balance', 0);
        setUserScopedItem(user.id, 'wallet_balance', Math.max(0, currentBal - persistedOrder.finalAmount));
        const historyList = getUserScopedItem<any[]>(user.id, 'wallet_history', []);
        setUserScopedItem(user.id, 'wallet_history', [
          {
            id: `w_tx_${Date.now()}`,
            type: 'debit',
            amount: persistedOrder.finalAmount,
            description: `Paid for Order #${persistedOrder.id.slice(-6).toUpperCase()}`,
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          },
          ...historyList,
        ]);
      } catch {}
    }

    let nextPoints = nuvvoPoints;
    const txRecords: PointsTransaction[] = [];
    if (pointsToRedeem > 0) {
      nextPoints -= pointsToRedeem;
      txRecords.push({
        id: `pts_red_${Date.now()}_1`,
        orderId: persistedOrder.id,
        type: 'redeem',
        amount: pointsToRedeem,
        description: `Redeemed points on order #${persistedOrder.id}`,
        date: new Date().toLocaleDateString(),
      });
    }
    if (earnedPoints > 0) {
      nextPoints += earnedPoints;
      txRecords.push({
        id: `pts_earn_${Date.now()}_2`,
        orderId: persistedOrder.id,
        type: 'earn',
        amount: earnedPoints,
        description: `Points reward for order #${persistedOrder.id}`,
        date: new Date().toLocaleDateString(),
      });
    }
    if (txRecords.length > 0) {
      setNuvvoPoints(nextPoints);
      setPointsHistory(prev => [...txRecords, ...prev]);
    }
    setPointsToRedeem(0);

    lastOrderCreationRef.current = {
      fingerprint: `${user.id}|${paymentMethod}|${cart.map(c => `${c.foodItem.id}:${c.quantity}`).join(',')}`,
      order: persistedOrder,
      createdAt: Date.now(),
    };

    setOrders(prev => {
      const next = [persistedOrder, ...prev.filter(o => String(o.id) !== String(persistedOrder.id))];
      setUserScopedItem(user.id, 'orders', next);
      return next;
    });
    if (saveRes.supabaseSaved) {
      setLastConfirmedPlacementOrderId(persistedOrder.id);
    } else {
      console.warn('[WhatsApp] Skipped automatic WhatsApp open because Supabase order save was not confirmed:', persistedOrder.id);
    }

    if (validatedCoupon) {
      setCouponsList(prev =>
        prev.map(c =>
          c.code.toUpperCase() === validatedCoupon!.code.toUpperCase()
            ? { ...c, usedCount: (c.usedCount || 0) + 1 }
            : c
        )
      );
    }

    clearCart();
    setActiveTrackingOrder(persistedOrder);

    // Non-blocking customer receipt email
    const customerEmailToUse = user.email || (user as any).customerEmail || (persistedOrder.address as any)?.customerEmail;
    if (customerEmailToUse && customerEmailToUse.includes('@')) {
      getActiveAuthToken().then(token => {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        return fetch('/api/email/order-confirmation', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            orderId: persistedOrder.id,
            customerId: user.id,
            customerName: user.name || 'Customer',
            customerEmail: customerEmailToUse,
            customerPhone: user.phone || persistedOrder.customerPhone,
            items: (Array.isArray(persistedOrder?.items) ? persistedOrder.items : []).map(item => ({
              name: item?.foodItem?.name || 'Item',
              quantity: Number(item?.quantity) || 1,
              price: item?.foodItem?.discountPrice || item?.foodItem?.price || 0,
              restaurantName: resolvedRestaurantName,
              isVeg: item?.foodItem?.vegIndicator === 'veg',
            })),
            subtotal: persistedOrder.subtotal,
            discount: persistedOrder.discount,
            deliveryFee: persistedOrder.deliveryFee,
            packagingFee: persistedOrder.packagingFee,
            tax: persistedOrder.tax,
            tip: persistedOrder.tip,
            finalAmount: persistedOrder.finalAmount,
            paymentMethod: persistedOrder.paymentMethod,
            paymentStatus: persistedOrder.paymentStatus,
            deliveryAddress: persistedOrder.address,
            deliveryInstructions: persistedOrder.deliveryInstructions || persistedOrder.instructions,
            date: persistedOrder.date,
            eta: persistedOrder.eta || 30,
          }),
        });
      }).catch(() => {});
    }

    // Trigger Customer & Admin notifications ONLY AFTER successful order persistence
    const subId = persistedOrder.id.replace('order_', '');
    triggerPushNotification(
      persistedOrder.id,
      'accepted',
      'Order Confirmed',
      `Order #${subId} from ${resolvedRestaurantName} (₹${persistedOrder.finalAmount}) has been confirmed.`,
      false,
      'customers'
    );
    triggerPushNotification(
      persistedOrder.id,
      'accepted',
      'New Order Received',
      `Order #${subId} from ${user.name} (${user.phone}) • ${resolvedRestaurantName} • ₹${persistedOrder.finalAmount}`,
      false,
      'restaurants'
    );
    triggerPushNotification(
      persistedOrder.id,
      'accepted',
      'New Admin Order Alert',
      `Order #${subId} • ${resolvedRestaurantName} • ₹${persistedOrder.finalAmount}`,
      false,
      'admin'
    );

    const pushNotificationStatus: 'granted' | 'denied_or_default' | 'unsupported' =
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission === 'granted'
          ? 'granted'
          : 'denied_or_default'
        : 'unsupported';

    addAuditLog('Order Confirmed & Persisted', `Order #${persistedOrder.id} saved (₹${persistedOrder.finalAmount}).`);
    return { success: true, order: persistedOrder, pushNotificationStatus };
  };

  const reorderItems = (
    order: Order,
    freshCatalogOverride?: FoodItem[]
  ): {
    addedCount: number;
    skippedNames: string[];
    priceAdjustedCount: number;
    priceAdjustedNames: string[];
  } => {
    const catalogSource = Array.isArray(freshCatalogOverride) && freshCatalogOverride.length > 0
      ? freshCatalogOverride
      : foodCatalogList;
    const validItems: CartItem[] = [];
    const skippedNames: string[] = [];
    const priceAdjustedNames: string[] = [];

    for (const cartItem of order.items || []) {
      const originalFood = cartItem.foodItem;
      const liveFood =
        catalogSource.find(f => String(f.id) === String(originalFood?.id)) ||
        catalogSource.find(
          f =>
            originalFood?.name &&
            f.name.trim().toLowerCase() === originalFood.name.trim().toLowerCase() &&
            (!originalFood.restaurantId || !f.restaurantId || String(f.restaurantId) === String(originalFood.restaurantId))
        ) ||
        originalFood;

      const isAvail = liveFood && liveFood.isAvailable !== false && liveFood.is_available !== false;
      let restOpen = true;
      if (liveFood?.restaurantId) {
        const rest = restaurantsList.find(r => r.id === liveFood.restaurantId);
        if (rest && getRestaurantOpenStatus(rest).status !== 'open') {
          restOpen = false;
        }
      }
      if (!liveFood || !isAvail || !restOpen) {
        skippedNames.push(originalFood?.name || 'Unavailable item');
        continue;
      }

      // Re-validate base dish price and discountPrice from live catalog
      const validatedBasePrice = Number(liveFood.price ?? originalFood?.price ?? 0);
      const validatedDiscountPrice =
        liveFood.discountPrice !== undefined && liveFood.discountPrice !== null
          ? Number(liveFood.discountPrice)
          : undefined;
      const oldEffectivePrice = Number(originalFood?.discountPrice || originalFood?.price || 0);
      const newEffectivePrice = Number(validatedDiscountPrice || validatedBasePrice);

      // Re-validate selected customization option prices against liveFood.customizations
      const rawSelections = cartItem.selectedCustomizations && typeof cartItem.selectedCustomizations === 'object'
        ? cartItem.selectedCustomizations
        : {};
      const validatedCustomizations: { [categoryTitle: string]: any } = {};
      let customizationPriceChanged = false;

      Object.entries(rawSelections).forEach(([groupTitle, selectedOpt]: [string, any]) => {
        if (!selectedOpt) return;
        const liveGroup = Array.isArray(liveFood.customizations)
          ? liveFood.customizations.find(g => g.title === groupTitle)
          : undefined;
        const liveOpt = liveGroup?.options?.find(
          o => o.name.trim().toLowerCase() === String(selectedOpt.name || '').trim().toLowerCase()
        );
        if (liveOpt) {
          if (Number(liveOpt.price || 0) !== Number(selectedOpt.price || 0)) {
            customizationPriceChanged = true;
          }
          validatedCustomizations[groupTitle] = { ...liveOpt };
        } else {
          validatedCustomizations[groupTitle] = selectedOpt;
        }
      });

      if (Math.abs(newEffectivePrice - oldEffectivePrice) > 0.01 || customizationPriceChanged) {
        priceAdjustedNames.push(liveFood.name);
      }

      const revalidatedFood: FoodItem = {
        ...liveFood,
        price: validatedBasePrice,
        ...(validatedDiscountPrice !== undefined ? { discountPrice: validatedDiscountPrice } : {})
      };

      validItems.push({
        ...cartItem,
        quantity: Math.max(1, Number(cartItem.quantity) || 1),
        foodItem: revalidatedFood,
        selectedCustomizations: validatedCustomizations
      });
    }

    if (validItems.length > 0) {
      setCart(validItems);
      setCurrentPage('cart');
      addAuditLog(
        'Re-Ordered Items',
        `Copied ${validItems.length} live item(s) from invoice ${order.id} into active checkout basket` +
          `${priceAdjustedNames.length ? ` (re-validated ${priceAdjustedNames.length} updated price(s))` : ''}` +
          `${skippedNames.length ? ` (skipped ${skippedNames.length} unavailable)` : ''}`
      );
    } else {
      addAuditLog('Re-Order Blocked', `All items from invoice ${order.id} are currently out of stock or closed.`);
    }

    return {
      addedCount: validItems.length,
      skippedNames,
      priceAdjustedCount: priceAdjustedNames.length,
      priceAdjustedNames
    };
  };

  const reorderWithLiveValidation = async (order: Order) => {
    let freshCatalog: FoodItem[] = foodCatalogList;
    try {
      let liveDishes: FoodItem[] = [];
      try {
        const { data, error } = await getFoodItemsFromSupabase(true);
        if (!error && Array.isArray(data) && data.length > 0) {
          liveDishes = data;
        }
      } catch {}

      if (liveDishes.length === 0) {
        try {
          const resp = await fetch('/api/dishes?nocache=true');
          if (resp.ok) {
            const rows = await resp.json();
            if (Array.isArray(rows) && rows.length > 0) {
              liveDishes = rows;
            }
          }
        } catch {}
      }

      if (liveDishes.length > 0) {
        const dishMap = new Map<string, FoodItem>();
        foodCatalogList.forEach(d => dishMap.set(String(d.id), d));
        liveDishes.forEach(d => dishMap.set(String(d.id), d));
        freshCatalog = Array.from(dishMap.values());
        setFoodCatalogList(freshCatalog);
      }
    } catch {}

    return reorderItems(order, freshCatalog);
  };

  const submitOrderRating = (orderId: string, rating: number, feedback?: string) => {
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return { ...o, rating, feedback };
      }
      return o;
    }));
    updateOrderInSupabase(orderId, { rating, feedback });

    // Find the order to check if we can submit a formal restaurant review too
    const order = orders.find(o => o.id === orderId);
    if (order && order.items && order.items.length > 0) {
      const firstItem = order.items[0];
      const restId = firstItem.foodItem.restaurantId || 'rest_1';
      
      submitRestaurantReview({
        orderId: order.id,
        customerId: order.customerId || user?.id || 'cust_temp',
        customerName: order.customerName || user?.name || 'Customer',
        restaurantId: restId,
        foodRating: rating,
        restaurantRating: rating,
        deliveryRating: rating,
        comment: feedback || `Rated ${rating} stars on order delivery`,
      });
      
      addAuditLog('Feedback Submitted', `Customer submitted feedback & ${rating}-star rating for Order #${orderId.slice(-6).toUpperCase()}`);
    } else {
      addAuditLog('Feedback Submitted', `Customer submitted feedback & ${rating}-star rating for Order #${orderId.slice(-6).toUpperCase()}`);
    }
  };

  const submitDeliveryPartnerRating = (orderId: string, rating: number, feedback?: string, tags?: string[]) => {
    const ratingDate = new Date().toISOString();
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          deliveryPartnerRating: rating,
          deliveryPartnerFeedback: feedback,
          deliveryPartnerRatingTags: tags,
          deliveryPartnerRatingDate: ratingDate
        };
      }
      return o;
    }));

    updateOrderInSupabase(orderId, {
      deliveryPartnerRating: rating,
      deliveryPartnerFeedback: feedback,
      deliveryPartnerRatingTags: tags,
      deliveryPartnerRatingDate: ratingDate
    });

    const targetOrder = orders.find(o => o.id === orderId);
    const riderId = targetOrder?.deliveryPartner?.id;
    if (riderId) {
      setDeliveryPartners(prev => prev.map(p => {
        if (p.id === riderId) {
          const currentCount = p.ratingsCount || 0;
          const currentRating = p.rating || 5.0;
          const newCount = currentCount + 1;
          const newRating = Number(((currentRating * currentCount + rating) / newCount).toFixed(1));
          const existingCompliments = p.recentCompliments || [];
          const newCompliments = tags && tags.length > 0 
            ? Array.from(new Set([...tags, ...existingCompliments])).slice(0, 10)
            : existingCompliments;
          return {
            ...p,
            rating: newRating,
            ratingsCount: newCount,
            recentCompliments: newCompliments
          };
        }
        return p;
      }));
    }

    addAuditLog('Delivery Partner Rated', `Order #${orderId.slice(-6).toUpperCase()} rider given ${rating} stars.`);
  };

  const updateOrderPaymentStatus = (orderId: string, newPaymentStatus: PaymentStatusType | string, notes?: string) => {
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        const isConfirmed = newPaymentStatus === 'confirmed' || newPaymentStatus === 'success';
        const updated: Order = {
          ...o,
          paymentStatus: newPaymentStatus,
          paymentDetails: {
            ...o.paymentDetails,
            notes: notes || o.paymentDetails?.notes
          },
          upiDetails: o.upiDetails ? {
            ...o.upiDetails,
            confirmedAt: isConfirmed ? new Date().toISOString() : o.upiDetails.confirmedAt,
            confirmedBy: isConfirmed ? (user?.name || 'Administrator') : o.upiDetails.confirmedBy
          } : undefined
        };
        if (activeTrackingOrder && activeTrackingOrder.id === orderId) {
          setActiveTrackingOrder(updated);
        }
        return updated;
      }
      return o;
    }));

    addAuditLog('Payment Status Updated', `Order #${orderId.replace('order_', '').slice(-6).toUpperCase()} payment marked "${newPaymentStatus}"${notes ? `: ${notes}` : ''}.`);
    updateOrderInSupabase(orderId, { paymentStatus: newPaymentStatus });

    if (newPaymentStatus === 'confirmed' || newPaymentStatus === 'success') {
      triggerPushNotification(
        orderId,
        'accepted',
        '✅ Payment Confirmed by Admin!',
        `Your UPI payment for order #${orderId.replace('order_', '').slice(-6).toUpperCase()} has been verified and confirmed. Kitchen is preparing your food!`,
        false,
        'customers'
      );
    }
  };

  const changeOrderStatus = (
    orderId: string,
    status: OrderStatus,
    isSystemSimulation: boolean = false,
    cancellationReason?: string
  ) => {
    const targetOrder = orders.find(o => o.id === orderId) || activeTrackingOrder;
    const isCustomerCancellingOwnOrder = 
      status === 'cancelled' && 
      user && 
      targetOrder && 
      (targetOrder.customerId === user.id || targetOrder.customerPhone === user.phone || isAuthorizedAdminPhone(user.phone));

    if (!isSystemSimulation && !isCustomerCancellingOwnOrder && !isStrictAdminSession() && !checkSuperAdminPermission(`Change Order Status to "${status}"`)) return;
    let orderDescription = 'Feast';

    setOrders(prev => {
      const match = prev.find(o => o.id === orderId);
      if (match && Array.isArray(match.items) && match.items.length > 0) {
        orderDescription = match.items.map(i => i?.foodItem?.name || 'Item').slice(0, 2).join(', ') +
          (match.items.length > 2 ? ' and more' : '');
      }

      return prev.map(o => {
        if (o.id === orderId) {
          const curHist = Array.isArray(o.trackingHistory) ? o.trackingHistory : [];
          const hasHistory = curHist.some(h => h.status === status);
          const nextHist = hasHistory ? curHist : [
            ...curHist,
            { status, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
          ];
          const newPaymentStatus = status === 'cancelled'
            ? (o.paymentMethod === 'COD' || o.paymentMethod === 'Pay on Delivery' ? 'cancelled' : 'refund_initiated')
            : o.paymentStatus;
          return {
            ...o,
            status,
            paymentStatus: newPaymentStatus,
            trackingHistory: nextHist,
            ...(cancellationReason ? { cancellationReason } : {})
          };
        }
        return o;
      });
    });

    const patchPayload: Partial<Order> = {
      status,
      ...(cancellationReason ? { cancellationReason } : {}),
      ...(targetOrder ? {
        customerName: targetOrder.customerName,
        customerPhone: targetOrder.customerPhone,
        customerEmail: targetOrder.customerEmail,
        customerWhatsappNumber: targetOrder.customerWhatsappNumber,
        whatsappOptIn: targetOrder.whatsappOptIn,
        restaurantName: targetOrder.restaurantName,
        deliveryPartnerName: targetOrder.deliveryPartnerName,
        deliveryPartnerPhone: targetOrder.deliveryPartnerPhone,
        finalAmount: targetOrder.finalAmount
      } : {})
    };
    if (status === 'cancelled') {
      patchPayload.paymentStatus = (targetOrder?.paymentMethod === 'COD' || targetOrder?.paymentMethod === 'Pay on Delivery') 
        ? 'cancelled' 
        : 'refund_initiated';

      // If customer paid via Wallet, process instant refund back into their customer-scoped wallet balance
      if (targetOrder && (targetOrder.paymentMethod === 'Wallet' || String(targetOrder.paymentMethod).toLowerCase().includes('wallet'))) {
        try {
          const refundOwnerId = targetOrder.customerId || user?.id;
          const cur = getUserScopedItem<number>(refundOwnerId, 'wallet_balance', 0);
          const refundedBal = cur + (targetOrder.finalAmount || 0);
          setUserScopedItem(refundOwnerId, 'wallet_balance', refundedBal);

          const hist = getUserScopedItem<any[]>(refundOwnerId, 'wallet_history', []);
          const refundTx = {
            id: `w_tx_ref_${Date.now()}`,
            type: 'credit',
            amount: targetOrder.finalAmount || 0,
            description: `Refund for Cancelled Order #${orderId.slice(-6).toUpperCase()}`,
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          };
          setUserScopedItem(refundOwnerId, 'wallet_history', [refundTx, ...hist]);
        } catch (e) {
          console.warn('Wallet refund error:', e);
        }
      }
    }

    updateOrderInSupabase(orderId, patchPayload);

    if (activeTrackingOrder && activeTrackingOrder.id === orderId) {
      setActiveTrackingOrder(prev => {
        if (!prev) return null;
        if (Array.isArray(prev.items) && prev.items.length > 0) {
          orderDescription = prev.items.map(i => i?.foodItem?.name || 'Item').slice(0, 2).join(', ') +
            (prev.items.length > 2 ? ' and more' : '');
        }
        const curPrevHist = Array.isArray(prev.trackingHistory) ? prev.trackingHistory : [];
        const nextHist = curPrevHist.some(h => h.status === status) ? curPrevHist : [
          ...curPrevHist,
          { status, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        ];
        const newPaymentStatus = status === 'cancelled'
          ? (prev.paymentMethod === 'COD' || prev.paymentMethod === 'Pay on Delivery' ? 'cancelled' : 'refund_initiated')
          : prev.paymentStatus;
        return { ...prev, status, paymentStatus: newPaymentStatus, trackingHistory: nextHist };
      });
    }

    // Real-Time Notification Multi-Persona Interceptor
    const subOrderId = orderId.replace('order_', '');
    const defaultRider = deliveryPartners.find(p => p.isApproved && p.isAvailable) || deliveryPartners[0];

    if (status === 'accepted') {
      // Customer: Order Accepted
      triggerPushNotification(
        orderId,
        'accepted',
        '✅ Order Accepted by Restaurant',
        `Great news! The kitchen has accepted your request for "${orderDescription}"!`,
        false,
        'customers'
      );
      // Restaurant: Order Received / Accepted
      triggerPushNotification(
        orderId,
        'accepted',
        '📦 New Order Accepted',
        `Order #${subOrderId} has been accepted and is moving to preparing!`,
        false,
        'restaurants'
      );
    } else if (status === 'preparing') {
      // Customer: Food Preparing
      triggerPushNotification(
        orderId,
        'preparing',
        '👨‍🍳 Chef is Preparing Your Order',
        `The kitchen is crafting your gourmet masterpiece: "${orderDescription}". Packing safely!`,
        false,
        'customers'
      );
      // Rider: New Delivery Request
      triggerPushNotification(
        orderId,
        'preparing',
        '📦 New Delivery Request Available',
        `Route alert! Order #${subOrderId} is being prepared. Assigning partner for pick up.`,
        false,
        'riders'
      );
    } else if (status === 'picked') {
      const activeMatch = orders.find(o => o.id === orderId) || activeTrackingOrder;
      const riderName = activeMatch?.deliveryPartnerName || defaultRider?.name || 'Assigned Partner';
      const riderPhone = activeMatch?.deliveryPartnerPhone || defaultRider?.phone || '';
      const riderVehicle = activeMatch?.deliveryPartnerVehicle || (defaultRider ? `${defaultRider.vehicleType || 'Bike'} (${defaultRider.bikeNumber || ''})` : 'Delivery Partner');

      // Customer: Delivery Started with Delivery Boy Details & Phone Number
      triggerPushNotification(
        orderId,
        'picked',
        `🛵 Delivery Started! ${riderName} is on the way`,
        `Delivery partner ${riderName} (📞 +91 ${riderPhone}) has picked up your food order. Vehicle: ${riderVehicle}. Driving to your doorstep!`,
        false,
        'customers'
      );
      // Customer: Live Location Alert
      triggerPushNotification(
        orderId + '_live_loc',
        'picked',
        `📍 Live Location Active: ${riderName} en route`,
        `Live GPS tracking activated. Partner ${riderName} (📞 +91 ${riderPhone}) is navigating towards your location in Chirala.`,
        false,
        'customers'
      );
      // Rider: Order Assigned
      triggerPushNotification(
        orderId,
        'picked',
        '✅ Delivery Route Assigned',
        `You have been successfully assigned to order #${subOrderId}! Head to customer address.`,
        false,
        'riders'
      );
    } else if (status === 'on_the_way') {
      const activeMatch = orders.find(o => o.id === orderId) || activeTrackingOrder;
      const riderName = activeMatch?.deliveryPartnerName || defaultRider?.name || 'Suresh Kumar';
      const riderPhone = activeMatch?.deliveryPartnerPhone || defaultRider?.phone || '9876543210';

      // Customer: Rider On The Way with Live Location
      triggerPushNotification(
        orderId,
        'on_the_way',
        `🚀 Delivery in Progress: ${riderName} Arriving Soon!`,
        `${riderName} (📞 +91 ${riderPhone}) is cruising towards your destination with "${orderDescription}". Keep your phone handy!`,
        false,
        'customers'
      );
      // Customer: Real-time Live GPS broadcast notification
      triggerPushNotification(
        orderId + '_live_loc_ontheway',
        'on_the_way',
        `📍 Live GPS Signal: ${riderName} is 1.2 km away`,
        `Partner location: Near Chirala Trunk Road / RTC Bus Stand. Tap to view live beacon and direct contact buttons!`,
        false,
        'customers'
      );
      // Rider: Customer Location Updated
      triggerPushNotification(
        orderId,
        'on_the_way',
        '📍 Customer Coordinates Mapped',
        `Safe drop-off coordinates lock-on. Customer address is active in your terminal.`,
        false,
        'riders'
      );
    } else if (status === 'delivered') {
      // Customer: Order Delivered
      triggerPushNotification(
        orderId,
        'delivered',
        '🎉 Order Delivered! Enjoy!',
        `Bon Appétit! Your contactless meal box has been safely hand-delivered.`,
        false,
        'customers'
      );
      // Customer: Rate Your Order
      triggerPushNotification(
        orderId + '_rate',
        'delivered',
        '⭐ Rate Your Order',
        `We value your feedback! Rate your culinary and delivery experience with "${orderDescription}".`,
        false,
        'customers'
      );
      // Customer: Cashback Credited
      triggerPushNotification(
        orderId + '_cashback',
        'delivered',
        '💰 Cashback Points Credited!',
        `Congratulations! Cashback points have been accredited in your loyalty vault.`,
        false,
        'customers'
      );
      // Rider: Earnings Updated
      triggerPushNotification(
        orderId + '_rider_earn',
        'delivered',
        '💰 Earnings Updated',
        `Payout credited! You earned ₹65 + tips for completing delivery #${subOrderId}.`,
        false,
        'riders'
      );
      // Restaurant: Settlement Processed
      triggerPushNotification(
        orderId + '_vendor_settle',
        'delivered',
        '💰 Settlement Processed',
        `Dues cleared! Net settlement of ₹280 processed on merchant nodes.`,
        false,
        'restaurants'
      );
    } else if (status === 'cancelled') {
      // Customer: Order Cancelled
      triggerPushNotification(
        orderId,
        'cancelled',
        '❌ Order Cancelled & Refund Initiated',
        `Your order #${subOrderId} has been cancelled. If pre-paid, refund will credit back shortly.`,
        false,
        'customers'
      );
      // Rider: Order Cancelled
      triggerPushNotification(
        orderId,
        'cancelled',
        '❌ Delivery Cancelled',
        `Route assignment for #${subOrderId} is revoked. The order was cancelled by merchant/admin.`,
        false,
        'riders'
      );
      // Restaurant: Order Cancelled
      triggerPushNotification(
        orderId,
        'cancelled',
        '❌ Order Cancelled',
        `Merchant alert: Order #${subOrderId} was cancelled. Standard merchant compensation check running.`,
        false,
        'restaurants'
      );
      // Super Admin: High Cancellation Rate warning
      triggerPushNotification(
        orderId + '_high_cancel',
        'cancelled',
        '🚨 Super Admin Warning: Sudden Order Cancellation',
        `Cancellation warning: Order #${subOrderId} has failed. cancellation thresholds active.`,
        false,
        'admin'
      );
    }

    addAuditLog('Order Status Update', `Invoice Reference ${orderId} shifted coordinates to status: ${status}.`);
  };

  /**
   * Cancels an order, updates its status to 'cancelled' in Supabase,
   * processes wallet refunds if applicable, and optionally clears it from history if not yet prepared.
   */
  const cancelOrder = async (
    orderId: string, 
    clearFromHistory: boolean = false
  ): Promise<{ success: boolean; cleared?: boolean; error?: string }> => {
    try {
      // 1. If clearFromHistory is selected, remove the order completely
      if (clearFromHistory) {
        const { cancelOrderInSupabase } = await import('../services/supabaseOrders');
        const res = await cancelOrderInSupabase(orderId, { clearFromHistory: true });
        if (res.success) {
          setOrders(prev => prev.filter(o => o.id !== orderId));
          if (activeTrackingOrder && activeTrackingOrder.id === orderId) {
            setActiveTrackingOrder(null);
          }
          addAuditLog('Order Cancelled & Cleared', `Order ${orderId} cancelled and cleared from customer history.`);
          return { success: true, cleared: true };
        }
        return res;
      }

      // 2. Otherwise update status to 'cancelled' (triggers refund processing & notifications)
      changeOrderStatus(orderId, 'cancelled');
      const { cancelOrderInSupabase } = await import('../services/supabaseOrders');
      await cancelOrderInSupabase(orderId, { clearFromHistory: false });
      return { success: true, cleared: false };
    } catch (err: any) {
      console.error('[AppContext] cancelOrder error:', err);
      return { success: false, error: err?.message || 'Failed to cancel order.' };
    }
  };

  /**
   * Removes an individual order from local state, memory cache, authenticated API, and Supabase.
   */
  const removeOrder = async (orderId: string): Promise<{ success: boolean; error?: string }> => {
    try {
      setOrders(prev => prev.filter(o => o.id !== orderId));
      if (activeTrackingOrder && activeTrackingOrder.id === orderId) {
        setActiveTrackingOrder(null);
      }

      const token = await getActiveAuthToken();
      if (token) {
        try {
          await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
          });
        } catch {}
      }

      try {
        const { invalidateOrders } = await import('../utils/tanstackQuery');
        invalidateOrders();
      } catch {}

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to remove order' };
    }
  };

  /**
   * Soft-archives order history from the active customer's view while preserving accounting records.
   */
  const clearOrderHistory = async (phone?: string): Promise<{ success: boolean; count?: number; error?: string }> => {
    try {
      const targetPhone = phone || user?.phone;
      const cleanDigits = targetPhone ? targetPhone.replace(/\D/g, '') : '';
      const activeId = user?.id;

      const toDelete = orders.filter(o => {
        if (activeId && o.customerId === activeId) return true;
        const oPhone = o.customerPhone ? o.customerPhone.replace(/\D/g, '') : '';
        return Boolean(cleanDigits && oPhone === cleanDigits);
      });

      const previousCount = toDelete.length;
      setOrders(prev => prev.filter(o => !toDelete.some(d => d.id === o.id)));
      setActiveTrackingOrder(null);

      const token = await getActiveAuthToken();
      if (token && toDelete.length > 0) {
        await Promise.allSettled(
          toDelete.map(o =>
            fetch(`/api/orders/${encodeURIComponent(o.id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` }
            })
          )
        );
      }

      try {
        const { invalidateOrders } = await import('../utils/tanstackQuery');
        invalidateOrders();
      } catch {}

      return { success: true, count: previousCount };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to clear order history' };
    }
  };

  /**
   * Authoritatively refreshes orders list from backend/Supabase database.
   */
  const refreshOrders = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const hasAdminPrivilege = Boolean(user && isAdmin && isAdminRole(user.role));
      const result = hasAdminPrivilege
        ? await fetchAllOrdersFromSupabase(true)
        : await fetchUserOrdersFromSupabase(user?.phone || '', true, user?.id);

      if (result.error) {
        return {
          success: false,
          error: typeof result.error === 'string' ? result.error : result.error?.message || 'Unable to refresh orders'
        };
      }

      if (Array.isArray(result.data)) {
        const sorted = [...result.data].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );
        setOrders(sorted);
        if (user?.id) {
          setUserScopedItem(user.id, 'orders', sorted);
        }
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to refresh orders list.' };
    }
  };

  /**
   * Admin-only reversible archival of order receipts (preserves original orders, payment records, revenue totals & reports).
   * Never reports success unless authorized backend/database persistence actually succeeds.
   */
  const archiveOrderReceipts = async (orderIds: string[]) => {
    const cleanIds = Array.from(new Set((orderIds || []).map(id => String(id || '').trim()).filter(Boolean)));
    if (cleanIds.length === 0) {
      return { success: false, error: 'Please select at least one receipt.' };
    }

    const canManageReceipts = Boolean(user && isAdmin && isAdminRole(user.role) && hasActiveAdminJwtSession());
    if (!canManageReceipts) {
      return {
        success: false,
        error: 'Unauthorized: Only an authenticated Admin or Super Admin session can archive or delete receipts.'
      };
    }

    try {
      const token = (await getActiveAuthToken()) || getStoredAuthToken();
      if (!token) {
        return {
          success: false,
          error: 'Active Admin authentication token missing. Please re-authenticate as Admin.'
        };
      }

      const resp = await fetch('/api/admin/receipts/archive', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderIds: cleanIds })
      });

      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success) {
        return {
          success: false,
          archivedIds: json?.archivedIds || [],
          failed: json?.failed || [],
          supabaseSynced: Boolean(json?.supabaseSynced),
          blocker: Boolean(json?.blocker),
          error: json?.error || `Server rejected receipt archival request (HTTP ${resp.status}).`
        };
      }

      try {
        const { invalidateOrders } = await import('../utils/tanstackQuery');
        invalidateOrders();
      } catch {}

      await refreshOrders();
      addAuditLog(
        'Receipt Archived',
        `Admin archived ${cleanIds.length} receipt(s) reversibly while preserving original orders and financial history.`
      );

      return {
        success: true,
        archivedIds: json.archivedIds || cleanIds,
        supabaseSynced: Boolean(json.supabaseSynced)
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error while archiving receipts.'
      };
    }
  };

  /**
   * Admin-only restore of previously archived receipts.
   */
  const restoreOrderReceipts = async (orderIds: string[]) => {
    const cleanIds = Array.from(new Set((orderIds || []).map(id => String(id || '').trim()).filter(Boolean)));
    if (cleanIds.length === 0) {
      return { success: false, error: 'Please select at least one archived receipt.' };
    }

    const canManageReceipts = Boolean(user && isAdmin && isAdminRole(user.role) && hasActiveAdminJwtSession());
    if (!canManageReceipts) {
      return {
        success: false,
        error: 'Unauthorized: Only an authenticated Admin or Super Admin session can restore archived receipts.'
      };
    }

    try {
      const token = (await getActiveAuthToken()) || getStoredAuthToken();
      if (!token) {
        return {
          success: false,
          error: 'Active Admin authentication token missing. Please re-authenticate as Admin.'
        };
      }

      const resp = await fetch('/api/admin/receipts/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderIds: cleanIds })
      });

      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success) {
        return {
          success: false,
          restoredIds: json?.restoredIds || [],
          failed: json?.failed || [],
          supabaseSynced: Boolean(json?.supabaseSynced),
          blocker: Boolean(json?.blocker),
          error: json?.error || `Server rejected receipt restore request (HTTP ${resp.status}).`
        };
      }

      try {
        const { invalidateOrders } = await import('../utils/tanstackQuery');
        invalidateOrders();
      } catch {}

      await refreshOrders();
      addAuditLog(
        'Receipt Restored',
        `Admin restored ${cleanIds.length} archived receipt(s) to the active receipt list.`
      );

      return {
        success: true,
        restoredIds: json.restoredIds || cleanIds,
        supabaseSynced: Boolean(json.supabaseSynced)
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Network error while restoring receipts.'
      };
    }
  };

  const handleOrderScopeArchival = async (
    scope: 'report' | 'territory' | 'completed' | 'cancelled',
    archive: boolean,
    orderIds: string[],
    options?: { clearAll?: boolean }
  ): Promise<{ success: boolean; updatedIds?: string[]; error?: string }> => {
    const cleanIds = Array.from(new Set((orderIds || []).map(id => String(id || '').trim()).filter(Boolean)));
    const clearAll = Boolean(options?.clearAll);
    if (cleanIds.length === 0 && !clearAll) {
      return { success: false, error: 'Please select at least one order record.' };
    }
    if (!user || !isAdmin || !isAdminRole(user.role) || !hasActiveAdminJwtSession()) {
      return { success: false, error: 'Unauthorized: Authorized Admin session required.' };
    }
    try {
      const token = (await getActiveAuthToken()) || getStoredAuthToken();
      const endpoint = `/api/admin/orders/${scope}-${archive ? 'archive' : 'restore'}`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ orderIds: cleanIds, ...(clearAll ? { clearAll: true } : {}) })
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success) {
        return { success: false, error: json?.error || `Failed to update ${scope} view (HTTP ${resp.status}).` };
      }
      const idSet = new Set<string>(json.updatedIds || cleanIds);
      const flagField =
        scope === 'report'
          ? 'reportArchived'
          : scope === 'territory'
          ? 'territoryArchived'
          : scope === 'completed'
          ? 'completedArchived'
          : 'cancelledArchived';
      const atField = `${flagField}At`;
      const byField = `${flagField}By`;
      const nowIso = new Date().toISOString();
      const adminActor = String(user.phone || user.name || 'admin');
      setOrders(prev =>
        prev.map(o =>
          idSet.has(o.id)
            ? {
                ...o,
                [flagField]: archive,
                [atField]: archive ? nowIso : undefined,
                [byField]: archive ? adminActor : undefined
              }
            : o
        )
      );
      try {
        const { invalidateOrders } = await import('../utils/tanstackQuery');
        invalidateOrders();
      } catch {}
      const scopeLabel =
        scope === 'report'
          ? 'Sales Report'
          : scope === 'territory'
          ? 'Territory Console'
          : scope === 'completed'
          ? 'Completed Orders List'
          : 'Cancelled Orders List';
      addAuditLog(
        `${scopeLabel} ${archive ? 'Cleared' : 'Restored'}`,
        `Admin ${archive ? 'archived' : 'restored'} ${idSet.size} order(s) in ${scopeLabel}.`
      );
      return { success: true, updatedIds: Array.from(idSet) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while updating records.' };
    }
  };

  const archiveReportOrders = (orderIds: string[]) => handleOrderScopeArchival('report', true, orderIds);
  const restoreReportOrders = (orderIds: string[]) => handleOrderScopeArchival('report', false, orderIds);
  const archiveTerritoryOrders = (orderIds: string[]) => handleOrderScopeArchival('territory', true, orderIds);
  const restoreTerritoryOrders = (orderIds: string[]) => handleOrderScopeArchival('territory', false, orderIds);
  const archiveCompletedOrders = (orderIds: string[], clearAll?: boolean) =>
    handleOrderScopeArchival('completed', true, orderIds, { clearAll });
  const restoreCompletedOrders = (orderIds: string[]) =>
    handleOrderScopeArchival('completed', false, orderIds);
  const archiveCancelledOrders = (orderIds: string[], clearAll?: boolean) =>
    handleOrderScopeArchival('cancelled', true, orderIds, { clearAll });
  const restoreCancelledOrders = (orderIds: string[]) =>
    handleOrderScopeArchival('cancelled', false, orderIds);

  // Tracking Simulation loop
  useEffect(() => {
    const trackedOrder = activeTrackingOrderRef.current;
    if (!trackedOrder) {
      setDeliveryRouteProgress(0);
      return;
    }

    let intervalId: any;
    if (trackedOrder.status !== 'delivered' && trackedOrder.status !== 'cancelled') {
      intervalId = setInterval(() => {
        const currentOrder = activeTrackingOrderRef.current;
        if (!currentOrder || currentOrder.status === 'delivered' || currentOrder.status === 'cancelled') {
          clearInterval(intervalId);
          return;
        }
        setDeliveryRouteProgress(prev => {
          const next = prev + 5;
          if (currentOrder.status === 'on_the_way' && next === 80) {
            triggerPushNotification(
              currentOrder.id + '_soon',
              'on_the_way',
              '⏱ Arriving Soon!',
              'Our delivery partner is under 500 meters away. Clean up your dining table now!',
              false,
              'customers'
            );
          }
          if (next >= 100) {
            // Trigger stage transitions in chronological sequence
            const currentStage = currentOrder.status;
            if (currentStage === 'accepted') {
              changeOrderStatus(currentOrder.id, 'preparing', true);
            } else if (currentStage === 'preparing') {
              changeOrderStatus(currentOrder.id, 'picked', true);
            } else if (currentStage === 'picked') {
              changeOrderStatus(currentOrder.id, 'on_the_way', true);
            } else if (currentStage === 'on_the_way') {
              changeOrderStatus(currentOrder.id, 'delivered', true);
              clearInterval(intervalId);
              return 100;
            }
            return 0; // Reset vehicle route progress for the next route segment
          }
          return next;
        });
      }, 1500); // Quick incremental progress for delightful simulation
    }

    return () => clearInterval(intervalId);
  }, [activeTrackingOrder?.id, activeTrackingOrder?.status]);

  // Delivery Partner Settings
  const registerAsPartner = (name: string, phone: string, docs: any) => {
    const isApproved = true; // Auto-validated details for high fidelity
    const generatedId = `partner_${Date.now()}`;
    const newPartner: DeliveryPartnerProfile = {
      id: generatedId,
      name,
      phone,
      isApproved,
      isAvailable: true,
      walletBalance: 0,
      documents: docs,
      earnings: [],
      earningRecords: [],
      payouts: []
    };
    
    // Set both the session and global lists
    setDeliveryPartner(newPartner);
    setDeliveryPartners(prev => [...prev, newPartner]);
    
    // Notifications triggers
    triggerPushNotification(
      newPartner.id,
      'accepted',
      '🎉 Welcome to NUVVO Rider Network!',
      `Hey ${name}! Your account is fully verified. Set yourself to active to start earning now!`,
      false,
      'riders'
    );
    
    triggerPushNotification(
      newPartner.id,
      'accepted',
      '🆕 New Rider Registration Accepted',
      `Internal audit: Rider "${name}" (${phone}) has registered successfully. KYC approved.`,
      false,
      'admin'
    );

    addAuditLog('Partner Registered', `Aadhaar License verification complete. Account designated: Approved.`);
  };

  const partnerOtpVerify = (phone: string): boolean => {
    // Check if the partner exists in our global list first, to load their full profile sessions!
    const foundGlobal = deliveryPartners.find(p => p.phone === phone);
    if (foundGlobal) {
      setDeliveryPartner({ ...foundGlobal, isAvailable: true });
      addAuditLog('Partner Authenticated', `Dynamic terminal access authorized for cellular ID ${phone}`);
      return true;
    }
    
    if (deliveryPartner && deliveryPartner.phone === phone) {
      setDeliveryPartner(prev => {
        if (!prev) return null;
        return { ...prev, isAvailable: true };
      });
      addAuditLog('Partner Authenticated', `Dynamic terminal access authorized for cellular ID ${phone}`);
      return true;
    }
    return false;
  };

  const updatePartnerAvailability = (available: boolean) => {
    if (!deliveryPartner) return;
    const updated = { ...deliveryPartner, isAvailable: available };
    setDeliveryPartner(updated);
    setDeliveryPartners(prev => prev.map(p => p.id === deliveryPartner.id ? updated : p));
  };

  const partnerAcceptOrder = (orderId: string) => {
    changeOrderStatus(orderId, 'preparing', true);
    addAuditLog('Delivery Accepted', `Partner assigned route to execute delivery invoice ${orderId}`);
  };

  const partnerRejectOrder = (orderId: string) => {
    addAuditLog('Delivery Rejected', `Partner passed route assignment on delivery invoice ${orderId}`);
  };

  const partnerCompleteDelivery = (orderId: string, customTip?: number) => {
    changeOrderStatus(orderId, 'delivered', true);
    if (deliveryPartner) {
      // Find order to check custom tip
      const order = orders.find(o => o.id === orderId);
      const tipVal = customTip !== undefined ? customTip : (order?.tip || 0);
      
      const rId = order?.items[0]?.foodItem?.restaurantId;
      const restName = restaurantsList.find(r => r.id === rId)?.name || 'Sri Sivarama Food Court';
      const cArea = order?.address?.locality || order?.address?.area || 'Perala Bypass';
      
      // Calculate active bonuses under current settings
      const now = new Date();
      const isWeekend = now.getDay() === 0 || now.getDay() === 6;
      const isPeakHour = (now.getHours() >= 12 && now.getHours() <= 14) || (now.getHours() >= 19 && now.getHours() <= 21);
      const isRain = Math.random() > 0.6; // 40% chance of rain simulation for completed deliveries
      const isFestival = Math.random() > 0.8; // 20% translation chance
      
      const peakBonus = isPeakHour ? incentiveSettings.peakHourBonus : 0;
      const festBonus = isFestival ? incentiveSettings.festivalBonus : 0;
      const rainBonus = isRain ? incentiveSettings.rainBonus : 0;
      const weekBonus = isWeekend ? incentiveSettings.weekendBonus : 0;
      const refBonus = 0; // referral is earned during registrations, but let's keep it in structure
      
      const baseFee = order?.deliveryFee || 65;
      const totalBonus = peakBonus + festBonus + rainBonus + weekBonus + refBonus;
      const totalEarned = baseFee + totalBonus + tipVal;
      
      const newRecord: RiderEarningRecord = {
        id: `earn_${deliveryPartner.id}_${Date.now()}`,
        orderId,
        restaurantName: restName,
        customerArea: cArea,
        deliveryFee: baseFee,
        bonus: {
          peakHour: peakBonus,
          festival: festBonus,
          rain: rainBonus,
          weekend: weekBonus,
          referral: refBonus
        },
        tip: tipVal,
        totalEarned,
        date: now.toISOString()
      };
      
      const updatedRecords = [newRecord, ...(deliveryPartner.earningRecords || [])];
      const updatedEarnings = [{ orderId, amount: totalEarned, date: now.toLocaleDateString() }, ...(deliveryPartner.earnings || [])];
      
      // Update this partner profile
      const updatedPartner = {
        ...deliveryPartner,
        walletBalance: deliveryPartner.walletBalance + totalEarned,
        completedOrdersCount: (deliveryPartner.completedOrdersCount || 0) + 1,
        earnings: updatedEarnings,
        earningRecords: updatedRecords
      };
      
      setDeliveryPartner(updatedPartner);
      
      // Sync in global list
      setDeliveryPartners(prev => prev.map(p => p.id === deliveryPartner.id ? updatedPartner : p));
      
      // Send notifications to rider
      // 1. 💰 Earnings Updated
      const earningsBody = `Successfully earned ₹${totalEarned} for Order #${orderId.split('_')[1] || orderId}! (Base: ₹${baseFee}, Tip: ₹${tipVal}, Bonuses: ₹${totalBonus})`;
      triggerPushNotification(orderId, 'delivered', '💰 Earnings Updated', earningsBody, false, 'riders');
      
      // 2. 🎉 Bonus Credited
      if (totalBonus > 0) {
        const bonusBody = `Applied incentives:${peakBonus ? ' Peak Hour ' : ''}${rainBonus ? ' Rain Delivery ' : ''}${weekBonus ? ' Weekend ' : ''}${festBonus ? ' Festival ' : ''}`;
        triggerPushNotification(orderId, 'delivered', '🎉 Bonus Credited', `₹${totalBonus} added in incentives! ${bonusBody}`, true, 'riders');
      }
      
      addAuditLog('Delivery Earning Reconciled', `Partner ${deliveryPartner.name} completed order ${orderId} and earned dynamic payout of ₹${totalEarned}`);
    } else {
      addAuditLog('Delivery Complete', `Partner verified successfully dropped packet for ${orderId}`);
    }
  };

  const requestPayout = (riderId: string, amount: number) => {
    // Update the rider's payouts
    const generatePayoutId = `payout_${riderId}_req_${Date.now()}`;
    const newPayoutRequest: RiderPayout = {
      id: generatePayoutId,
      riderId,
      riderName: deliveryPartners.find(p => p.id === riderId)?.name || 'Partner',
      amount,
      status: 'Pending',
      requestDate: new Date().toISOString(),
      bankAccount: '918273645012',
      bankIfsc: 'SBIN0001234'
    };

    setDeliveryPartners(prev => prev.map(p => {
      if (p.id === riderId) {
        const updatedPayouts = [newPayoutRequest, ...(p.payouts || [])];
        return {
          ...p,
          walletBalance: Math.max(0, p.walletBalance - amount),
          payouts: updatedPayouts
        };
      }
      return p;
    }));

    if (deliveryPartner && deliveryPartner.id === riderId) {
      setDeliveryPartner(prev => {
        if (!prev) return null;
        const updatedPayouts = [newPayoutRequest, ...(prev.payouts || [])];
        return {
          ...prev,
          walletBalance: Math.max(0, prev.walletBalance - amount),
          payouts: updatedPayouts
        };
      });
    }

    addAuditLog('Payout Requested', `Rider ${riderId} requested payout of ₹${amount} to their registered bank account.`);
  };

  const approvePayout = (payoutId: string) => {
    if (!checkSuperAdminPermission('Approve Rider Payout')) return;
    let affectedRiderId = '';
    let payoutAmount = 0;

    setDeliveryPartners(prev => prev.map(p => {
      const hasPayout = p.payouts?.find(pay => pay.id === payoutId);
      if (hasPayout) {
        affectedRiderId = p.id;
        payoutAmount = hasPayout.amount;
        const updatedPayouts = p.payouts?.map(pay => {
          if (pay.id === payoutId) {
            return {
              ...pay,
              status: 'Paid' as const,
              payoutDate: new Date().toISOString(),
              referenceId: `REF-${Math.floor(100000 + Math.random() * 900000)}`
            };
          }
          return pay;
        });
        return {
          ...p,
          payouts: updatedPayouts
        };
      }
      return p;
    }));

    if (deliveryPartner && deliveryPartner.id === affectedRiderId) {
      setDeliveryPartner(prev => {
        if (!prev) return null;
        const updatedPayouts = prev.payouts?.map(pay => {
          if (pay.id === payoutId) {
            return {
              ...pay,
              status: 'Paid' as const,
              payoutDate: new Date().toISOString(),
              referenceId: `REF-${Math.floor(100000 + Math.random() * 900000)}`
            };
          }
          return pay;
        });
        return {
          ...prev,
          payouts: updatedPayouts
        };
      });
    }

    // Trigger notification and automated email to the rider about processed payout
    if (affectedRiderId) {
      const rider = deliveryPartners.find(p => p.id === affectedRiderId);
      const riderName = rider?.name || 'Partner Rider';
      const riderEmail = `${riderName.toLowerCase().replace(/[^a-z0-9]/g, '')}@nuvvo.delivery`;
      
      const emailBodyHtml = `
<div style="font-family: system-ui, -apple-system, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff; color: #1e293b; text-align: left;">
  <!-- Header Banner -->
  <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 24px 32px; text-align: left;">
    <div style="font-size: 24px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; margin-bottom: 4px;">Nuvvo Delivery Network</div>
    <div style="font-size: 12px; font-weight: 600; color: #a7f3d0; text-transform: uppercase; letter-spacing: 1px;">Official Payout Statement</div>
  </div>
  
  <!-- Main Content -->
  <div style="padding: 32px;">
    <p style="font-size: 15px; line-height: 1.6; margin-top: 0;">Hello <strong>${riderName}</strong>,</p>
    <p style="font-size: 15px; line-height: 1.6; color: #475569;">Great work this cycle! Your delivery partner payout has been successfully processed by the Chirala Super Admin panel. The funds are currently on their way to your registered bank account via standard IMPS transfer.</p>
    
    <!-- Summary Box -->
    <div style="background-color: #f8fafc; border: 1px solid #f1f5f9; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
      <span style="font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px;">Total Amount Disbursed</span>
      <span style="font-size: 32px; font-weight: 900; color: #059669; font-family: monospace;">₹${payoutAmount.toLocaleString()}</span>
    </div>
    
    <!-- Transaction Details Table -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px;">
      <thead>
        <tr style="border-bottom: 2px solid #e2e8f0;">
          <th style="text-align: left; padding: 8px 0; color: #64748b; font-weight: 700; text-transform: uppercase;">Reference / Detail</th>
          <th style="text-align: right; padding: 8px 0; color: #64748b; font-weight: 700; text-transform: uppercase;">Value</th>
        </tr>
      </thead>
      <tbody>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Payout Request ID</td>
          <td style="padding: 12px 0; text-align: right; font-family: monospace; font-weight: 700; color: #0f172a;">${payoutId}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Settlement Status</td>
          <td style="padding: 12px 0; text-align: right;"><span style="background-color: #d1fae5; color: #065f46; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 9999px;">PAID / DISBURSED</span></td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Settlement Cycle Date</td>
          <td style="padding: 12px 0; text-align: right; color: #334155; font-weight: 600;">${new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Channel / Protocol</td>
          <td style="padding: 12px 0; text-align: right; color: #334155; font-weight: 600;">IMPS Direct Bank Dispatches</td>
        </tr>
      </tbody>
    </table>
    
    <div style="margin-top: 32px; font-size: 12px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; line-height: 1.5;">
      This is an automated system simulation transaction record for the Nuvvo Chirala partner network. If you notice any inconsistencies, please write to operations@nuvvo.delivery.
    </div>
  </div>
</div>
`;

      sendPayoutSummaryEmail({
        recipientType: 'rider',
        recipientName: riderName,
        to: riderEmail,
        amount: payoutAmount,
        payoutId: payoutId,
        subject: `💳 Nuvvo Partner Payout Complete (Ref #${payoutId})`,
        bodyHtml: emailBodyHtml
      });

      triggerPushNotification(
        payoutId,
        'delivered' as OrderStatus,
        '✅ Payout Processed',
        `Your payout of ₹${payoutAmount} has been approved and successfully credited to your bank account!`,
        false,
        'riders'
      );
    }

    addAuditLog('Payout Approved', `Super Admin approved transactions Ref #${payoutId} for payout amount ₹${payoutAmount}.`);
  };

  const sendPayoutSummaryEmail = (params: {
    recipientType: 'rider' | 'restaurant_owner';
    recipientName: string;
    to: string;
    amount: number;
    payoutId: string;
    subject: string;
    bodyHtml: string;
  }) => {
    const newEmail: SimulatedEmail = {
      id: `email_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      to: params.to,
      recipientType: params.recipientType,
      recipientName: params.recipientName,
      subject: params.subject,
      bodyHtml: params.bodyHtml,
      timestamp: new Date().toISOString(),
      payoutId: params.payoutId,
      amount: params.amount,
    };
    
    setPayoutEmails(prev => [newEmail, ...prev]);
    addAuditLog(
      'Notification Email Sent', 
      `Automated summary email sent to ${params.recipientType === 'rider' ? 'Rider' : 'Restaurant Owner'} (${params.recipientName}) for payout Ref #${params.payoutId} of ₹${params.amount}.`
    );
  };

  const processMerchantPayout = (restaurantId: string, amount: number) => {
    const restaurant = restaurantsList.find(r => r.id === restaurantId);
    const name = restaurant?.name || 'Selected Vendor';
    const email = `owner@${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
    const refCode = `PAY-MERCH-${Math.floor(100000 + Math.random() * 900000)}`;
    
    const bodyHtml = `
<div style="font-family: system-ui, -apple-system, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff; color: #1e293b; text-align: left;">
  <!-- Header Banner -->
  <div style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); padding: 24px 32px; text-align: left;">
    <div style="font-size: 24px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; margin-bottom: 4px;">Nuvvo Merchant Network</div>
    <div style="font-size: 12px; font-weight: 600; color: #ffedd5; text-transform: uppercase; letter-spacing: 1px;">Commercial Settlement Summary</div>
  </div>
  
  <!-- Main Content -->
  <div style="padding: 32px;">
    <p style="font-size: 15px; line-height: 1.6; margin-top: 0;">Dear <strong>${name}</strong> Owner,</p>
    <p style="font-size: 15px; line-height: 1.6; color: #475569;">Your merchant payout settlement has been processed and successfully dispatched by the Chirala Super Admin operations group. A bank wire has been authorized for immediate release to your commercial bank account.</p>
    
    <!-- Summary Box -->
    <div style="background-color: #fdf8f6; border: 1px solid #ffedd5; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
      <span style="font-size: 12px; font-weight: 700; color: #c2410c; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px;">Net Disbursed Amount</span>
      <span style="font-size: 32px; font-weight: 900; color: #ea580c; font-family: monospace;">₹${amount.toLocaleString()}</span>
    </div>
    
    <!-- Transaction Details Table -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px;">
      <thead>
        <tr style="border-bottom: 2px solid #e2e8f0;">
          <th style="text-align: left; padding: 8px 0; color: #64748b; font-weight: 700; text-transform: uppercase;">Reference / Detail</th>
          <th style="text-align: right; padding: 8px 0; color: #64748b; font-weight: 700; text-transform: uppercase;">Value</th>
        </tr>
      </thead>
      <tbody>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Settlement Ref Code</td>
          <td style="padding: 12px 0; text-align: right; font-family: monospace; font-weight: 700; color: #0f172a;">${refCode}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Status</td>
          <td style="padding: 12px 0; text-align: right;"><span style="background-color: #ffedd5; color: #c2410c; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 9999px;">SETTLED / CLEARED</span></td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Settlement Date</td>
          <td style="padding: 12px 0; text-align: right; color: #334155; font-weight: 600;">${new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Payment Mode</td>
          <td style="padding: 12px 0; text-align: right; color: #334155; font-weight: 600;">Direct IMPS Commercial Clearing</td>
        </tr>
      </tbody>
    </table>
    
    <div style="margin-top: 32px; font-size: 12px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; line-height: 1.5;">
      This is an automated system simulation transaction record for the Nuvvo Chirala partner network. If you notice any inconsistencies, please write to merchant-support@nuvvo.delivery.
    </div>
  </div>
</div>
`;

    // 1. Add email record
    sendPayoutSummaryEmail({
      recipientType: 'restaurant_owner',
      recipientName: name,
      to: email,
      amount: amount,
      payoutId: refCode,
      subject: `💵 Commercial Merchant Settlement Complete: ${name} (Ref #${refCode})`,
      bodyHtml: bodyHtml
    });

    // 2. Trigger push notification
    triggerPushNotification(
      'k_payout', 
      'accepted', 
      '💵 Merchant Settlement Complete', 
      `Operations processed ₹${amount.toLocaleString()} daily terminal vendor payout for ${name}.`, 
      false, 
      'restaurants'
    );

    // 3. Append to merchantPayouts array
    const newPayout: MerchantPayout = {
      id: refCode,
      restaurantId: restaurantId,
      restaurantName: name,
      amount: amount,
      status: 'Paid',
      requestDate: new Date().toISOString(),
      payoutDate: new Date().toISOString(),
      bankAccount: `XXXXXX${Math.floor(1000 + Math.random() * 9000)}`,
      bankIfsc: 'SBIN0000832'
    };
    setMerchantPayouts(prev => [newPayout, ...prev]);
  };

  const approveMerchantPayout = (payoutId: string) => {
    setMerchantPayouts(prev => prev.map(p => {
      if (p.id === payoutId) {
        const updatedPayout = {
          ...p,
          status: 'Paid' as const,
          payoutDate: new Date().toISOString()
        };
        
        // Trigger notification and automated email to the restaurant owner about processed payout
        const email = `owner@${p.restaurantName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
        const bodyHtml = `
<div style="font-family: system-ui, -apple-system, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff; color: #1e293b; text-align: left;">
  <!-- Header Banner -->
  <div style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); padding: 24px 32px; text-align: left;">
    <div style="font-size: 24px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; margin-bottom: 4px;">Nuvvo Merchant Network</div>
    <div style="font-size: 12px; font-weight: 600; color: #ffedd5; text-transform: uppercase; letter-spacing: 1px;">Commercial Settlement Summary</div>
  </div>
  
  <!-- Main Content -->
  <div style="padding: 32px;">
    <p style="font-size: 15px; line-height: 1.6; margin-top: 0;">Dear <strong>${p.restaurantName}</strong> Owner,</p>
    <p style="font-size: 15px; line-height: 1.6; color: #475569;">Your merchant payout settlement has been processed and successfully dispatched by the Chirala Super Admin operations group. A bank wire has been authorized for immediate release to your commercial bank account.</p>
    
    <!-- Summary Box -->
    <div style="background-color: #fdf8f6; border: 1px solid #ffedd5; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
      <span style="font-size: 12px; font-weight: 700; color: #c2410c; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px;">Net Disbursed Amount</span>
      <span style="font-size: 32px; font-weight: 900; color: #ea580c; font-family: monospace;">₹${p.amount.toLocaleString()}</span>
    </div>
    
    <!-- Transaction Details Table -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px;">
      <thead>
        <tr style="border-bottom: 2px solid #e2e8f0;">
          <th style="text-align: left; padding: 8px 0; color: #64748b; font-weight: 700; text-transform: uppercase;">Reference / Detail</th>
          <th style="text-align: right; padding: 8px 0; color: #64748b; font-weight: 700; text-transform: uppercase;">Value</th>
        </tr>
      </thead>
      <tbody>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Settlement Ref Code</td>
          <td style="padding: 12px 0; text-align: right; font-family: monospace; font-weight: 700; color: #0f172a;">${p.id}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Status</td>
          <td style="padding: 12px 0; text-align: right;"><span style="background-color: #ffedd5; color: #c2410c; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 9999px;">SETTLED / CLEARED</span></td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Settlement Date</td>
          <td style="padding: 12px 0; text-align: right; color: #334155; font-weight: 600;">${new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 12px 0; font-weight: 500; color: #334155;">Payment Mode</td>
          <td style="padding: 12px 0; text-align: right; color: #334155; font-weight: 600;">Direct IMPS Commercial Clearing</td>
        </tr>
      </tbody>
    </table>
    
    <div style="margin-top: 32px; font-size: 12px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; line-height: 1.5;">
      This is an automated system simulation transaction record for the Nuvvo Chirala partner network. If you notice any inconsistencies, please write to merchant-support@nuvvo.delivery.
    </div>
  </div>
</div>
`;

        sendPayoutSummaryEmail({
          recipientType: 'restaurant_owner',
          recipientName: p.restaurantName,
          to: email,
          amount: p.amount,
          payoutId: p.id,
          subject: `💵 Commercial Merchant Settlement Complete: ${p.restaurantName} (Ref #${p.id})`,
          bodyHtml: bodyHtml
        });

        triggerPushNotification(
          'k_payout', 
          'accepted', 
          '💵 Merchant Settlement Complete', 
          `Operations processed ₹${p.amount.toLocaleString()} daily terminal vendor payout for ${p.restaurantName}.`, 
          false, 
          'restaurants'
        );

        addAuditLog('Merchant Payout Approved', `Approved settlement of ₹${p.amount} for ${p.restaurantName} (Ref #${p.id}).`);

        return updatedPayout;
      }
      return p;
    }));
  };


  const addRiderEarningRecord = (riderId: string, record: Omit<RiderEarningRecord, 'id' | 'date'>) => {
    const now = new Date();
    const newRecord: RiderEarningRecord = {
      ...record,
      id: `earn_adj_${riderId}_${Date.now()}`,
      date: now.toISOString()
    };

    setDeliveryPartners(prev => prev.map(p => {
      if (p.id === riderId) {
        const updatedRecords = [newRecord, ...(p.earningRecords || [])];
        const updatedEarnings = [{ orderId: record.orderId, amount: record.totalEarned, date: now.toLocaleDateString() }, ...(p.earnings || [])];
        return {
          ...p,
          walletBalance: p.walletBalance + record.totalEarned,
          earningRecords: updatedRecords,
          earnings: updatedEarnings
        };
      }
      return p;
    }));

    if (deliveryPartner && deliveryPartner.id === riderId) {
      setDeliveryPartner(prev => {
        if (!prev) return null;
        const updatedRecords = [newRecord, ...(prev.earningRecords || [])];
        const updatedEarnings = [{ orderId: record.orderId, amount: record.totalEarned, date: now.toLocaleDateString() }, ...(prev.earnings || [])];
        return {
          ...prev,
          walletBalance: prev.walletBalance + record.totalEarned,
          earningRecords: updatedRecords,
          earnings: updatedEarnings
        };
      });
    }

    addAuditLog('Admin Earnings Adjustment', `Admin logged ₹${record.totalEarned} earnings for Rider ${riderId}.`);
  };

  const addDeliveryPartner = (
    name: string,
    phone: string,
    initialBalance: number = 0,
    bikeNumber: string = '',
    whatsAppPhone: string = '',
    address: string = '',
    vehicleType: 'Bike' | 'Scooter' | 'Cycle' | 'Auto' | 'Other' = 'Bike',
    aadhaar: string = '',
    drivingLicense: string = '',
    avatar: string = '',
    isApproved: boolean = true,
    monthlySalary: number = 15000,
    serviceArea: string = '',
    joiningDate: string = ''
  ) => {
    if (!isAdmin && !isSuperAdmin) {
      alert('Access Denied: Only authorized Admin or Super Admin can manage delivery partners.');
      return;
    }
    const defaultAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
    const statusVal = isApproved ? 'Available' : 'Registration Pending';
    const resolvedArea = serviceArea || address || 'Chirala Central';
    const resolvedJoinDate = joiningDate || new Date().toISOString().split('T')[0];
    
    const newPartner: DeliveryPartnerProfile = {
      id: `partner_${Date.now()}`,
      name,
      phone,
      whatsAppPhone: whatsAppPhone || phone,
      address: address || resolvedArea,
      serviceArea: resolvedArea,
      joiningDate: resolvedJoinDate,
      vehicleType,
      bikeNumber: bikeNumber || `AP ${10 + Math.floor(Math.random() * 30)} XX ${1000 + Math.floor(Math.random() * 9000)}`,
      aadhaar: aadhaar || `${1000 + Math.floor(Math.random() * 9000)}-${1000 + Math.floor(Math.random() * 9000)}-${1000 + Math.floor(Math.random() * 9000)}`,
      drivingLicense: drivingLicense || `DL-AP${10 + Math.floor(Math.random() * 90)}${2000 + Math.floor(Math.random() * 26)}${10000 + Math.floor(Math.random() * 90000)}`,
      avatar: avatar || defaultAvatar,
      isApproved,
      isAvailable: isApproved && statusVal === 'Available',
      status: statusVal,
      rating: 5.0,
      completedOrdersCount: 0,
      currentLocation: { lat: 15.8246 + (Math.random() - 0.5) * 0.015, lng: 80.3533 + (Math.random() - 0.5) * 0.015 },
      walletBalance: initialBalance,
      earnings: [],
      monthlySalary: monthlySalary || 15000,
      salaryPayments: []
    };
    
    setDeliveryPartners(prev => [...prev, newPartner]);
    addAuditLog('Staff Onboarded', `Administrator internal delivery staff onboarding completed: ${name} (+91 ${phone}) with monthly salary ₹${monthlySalary || 15000}`);
    
    // Auto-generate notifications
    const newNotis = [
      {
        id: `noti_rider_reg_${Date.now()}`,
        title: 'New Staff Registered',
        body: `Delivery staff ${name} registered with monthly salary ₹${monthlySalary || 15000}.`,
        timestamp: new Date().toISOString(),
        read: false
      },
      ...(!isApproved ? [{
        id: `noti_rider_doc_${Date.now()}`,
        title: 'Document Approval Pending',
        body: `Verify documents (Aadhaar & DL) submitted by ${name}.`,
        timestamp: new Date().toISOString(),
        read: false
      }] : [])
    ];
    setNotifications(prev => [...newNotis, ...prev]);
  };

  const recordStaffSalaryPayment = (staffId: string, payment: { monthYear: string; amount: number; paymentDate: string; paymentMode: 'Bank Transfer' | 'UPI' | 'Cash' | 'Cheque'; referenceId: string; notes?: string }): { success: boolean; error?: string } => {
    if (!isAdmin && !isSuperAdmin && !isAuthorizedAdminPhone(user?.phone)) {
      return { success: false, error: 'Access Denied: Only Admin or Super Admin can disburse staff salaries.' };
    }

    const partner = deliveryPartners.find(p => p.id === staffId);
    if (!partner) {
      return { success: false, error: 'Staff member not found.' };
    }

    const existingPayments = partner.salaryPayments || [];
    // Prevent duplicate salary payments for the same staff member and month!
    const duplicate = existingPayments.find(p => p.monthYear.trim().toLowerCase() === payment.monthYear.trim().toLowerCase());
    if (duplicate) {
      return {
        success: false,
        error: `Duplicate payment blocked: Salary for ${payment.monthYear} has already been recorded for ${partner.name} (Ref #${duplicate.referenceId} on ${duplicate.paymentDate}).`
      };
    }

    const newPayment: StaffSalaryPayment = {
      id: `sal_${staffId}_${Date.now()}`,
      staffId,
      staffName: partner.name,
      monthYear: payment.monthYear.trim(),
      amount: Number(payment.amount),
      paymentDate: payment.paymentDate,
      paymentMode: payment.paymentMode,
      referenceId: payment.referenceId || `SAL-${Date.now().toString().slice(-6)}`,
      notes: payment.notes || '',
      recordedAt: new Date().toISOString(),
      recordedBy: user?.name || user?.phone || 'Chirala Central Operations'
    };

    const updated = [newPayment, ...existingPayments];
    setDeliveryPartners(prev => prev.map(p => p.id === staffId ? { ...p, salaryPayments: updated } : p));
    addAuditLog('Salary Payment Recorded', `Disbursed ₹${payment.amount} salary for ${partner.name} (${payment.monthYear}) via ${payment.paymentMode}. Ref: ${newPayment.referenceId}`);
    return { success: true };
  };

  const updateRiderStatus = async (
    id: string,
    isApproved: boolean,
    status: DeliveryPartnerProfile['status']
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      return { success: false, error: 'Access Denied: Administrative authorization required.' };
    }
    const existing = deliveryPartners.find(p => p.id === id);
    if (!existing) {
      return { success: false, error: 'Delivery rider not found.' };
    }
    const nextIsAvailable = status === 'Available';
    try {
      const tok = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      if (tok) {
        const resp = await fetch(`/api/admin/delivery-partners/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ isApproved, status, isAvailable: nextIsAvailable })
        });
        if (resp.status !== 404) {
          const json = await resp.json().catch(() => null);
          if (!resp.ok || json?.success === false) {
            return { success: false, error: json?.error || `Failed to update rider status (HTTP ${resp.status}).` };
          }
        }
      }
      setDeliveryPartners(prev =>
        prev.map(p => {
          if (p.id === id) {
            const updated = { ...p, isApproved, status, isAvailable: nextIsAvailable };
            if (status === 'Suspended' || status === 'Rejected') {
              triggerPushNotification(
                `rider_susp_${id}_${Date.now()}`,
                'accepted',
                status === 'Rejected' ? '❌ Rider Registration Rejected' : '🚨 Rider Account Suspended',
                `Rider partner "${p.name}" status updated to ${status}.`,
                false,
                'admin'
              );
            } else if (isApproved && p.status === 'Pending') {
              triggerPushNotification(
                `rider_appr_${id}_${Date.now()}`,
                'accepted',
                '🆕 New Rider Registration Accepted',
                `Internal Audit: Rider "${p.name}" has been approved for active courier routing.`,
                false,
                'admin'
              );
            }
            addAuditLog('Rider Status Changed', `Administrator set rider ${p.name} status to: ${status} (Approved: ${isApproved})`);
            return updated;
          }
          return p;
        })
      );
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while updating rider status.' };
    }
  };

  const adminUpdateDeliveryPartner = async (
    id: string,
    updates: Partial<DeliveryPartnerProfile>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      return { success: false, error: 'Access Denied: Only authorized Admin can manage fleet ratings and rider controls.' };
    }
    const existing = deliveryPartners.find(p => p.id === id);
    if (!existing) {
      return { success: false, error: 'Delivery rider not found.' };
    }
    const sanitizedUpdates: Partial<DeliveryPartnerProfile> = { ...updates };
    if (sanitizedUpdates.rating !== undefined) {
      const clamped = Math.min(5, Math.max(1, Number(sanitizedUpdates.rating) || 5));
      sanitizedUpdates.rating = Number(clamped.toFixed(1));
    }
    if (sanitizedUpdates.status !== undefined) {
      sanitizedUpdates.isAvailable = sanitizedUpdates.status === 'Available';
      if (sanitizedUpdates.status === 'Suspended') {
        sanitizedUpdates.isApproved = false;
      } else if (sanitizedUpdates.isApproved === undefined) {
        sanitizedUpdates.isApproved = existing.isApproved;
      }
    }

    setDeliveryPartners(prev =>
      prev.map(p => (p.id === id ? { ...p, ...sanitizedUpdates, id: p.id } : p))
    );

    if (deliveryPartner?.id === id) {
      setDeliveryPartner(prev => (prev ? { ...prev, ...sanitizedUpdates, id: prev.id } : null));
    }

    const tok = getStoredAuthToken();
    if (tok) {
      try {
        await fetch(`/api/admin/delivery-partners/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tok}`
          },
          body: JSON.stringify(sanitizedUpdates)
        });
      } catch {}
    }

    addAuditLog(
      'Fleet Control Updated',
      `Admin updated rider ${existing.name}${sanitizedUpdates.rating !== undefined ? ` (Rating: ${sanitizedUpdates.rating}/5)` : ''}${sanitizedUpdates.status ? ` (Status: ${sanitizedUpdates.status})` : ''}`
    );
    return { success: true };
  };

  const removeDeliveryPartner = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      const err = 'Access Denied: Administrative authorization required.';
      console.warn(err);
      return { success: false, error: err };
    }
    const opKey = `rider:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Removal already in progress for this rider.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const tok = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/delivery-partners/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: tok ? { Authorization: `Bearer ${tok}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to remove delivery partner (HTTP ${resp.status}).` };
      }
      const match = deliveryPartners.find(p => p.id === id);
      const name = match ? match.name : id;
      const nextList: DeliveryPartnerProfile[] = Array.isArray(json?.partners)
        ? json.partners
        : deliveryPartners.filter(p => p.id !== id);
      setDeliveryPartners(nextList);
      try { localStorage.setItem('nuvvo_delivery_partners', JSON.stringify(nextList)); } catch {}
      addAuditLog('Rider Removed', `Administrator deleted delivery rider ${name} (ID: ${id})`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while removing delivery rider.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const toggleDeliveryPartnerAvailability = (id: string) => {
    if (!isStrictAdminSession() && deliveryPartner?.id !== id) {
      console.warn('Access Denied: Administrative authorization required.');
      return;
    }
    setDeliveryPartners(prev => {
      return prev.map(p => {
        if (p.id === id) {
          const nextState = !p.isAvailable;
          addAuditLog('Rider Status Toggle', `Administrator toggled rider ${p.name} availability status to: ${nextState ? 'ONLINE' : 'OFFLINE'}`);
          return { ...p, isAvailable: nextState, status: nextState ? 'Available' : 'Offline' };
        }
        return p;
      });
    });
  };

  const assignOrderToDeliveryPartner = (orderId: string, partnerId: string): boolean => {
    if (!isAdmin && !isSuperAdmin) {
      alert('Access Denied: Only authorized Admin or Super Admin can assign orders.');
      return false;
    }
    const partner = deliveryPartners.find(p => p.id === partnerId);
    if (!partner) {
      alert('Selected delivery partner was not found or is currently unavailable.');
      return false;
    }

    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          deliveryPartnerId: partner.id,
          deliveryPartnerName: partner.name,
          deliveryPartnerPhone: partner.phone,
          deliveryPartnerAvatar: partner.avatar,
          deliveryPartnerVehicle: `${partner.vehicleType || 'Bike'} (${partner.bikeNumber || ''})`,
          deliveryPartnerRating: partner.rating,
          deliveryPartnerLocation: partner.currentLocation,
          deliveryPartnerStatus: 'Assigned'
        };
      }
      return o;
    }));

    if (activeTrackingOrder && activeTrackingOrder.id === orderId) {
      setActiveTrackingOrder(prev => {
        if (!prev) return null;
        return {
          ...prev,
          deliveryPartnerId: partner.id,
          deliveryPartnerName: partner.name,
          deliveryPartnerPhone: partner.phone,
          deliveryPartnerAvatar: partner.avatar,
          deliveryPartnerVehicle: `${partner.vehicleType || 'Bike'} (${partner.bikeNumber || ''})`,
          deliveryPartnerRating: partner.rating,
          deliveryPartnerLocation: partner.currentLocation,
          deliveryPartnerStatus: 'Assigned'
        };
      });
    }

    addAuditLog('Delivery Assigned', `Administrator assigned delivery partner ${partner.name} to order #${orderId}`);
    return true;
  };

  const updateOrderDeliveryPartner = async (orderId: string, partnerId: string): Promise<boolean> => {
    const ok = assignOrderToDeliveryPartner(orderId, partnerId);
    if (!ok) return false;
    const partner = deliveryPartners.find(p => p.id === partnerId);
    if (partner) {
      try {
        const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
        const resp = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            deliveryPartnerId: partner.id,
            deliveryPartnerName: partner.name,
            deliveryPartnerPhone: partner.phone,
            deliveryPartnerVehicle: `${partner.vehicleType || 'Bike'} (${partner.bikeNumber || ''})`,
            deliveryPartnerAvatar: partner.avatar,
            deliveryPartnerStatus: 'Assigned'
          })
        });
        if (!resp.ok) {
          console.warn('[Order Assignment] Backend persistence returned HTTP', resp.status);
          return false;
        }
      } catch {
        return false;
      }
    }
    return true;
  };

  const resetAdminData = async (scope: 'all_admin_data' | 'catalog' | 'delivery_partners' = 'all_admin_data'): Promise<{ success: boolean; message: string }> => {
    if (!isAdmin && !isSuperAdmin) {
      return { success: false, message: 'Access Denied: Administrative role authorization required.' };
    }
    const token = getStoredAuthToken();
    try {
      const resp = await fetch('/api/admin/reset-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ confirmation: 'RESET', scope })
      });
      const data = await resp.json();
      if (!resp.ok) {
        return { success: false, message: data.error || 'Server rejected reset operation.' };
      }

      // Synchronize client-side models according to reset scope
      // Protects: User accounts, authentication credentials, wallet balances, loyalty passports, and orders!
      if (!scope || scope === 'all_admin_data' || scope === 'catalog') {
        const freshChirala = generatePreloadedChiralaRestaurants();
        setRestaurantsList([...RESTAURANTS, ...freshChirala]);
        setFoodCatalogList(FOOD_CATALOG);
        localStorage.removeItem('nuvvo_custom_restaurants');
        localStorage.removeItem('nuvvo_custom_dishes');
      }
      if (!scope || scope === 'all_admin_data' || scope === 'delivery_partners') {
        setDeliveryPartners([]);
        localStorage.setItem('nuvvo_delivery_partners', JSON.stringify([]));
      }

      addAuditLog('Admin Data Reset', `Administrator executed authorized reset for scope: ${scope}. Customer data remained strictly protected.`);
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network exception during reset.' };
    }
  };

  // Franchise submission form handler
  const submitFranchiseForm = (formData: any) => {
    const newApp: FranchiseApplication = {
      id: `franchise_${Date.now()}`,
      fullName: formData.fullName,
      email: formData.email,
      phone: formData.phone,
      whatsAppPhone: formData.whatsAppPhone || formData.phone,
      currentOccupation: formData.currentOccupation || 'Business Owner',
      businessExperience: formData.businessExperience || 'None',
      city: formData.city,
      district: formData.district || formData.city,
      state: formData.state || 'Andhra Pradesh',
      preferredFranchiseType: formData.preferredFranchiseType || 'Area Franchise',
      investmentRange: formData.investmentRange,
      existingBusinessDetails: formData.existingBusinessDetails || 'None',
      officeAddress: formData.officeAddress || 'Not Provided',
      numberOfEmployees: formData.numberOfEmployees || '0',
      expectedLaunchTimeline: formData.expectedLaunchTimeline || 'Immediate',
      whyJoinNuvvo: formData.whyJoinNuvvo || 'Interested',
      aadhaarCardImage: formData.aadhaarCardImage || '',
      panCardImage: formData.panCardImage || '',
      businessDocImage: formData.businessDocImage || '',
      status: 'Submitted',
      date: new Date().toLocaleDateString()
    };
    setFranchiseApplications(prev => [newApp, ...prev]);
    
    // Trigger franchise alert
    triggerPushNotification(
      newApp.id,
      'accepted',
      '🆕 New Franchise Application Received!',
      `Territory investor ${formData.fullName} filed an Area Franchise expansion request for ${formData.city}.`,
      false,
      'admin'
    );

    addAuditLog('Franchise Inquiry Filed', `Investor application filed for territory expansion in ${formData.city} (${formData.preferredFranchiseType})`);
  };

  const updateFranchiseStatus = (id: string, status: FranchiseApplication['status']) => {
    const hasAdminPhone = isAuthorizedAdminPhone(user?.phone);
    if (!isAdmin && !isSuperAdmin && !hasAdminPhone) {
      alert('Access Denied: Only authorized Admin can update franchise status.');
      return;
    }
    const updated = franchiseApplications.map(app => {
      if (app.id === id) {
        return { ...app, status };
      }
      return app;
    });
    setFranchiseApplications(updated);
    try {
      localStorage.setItem('nuvvo_franchise', JSON.stringify(updated));
    } catch {}

    saveAppSettingToSupabase('franchise_applications', updated, 'Franchise applications status list').catch(err => {
      console.warn('[Franchise] Supabase persist notice:', err);
    });

    addAuditLog('Franchise Status Changed', `Inquiry application ID ${id} transitioned status state to ${status}`);
  };

  // Super Admin validation (verified strictly on server via Master Code)
  const verifySuperAdminOtp = async (otp: string, phone?: string): Promise<boolean> => {
    const cleanCode = String(otp || '').trim();
    if (!cleanCode) return false;
    if (phone) {
      const res = await adminVerifyPin(phone, cleanCode);
      return Boolean(res.success);
    }
    return false;
  };

  const authenticateSuperAdmin = () => {
    if (hasActiveAdminJwtSession()) {
      setSuperAdminAuthenticated(true);
      addAuditLog('Super Admin Session Opened', 'Super Admin console access confirmed via active server token.');
    }
  };

  const wipeAllData = () => {
    if (!checkSuperAdminPermission('Wipe All Database Data')) return;
    // Clear lists
    localStorage.removeItem('nuvvo_restaurants');
    localStorage.removeItem('nuvvo_orders');
    localStorage.removeItem('nuvvo_fav_foods');
    localStorage.removeItem('nuvvo_fav_rests');
    localStorage.removeItem('nuvvo_audit_logs');
    
    // Reset state
    const freshChirala = generatePreloadedChiralaRestaurants();
    setRestaurantsList([...RESTAURANTS, ...freshChirala]);
    setOrders([]);
    setFavoriteFoods([]);
    setFavoriteRestaurants([]);
    setLogs([
      {
        id: `log_${Date.now()}`,
        userPhone: 'System Initializer',
        userRole: 'Super Admin',
        action: 'Database Wiped',
        timestamp: new Date().toISOString(),
        details: 'Chirala vendor database completely re-seeded and reinitialized by Root command.'
      }
    ]);
  };

  const clearSystemCache = () => {
    if (!checkSuperAdminPermission('Wipe All Database Data')) return;
    
    // Clear soft caches in localStorage
    localStorage.removeItem('nuvvo_last_viewed_restaurants');
    localStorage.removeItem('nuvvo_notifications');
    localStorage.removeItem('nuvvo_scheduled_notifications');
    localStorage.removeItem('nuvvo_restaurant_reviews');
    localStorage.removeItem('nuvvo_applied_referral_code');
    
    // Scan and remove dynamic order chat, feedback cache, daily points, etc.
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (
        key.startsWith('nuvvo_chat_') || 
        key.startsWith('nuvvo_feedback_') || 
        key.startsWith('nuvvo_daily_pts_') || 
        key.startsWith('nuvvo_cards_') || 
        key.startsWith('nuvvo_upis_')
      )) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));
    
    // Reset state variables
    setNotifications([]);
    setScheduledNotifications([]);
    
    addAuditLog(
      'System Cache Cleared', 
      'All temporary session caches, recent search histories, dynamic delivery feedback records, client chat buffers, and transient notification states have been successfully purged from cellular memory.'
    );
  };

  // Live support Click to WhatsApp Redirection (uses admin-configured public support number or env fallback)
  const clickToWhatsAppSupport = (message: string) => {
    const rawConfigured = String(storeOperationsConfig?.supportWhatsapp || '').replace(/\D/g, '');
    const normalizedConfigured = rawConfigured.length === 10 ? `91${rawConfigured}` : rawConfigured;
    const envSupportNo = String((import.meta as any).env?.VITE_SUPPORT_WHATSAPP_NUMBER || '').replace(/\D/g, '');
    const publicSupportNo = normalizedConfigured || envSupportNo;
    const escapedText = encodeURIComponent(`[Nuvvo Support Alert] ${message}`);
    const whatsappUrl = publicSupportNo
      ? `https://wa.me/${publicSupportNo}?text=${escapedText}`
      : `https://wa.me/?text=${escapedText}`;
    addAuditLog('WhatsApp Hook Called', 'Opened Nuvvo support WhatsApp inquiry.');
    window.open(whatsappUrl, '_blank');
  };

  // Food Booking / Orders WhatsApp Redirection
  const clickToWhatsAppFoodBooking = (details: {
    restaurantName?: string;
    items?: Array<{ name: string; quantity: number; price: number }>;
    totalAmount?: number;
    deliveryAddress?: string;
    customerName?: string;
    customerPhone?: string;
    customNote?: string;
  } | string) => {
    const rawEnvNo = String((import.meta as any).env?.VITE_SUPPORT_WHATSAPP_NUMBER || '').replace(/\D/g, '');
    const normalizedEnvNo = rawEnvNo.length === 11 && rawEnvNo.startsWith('0')
      ? `91${rawEnvNo.slice(1)}`
      : (rawEnvNo.length === 10 ? `91${rawEnvNo}` : rawEnvNo);
    const adminBookingNo = normalizedEnvNo || '919063692135';
    let messageText = '';

    if (typeof details === 'string') {
      messageText = `[Nuvvo Food Booking & Inquiry]\n${details}`;
    } else {
      const parts = [
        '🍽️ *NUVVO FOOD BOOKING & ORDER*',
        details.restaurantName ? `📍 *Restaurant:* ${details.restaurantName}` : '',
        details.items && details.items.length > 0 ? '📋 *Selected Dishes / Items:*' : '',
        ...(details.items?.map(it => `  • ${it.name} x ${it.quantity} (₹${it.price * it.quantity})`) || []),
        details.totalAmount ? `💰 *Estimated Total:* ₹${details.totalAmount}` : '',
        details.deliveryAddress ? `🏠 *Delivery Destination:* ${details.deliveryAddress}` : '',
        details.customerName ? `👤 *Customer Name:* ${details.customerName}` : '',
        details.customerPhone ? `📞 *Customer Contact:* +91 ${details.customerPhone}` : '',
        details.customNote ? `📝 *Special Requests:* ${details.customNote}` : '',
        '',
        '⚡ Kindly confirm my food booking / order availability. Thank you!'
      ].filter(line => line !== undefined);
      messageText = parts.filter(Boolean).join('\n');
    }

    const escapedText = encodeURIComponent(messageText);
    const whatsappUrl = `https://wa.me/${adminBookingNo}?text=${escapedText}`;
    addAuditLog('WhatsApp Food Booking', 'Opened WhatsApp food booking inquiry.');
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  // Coupon & Promo Manager (Admin-only, backend-persisted)
  const addNewCoupon = (coupon: Coupon) => {
    if (!isStrictAdminSession()) {
      console.warn('Access Denied: Only authorized Admin can add promo coupons.');
      return;
    }
    const normalizedCoupon: Coupon = {
      isActive: true,
      usedCount: 0,
      ...coupon,
      code: coupon.code.trim().toUpperCase()
    };
    setCouponsList(prev => [
      ...prev.filter(c => c.code.toUpperCase() !== normalizedCoupon.code),
      normalizedCoupon
    ]);
    const token = getStoredAuthToken();
    if (token) {
      fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(normalizedCoupon)
      })
        .then(r => (r.ok ? r.json() : null))
        .then(d => {
          if (d?.success && Array.isArray(d.coupons)) setCouponsList(d.coupons);
        })
        .catch(() => {});
    }
    addAuditLog('Coupon Added', `Promo coupon register updated with active coupon code: ${normalizedCoupon.code}`);
  };

  const updateCoupon = async (originalCode: string, updated: Coupon): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      return { success: false, error: 'Access Denied: Only authorized Admin can update promo coupons.' };
    }
    const cleanOrig = originalCode.trim().toUpperCase();
    const cleanNext: Coupon = { ...updated, code: updated.code.trim().toUpperCase() };
    setCouponsList(prev => {
      const others = prev.filter(c => c.code.toUpperCase() !== cleanOrig && c.code.toUpperCase() !== cleanNext.code);
      return [cleanNext, ...others];
    });
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/coupons/${encodeURIComponent(cleanOrig)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(cleanNext)
      });
      const json = await resp.json().catch(() => null);
      if (resp.ok && json?.success && Array.isArray(json.coupons)) {
        setCouponsList(json.coupons);
      }
      addAuditLog('Coupon Updated', `Updated coupon voucher: ${cleanNext.code}`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update coupon' };
    }
  };

  const deleteCoupon = async (code: string): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      const err = 'Access Denied: Only authorized Admin can delete promo coupons.';
      console.warn(err);
      return { success: false, error: err };
    }
    const cleanCode = code.trim().toUpperCase();
    const opKey = `coupon:${cleanCode}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Deletion already in progress for this coupon.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/coupons/${encodeURIComponent(cleanCode)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to delete coupon (HTTP ${resp.status}).` };
      }
      const nextList: Coupon[] = Array.isArray(json?.coupons)
        ? json.coupons
        : couponsList.filter(c => c.code.toUpperCase() !== cleanCode);
      setCouponsList(nextList);
      try { localStorage.setItem('nuvvo_coupons', JSON.stringify(nextList)); } catch {}
      addAuditLog('Coupon Deleted', `Removed coupon voucher: ${cleanCode}`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while deleting coupon.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const toggleCouponActive = (code: string) => {
    if (!isStrictAdminSession()) {
      console.warn('Access Denied: Only authorized Admin can modify promo coupons.');
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const existing = couponsList.find(c => c.code.toUpperCase() === cleanCode);
    const nextActive = existing ? existing.isActive === false : true;
    setCouponsList(prev =>
      prev.map(c => (c.code.toUpperCase() === cleanCode ? { ...c, isActive: nextActive } : c))
    );
    const token = getStoredAuthToken();
    if (token && existing) {
      fetch(`/api/admin/coupons/${encodeURIComponent(cleanCode)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...existing, isActive: nextActive })
      }).catch(() => {});
    }
    addAuditLog('Coupon Status Toggled', `Toggled active status for coupon voucher: ${cleanCode}`);
  };

  const clearAllCoupons = async (): Promise<{ success: boolean; error?: string }> => {
    if (!isStrictAdminSession()) {
      const err = 'Access Denied: Only authorized Admin can clear promo coupons.';
      console.warn(err);
      return { success: false, error: err };
    }
    const opKey = 'coupons:clear_all';
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Coupon clear operation already in progress.' };
    }
    deletingKeysRef.current.add(opKey);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch('/api/admin/coupons', {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to clear coupons (HTTP ${resp.status}).` };
      }
      setCouponsList([]);
      try { localStorage.setItem('nuvvo_coupons', JSON.stringify([])); } catch {}
      addAuditLog('Promos Cleared', 'Admin cleared all active coupon vouchers from circulation.');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while clearing coupons.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  const resetDefaultCoupons = () => {
    if (!isStrictAdminSession()) {
      console.warn('Access Denied: Only authorized Admin can reset default promo coupons.');
      return;
    }
    setCouponsList(MOCK_COUPONS);
    localStorage.setItem('nuvvo_coupons', JSON.stringify(MOCK_COUPONS));
    addAuditLog('Promos Reset', 'Admin restored default promo voucher codes.');
  };

  // Stats & Orders Management (Admin-only)
  const clearStats = () => {
    if (!isStrictAdminSession()) {
      console.warn('Access Denied: Only authorized Admin can clear territory stats.');
      return;
    }
    const resetIso = new Date().toISOString();
    setOrders([]);
    try {
      localStorage.removeItem('nuvvo_orders');
      if (user?.id) {
        setUserScopedItem(user.id, 'orders', []);
      }
      localStorage.setItem('nuvvo_dashboard_zero_baseline_at', resetIso);
    } catch {}
    addAuditLog('Stats Cleared', 'Admin cleared all territory sales stats and order history.');
  };

  const seedSampleOrders = () => {
    const sampleList: Order[] = [
      {
        id: `ord_${Date.now() - 3600000}`,
        customerId: 'cust_sample_1',
        customerPhone: '9848022338',
        customerName: 'Suresh Varma',
        items: [
          {
            foodItem: {
              id: 'dish_biryani_1',
              name: 'Special Chicken Dum Biryani',
              description: 'Aromatic basmati rice cooked with tender chicken and spices',
              vegIndicator: VegIndicator.NON_VEG,
              rating: 4.8,
              reviewsCount: 320,
              prepTime: 25,
              price: 280,
              image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80',
              category: 'Biryani',
              subcategory: 'Main Course',
              ingredients: ['Basmati Rice', 'Chicken', 'Spices'],
              spiceLevel: 'Medium',
              reviews: []
            },
            quantity: 2,
            selectedCustomizations: {}
          }
        ],
        subtotal: 560,
        discount: 50,
        deliveryFee: 30,
        packagingFee: 15,
        tax: 28,
        tip: 20,
        finalAmount: 603,
        status: 'delivered',
        address: {
          id: 'addr_1',
          type: 'Home',
          flatNo: 'Flat 302, Sri Krishna Apts',
          area: 'Bypass Road',
          city: 'Chirala',
          pincode: '523155',
          isManual: true,
          customerName: 'Suresh Varma',
          mobileNumber: '9848022338',
          houseNumber: 'Flat 302',
          streetName: 'Sri Krishna Apts, Bypass Road',
          locality: 'Bypass Road'
        },
        paymentMethod: 'UPI',
        paymentStatus: 'success',
        date: new Date(Date.now() - 3600000).toISOString(),
        eta: 0,
        trackingHistory: [{ status: 'delivered', time: new Date(Date.now() - 3600000).toLocaleTimeString() }]
      },
      {
        id: `ord_${Date.now() - 1800000}`,
        customerId: 'cust_sample_2',
        customerPhone: '9988776655',
        customerName: 'Ananya Reddy',
        items: [
          {
            foodItem: {
              id: 'dish_dosa_1',
              name: 'Butter Masala Dosa',
              description: 'Crispy golden dosa filled with spiced potato masala and topped with butter',
              vegIndicator: VegIndicator.VEG,
              rating: 4.6,
              reviewsCount: 180,
              prepTime: 15,
              price: 90,
              image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=400&q=80',
              category: 'South Indian',
              subcategory: 'Tiffins',
              ingredients: ['Rice Batter', 'Potato', 'Butter'],
              spiceLevel: 'Medium',
              reviews: []
            },
            quantity: 2,
            selectedCustomizations: {}
          }
        ],
        subtotal: 180,
        discount: 0,
        deliveryFee: 25,
        packagingFee: 10,
        tax: 10,
        tip: 0,
        finalAmount: 225,
        status: 'on_the_way',
        address: {
          id: 'addr_2',
          type: 'Work',
          flatNo: 'Shop 14, Main Bazaar',
          area: 'Clock Tower',
          city: 'Chirala',
          pincode: '523155',
          isManual: true,
          customerName: 'Ananya Reddy',
          mobileNumber: '9988776655',
          houseNumber: 'Shop 14',
          streetName: 'Main Bazaar',
          locality: 'Clock Tower'
        },
        paymentMethod: 'PhonePe',
        paymentStatus: 'success',
        date: new Date(Date.now() - 1800000).toISOString(),
        eta: 12,
        trackingHistory: [{ status: 'on_the_way', time: new Date(Date.now() - 1800000).toLocaleTimeString() }]
      }
    ];
    setOrders(sampleList);
    if (user?.id) {
      setUserScopedItem(user.id, 'orders', sampleList);
    }
    addAuditLog('Sample Orders Seeded', 'Admin populated sample orders for territory analytics.');
  };

  // Designated Admin permission management (authoritative backend + revocation enforcement)
  const toggleAdminPermission = async (
    adminId: string,
    permissionKey: keyof AdminPermissions
  ): Promise<{ success: boolean; error?: string }> => {
    if (!checkSuperAdminPermission('Modify Admin Permissions')) {
      return { success: false, error: 'Access Denied: Only Super Admin can modify operator permissions.' };
    }
    const target = designatedAdmins.find(adm => adm.id === adminId);
    if (!target) {
      return { success: false, error: 'Designated operator not found.' };
    }
    const nextVal = !target.permissions[permissionKey];
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/operators/${encodeURIComponent(adminId)}/permissions`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ permissionKey, value: nextVal })
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to update operator permission (HTTP ${resp.status}).` };
      }
      if (Array.isArray(json?.operators)) {
        setDesignatedAdmins(json.operators);
        try { localStorage.setItem('nuvvo_designated_admins', JSON.stringify(json.operators)); } catch {}
      } else {
        setDesignatedAdmins(prev =>
          prev.map(adm =>
            adm.id === adminId ? { ...adm, permissions: { ...adm.permissions, [permissionKey]: nextVal } } : adm
          )
        );
      }
      addAuditLog(
        'Admin Permission Toggled',
        `Super Admin changed permission "${permissionKey}" for admin "${target.name}" (${target.phone}) to ${nextVal ? 'ENABLED' : 'DISABLED'}`
      );
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while updating operator permissions.' };
    }
  };

  const addDesignatedAdmin = async (
    name: string,
    phone: string,
    email: string,
    role: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!checkSuperAdminPermission('Onboard Designated Admin')) {
      return { success: false, error: 'Access Denied: Only Super Admin can onboard designated operators.' };
    }
    const cleanPhone = normalizeAdminPhoneDigits(phone);
    if (!name.trim() || !cleanPhone || cleanPhone.length !== 10 || !email.trim()) {
      return { success: false, error: 'Valid operator name, 10-digit mobile number, and email are required.' };
    }
    if (designatedAdmins.some(adm => normalizeAdminPhoneDigits(adm.phone) === cleanPhone)) {
      return { success: false, error: `Admin with phone number ${cleanPhone} is already registered.` };
    }

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch('/api/admin/operators', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ name: name.trim(), phone: cleanPhone, email: email.trim(), role: role.trim() })
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to onboard designated operator (HTTP ${resp.status}).` };
      }
      if (Array.isArray(json?.operators)) {
        setDesignatedAdmins(json.operators);
        try { localStorage.setItem('nuvvo_designated_admins', JSON.stringify(json.operators)); } catch {}
      } else if (json?.operator) {
        setDesignatedAdmins(prev => [...prev, json.operator]);
      }
      addAuditLog('Admin User Onboarded', `Super Admin provisioned new Admin node: "${name.trim()}" (${cleanPhone}) with role "${role.trim()}"`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while onboarding operator.' };
    }
  };

  const deleteDesignatedAdmin = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (!checkSuperAdminPermission('Offboard Designated Admin')) {
      return { success: false, error: 'Access Denied: Only Super Admin can remove designated operators.' };
    }
    const target = designatedAdmins.find(adm => adm.id === id);
    if (!target) {
      return { success: false, error: 'Designated operator not found or already removed.' };
    }
    const isProtectedMaster =
      target.id === 'admin_master' ||
      /master\s*admin|owner/i.test(String(target.role || '')) ||
      normalizeAdminPhoneDigits(target.phone) === '9999900000';
    if (isProtectedMaster) {
      return { success: false, error: 'Protected Account: The Master Admin / Owner cannot be deleted or revoked.' };
    }
    const currentPhoneDigits = normalizeAdminPhoneDigits(user?.phone);
    const targetPhoneDigits = normalizeAdminPhoneDigits(target.phone);
    if (currentPhoneDigits && targetPhoneDigits && currentPhoneDigits === targetPhoneDigits) {
      return { success: false, error: 'Safety Lock: You cannot delete your own currently active administrator account.' };
    }
    if (designatedAdmins.length <= 1) {
      return { success: false, error: 'Safety Lock: Cannot remove the last authorized administrator account.' };
    }

    const opKey = `operator:${id}`;
    if (deletingKeysRef.current.has(opKey)) {
      return { success: false, error: 'Removal already in progress for this operator.' };
    }
    deletingKeysRef.current.add(opKey);

    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const resp = await fetch(`/api/admin/operators/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || json?.success === false) {
        return { success: false, error: json?.error || `Failed to remove designated operator (HTTP ${resp.status}).` };
      }
      const nextOps: DesignatedAdmin[] = Array.isArray(json?.operators)
        ? json.operators
        : designatedAdmins.filter(adm => adm.id !== id);
      setDesignatedAdmins(nextOps);
      try { localStorage.setItem('nuvvo_designated_admins', JSON.stringify(nextOps)); } catch {}
      addAuditLog('Admin User Revoked', `Super Admin offboarded & revoked Admin node: "${target.name}" (${target.phone})`);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error while revoking designated operator.' };
    } finally {
      deletingKeysRef.current.delete(opKey);
    }
  };

  // Geographic zone structures and database replicas for operational validation
  const delivery_locations = [
    { id: 'zone_cnt', label: 'Chirala Town Center', lat: 15.8270, lng: 80.3551, radiusKm: 3.5 },
    { id: 'zone_bch', label: 'Ramapuram Beach Region', lat: 15.8080, lng: 80.3810, radiusKm: 2.0 },
    { id: 'zone_prl', label: 'Perala & Kothapet Loops', lat: 15.8315, lng: 80.3602, radiusKm: 2.5 },
    { id: 'zone_mst', label: 'Missamma Bypass Aligns', lat: 15.8322, lng: 80.3421, radiusKm: 2.0 },
    { id: 'zone_stn', label: 'Railway Station Junction', lat: 15.8252, lng: 80.3501, radiusKm: 1.8 }
  ];

  const saved_addresses = user?.addresses || [];
  const customer_addresses = user?.addresses || [];
  const addresses = (orders || []).map(o => o.address).filter(Boolean).concat(user?.addresses || []);

  const validateDeliveryLocation = (lat: number, lng: number): boolean => {
    if (!lat || !lng) return true;

    // Standard default starter / simulator coordinates
    if (Math.abs(lat - 17.4483) < 0.5 && Math.abs(lng - 78.3741) < 0.5) {
      return true;
    }

    // Extended Chirala operational zone (respects admin-configured deliveryRadiusKm when Custom Operations is active)
    const chiralaCenterLat = 15.8270;
    const chiralaCenterLng = 80.3551;
    const dLat = (lat - chiralaCenterLat) * 111.32;
    const dLng = (lng - chiralaCenterLng) * 111.32 * Math.cos((chiralaCenterLat * Math.PI) / 180);
    const distToChirala = Math.sqrt(dLat * dLat + dLng * dLng);
    const configuredRadius =
      storeOperationsConfig?.isCustomConfigActive && Number(storeOperationsConfig.deliveryRadiusKm) > 0
        ? Number(storeOperationsConfig.deliveryRadiusKm)
        : 25;
    if (distToChirala <= configuredRadius) {
      return true;
    }
    if (storeOperationsConfig?.isCustomConfigActive && Number(storeOperationsConfig.deliveryRadiusKm) > 0) {
      return false;
    }

    return delivery_locations.some(loc => {
      const dL = (lat - loc.lat) * 111.32;
      const dG = (lng - loc.lng) * 111.32 * Math.cos((loc.lat * Math.PI) / 180);
      const dist = Math.sqrt(dL * dL + dG * dG);
      return dist <= (loc.radiusKm * 3);
    });
  };

  const contextValue = useMemo(() => ({
      darkMode, toggleDarkMode, slowInternetMode, toggleSlowInternetMode, currentPage, setCurrentPage, selectedFoodItem, setSelectedFoodItem,
      pageHistory, goBack, closePage,
      currentTheme, setThemeId, themesList,
      cartSuccessAnimation, setCartSuccessAnimation,
      isOffline,
      user, language, setLanguage, adminLanguage, setAdminLanguage, otpCode, setOtpCode, isPasswordRecoveryMode, authRecoveryError, clearAuthRecoveryError, cancelPasswordRecoveryMode,
      loginWithPhone, verifyOtpAndLogin, directLoginWithPhone, 
      sendCustomerEmailOtp, verifyCustomerEmailOtp, setupCustomerProfile,
      registerCustomerWithPassword, loginCustomerWithPassword, resendCustomerVerificationEmail,
      requestCustomerPasswordReset, completeCustomerPasswordRecovery, changeCustomerPassword,
      resetCustomerPassword, deleteCustomerAccount, recordStaffSalaryPayment,
      adminCheckPhone, adminVerifyPin,
      completeUserProfile, updateUserProfile, logoutUser, updateUserAddresses,
      referralSettings, updateReferralSettings, resetAllReferralPoints, resetUserReferralPoints, adjustUserReferralPoints,
      storePaymentSettings, updateStorePaymentSettings,
      currentAddress, setCurrentAddress,
      foodCatalog: foodCatalogList, foodLoading, foodError, supabaseConnected, refetchFoodCatalog: fetchSupabaseCatalog, addFoodItem, addBatchFoodItems, transferFoodItems, updateFoodItem, deleteFoodItem, categories: categoriesList, fetchCategories, addCategoryConfig, updateCategoryConfig, deleteCategoryConfig, catalogSyncStatus, setCatalogSyncStatus, restaurants: restaurantsList, addRestaurant, updateRestaurant, deleteRestaurant, searchQuery, setSearchQuery,
      favoriteFoods, favoriteRestaurants, bookmarkedFoods, toggleFavoriteFood, toggleFavoriteRestaurant, toggleBookmarkFood,
      cart, addToCart, removeFromCart, updateCartQuantity, clearCart,
      appliedCoupon, applyCouponCode, removeCouponCode,
      deliveryPartnerTip, setDeliveryPartnerTip,
      orderInstructions, setOrderInstructions,
      orders, createNewOrder, placeOrderAndConfirm, reorderItems, reorderWithLiveValidation, changeOrderStatus, cancelOrder, removeOrder, clearOrderHistory, refreshOrders, archiveOrderReceipts, restoreOrderReceipts, archiveReportOrders, restoreReportOrders, archiveTerritoryOrders, restoreTerritoryOrders, archiveCompletedOrders, restoreCompletedOrders, archiveCancelledOrders, restoreCancelledOrders, submitOrderRating, submitDeliveryPartnerRating, updateOrderPaymentStatus,
      activeTrackingOrder, setActiveTrackingOrder, deliveryRouteProgress: 0,
      deliveryPartner, registerAsPartner, partnerOtpVerify, updatePartnerAvailability,
      partnerAcceptOrder, partnerRejectOrder, partnerCompleteDelivery,
      deliveryPartners, addDeliveryPartner, removeDeliveryPartner, toggleDeliveryPartnerAvailability, updateRiderStatus, adminUpdateDeliveryPartner,
      assignOrderToDeliveryPartner, updateOrderDeliveryPartner, resetAdminData,
      incentiveSettings, updateIncentiveSettings, approvePayout, requestPayout, addRiderEarningRecord,
      franchiseApplications, submitFranchiseForm, updateFranchiseStatus,
      isAdmin, isSuperAdmin, isSuperAdminAuthenticated, verifySuperAdminOtp, setSuperAdminAuthenticated,
      authenticateSuperAdmin, wipeAllData, clearSystemCache,
      clearStats, seedSampleOrders,
      couponsList, addNewCoupon, updateCoupon, deleteCoupon, toggleCouponActive, clearAllCoupons, resetDefaultCoupons,
      logs, addAuditLog, clearLogs,
      designatedAdmins, toggleAdminPermission, addDesignatedAdmin, deleteDesignatedAdmin,
      toggleRestaurantActiveStatus, approveRestaurant, registerNewRestaurantRequest,
      clickToWhatsAppSupport, clickToWhatsAppFoodBooking,

      // Dynamic Banner System
      banners, addBanner, updateBanner, deleteBanner, clearAllBanners, resetDefaultBanners, enableBanner, reorderBanners,

      notifications, markNotificationAsRead, clearAllNotifications, requestNotificationPermission, notificationPermission,
      orderUpdatesEnabled, promotionalAlertsEnabled, deliveryUpdatesEnabled, 
      setOrderUpdatesEnabled, setPromotionalAlertsEnabled, setDeliveryUpdatesEnabled, 
      triggerPromoAlert, triggerOrderUpdateAlert, triggerDeliveryUpdateAlert,
      
      // Swiggy & Zomato Spec Push Notification Methods
      broadcastNotification, deleteNotification, scheduledNotifications, addScheduledNotification, deleteScheduledNotification, triggerPushNotification,
      
      // Nuvvo Points Loyalty Rewards
      nuvvoPoints, pointsToRedeem, pointsHistory, redeemPointsForDiscount, cancelPointsRedemption, awardPointsBonus,

      // Restaurant Reviews & Operating Schedule System values
      restaurantReviews, submitRestaurantReview, hideRestaurantReview, deleteRestaurantReview,
      getRestaurantOpenStatus, updateRestaurantOperatingHours, updateRestaurantForceStatus,

      // Export database variables and geographic validation helper
      addresses,
      customer_addresses,
      delivery_locations,
      saved_addresses,
      validateDeliveryLocation,

      // Automated Notification Summary Email API
      payoutEmails,
      sendPayoutSummaryEmail,
      processMerchantPayout,
      merchantPayouts,
      approveMerchantPayout,

      // Admin Save Warning Confirmation & Notification Alert System
      adminSaveConfirmation,
      requestAdminSaveConfirmation,
      confirmAdminSave,
      cancelAdminSave,
      isSavingConfirmedAction,
      adminSaveAlert,
      dismissAdminSaveAlert,
      triggerAdminSaveWarningNotice,

      // Store Operations & Support Tickets
      storeOperationsConfig,
      updateStoreOperationsConfig,
      supportTickets,
      fetchSupportTickets,
      submitSupportTicket,
      updateSupportTicket,

      // Real-Time Admin Order Alerts & Complete Details Navigation
      unreadAdminOrders,
      unreadAdminOrderCount: unreadAdminOrders.length,
      adminOrderNotificationHistory,
      markAdminOrderAlertRead,
      clearAllAdminOrderAlerts,
      clearAdminOrderNotificationHistory,
      focusedAdminOrderId,
      setFocusedAdminOrderId,
      requestedAdminTab,
      setRequestedAdminTab,
      adminOrderSoundEnabled,
      setAdminOrderSoundEnabled,
      adminAudioBlocked,
      enableAdminOrderSound,
      testAdminOrderSound,
      lastConfirmedPlacementOrderId,
      clearConfirmedPlacementOrderId,
      publishedAppLayout,
      setPublishedAppLayout,
      refreshPublishedAppLayout
  }), [
    darkMode, currentPage, selectedFoodItem, pageHistory, currentTheme, cartSuccessAnimation, isOffline,
    user, language, adminLanguage, otpCode, isPasswordRecoveryMode, authRecoveryError, referralSettings, storePaymentSettings,
    currentAddress, foodCatalogList, foodLoading, foodError, supabaseConnected, categoriesList, catalogSyncStatus, restaurantsList, searchQuery,
    favoriteFoods, favoriteRestaurants, cart, appliedCoupon, deliveryPartnerTip, orderInstructions,
    orders, activeTrackingOrder, deliveryPartner, deliveryPartners, incentiveSettings,
    franchiseApplications, isAdmin, isSuperAdmin, isSuperAdminAuthenticated, couponsList, logs,
    designatedAdmins, banners, notifications, notificationPermission, orderUpdatesEnabled, promotionalAlertsEnabled,
    deliveryUpdatesEnabled, scheduledNotifications, nuvvoPoints, pointsToRedeem, pointsHistory, restaurantReviews,
    addresses, payoutEmails, merchantPayouts, adminSaveConfirmation, isSavingConfirmedAction, adminSaveAlert,
    storeOperationsConfig, supportTickets,
    unreadAdminOrders, adminOrderNotificationHistory, focusedAdminOrderId, requestedAdminTab, adminOrderSoundEnabled, adminAudioBlocked,
    lastConfirmedPlacementOrderId, publishedAppLayout
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      <DeliveryRouteProgressContext.Provider value={deliveryRouteProgress}>
        {children}
      </DeliveryRouteProgressContext.Provider>
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside the AppProvider scope.');
  return context;
};
