/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const VegIndicator = {
  VEG: 'veg',
  EGG: 'egg',
  NON_VEG: 'non-veg',
} as const;
export type VegIndicator = (typeof VegIndicator)[keyof typeof VegIndicator];

export interface Review {
  id: string;
  user: string;
  rating: number;
  comment: string;
  date: string;
}

export interface CustomizationOption {
  name: string;
  price: number;
}

export interface CustomizationCategory {
  title: string;
  required: boolean;
  options: CustomizationOption[];
}

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  vegIndicator: VegIndicator;
  rating: number;
  reviewsCount?: number;
  prepTime: number; // in mins
  price: number;
  discountPrice?: number;
  image: string;
  image_url?: string;
  category: string;
  subcategory: string;
  ingredients: string[];
  spiceLevel: 'None' | 'Medium' | 'High';
  customizations?: CustomizationCategory[];
  isBestSeller?: boolean;
  isTrending?: boolean;
  reviews?: Review[];
  restaurantId?: string;
  is_available?: boolean;
  isAvailable?: boolean;
  stockQuantity?: number;
  lowStockThreshold?: number;
  created_at?: string;
}

export interface RestaurantReview {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  restaurantId: string;
  foodRating: number;
  restaurantRating: number;
  deliveryRating: number;
  comment: string;
  date: string;
  hidden?: boolean; // Super Admin can hide/show
  isHidden?: boolean;
  rating?: number;
  createdAt?: string;
  mealRating?: number;
}

export interface Restaurant {
  id: string;
  name: string;
  rating: number;
  reviewsCount: number;
  cuisines: string[];
  cuisine?: string;
  address?: string;
  isOpen?: boolean;
  deliveryTime: number; // mins
  costForTwo: number;
  image: string;
  isPromoted?: boolean;
  offers?: string[];
  // Dynamic onboarding and filtering state
  isApproved?: boolean;
  isActive?: boolean; // Vendor activated/deactivated
  businessType?: 'Family' | 'Biryani & Mandi' | 'Fast Food' | 'Meals & Tiffins' | 'Desserts & Bakery' | 'Juices & Cafe' | 'Seafood' | 'Hotel & Resort';
  distance?: number; // km
  phone?: string; // onboarded phone (for verification/WhatsApp)
  
  // Working Hours & Schedule state
  openingTime?: string; // e.g. "07:00"
  closingTime?: string; // e.g. "23:00"
  weeklySchedule?: string[]; // e.g. ["Monday", "Tuesday", ...]
  holidaySchedule?: string[]; // holiday dates or description e.g. ["2026-12-25"]
  dayWiseHours?: Record<string, { isOpen?: boolean; openingTime?: string; closingTime?: string }>;
  temporaryClosureReason?: string;
  forceStatus?: 'auto' | 'force_open' | 'force_close' | 'temp_closed' | 'emergency_closed';
}

export interface Address {
  id: string;
  type: 'Home' | 'Work' | 'Other';
  flatNo: string; // Used as House Number if entered manually
  area: string; // Used as Street/Locality if entered manually
  landmark?: string;
  city: string;
  gpsCoordinates?: { lat: number; lng: number };
  isDefault?: boolean;
  
  // Explicit manual address attributes requested
  isManual?: boolean;
  customerName?: string;
  mobileNumber?: string;
  houseNumber?: string;
  streetName?: string;
  street?: string;
  fullAddress?: string;
  locality?: string; // Area / Locality
  villageTown?: string;
  district?: string;
  state?: string;
  pincode?: string;
  deliveryNotes?: string;
}

export type AppLanguage = 'en' | 'te' | 'hi';

export interface ReferralSettings {
  referrerBonusPoints: number;
  refereeBonusPoints: number;
  pointsToRupeeRatio: number;
  isReferralProgramActive: boolean;
  minOrderValueToRedeem?: number;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  username?: string;
  location?: string;
  avatar?: string;
  addresses: Address[];
  currentAddressId?: string;
  favoriteFoods: string[]; // foodItem ids
  favoriteRestaurants: string[]; // restaurant ids
  role: 'Super Admin' | 'Admin' | 'Delivery Partner' | 'Franchise' | 'Customer';
  isProfileComplete: boolean;
  isEmailVerified?: boolean;
  emailVerifiedAt?: string;
  preferredLanguage?: AppLanguage;
  whatsappNumber?: string; // E.164 format e.g. +919876543210
  whatsappOptIn?: boolean; // Explicit customer opt-in consent
  whatsappOptInAt?: string;
  whatsappOptInSource?: 'registration' | 'checkout' | 'profile';
  referralCredits?: number;
  referredBy?: string;
  referralCode?: string;
  createdAt: string;
}

