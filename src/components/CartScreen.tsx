/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, lazy, Suspense } from 'react';
import { useApp } from '../context/AppContext';
import { motion } from 'motion/react';
import { 
  ShoppingBag, Trash2, Plus, Minus, Tag, Check, ArrowRight, MapPin, 
  Wallet, FileText, ChevronRight, ChevronLeft, X, PhoneCall, AlertTriangle, Coins, Sparkles,
  Calendar, Clock, PlusCircle, RefreshCw, Camera, Award, CreditCard, MessageSquare, ShieldCheck, Store
} from 'lucide-react';
const AddressSelectorModal = lazy(() => import('./AddressSelectorModal'));
const QRCodeScannerModal = lazy(() => import('./QRCodeScannerModal'));
const PaymentMethodScreen = lazy(() => import('./PaymentMethodScreen'));
import { PaymentMethodType } from '../types';
import { getActiveAuthToken } from '../utils/supabase/client';
import { getUserScopedItem } from '../utils/userScopedStorage';
import { getPreferredScheduleMode, setPreferredScheduleMode } from '../utils/customerPreferences';
import {
  computeCouponDiscountAmount,
  filterValidCouponsForContext,
  formatOfferBadgeText,
} from '../utils/offers';
import { evaluateOrderAvailability } from '../utils/operatingHours';