export interface CartItem {
  foodItem: FoodItem;
  quantity: number;
  selectedCustomizations: { [categoryTitle: string]: CustomizationOption };
}

export type OrderStatus = 'placed' | 'accepted' | 'preparing' | 'ready' | 'picked' | 'on_the_way' | 'delivered' | 'rejected' | 'cancelled';

export type PaymentStatusType = 
  | 'pending' 
  | 'initiated' 
  | 'awaiting_confirmation' 
  | 'confirmed' 
  | 'failed' 
  | 'cancelled' 
  | 'success';

export type PaymentMethodType = 'UPI' | 'Credit Card' | 'Wallet' | 'PhonePe' | 'COD' | 'Pay on Delivery' | 'Pay After Delivery';

export interface Order {
  id: string;
  customerId: string;
  customerPhone: string;
  customerName: string;
  customerEmail?: string;
  customerWhatsappNumber?: string;
  whatsappOptIn?: boolean;
  whatsappOptInAt?: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  packagingFee: number;
  tax: number;
  tip: number;
  finalAmount: number;
  totalAmount?: number;
  restaurantId?: string;
  restaurantName?: string;
  status: OrderStatus;
  address: Address;
  instructions?: string;
  deliveryInstructions?: string;
  couponUsed?: string;
  paymentMethod: PaymentMethodType | string;
  paymentStatus: PaymentStatusType | string;
  deliveryPartnerStatus?: string;
  phonePeNumber?: string;
  paymentDetails?: {
    type?: string;
    provider?: string;
    maskedInfo?: string;
    transactionRef?: string;
    upiId?: string;
    merchantName?: string;
    customerUtr?: string;
    notes?: string;
  };
  upiDetails?: {
    upiId: string;
    merchantName: string;
    amount: number;
    transactionRef: string;
    upiUri: string;
    bankName?: string;
    customerUtr?: string;
    initiatedAt?: string;
    confirmedAt?: string;
    confirmedBy?: string;
  };
  date: string;
  eta: number; // mins remaining / total duration
  trackingHistory: { status: OrderStatus; time: string }[];
  deliveryPartner?: DeliveryPartnerProfile;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  deliveryPartnerAvatar?: string;
  deliveryPartnerVehicle?: string;
  deliveryPartnerRating?: number;
  deliveryPartnerFeedback?: string;
  deliveryPartnerRatingTags?: string[];
  deliveryPartnerRatingDate?: string;
  deliveryPartnerLocation?: { lat: number; lng: number; addressLabel?: string };
  scheduledTime?: string;
  pointsEarned?: number;
  pointsRedeemed?: number;
  rating?: number;
  feedback?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  idempotencyKey?: string;
  hiddenByCustomer?: boolean;
  receiptArchived?: boolean;
  receiptArchivedAt?: string;
  receiptArchivedBy?: string;
  reportArchived?: boolean;
  reportArchivedAt?: string;
  reportArchivedBy?: string;
  territoryArchived?: boolean;
  territoryArchivedAt?: string;
  territoryArchivedBy?: string;
  completedArchived?: boolean;
  completedArchivedAt?: string;
  completedArchivedBy?: string;
  cancelledArchived?: boolean;
  cancelledArchivedAt?: string;
  cancelledArchivedBy?: string;
}

export interface PointsTransaction {
  id: string;
  orderId?: string;
  type: 'earn' | 'redeem' | 'welcome' | 'spin_bonus';
  amount: number;
  description: string;
  date: string;
}

export interface DeliveryPartnerDocs {
  licenseUrl: string;
  aadhaarUrl: string;
  vehicleDocsUrl: string;
  bankAccount: string;
  bankIfsc: string;
}

export interface RiderEarningRecord {
  id: string;
  orderId: string;
  restaurantName: string;
  customerArea: string;
  deliveryFee: number;
  bonus: {
    peakHour: number;
    festival: number;
    rain: number;
    weekend: number;
    referral: number;
  };
  tip: number;
  totalEarned: number;
  date: string; // ISO format string
}

export interface RiderPayout {
  id: string;
  riderId: string;
  riderName: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Paid';
  requestDate: string;
  payoutDate?: string;
  bankAccount: string;
  bankIfsc: string;
  referenceId?: string;
}

export interface StaffSalaryPayment {
  id: string;
  staffId: string;
  staffName: string;
  monthYear: string; // e.g. "October 2026"
  amount: number;
  paymentDate: string;
  paymentMode: 'Bank Transfer' | 'UPI' | 'Cash' | 'Cheque';
  referenceId: string;
  notes?: string;
  recordedAt: string;
  recordedBy?: string;
}

export interface DeliveryPartnerProfile {
  id: string;
  name: string;
  phone: string;
  whatsAppPhone?: string;
  address?: string;
  vehicleType?: 'Bike' | 'Scooter' | 'Cycle' | 'Auto' | 'Other';
  bikeNumber?: string;
  aadhaar?: string;
  drivingLicense?: string;
  avatar?: string;
  isApproved: boolean;
  isAvailable: boolean;
  status?: 'Available' | 'Delivering Order' | 'Busy' | 'Offline' | 'Suspended' | 'Registration Pending' | 'Rejected' | 'Pending';
  rating?: number;
  ratingsCount?: number;
  complimentsCount?: number;
  recentCompliments?: string[];
  completedOrdersCount?: number;
  currentLocation?: { lat: number; lng: number; addressLabel?: string };
  walletBalance: number;
  documents?: DeliveryPartnerDocs;
  earnings: { orderId: string; amount: number; date: string }[];
  earningRecords?: RiderEarningRecord[];
  payouts?: RiderPayout[];
  monthlySalary?: number;
  salaryPayments?: StaffSalaryPayment[];
  currentBalance?: number;
  serviceArea?: string;
  joiningDate?: string;
  updatedAt?: string;
}

export interface FranchiseApplication {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  whatsAppPhone: string;
  currentOccupation: string;
  businessExperience: string;
  city: string;
  district: string;
  state: string;
  preferredFranchiseType: string;
  investmentRange: string;
  existingBusinessDetails: string;
  officeAddress: string;
  numberOfEmployees: string;
  expectedLaunchTimeline: string;
  whyJoinNuvvo: string;
  proposedLocation?: string;
  aadhaarCardImage: string; // Base64 or placeholder URL
  panCardImage: string;     // Base64 or placeholder URL
  businessDocImage?: string;  // Base64 or placeholder URL
  status: 'Submitted' | 'Under Review' | 'Verification Pending' | 'Approved' | 'Rejected' | 'Agreement Pending' | 'Active Franchise';
  date: string;
  notes?: string;
}

export interface AuditLog {
  id: string;
  userPhone: string;
  userRole: string;
  action: string;
  timestamp: string;
  details: string;
}

export interface Coupon {
  code: string;
  name?: string;
  discountType: 'percentage' | 'flat';
  value: number;
  maxDiscount?: number;
  minOrder: number;
  description: string;
  startDate?: string;
  expiryDate?: string;
  isActive?: boolean;
  maxUses?: number;
  usedCount?: number;
  offerScope?: 'all' | 'restaurant' | 'food';
  applicableRestaurantIds?: string[];
  applicableFoodIds?: string[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  message?: string;
  read: boolean;
  timestamp: string;
  orderId?: string;
  foodId?: string;
  type?: 'order' | 'menu_update' | 'promo' | 'system';
  status?: OrderStatus | string;
  imageUrl?: string;
  isPromo?: boolean;
  targetAudience?: 'all' | 'customers' | 'riders' | 'restaurants' | 'admin';
}

export interface ScheduledNotification {
  id: string;
  title: string;
  body: string;
  targetAudience: 'all' | 'customers' | 'riders' | 'restaurants' | 'admin';
  scheduledAt?: string; // Format: "YYYY-MM-DDTHH:MM"
  scheduledFor?: string;
  imageUrl?: string;
  isPromo?: boolean;
  status: 'pending' | 'sent';
}

export interface SavedCard {
  id: string;
  cardHolder: string;
  cardNumber: string; // obfuscated last 4 visible
  expiryDate: string; // MM/YY
  cardBrand: 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other';
}

export interface SavedUPI {
  id: string;
  name: string;
  upiId: string;
  provider: 'GPAY' | 'PHONEPE' | 'PAYTM' | 'BHIM' | 'OTHER';
}

export interface StorePaymentSettings {
  upiId: string; // Admin's PhonePe UPI ID (e.g. arjun.gorrepati@axl or mobile@ybl)
  merchantName: string; // Business/Merchant display name
  bankName: string; // Connected bank account name (e.g. Karur Vysya Bank - 4761)
  phonePeNumber: string; // Admin PhonePe mobile number
  accountHolderName: string; // Bank account holder name
  qrNote?: string;
  enableStaticQrFallback?: boolean;
  staticQrImage?: string;
  isLive: boolean;
  lastUpdated?: string;
  enableUpi?: boolean;
  enableCod?: boolean;
  customerInstructions?: string;
}

export interface CustomerDefaultOtpConfig {
  enabled: boolean;
  defaultOtp: string;
  allowSkipOtp: boolean;
  autoFillOtp: boolean;
  lastUpdated?: string;
}

export interface Banner {
  id: string;
  title: string;
  description: string;
  image: string; // url
  color?: string; // CSS bg-gradient class or background color
  actionType: 'restaurant' | 'category' | 'offer' | 'coupon' | 'franchise' | 'external' | 'custom';
  actionValue: string; // e.g., restaurant ID or category name
  enabled: boolean;
  order?: number;
  startDate?: string;
  endDate?: string;
  