export default function CartScreen() {
  const { 
    cart, updateCartQuantity, removeFromCart, clearCart, currentAddress,
    appliedCoupon, applyCouponCode, removeCouponCode, couponsList,
    deliveryPartnerTip, setDeliveryPartnerTip,
    orderInstructions, setOrderInstructions,
    placeOrderAndConfirm, setCurrentPage, setSelectedFoodItem,
    user, updateUserProfile, validateDeliveryLocation,
    nuvvoPoints, pointsToRedeem, redeemPointsForDiscount, cancelPointsRedemption,
    restaurants, storePaymentSettings, storeOperationsConfig,
    pageHistory, goBack, closePage
  } = useApp();

  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'payment'>('cart');
  const [confirmClearCart, setConfirmClearCart] = useState(false);
  const [cartCheckoutError, setCartCheckoutError] = useState('');
  const [isConfirmingOrder, setIsConfirmingOrder] = useState(false);
  const [pushNoticeWarning, setPushNoticeWarning] = useState('');
  const [, setClockTick] = useState(0);
  const isSubmittingOrderRef = useRef(false);
  const checkoutAttemptIdRef = useRef<string>(`chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  React.useEffect(() => {
    const id = setInterval(() => setClockTick(t => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  const [showAddrModal, setShowAddrModal] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [pointsInput, setPointsInput] = useState('');
  const [pointsError, setPointsError] = useState('');
  const [showCouponsDialog, setShowCouponsDialog] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(() => {
    if (storePaymentSettings?.enableCod !== false) return 'COD';
    if (storePaymentSettings?.enableUpi !== false) return 'UPI';
    return 'Wallet';
  });
  const [lastPaymentDetails, setLastPaymentDetails] = useState<any>(null);
  const [phonePeNumber, setPhonePeNumber] = useState(() => user?.phone || '');

  // Customer WhatsApp Number & Explicit Opt-In Consent (never assumes email = WhatsApp or phone entry = opt-in)
  const [checkoutWhatsappInput, setCheckoutWhatsappInput] = useState<string>(() => {
    const existingWa = user?.whatsappNumber || '';
    const digits = existingWa.replace(/\D/g, '');
    return digits.length >= 10 ? digits.slice(-10) : '';
  });
  const [checkoutWhatsappConsent, setCheckoutWhatsappConsent] = useState<boolean>(() => Boolean(user?.whatsappOptIn));
  const [checkoutWhatsappError, setCheckoutWhatsappError] = useState<string>('');
  
  // Custom tipping state
  const [showCustomTip, setShowCustomTip] = useState(false);
  const [customTipValue, setCustomTipValue] = useState('');

  const [selectedUPIId, setSelectedUPIId] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  const savedCards = user?.id ? getUserScopedItem<any[]>(user.id, 'saved_cards', []) : [];
  const savedUPIs = user?.id ? getUserScopedItem<any[]>(user.id, 'saved_upis', []) : [];

  // Scheduling states
  const [scheduleMode, setScheduleModeState] = useState<'ASAP' | 'SCHEDULED'>(() =>
    getPreferredScheduleMode()
  );
  const setScheduleMode = (mode: 'ASAP' | 'SCHEDULED') => {
    setScheduleModeState(mode);
    setPreferredScheduleMode(mode);
  };
  
  // Calculate relative dates beautifully
  const todayISO = new Date().toISOString().split('T')[0];
  const tomDateObj = new Date();
  tomDateObj.setDate(tomDateObj.getDate() + 1);
  const tomorrowISO = tomDateObj.toISOString().split('T')[0];
  
  const dayAfterObj = new Date();
  dayAfterObj.setDate(dayAfterObj.getDate() + 2);
  const dayAfterISO = dayAfterObj.toISOString().split('T')[0];
  
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('Lunch (12:00 PM - 01:00 PM)');
  const [customTime, setCustomTime] = useState<string>('12:00');

  // Helper date-format utility for nice UI pills
  const formatPillDate = (isoStr: string, label: string) => {
    const [year, month, day] = isoStr.split('-');
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mIdx = parseInt(month, 10) - 1;
    return {
      label,
      dateFormatted: `${day} ${monthNames[mIdx] || month}`,
      iso: isoStr
    };
  };

  const dayPills = [
    formatPillDate(todayISO, 'Today'),
    formatPillDate(tomorrowISO, 'Tomorrow'),
    formatPillDate(dayAfterISO, 'Day After')
  ];

  const presets = [
    'Lunch (12:00 PM - 01:00 PM)',
    'Afternoon (02:00 PM - 03:00 PM)',
    'Evening (05:00 PM - 06:00 PM)',
    'Dinner (08:00 PM - 09:00 PM)',
    'Late Night (09:30 PM - 10:30 PM)',
    'Specify Custom Time'
  ];

  const getScheduledTimeString = () => {
    if (scheduleMode === 'ASAP') return undefined;
    
    let dateStr = selectedDate;
    if (selectedDate === todayISO) {
      dateStr = 'Today';
    } else if (selectedDate === tomorrowISO) {
      dateStr = 'Tomorrow';
    } else {
      const [year, month, day] = selectedDate.split('-');
      if (day && month) {
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const mIdx = parseInt(month, 10) - 1;
        dateStr = `${day} ${monthNames[mIdx] || month}`;
      }
    }
    
    let timeStr = selectedTimeSlot;
    if (selectedTimeSlot === 'Specify Custom Time') {
      if (customTime) {
        const [hours, minutes] = customTime.split(':');
        const h = parseInt(hours, 10);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const formattedHours = h % 12 === 0 ? 12 : h % 12;
        timeStr = `${formattedHours}:${minutes} ${ampm}`;
      } else {
        timeStr = 'Custom Time';
      }
    }
    
    return `${dateStr}, ${timeStr}`;
  };

  const cartRestaurantId = cart[0]?.foodItem?.restaurantId;
  const cartRestaurant = cartRestaurantId ? restaurants.find(r => r.id === cartRestaurantId) : undefined;
  const distinctCartRestaurants = Array.from(
    new Set(cart.map(c => c.foodItem?.restaurantId).filter(Boolean).map(String))
  );
  const hasMixedRestaurantsInCart = distinctCartRestaurants.length > 1;

  const validMatchingOffers = React.useMemo(
    () =>
      filterValidCouponsForContext(couponsList, {
        restaurantId: cartRestaurantId,
        foodIds: cart.map(c => String(c.foodItem.id)),
      }),
    [couponsList, cartRestaurantId, cart]
  );

  // Calculates rates
  const subtotal = cart.reduce((temp, item) => temp + (item.foodItem.discountPrice || item.foodItem.price) * item.quantity, 0);

  const matchedOfferSub =
    appliedCoupon && Array.isArray(appliedCoupon.applicableFoodIds) && appliedCoupon.applicableFoodIds.length > 0
      ? cart
          .filter(it => appliedCoupon.applicableFoodIds!.map(String).includes(String(it.foodItem.id)))
          .reduce((s, it) => s + (it.foodItem.discountPrice || it.foodItem.price) * it.quantity, 0)
      : undefined;
  const discount = computeCouponDiscountAmount(appliedCoupon, subtotal, matchedOfferSub);

  // Loyalty points discount calculation
  let pointsDiscount = 0;
  if (pointsToRedeem > 0) {
    pointsDiscount = Math.min(subtotal - discount, pointsToRedeem);
  }

  const useCustomOps = Boolean(storeOperationsConfig?.isCustomConfigActive);
  const opsDeliveryFee = useCustomOps ? Number(storeOperationsConfig.deliveryFee ?? 39) : 39;
  const opsFreeAbove = useCustomOps ? Number(storeOperationsConfig.freeDeliveryAbove ?? 400) : 400;
  const opsPackagingFee = useCustomOps ? Number(storeOperationsConfig.packagingFee ?? 0) : 0;
  const taxRatePercent = useCustomOps ? Number(storeOperationsConfig.taxRatePercent ?? 5) : 5;
  const minOrderAmount = useCustomOps ? Number(storeOperationsConfig.minOrderAmount ?? 0) : 0;
  const estimatedDeliveryMins = Math.max(10, Number(storeOperationsConfig?.estimatedDeliveryMins ?? 30));
  const cartAvailability = evaluateOrderAvailability(storeOperationsConfig, cartRestaurant);
  const isUnavailableForOrdering = !cartAvailability.canOrder;
  const isOrdersPaused = cartAvailability.code === 'STORE_PAUSED';
  const isCartRestaurantClosed = !cartAvailability.canOrder && cartAvailability.code !== 'STORE_PAUSED';

  let reliableDistanceKm: number | null = null;
  if (currentAddress?.gpsCoordinates) {
    const { lat, lng } = currentAddress.gpsCoordinates;
    if (lat && lng && !(Math.abs(lat - 17.4483) < 0.5 && Math.abs(lng - 78.3741) < 0.5)) {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const dLat = toRad(lat - 15.8270);
      const dLng = toRad(lng - 80.3551);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(15.8270)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
      reliableDistanceKm = Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
    }
  }
  const baseDistanceKm = Math.max(0, Number(storeOperationsConfig?.baseDeliveryDistanceKm ?? 3));
  const perKmFee = Math.max(0, Number(storeOperationsConfig?.perKmDeliveryFee ?? 0));
  const distanceExtraFee =
    useCustomOps && perKmFee > 0 && reliableDistanceKm !== null && reliableDistanceKm > baseDistanceKm
      ? Math.round((reliableDistanceKm - baseDistanceKm) * perKmFee)
      : 0;

  const deliveryFee = subtotal > opsFreeAbove ? 0 : opsDeliveryFee + distanceExtraFee;
  const packagingFee = opsPackagingFee;
  const tax = Math.round(subtotal * (taxRatePercent / 100));
  const finalAmount = Math.max(0, subtotal - discount - pointsDiscount + deliveryFee + packagingFee + tax + deliveryPartnerTip);

  const handleApplyCoupon = (e?: React.FormEvent, directCode?: string) => {
    if (e) e.preventDefault();
    setCouponError('');
    setCouponSuccess('');
    
    const targetCode = directCode || couponInput;
    if (!targetCode.trim()) {
      setCouponError('Please enter a voucher key code.');
      return;
    }

    const res = applyCouponCode(targetCode);
    if (res.success) {
      setCouponSuccess(res.message);
      setCouponInput('');
      setShowCouponsDialog(false);
    } else {
      setCouponError(res.message);
    }
  };

  const handleApplyPoints = (e: React.FormEvent) => {
    e.preventDefault();
    setPointsError('');
    const pts = parseInt(pointsInput);
    if (isNaN(pts) || pts <= 0) {
      setPointsError('Please enter a valid positive rewards amount.');
      return;
    }
    const maxRedeemable = subtotal - discount;
    if (pts > maxRedeemable) {
      setPointsError(`Maximum points redeemable for this order value is ${maxRedeemable} points.`);
      return;
    }
    const res = redeemPointsForDiscount(pts);
    if (res.success) {
      setPointsInput('');
    } else {
      setPointsError(res.message);
    }
  };

  const handleApplyMaxPoints = () => {
    setPointsError('');
    const maxRedeemable = Math.min(nuvvoPoints, subtotal - discount);
    if (maxRedeemable <= 0) {
      setPointsError('Order value is fully discounted or points balance is empty.');
      return;
    }
    const res = redeemPointsForDiscount(maxRedeemable);
    if (!res.success) {
      setPointsError(res.message);
    }
  };

  const validateAndSyncCheckoutWhatsapp = (): { valid: boolean; e164: string; optIn: boolean } => {
    const raw = checkoutWhatsappInput.trim();
    if (raw.includes('@')) {
      setCheckoutWhatsappError('Email address cannot be used as a WhatsApp number. Enter a 10-digit mobile number.');
      return { valid: false, e164: '', optIn: false };
    }
    const digits = raw.replace(/\D/g, '');
    const normalized10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : (digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits);

    if (raw && (!/^[6-9]\d{9}$/.test(normalized10) && (digits.length < 10 || digits.length > 15))) {
      setCheckoutWhatsappError('Please enter a valid 10-digit WhatsApp mobile number.');
      return { valid: false, e164: '', optIn: false };
    }

    if (checkoutWhatsappConsent && !normalized10) {
      setCheckoutWhatsappError('Please enter your 10-digit WhatsApp number to receive automatic order confirmations.');
      return { valid: false, e164: '', optIn: false };
    }

    setCheckoutWhatsappError('');
    const e164 = normalized10
      ? (normalized10.length === 10 ? `+91${normalized10}` : `+${digits}`)
      : '';

    // Persist consent update cleanly to backend & user profile if number was provided
    if (e164 && user) {
      updateUserProfile(
        user.name,
        user.email,
        user.avatar,
        user.phone,
        user.addresses,
        user.preferredLanguage,
        {
          whatsappNumber: e164,
          whatsappOptIn: checkoutWhatsappConsent,
          whatsappOptInAt: checkoutWhatsappConsent ? new Date().toISOString() : undefined,
          whatsappOptInSource: 'checkout'
        }
      );

      (async () => {
        try {
          const token = await getActiveAuthToken();
          await fetch('/api/customer/whatsapp-consent', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({
              customerEmail: user.email,
              customerPhone: user.phone,
              whatsappNumber: e164,
              consentGranted: checkoutWhatsappConsent,
              consentSource: 'checkout'
            })
          });
        } catch {}
      })();
    }

    return { valid: true, e164, optIn: Boolean(e164 && checkoutWhatsappConsent) };
  };

  const handleExecuteOrderWithPayment = async (
    method: PaymentMethodType,
    paymentDetails?: any
  ): Promise<{ success: boolean; error?: string }> => {
    if (isSubmittingOrderRef.current || cart.length === 0) {
      return { success: false, error: 'Order submission is already in progress.' };
    }
    setCartCheckoutError('');
    setPushNoticeWarning('');

    if (hasMixedRestaurantsInCart) {
      const msg = 'Cart contains items from multiple restaurants. Please keep items from one restaurant per order.';
      setCartCheckoutError(msg);
      setCheckoutStep('cart');
      return { success: false, error: msg };
    }

    if (!cartAvailability.canOrder) {
      const msg = cartAvailability.reason;
      setCartCheckoutError(msg);
      return { success: false, error: msg };
    }

    if (!currentAddress) {
      const msg = 'Kindly select a valid delivery address before confirming your order.';
      setCartCheckoutError(msg);
      setCheckoutStep('cart');
      setShowAddrModal(true);
      return { success: false, error: msg };
    }

    if (currentAddress.gpsCoordinates) {
      const isValid = validateDeliveryLocation(currentAddress.gpsCoordinates.lat, currentAddress.gpsCoordinates.lng);
      if (!isValid) {
        const msg = 'Sorry, delivery is currently unavailable for this location. Please adjust your delivery pin.';
        setCartCheckoutError(msg);
        setCheckoutStep('cart');
        setShowAddrModal(true);
        return { success: false, error: msg };
      }
    }

    const waCheck = validateAndSyncCheckoutWhatsapp();
    if (!waCheck.valid) {
      setCheckoutStep('cart');
      return { success: false, error: 'Please check your WhatsApp notification number.' };
    }

    isSubmittingOrderRef.current = true;
    setIsConfirmingOrder(true);
    const scheduledVal = scheduleMode === 'SCHEDULED' ? getScheduledTimeString() : undefined;
    setPaymentMethod(method);
    setLastPaymentDetails(paymentDetails);

    const idemKey = paymentDetails?.transactionRef
      ? `idem_${paymentDetails.transactionRef}`
      : checkoutAttemptIdRef.current;

    try {
      const res = await placeOrderAndConfirm(
        method,
        paymentDetails || (method === 'PhonePe' ? phonePeNumber : undefined),
        scheduledVal,
        {
          customerWhatsappNumber: waCheck.e164 || undefined,
          whatsappOptIn: waCheck.optIn,
          customerEmail: user?.email,
        },
        idemKey
      );

      if (!res.success || !res.order) {
        const errMsg = res.error || 'Could not confirm order. Your cart items are preserved.';
        setCartCheckoutError(errMsg);
        isSubmittingOrderRef.current = false;
        setIsConfirmingOrder(false);
        return { success: false, error: errMsg };
      }

      // Generate fresh idempotency key only for any subsequent future checkout
      checkoutAttemptIdRef.current = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (res.pushNotificationStatus && res.pushNotificationStatus !== 'granted') {
        setPushNoticeWarning('Order persisted in Admin Panel & your Order History. Browser background push notifications are not active on this device.');
      }

      if (method === 'PhonePe' && paymentDetails?.provider === 'PHONEPE_GATEWAY') {
        try {
          const token = await getActiveAuthToken();
          const pgRes = await fetch('/api/payment/phonepe/initiate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ orderId: res.order.id })
          });
          const json = await pgRes.json();
          if (json.success && json.redirectUrl) {
            window.location.href = json.redirectUrl;
            return { success: true };
          }
          setCartCheckoutError(json.error || json.message || 'Unable to open PhonePe gateway. Order is saved as Pending Payment.');
        } catch (err: any) {
          console.error('[PhonePe Gateway Exception]:', err);
        }
      }

      isSubmittingOrderRef.current = false;
      setIsConfirmingOrder(false);
      setCurrentPage('tracking');
      return { success: true };
    } catch (err: any) {
      const msg = err?.message || 'Unexpected error confirming order. Your cart was preserved.';
      setCartCheckoutError(msg);
      isSubmittingOrderRef.current = false;
      setIsConfirmingOrder(false);
      return { success: false, error: msg };
    }
  };

  if (cart.length === 0) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25 }}
        className="nuvvo-checkout-empty bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-center duration-300"
      >
        <div className="w-24 h-24 rounded-full bg-black p-1 border border-amber-500/40 shadow-2xl flex items-center justify-center mb-4">
          <img src="/nuvvo-logo.png" alt="Nuvvo Logo" className="w-full h-full rounded-full object-contain" referrerPolicy="no-referrer" />
        </div>
        <h3 className="text-lg font-black text-zinc-900 dark:text-zinc-50">Your food basket is empty</h3>
        <p className="text-xs text-zinc-500 max-w-xs mt-1">Nuvvo offers approximately 200 culinary highlights customized to your cravings. Go add some!</p>
        <button 
          onClick={() => setCurrentPage('home')}
          aria-label="Return to dishes and kitchens home menu"
          className="mt-6 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md cursor-pointer"
        >
          Check out the Dishes Menu
        </button>
      </motion.div>
    );
  }

  // Dedicated Payment Method Selection Step
  if (checkoutStep === 'payment') {
    const restaurantName = cart[0]?.foodItem?.restaurantId 
      ? (restaurants.find(r => r.id === cart[0].foodItem.restaurantId)?.name || 'Nuvvo Food & Hospitality') 
      : 'Nuvvo Food & Hospitality';

    return (
      <Suspense fallback={<div className="p-8 text-center text-xs font-bold text-zinc-400">Loading payment options...</div>}>
        <PaymentMethodScreen
          amountPayable={finalAmount}
          deliveryAddress={currentAddress}
          itemCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
          subtotal={subtotal}
          discount={discount + pointsDiscount}
          deliveryFee={deliveryFee}
          packagingFee={packagingFee}
          tax={tax}
          tip={deliveryPartnerTip}
          userPhone={user?.phone}
          userName={user?.name}
          cartItems={cart}
          restaurantName={restaurantName}
          onBack={() => setCheckoutStep('cart')}
          onCompletePayment={(method, details) => handleExecuteOrderWithPayment(method, details)}
        />
      </Suspense>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="nuvvo-checkout-viewport bg-slate-50 dark:bg-zinc-950 transition-colors duration-300"
    >
      
      {/* Header */}
      <div className="nuvvo-checkout-header bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            onClick={pageHistory.length > 1 ? goBack : closePage}
            className="p-1.5 bg-slate-150 dark:bg-zinc-800 hover:bg-slate-250 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
            title="Go Back"
            id="cart-screen-back-btn"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={closePage}
            className="p-1.5 bg-slate-150 dark:bg-zinc-800 hover:bg-slate-250 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
            title="Close to Home"
            id="cart-screen-close-btn"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-8 h-8 rounded-full bg-black p-0.5 border border-amber-500/30 shrink-0 flex items-center justify-center shadow-xs">
            <img src="/nuvvo-logo.png" alt="Nuvvo Logo" className="w-full h-full rounded-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 tracking-tight ml-0.5 truncate">Shopping Checkout</h2>
        </div>
        <span className="text-[10px] sm:text-xs font-mono font-bold text-zinc-400 shrink-0 whitespace-nowrap">Secure AES Endpoint</span>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-4">
        
        {/* CART ITEMS LIST */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold font-mono tracking-widest text-zinc-400 uppercase">
                Items Selected ({cart.reduce((acc, c) => acc + c.quantity, 0)})
              </h3>
              {cartRestaurant?.name && (
                <p className="text-xs font-extrabold text-orange-600 dark:text-orange-400 flex items-center gap-1 mt-0.5">
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>{cartRestaurant.name}</span>
                </p>
              )}
            </div>
            {confirmClearCart ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    clearCart();
                    setConfirmClearCart(false);
                  }}
                  className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-rose-600 text-white cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearCart(false)}
                  className="text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearCart(true)}
                className="text-[11px] font-bold text-rose-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Cart</span>
              </button>
            )}
          </div>
          
          <div className="divide-y divide-slate-100 dark:divide-zinc-800 space-y-3">
            {cart.map((item, idx) => {
              const itemRestaurant = item.foodItem.restaurantId
                ? restaurants.find((r) => String(r.id) === String(item.foodItem.restaurantId))
                : undefined;

              return (
              <div key={`${item.foodItem.id}_${idx}`} className="flex items-start gap-3 pt-3 first:pt-0">
                <img 
                  src={item.foodItem.image} 
                  alt={item.foodItem.name} 
                  className="w-14 h-14 rounded-xl object-cover cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => setSelectedFoodItem(item.foodItem)}
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1 overflow-hidden">
                  <h4 
                    className="text-xs font-extrabold text-zinc-900 dark:text-zinc-50 truncate cursor-pointer hover:text-orange-500 transition-colors"
                    onClick={() => setSelectedFoodItem(item.foodItem)}
                  >
                    {item.foodItem.name}
                  </h4>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-semibold mt-0.5 truncate">
                    {itemRestaurant?.name ? `${itemRestaurant.name} • ` : ''}
                    <span className="uppercase font-mono text-[9px] text-zinc-400">{item.foodItem.category}</span>
                  </p>
                  
                  {/* Customization options listed */}
                  {Object.keys(item.selectedCustomizations).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(item.selectedCustomizations).map(([cat, choice]: any) => (
                        <span key={cat} className="text-[8px] bg-slate-100 dark:bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded font-bold">
                          {choice.name} {choice.price > 0 ? `(+₹${choice.price})` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs font-black font-mono text-zinc-800 dark:text-zinc-300">
                      ₹{(item.foodItem.discountPrice || item.foodItem.price) * item.quantity}
                    </span>
                    
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => removeFromCart(item.foodItem.id)}
                        aria-label={`Remove ${item.foodItem.name} from cart`}
                        className="text-zinc-400 hover:text-rose-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center bg-slate-100 dark:bg-zinc-800 rounded-lg text-xs font-bold px-1.5 py-0.5 gap-2">
                        <button 
                          onClick={() => updateCartQuantity(item.foodItem.id, -1)} 
                          aria-label={`Decrease quantity of ${item.foodItem.name}`}
                          className="p-0.5"
                        >
                          <Minus className="w-3 h-3 text-zinc-500" />
                        </button>
                        <span>{item.quantity}</span>
                        <button 
                          onClick={() => updateCartQuantity(item.foodItem.id, 1)} 
                          aria-label={`Increase quantity of ${item.foodItem.name}`}
                          className="p-0.5"
                        >
                          <Plus className="w-3 h-3 text-zinc-500" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        {/* DRIVER TIPPING */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-500" />
                Tip Delivery Partner
              </h4>
              <p className="text-[10px] text-zinc-400">100% of tips are credited directly to the rider's wallet.</p>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[10, 20, 30, 50].map(amt => {
              const isSelected = deliveryPartnerTip === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setDeliveryPartnerTip(isSelected ? 0 : amt);
                    setShowCustomTip(false);
                    setCustomTipValue('');
                  }}
                  className={`py-2 text-[11px] font-bold rounded-xl border font-mono transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-orange-500 text-white border-orange-500 shadow-xs'
                      : 'bg-slate-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 border-slate-200/60 dark:border-zinc-700/80 hover:bg-slate-100 dark:hover:bg-zinc-700/50'
                  }`}
                >
                  +₹{amt}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setShowCustomTip(!showCustomTip);
                if (deliveryPartnerTip > 0 && [10, 20, 30, 50].includes(deliveryPartnerTip)) {
                  setDeliveryPartnerTip(0);
                }
              }}
              className={`py-2 text-[10px] font-bold rounded-xl border transition-all cursor-pointer ${
                showCustomTip || (deliveryPartnerTip > 0 && ![10, 20, 30, 50].includes(deliveryPartnerTip))
                  ? 'bg-orange-500 text-white border-orange-500 shadow-xs'
                  : 'bg-slate-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 border-slate-200/60 dark:border-zinc-700/80 hover:bg-slate-100 dark:hover:bg-zinc-700/50'
              }`}
            >
              Custom
            </button>
          </div>

          {/* Expandable Custom Tip Input */}
          {(showCustomTip || (deliveryPartnerTip > 0 && ![10, 20, 30, 50].includes(deliveryPartnerTip))) && (
            <div className="bg-slate-50 dark:bg-zinc-900/40 p-2.5 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800/80 space-y-2 animate-fadeIn">
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] font-bold text-zinc-650 dark:text-zinc-350 shrink-0">Enter Custom Tip (₹):</span>
                <input
                  type="number"
                  placeholder="e.g. 15, 40, 100"
                  value={customTipValue || (deliveryPartnerTip > 0 && ![10, 20, 30, 50].includes(deliveryPartnerTip) ? String(deliveryPartnerTip) : '')}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCustomTipValue(raw);
                    const val = parseInt(raw, 10);
                    if (!isNaN(val) && val >= 0) {
                      setDeliveryPartnerTip(Math.min(val, 500)); // cap at 500 to protect against typos
                    } else {
                      setDeliveryPartnerTip(0);
                    }
                  }}
                  className="flex-1 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-orange-500"
                />
              </div>
              <p className="text-[9px] text-zinc-400">
                Please enter a reasonable tip amount (max ₹500). Thank you for supporting our delivery fleet!
              </p>
            </div>
          )}

          {/* Dynamic appreciation message */}
          {deliveryPartnerTip > 0 && (
            <div className="bg-amber-500/[0.03] dark:bg-amber-500/[0.01] border border-amber-500/10 p-2.5 rounded-2xl flex items-center gap-2 text-[10.5px] text-amber-700 dark:text-amber-400 font-medium animate-fadeIn">
              <span className="text-sm shrink-0">
                {deliveryPartnerTip <= 15 ? '🏍️' : deliveryPartnerTip <= 25 ? '😊' : deliveryPartnerTip <= 45 ? '🌟' : '🦸✨'}
              </span>
              <span>
                {deliveryPartnerTip <= 15 
                  ? `Thank you! This covers part of the rider's fuel costs.` 
                  : deliveryPartnerTip <= 25 
                    ? `Generous tip! This will bring a bright smile to your rider.` 
                    : deliveryPartnerTip <= 45 
                      ? `Fantastic support! This really motivates our hard-working partners.` 
                      : `Hero Status! A beautiful, exceptional gesture of appreciation!`}
              </span>
            </div>
          )}
        </div>

        {/* DELIVERY INSTRUCTIONS & DROP-OFF NOTES */}
        <div id="delivery-instructions-card" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex justify-between items-start">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-50">Delivery Instructions</h4>
                <span className="text-[9px] font-black uppercase tracking-wider bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded-full border border-orange-500/20">
                  Drop-off Notes
                </span>
              </div>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                Provide specific notes for the rider to find your location and drop off smoothly.
              </p>
            </div>
            <div className="p-2 bg-orange-500/10 rounded-2xl text-orange-500 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
          </div>

          {/* Quick Preset Chips */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider block">
                Quick Drop-off Presets:
              </span>
              {orderInstructions && (
                <button
                  type="button"
                  onClick={() => setOrderInstructions('')}
                  className="text-[9px] font-bold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                >
                  Clear Notes
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '🚪 Leave at door', value: 'Leave at door' },
                { label: '🔕 Avoid ringing bell', value: 'Avoid ringing bell' },
                { label: '🛡️ Leave with security', value: 'Leave with security guard' },
                { label: '📞 Call on arrival', value: 'Call on arrival' },
                { label: '🔑 Gate code', value: 'Gate code: ' },
                { label: '📍 Near landmark', value: 'Near landmark: ' }
              ].map(preset => {
                const isSelected = orderInstructions.includes(preset.value);
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      const trimmed = (orderInstructions || '').trim();
                      if (trimmed.includes(preset.value)) {
                        // Filter out the preset cleanly
                        const regex = new RegExp(`\\s*,?\\s*${preset.value.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*,?\\s*`, 'g');
                        let updated = trimmed.replace(regex, ' ').trim();
                        if (updated.startsWith(',')) updated = updated.substring(1).trim();
                        if (updated.endsWith(',')) updated = updated.substring(0, updated.length - 1).trim();
                        setOrderInstructions(updated);
                      } else {
                        setOrderInstructions(trimmed ? `${trimmed}, ${preset.value}` : preset.value);
                      }
                    }}
                    className={`px-2.5 py-1 text-[10px] font-bold rounded-xl border transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                        : 'bg-slate-50 dark:bg-zinc-800/80 text-zinc-650 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-750'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Delivery Instructions Text Area */}
          <div className="space-y-1">
            <div className="relative">
              <textarea 
                id="delivery-instructions-input"
                name="deliveryInstructions"
                maxLength={250}
                rows={3}
                placeholder="e.g., Leave order at security gate, flat #402, baby sleeping so don't ring bell, call upon arrival..."
                value={orderInstructions}
                onChange={e => setOrderInstructions(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-3 text-xs rounded-2xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 font-medium resize-none transition-all duration-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>
            <div className="flex items-center justify-between text-[9px] text-zinc-400 px-1">
              <span>⚡ Delivery partner receives these instructions upon dispatch.</span>
              <span className="font-mono">{orderInstructions.length}/250</span>
            </div>
          </div>
        </div>

        {/* COUPON REDEMPTION VOUCHERS */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm">
          <div className="flex justify-between items-center mb-3">
            <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 tracking-tight flex items-center gap-1.5">
              <Tag className="w-4.5 h-4.5 text-orange-500" /> Apply Offers
            </h4>
            {validMatchingOffers.length > 0 && (
              <button 
                onClick={() => setShowCouponsDialog(true)}
                className="text-[10px] text-orange-500 font-bold hover:underline bg-transparent border-none cursor-pointer"
              >
                View Available Offers ({validMatchingOffers.length})
              </button>
            )}
          </div>

          {appliedCoupon ? (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3 flex items-center justify-between animate-fadeIn">
              <div className="overflow-hidden">
                <span className="text-[10px] font-mono font-black border border-emerald-500 text-emerald-600 px-2 py-0.5 rounded-md bg-white">
                  {appliedCoupon.code}
                </span>
                <p className="text-[10px] text-emerald-800 dark:text-emerald-400 font-medium mt-1.5 truncate">
                  Offer applied! Saved ₹{discount}.
                </p>
              </div>
              <button 
                onClick={removeCouponCode}
                className="text-[10px] text-rose-500 font-black uppercase hover:underline ml-2"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={() => setShowQRScanner(true)}
                className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white py-3 rounded-2xl font-extrabold text-xs transition-all shadow-md shadow-orange-500/10 flex items-center justify-center gap-2 active:scale-98 cursor-pointer border-none"
              >
                <Camera className="w-4 h-4 text-white" />
                <span>Scan Offer QR / Flyer</span>
              </button>

              <div className="flex items-center gap-2 select-none">
                <div className="h-[1px] bg-slate-100 dark:bg-zinc-800 flex-1" />
                <span className="text-[9px] font-black uppercase text-zinc-400 font-mono tracking-widest whitespace-nowrap">Or enter offer code</span>
                <div className="h-[1px] bg-slate-100 dark:bg-zinc-800 flex-1" />
              </div>

              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input 
                  type="text"
                  placeholder="Enter admin offer code"
                  value={couponInput}
                  onChange={e => setCouponInput(e.target.value.toUpperCase())}
                  className="flex-1 bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                />
                <button 
                  type="submit"
                  className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 px-4 rounded-xl text-xs font-extrabold cursor-pointer border-none"
                >
                  Apply
                </button>
              </form>
            </div>
          )}

          {couponError && <p className="text-[10px] text-rose-500 font-bold mt-1">{couponError}</p>}
          {couponSuccess && <p className="text-[10px] text-emerald-600 font-bold mt-1">{couponSuccess}</p>}
        </div>

        {/* NUVVO LOYALTY REWARDS REDEMPTION */}
        <div id="nuvvo-loyalty-rewards-redemption" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex justify-between items-center pb-2.5 border-b border-slate-100 dark:border-zinc-800/80">
            <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 tracking-tight flex items-center gap-1.5">
              <Award className="w-4.5 h-4.5 text-[#554de6]" /> Redeem Nuvvo Points
            </h4>
            <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/30 text-indigo-705 dark:text-indigo-400 font-black px-2.5 py-0.5 rounded-full">
              🥈 {nuvvoPoints} PTS Avail.
            </span>
          </div>

          {pointsToRedeem > 0 ? (
            <div className="bg-indigo-500/10 dark:bg-indigo-950/15 border border-indigo-200 dark:border-indigo-900/40 rounded-2xl p-3 flex items-center justify-between animate-fadeIn">
              <div className="overflow-hidden">
                <span className="text-[9px] font-mono font-black border border-indigo-505 text-indigo-600 px-2 py-0.5 rounded-md bg-white">
                  Active Redeem
                </span>
                <p className="text-[10px] text-indigo-950 dark:text-indigo-300 font-semibold mt-1.5 leading-snug">
                  Applied ₹{pointsDiscount} discount using {pointsToRedeem} points!
                </p>
              </div>
              <button 
                onClick={cancelPointsRedemption}
                className="text-[10px] text-rose-500 font-black uppercase hover:underline ml-2 bg-transparent border-none cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-snug">
                Each Nuvvo Point is worth <strong className="text-zinc-800 dark:text-zinc-200 font-bold">₹1</strong> of direct order discount. Tap "Redeem Max" or enter any custom amount to apply cashback.
              </p>
              
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleApplyMaxPoints}
                  className="w-full bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-100/10 text-indigo-650 dark:text-indigo-400 py-2.5 rounded-xl font-extrabold text-[10.5px] transition-all border-none cursor-pointer"
                >
                  ⚡ Redeem Max ({Math.min(nuvvoPoints, subtotal - discount)} pts)
                </button>
              </div>

              <div className="flex items-center gap-2 select-none">
                <div className="h-[1px] bg-slate-100 dark:bg-zinc-800 flex-1" />
                <span className="text-[8px] font-black uppercase text-zinc-400 font-mono tracking-widest whitespace-nowrap">Or custom points</span>
                <div className="h-[1px] bg-slate-100 dark:bg-zinc-800 flex-1" />
              </div>

              <form onSubmit={handleApplyPoints} className="flex gap-2">
                <input 
                  type="number"
                  placeholder={`Max: ${Math.min(nuvvoPoints, subtotal - discount)}`}
                  value={pointsInput}
                  onChange={e => setPointsInput(e.target.value)}
                  className="flex-1 bg-slate-50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 px-3 py-2.5 rounded-xl border border-slate-150 dark:border-zinc-750 text-xs font-bold font-mono"
                />
                <button 
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 rounded-xl text-xs font-extrabold cursor-pointer border-none"
                >
                  Apply
                </button>
              </form>
            </div>
          )}

          {pointsError && <p className="text-[10px] text-rose-500 font-bold mt-1">⚠️ {pointsError}</p>}
        </div>

        {/* BILLING BREAKDOWN */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-2">
          <h3 className="text-xs font-bold font-mono tracking-widest text-zinc-400 uppercase mb-2">Cost Breakdowns</h3>
          
          <div className="flex justify-between text-xs text-zinc-650 dark:text-zinc-400">
            <span>Dish Subtotal</span>
            <span className="font-mono">₹{subtotal}</span>
          </div>

          {appliedCoupon && (
            <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400 font-bold">
              <span>Coupon Discount ({appliedCoupon.code})</span>
              <span className="font-mono">-₹{discount}</span>
            </div>
          )}

          {pointsToRedeem > 0 && (
            <div className="flex justify-between text-xs text-indigo-600 dark:text-indigo-400 font-bold animate-fadeIn">
              <span>Nuvvo Points Discount</span>
              <span className="font-mono">-₹{pointsDiscount}</span>
            </div>
          )}

          <div className="flex justify-between text-xs text-zinc-650 dark:text-zinc-400">
            <span>Packaging Charges</span>
            <span className="font-mono">
              {packagingFee === 0 ? (
                <strong className="text-emerald-600 dark:text-emerald-400 uppercase text-[11px]">FREE</strong>
              ) : `₹${packagingFee}`}
            </span>
          </div>

          <div className="flex justify-between text-xs text-zinc-650 dark:text-zinc-400">
            <span>Government Taxes ({taxRatePercent}% GST)</span>
            <span className="font-mono">₹{tax}</span>
          </div>

          <div className="flex justify-between text-xs text-zinc-650 dark:text-zinc-400">
            <span>
              Delivery Partner Fee
              {distanceExtraFee > 0 && reliableDistanceKm !== null ? ` (${reliableDistanceKm} km)` : ''}
            </span>
            <span className="font-mono">{deliveryFee === 0 ? <strong className="text-emerald-500 uppercase">FREE</strong> : `₹${deliveryFee}`}</span>
          </div>

          <div className="flex justify-between text-xs text-zinc-650 dark:text-zinc-400">
            <span>Estimated Delivery Time</span>
            <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">~{estimatedDeliveryMins} mins</span>
          </div>

          {deliveryPartnerTip > 0 && (
            <div className="flex justify-between text-xs text-amber-600 dark:text-amber-400 font-bold">
              <span>Courier Tip</span>
              <span className="font-mono">₹{deliveryPartnerTip}</span>
            </div>
          )}

          <div className="border-t border-slate-100 dark:border-zinc-800 pt-2 flex justify-between text-sm font-black text-zinc-900 dark:text-zinc-50 mb-1">
            <span>Grand Total payable</span>
            <span className="font-mono text-base text-orange-500">₹{finalAmount}</span>
          </div>

          <div className="bg-emerald-500/5 dark:bg-emerald-500/10 rounded-2xl p-2.5 flex items-center justify-between text-[10.5px] text-emerald-700 dark:text-emerald-400 font-extrabold border border-emerald-500/15">
            <span className="flex items-center gap-1.5"><Award className="w-4 h-4 text-emerald-500 animate-pulse" /> Earning potential</span>
            <span className="font-mono font-black font-semibold">+{Math.round(subtotal / 10)} Nuvvo Points</span>
          </div>
        </div>



        {/* DELIVERY ADDRESS COORDINATES MARK */}
        {(() => {
          const isAddressValidVal = currentAddress && currentAddress.gpsCoordinates
            ? validateDeliveryLocation(currentAddress.gpsCoordinates.lat, currentAddress.gpsCoordinates.lng)
            : true;

          return (
            <div className="bg-white dark:bg-zinc-900 border border-slate-105 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-zinc-800/80 pb-2.5">
                <span className="text-[10px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-widest">Selected Delivery address</span>
                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                  isAddressValidVal 
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                    : 'bg-rose-500/10 text-rose-600 animate-pulse'
                }`}>
                  {isAddressValidVal ? '● SERVICEABLE' : '🚫 OUTSIDE OPERATION ZONE'}
                </span>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-orange-500/10 text-orange-600 rounded-2xl shrink-0">
                  <MapPin className="w-5.5 h-5.5" />
                </div>
                
                <div className="flex-1 space-y-1.5 text-xs text-left">
                  {currentAddress ? (
                    <>
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-extrabold text-zinc-900 dark:text-zinc-100 uppercase text-[11px] tracking-wider">
                          {currentAddress.type === 'Home' ? '🏠 Home' : currentAddress.type === 'Work' ? '🏢 Work' : '📍 Saved Destination'}
                        </span>
                        {(currentAddress.customerName || user?.name) && (
                          <span className="text-zinc-700 dark:text-zinc-300 font-bold">
                            • {currentAddress.customerName || user?.name}
                          </span>
                        )}
                        {user?.phone && (
                          <span className="text-zinc-500 font-mono font-bold">
                            • {user.phone}
                          </span>
                        )}
                      </div>
                      
                      {currentAddress.isManual ? (
                        <div className="text-zinc-700 dark:text-zinc-300 space-y-0.5 leading-snug font-medium">
                          <p className="font-extrabold text-zinc-900 dark:text-zinc-50">House No: {currentAddress.houseNumber}</p>
                          <p>{currentAddress.streetName}, {currentAddress.locality}</p>
                          {currentAddress.villageTown && <p>Village: {currentAddress.villageTown}</p>}
                          <p className="text-[10px] text-zinc-400 font-mono">
                            {currentAddress.city}, {currentAddress.district || 'Bapatla'}, {currentAddress.state || 'AP'} - {currentAddress.pincode}
                          </p>
                        </div>
                      ) : (
                        <div className="text-zinc-700 dark:text-zinc-300 space-y-0.5 leading-snug font-medium">
                          <p className="font-extrabold text-zinc-900 dark:text-zinc-50">{currentAddress.flatNo}</p>
                          <p>{currentAddress.area} • Landmark: {currentAddress.landmark || 'None'}</p>
                          <p className="text-[10px] text-zinc-400 font-mono">{currentAddress.city}</p>
                        </div>
                      )}

                      {/* Display delivery notes */}
                      {(currentAddress.deliveryNotes || orderInstructions) && (
                        <div className="bg-amber-500/[0.04] border border-amber-500/10 p-2.5 rounded-xl text-[10px] text-zinc-650 dark:text-zinc-300 leading-snug flex items-start gap-1.5 mt-2">
                          <span className="font-bold text-orange-500">📝 Instruction/Note:</span>
                          <p className="italic">"{currentAddress.deliveryNotes || orderInstructions}"</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-zinc-450 italic">No delivery location chosen. Snaps can fall outside delivery corridor.</p>
                  )}
                </div>
              </div>

              {/* OUTSIDE ZONE ERRONEOUS CHANNELS WARNING */}
              {!isAddressValidVal && (
                <div className="p-3.5 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-2xl flex items-start gap-2 border border-red-200 dark:border-red-900 animate-pulse text-left">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-black uppercase text-[10px] tracking-wide">Delivery Blocked</h5>
                    <p className="text-[10px] leading-relaxed mt-0.5">
                      Sorry, delivery is currently unavailable for this location.
                    </p>
                  </div>
                </div>
              )}

              {/* ACTION BUTTON TRIGGERS */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddrModal(true)}
                  className="py-2 px-3 hover:bg-slate-50 dark:bg-zinc-850 dark:hover:bg-zinc-805 border border-slate-205 dark:border-zinc-750 text-zinc-850 dark:text-zinc-200 font-black uppercase text-[10px] rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-zinc-400" /> Change Address
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddrModal(true)}
                  className="py-2 px-3 bg-orange-500 hover:bg-orange-600 text-white font-black uppercase text-[10px] rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-md shadow-orange-500/5 hover:scale-[1.01] active:scale-[0.99]"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> Add New Address
                </button>
              </div>
            </div>
          );
        })()}

        {/* PAYMENT METHOD PREVIEW & SELECTION CARD */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-orange-500" /> Payment Selection
            </span>
            <button
              id="change-payment-method-btn"
              type="button"
              onClick={() => setCheckoutStep('payment')}
              className="text-[11px] font-extrabold text-orange-500 hover:text-orange-600 transition cursor-pointer flex items-center gap-0.5"
            >
              <span>Change / Choose</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div 
            id="open-payment-screen-card"
            onClick={() => setCheckoutStep('payment')}
            className="p-3.5 bg-slate-50 dark:bg-zinc-850 hover:bg-slate-100 dark:hover:bg-zinc-800/90 rounded-2xl border border-slate-200/80 dark:border-zinc-750 flex items-center justify-between gap-2.5 cursor-pointer transition group"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-black text-lg shrink-0">
                {paymentMethod === 'Credit Card' ? '💳' : paymentMethod === 'Wallet' ? '👛' : paymentMethod === 'COD' ? '🤝' : '📱'}
              </div>
              <div className="text-left min-w-0 flex-1">
                <div className="flex items-center flex-wrap gap-1.5">
                  <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                    {paymentMethod === 'Credit Card' 
                      ? 'Credit / Debit Card' 
                      : paymentMethod === 'Wallet' 
                      ? 'Digital Wallet (Nuvvo / Apps)' 
                      : paymentMethod === 'COD' 
                      ? 'Cash / QR on Delivery' 
                      : 'UPI (Google Pay / PhonePe / QR)'}
                  </h4>
                  <span className="text-[8px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.2 rounded font-mono font-bold shrink-0">
                    Secure
                  </span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                  {lastPaymentDetails?.maskedInfo 
                    ? `Selected: ${lastPaymentDetails.maskedInfo}` 
                    : 'Tap to customize UPI apps, card details, or wallet balance'}
                </p>
              </div>
            </div>

            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </div>
        </div>

        {/* CUSTOMER WHATSAPP NUMBER & EXPLICIT NOTIFICATION CONSENT */}
        <div id="checkout-whatsapp-consent-card" className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                  Automatic WhatsApp Order Updates
                </h4>
                <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                  Receive instant order confirmation and live status alerts via Meta WhatsApp Cloud API.
                </p>
              </div>
            </div>
            {user?.phone && (
              <button
                type="button"
                onClick={() => {
                  const cleanDigits = user.phone.replace(/\D/g, '').slice(-10);
                  setCheckoutWhatsappInput(cleanDigits);
                  setCheckoutWhatsappError('');
                }}
                className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Use {user.phone.slice(-10)}
              </button>
            )}
          </div>

          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-zinc-400">+91</span>
            <input
              id="checkout-whatsapp-number-input"
              type="tel"
              maxLength={10}
              placeholder="Enter 10-digit WhatsApp mobile number"
              value={checkoutWhatsappInput}
              onChange={e => {
                const val = e.target.value;
                if (val.includes('@')) {
                  setCheckoutWhatsappError('Email address cannot be used as a WhatsApp number.');
                  return;
                }
                setCheckoutWhatsappInput(val.replace(/\D/g, ''));
                if (checkoutWhatsappError) setCheckoutWhatsappError('');
              }}
              className="w-full bg-slate-50 dark:bg-zinc-800/80 pl-11 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <label className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/70 dark:border-zinc-700/60 cursor-pointer select-none">
            <input
              id="checkout-whatsapp-consent-checkbox"
              type="checkbox"
              checked={checkoutWhatsappConsent}
              onChange={e => {
                setCheckoutWhatsappConsent(e.target.checked);
                if (checkoutWhatsappError) setCheckoutWhatsappError('');
              }}
              className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
            />
            <div className="space-y-0.5 text-left">
              <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200 block leading-snug">
                Yes, automatically send my Nuvvo order confirmation and delivery updates to this WhatsApp number.
              </span>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">
                Requires explicit consent. Reply STOP anytime to opt out.
              </span>
            </div>
          </label>

          {checkoutWhatsappError && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-[11px] font-bold text-rose-700 dark:text-rose-300">
              {checkoutWhatsappError}
            </div>
          )}
        </div>

        {isUnavailableForOrdering && (
          <div
            data-testid="cart-availability-warning"
            className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="block">{cartAvailability.reason}</span>
              <span className="block text-[11px] opacity-85">
                Your cart items have been preserved. Ordering resumes once active hours open.
              </span>
            </div>
          </div>
        )}

        {!isUnavailableForOrdering && minOrderAmount > 0 && subtotal < minOrderAmount && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Minimum order subtotal is ₹{minOrderAmount}. Add ₹{minOrderAmount - subtotal} more to proceed.</span>
          </div>
        )}

        {cartCheckoutError && (
          <div
            data-testid="cart-checkout-error"
            className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs font-bold text-rose-700 dark:text-rose-300"
          >
            {cartCheckoutError}
          </div>
        )}

        {pushNoticeWarning && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-bold text-amber-800 dark:text-amber-200">
            {pushNoticeWarning}
          </div>
        )}

        {/* PRIMARY CHECKOUT ACTIONS */}
        <div className="nuvvo-checkout-actions space-y-3 mt-4 pb-2">
          {storePaymentSettings?.enableCod !== false && paymentMethod === 'COD' && (
            <button
              id="confirm-order-direct-cod-btn"
              data-testid="cart-confirm-order-btn"
              type="button"
              disabled={
                isConfirmingOrder ||
                hasMixedRestaurantsInCart ||
                isUnavailableForOrdering ||
                (minOrderAmount > 0 && subtotal < minOrderAmount)
              }
              onClick={() => {
                handleExecuteOrderWithPayment('Pay on Delivery', {
                  category: 'COD',
                  provider: 'Pay on Delivery',
                  maskedInfo: 'Pay in Cash or UPI upon doorstep delivery',
                  amount: finalAmount,
                  paymentStatus: 'pending',
                });
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 sm:py-4 px-4 rounded-3xl text-sm sm:text-base font-black transition-all shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer text-center leading-snug"
            >
              {isConfirmingOrder ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Confirming Order...</span>
                </>
              ) : (
                <>
                  <Check className="w-5 h-5 stroke-[3]" />
                  <span>Confirm Order (Pay on Delivery) • ₹{finalAmount}</span>
                </>
              )}
            </button>
          )}

          <button
            id="proceed-to-payment-action-btn"
            disabled={
              isConfirmingOrder ||
              hasMixedRestaurantsInCart ||
              isUnavailableForOrdering ||
              (minOrderAmount > 0 && subtotal < minOrderAmount)
            }
            onClick={() => {
              setCartCheckoutError('');
              if (hasMixedRestaurantsInCart) {
                setCartCheckoutError('Cart contains items from multiple restaurants. Keep one restaurant per order.');
                return;
              }
              if (isUnavailableForOrdering) {
                setCartCheckoutError(cartAvailability.reason);
                return;
              }
              if (minOrderAmount > 0 && subtotal < minOrderAmount) {
                setCartCheckoutError(`Minimum order subtotal is ₹${minOrderAmount}.`);
                return;
              }
              if (!currentAddress) {
                setCartCheckoutError('Kindly configure or select a valid delivery address to continue.');
                setShowAddrModal(true);
                return;
              }
              if (currentAddress.gpsCoordinates) {
                const isValid = validateDeliveryLocation(currentAddress.gpsCoordinates.lat, currentAddress.gpsCoordinates.lng);
                if (!isValid) {
                  setCartCheckoutError('Delivery is currently unavailable for this pin location. Please adjust your delivery pin.');
                  setShowAddrModal(true);
                  return;
                }
              }
              const waCheck = validateAndSyncCheckoutWhatsapp();
              if (!waCheck.valid) return;
              setCheckoutStep('payment');
            }}
            className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 sm:py-4 px-4 rounded-3xl text-sm sm:text-base font-extrabold transition-all shadow-xl shadow-orange-500/10 flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer group text-center leading-snug"
          >
            <span>
              {storePaymentSettings?.enableCod !== false && paymentMethod === 'COD'
                ? `Choose UPI / Online Payment • ₹${finalAmount}`
                : `Proceed to Confirm Order • ₹${finalAmount}`}
            </span>
            <ArrowRight className="w-5 h-5 shrink-0 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

      </div>

      {/* DIALOG FOR AVAILABLE ADMIN OFFERS */}
      {showCouponsDialog && (
        <div className="nuvvo-checkout-modal-backdrop fixed inset-0 bg-zinc-950/60 backdrop-blur-xs z-50 flex items-center justify-center">
          <div className="nuvvo-checkout-modal-card bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl p-5 border shadow-xl flex flex-col">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-black text-sm text-zinc-900 dark:text-zinc-50">Available Offers</h3>
              <button onClick={() => setShowCouponsDialog(false)} className="text-zinc-400 hover:text-zinc-800 text-xs font-bold cursor-pointer">Close</button>
            </div>
            
            <div className="overflow-y-auto space-y-3 flex-1 py-1 pr-1">
              {validMatchingOffers.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">No valid active offers match this cart.</p>
              ) : (
                validMatchingOffers.map(item => (
                  <div key={item.code} className="bg-slate-50 dark:bg-zinc-800 p-3 rounded-2xl border border-slate-100 dark:border-zinc-700 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-black text-xs border border-orange-500 text-orange-500 px-2 py-0.5 rounded bg-white">
                        {item.code}
                      </span>
                      <button 
                        onClick={() => handleApplyCoupon(undefined, item.code)}
                        className="text-[10px] bg-orange-500 text-white font-extrabold px-3 py-1 rounded-lg uppercase cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                    <p className="text-[11px] font-black text-zinc-900 dark:text-zinc-100 mt-2">{formatOfferBadgeText(item)}</p>
                    {item.description && (
                      <p className="text-[10px] text-zinc-600 dark:text-zinc-300 mt-1 font-medium">{item.description}</p>
                    )}
                    <p className="text-[9px] text-zinc-400 mt-0.5">Minimum spend: ₹{item.minOrder}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Address Selection Modal and Adjuster */}
      {showAddrModal && (
        <Suspense fallback={null}>
          <AddressSelectorModal 
            isOpen={showAddrModal} 
            onClose={() => setShowAddrModal(false)} 
          />
        </Suspense>
      )}

      {/* Physical QR/Flyer Coupon QR Code Scanner Overlay */}
      {showQRScanner && (
        <Suspense fallback={null}>
          <QRCodeScannerModal
            isOpen={showQRScanner}
            onClose={() => setShowQRScanner(false)}
            onScanSuccess={(code) => {
              setCouponError('');
              setCouponSuccess('');
              const res = applyCouponCode(code);
              if (res.success) {
                setCouponSuccess(res.message);
                const notificationMsg = `🎉 Applied Promo: ${code}! Saved ₹${res.message.includes('₹') ? res.message.split('Saved ₹')[1] || '' : ' discount value'}`;
              } else {
                setCouponError(res.message);
              }
              setShowQRScanner(false);
            }}
          />
        </Suspense>
      )}

    </motion.div>
  );
}