  // Specific coupon details
  couponCode?: string;
  discount?: string;
  expiryDate?: string;
}

export interface SimulatedEmail {
  id: string;
  to: string;
  recipientType: 'rider' | 'restaurant_owner';
  recipientName: string;
  subject: string;
  bodyHtml: string;
  timestamp: string;
  payoutId: string;
  amount: number;
}

export interface MerchantPayout {
  id: string;
  restaurantId: string;
  restaurantName: string;
  amount: number;
  status: 'Pending' | 'Paid';
  requestDate: string; // ISO String
  payoutDate?: string; // ISO String
  bankAccount: string;
  bankIfsc: string;
}

export interface AppTheme {
  id: string;
  name: string;
  description: string;
  primaryColor: string; // Tailwind class like "orange-500", "emerald-600"
  hex: string;          // Hex code representation
  bgGradient: string;   // gradient from-to
  accentColor: string;  // e.g., "orange", "emerald"
  badgeBg: string;      // e.g. "bg-orange-500" or similar
  textClass: string;    // e.g., "text-orange-500"
  bgClass: string;      // e.g., "bg-orange-500"
  hoverBgClass: string; // e.g., "hover:bg-orange-600"
  lightBgClass: string; // e.g., "bg-orange-50 dark:bg-orange-950/20"
  borderClass: string;  // e.g., "border-orange-500"
  ringClass: string;    // e.g., "focus:ring-orange-500"
}

export interface AdminPermissions {
  canDeleteRestaurants: boolean;
  canProcessRefunds: boolean;
  canEditFoodItems: boolean;
  canManageCoupons: boolean;
  canBroadcastCampaigns: boolean;
  canApproveFranchise: boolean;
  canOnboardRiders: boolean;
}

export interface DesignatedAdmin {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: string;
  avatar: string;
  permissions: AdminPermissions;
  joinedAt: string;
}

export interface StoreOperationsConfig {
  isCustomConfigActive: boolean;
  deliveryFee: number;
  freeDeliveryAbove: number;
  minOrderAmount: number;
  taxRatePercent: number;
  packagingFee: number;
  pauseNewOrders: boolean;
  acceptNewOrders?: boolean;
  pauseReason?: string;
  openingHoursLabel?: string;
  openingTime?: string;
  closingTime?: string;
  timezone?: string;
  weeklySchedule?: string[];
  holidaySchedule?: string[];
  dayWiseHours?: Record<string, { isOpen?: boolean; openingTime?: string; closingTime?: string }>;
  deliveryRadiusKm?: number;
  baseDeliveryDistanceKm?: number;
  perKmDeliveryFee?: number;
  estimatedDeliveryMins?: number;
  supportPhone?: string;
  supportWhatsapp?: string;
  serviceableAreas: string[];
  lastUpdated?: string;
}

export interface SupportTicket {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  orderId?: string;
  category: 'Order Issue' | 'Payment / Refund' | 'Delivery Delay' | 'Account / App' | 'General';
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FoodCategoryConfig {
  id: string;
  name: string;
  image: string;
  displayOrder: number;
  isVisible: boolean;
  updatedAt?: string;
}

export interface CatalogSyncStatus {
  state: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt: string | null;
  target?: string;
  message?: string;
  supabaseSynced?: boolean;
}

export type HomeSectionId =
  | 'header'
  | 'search'
  | 'banners'
  | 'diet_categories'
  | 'offers'
  | 'recommended'
  | 'restaurants';

export type BottomNavItemId = 'home' | 'cart' | 'orders' | 'account' | 'franchise';

export interface HomeSectionLayoutItem {
  id: HomeSectionId;
  label: string;
  visible: boolean;
  essential?: boolean;
}

export interface BottomNavLayoutItem {
  id: BottomNavItemId;
  label: string;
  visible: boolean;
  essential?: boolean;
}

export interface AppLayoutConfig {
  version: number;
  revision: number;
  updatedAt: string;
  updatedBy?: string;
  homeSections: HomeSectionLayoutItem[];
  categoryOrder: string[];
  hiddenCategoryIds: string[];
  restaurantOrder: string[];
  hiddenRestaurantIds: string[];
  bannerOrder: string[];
  hiddenBannerIds: string[];
  bottomNav: BottomNavLayoutItem[];
}







