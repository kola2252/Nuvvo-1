/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, MapPin, Heart, Shield, LogOut, Sun, Moon, 
  Settings, ToggleLeft, ToggleRight, Trash, Globe, ShieldAlert, Award, Upload,
  History, RefreshCw, ChevronDown, ChevronLeft, ChevronRight, CheckCircle, Edit, Plus, X, Map, Check,
  Bell, Sparkles, CreditCard, Lock, Camera, Star, ShoppingBag, Search,
  Share2, Copy, Gift, Users, Wallet, Receipt, Printer, Download,
  ChevronUp, Mail, AlertCircle, MessageSquare, Eye, EyeOff, KeyRound,
  CheckSquare, Square, Trash2, RotateCcw, PhoneCall, Leaf, HelpCircle,
  Info, FileText, Ticket, Banknote, Monitor, Type
} from 'lucide-react';
import { Address, SavedCard, SavedUPI } from '../types';
import OrderHistory from './OrderHistory';
import AdminCatalogManager from './AdminCatalogManager';
import { isAdminRole, isSuperAdminRole, isAuthorizedAdminPhone, hasActiveAdminJwtSession, hasActiveSuperAdminJwtSession } from '../config/authConfig';
import { getActiveAuthToken } from '../utils/supabase/client';
import { getUserScopedItem, setUserScopedItem } from '../utils/userScopedStorage';
import {
  getVegMode,
  setVegMode,
  VEG_MODE_EVENT,
  getHiddenRestaurants,
  unhideRestaurantById,
  clearHiddenRestaurants,
  HIDDEN_RESTAURANTS_EVENT,
  getAppearanceMode,
  setAppearanceMode,
  AppearanceMode,
  getAccessibleText,
  setAccessibleText,
} from '../utils/customerPreferences';

type AccountSubView =
  | null
  | 'wallet'
  | 'coupons'
  | 'rewards'
  | 'appearance'
  | 'notifications'
  | 'payment'
  | 'orders'
  | 'addresses'
  | 'hidden'
  | 'referral'
  | 'support'
  | 'security'
  | 'partner'
  | 'about'
  | 'privacy';

export default function AccountScreen() {
  const { 
    user, toggleDarkMode, darkMode, slowInternetMode, toggleSlowInternetMode, logoutUser, setCurrentPage, isAdmin, isSuperAdmin,
    currentAddress, clickToWhatsAppSupport, logs, changeOrderStatus, addAuditLog,
    registerNewRestaurantRequest, restaurants, toggleRestaurantActiveStatus,
    orders, reorderItems, updateUserAddresses, setCurrentAddress,
    orderUpdatesEnabled, promotionalAlertsEnabled, deliveryUpdatesEnabled,
    setOrderUpdatesEnabled, setPromotionalAlertsEnabled, setDeliveryUpdatesEnabled,
    triggerPromoAlert, triggerOrderUpdateAlert, triggerDeliveryUpdateAlert,
    nuvvoPoints, pointsHistory, awardPointsBonus, updateUserProfile,
    currentTheme, setThemeId, themesList, requestNotificationPermission, notificationPermission,
    pageHistory, goBack, closePage, language, setLanguage,
    referralSettings, updateReferralSettings, resetAllReferralPoints, resetUserReferralPoints, adjustUserReferralPoints,
    requestAdminSaveConfirmation,
    deleteCustomerAccount,
    resendCustomerVerificationEmail,
    changeCustomerPassword,
    requestCustomerPasswordReset,
    supportTickets,
    submitSupportTicket,
    archiveOrderReceipts,
    restoreOrderReceipts,
    refreshOrders,
    storeOperationsConfig,
    couponsList,
    applyCouponCode,
    appliedCoupon,
    favoriteFoods,
    favoriteRestaurants,
  } = useApp();

  // Role-based authorization verified securely via server-signed JWT
  const isAuthorizedPhone = isAuthorizedAdminPhone(user?.phone);
  const isAuthorizedAdmin = isAuthorizedPhone || ((isAdmin || isAdminRole(user?.role)) && isAuthorizedPhone);
  const isSuperAdminCell = isSuperAdminRole(user?.role) || hasActiveSuperAdminJwtSession();
  const isCustomerAccount = !user?.role || user.role === 'Customer';

  const [activeSection, setActiveSection] = useState<AccountSubView>(null);
  const [vegMode, setVegModeState] = useState<boolean>(() => getVegMode(user?.id));
  const [hiddenRestaurantIds, setHiddenRestaurantIds] = useState<string[]>(() =>
    getHiddenRestaurants(user?.id)
  );
  const [appearanceMode, setAppearanceModeState] = useState<AppearanceMode>(() =>
    getAppearanceMode(darkMode)
  );
  const [accessibleText, setAccessibleTextState] = useState<boolean>(() => getAccessibleText());
  const [couponActionFeedback, setCouponActionFeedback] = useState<string | null>(null);
  const [reorderFeedback, setReorderFeedback] = useState<string | null>(null);

  useEffect(() => {
    setVegModeState(getVegMode(user?.id));
    setHiddenRestaurantIds(getHiddenRestaurants(user?.id));
  }, [user?.id]);

  useEffect(() => {
    const onVegChange = (e: Event) => {
      const enabled = Boolean((e as CustomEvent<{ enabled?: boolean }>).detail?.enabled);
      setVegModeState(enabled);
    };
    const onHiddenChange = () => {
      setHiddenRestaurantIds(getHiddenRestaurants(user?.id));
    };
    window.addEventListener(VEG_MODE_EVENT, onVegChange as EventListener);
    window.addEventListener(HIDDEN_RESTAURANTS_EVENT, onHiddenChange as EventListener);
    return () => {
      window.removeEventListener(VEG_MODE_EVENT, onVegChange as EventListener);
      window.removeEventListener(HIDDEN_RESTAURANTS_EVENT, onHiddenChange as EventListener);
    };
  }, [user?.id]);

  const openSection = (section: AccountSubView) => {
    setActiveSection(section);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleToggleVegMode = () => {
    const next = !vegMode;
    setVegMode(user?.id, next);
    setVegModeState(next);
  };

  const handleSelectAppearance = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    setAppearanceModeState(mode);
    const shouldBeDark =
      mode === 'dark'
        ? true
        : mode === 'light'
        ? false
        : typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    if (Boolean(shouldBeDark) !== Boolean(darkMode)) {
      toggleDarkMode();
    }
  };

  const handleToggleAccessibleText = () => {
    const next = !accessibleText;
    setAccessibleText(next);
    setAccessibleTextState(next);
  };

  const handleQuickReorder = () => {
    const safeOrders = Array.isArray(orders) ? orders : [];
    const latestOrder =
      safeOrders.find((o) => o && o.status !== 'cancelled' && o.status !== 'rejected') || safeOrders[0];
    if (!latestOrder) {
      setReorderFeedback('No past orders found yet — explore Chirala kitchens on Home.');
      setTimeout(() => setReorderFeedback(null), 3500);
      return;
    }
    reorderItems(latestOrder);
    setCurrentPage('cart');
  };

  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedSuccess, setProfileSavedSuccess] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [selectedPreviewThemeId, setSelectedPreviewThemeId] = useState<string>(currentTheme.id);
  const [showThemeAppliedMessage, setShowThemeAppliedMessage] = useState<boolean>(false);

  useEffect(() => {
    setSelectedPreviewThemeId(currentTheme.id);
  }, [currentTheme.id]);

  const selectedPreviewTheme = themesList.find(t => t.id === selectedPreviewThemeId) || currentTheme;
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileLocation, setProfileLocation] = useState(user?.location || '');
  const [profileWhatsapp, setProfileWhatsapp] = useState(() => {
    const d = (user?.whatsappNumber || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : '';
  });
  const [profileWhatsappOptIn, setProfileWhatsappOptIn] = useState<boolean>(Boolean(user?.whatsappOptIn));
  const [profileFlatNo, setProfileFlatNo] = useState('');
  const [profileArea, setProfileArea] = useState('');
  const [profileCity, setProfileCity] = useState('');

  // Honest Supabase Auth Email Verification state (never overridden via localStorage)
  const isEmailVerifiedState = Boolean(user?.isEmailVerified);
  const [isSendingVerifyEmail, setIsSendingVerifyEmail] = useState(false);
  const [verifyEmailFeedbackMsg, setVerifyEmailFeedbackMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [emailVerifyCooldown, setEmailVerifyCooldown] = useState(0);

  useEffect(() => {
    if (emailVerifyCooldown <= 0) return;
    const timer = setInterval(() => setEmailVerifyCooldown(c => c - 1), 1000);
    return () => clearInterval(timer);
  }, [emailVerifyCooldown]);

  const handleResendSupabaseVerification = async (targetEmail?: string) => {
    const emailToUse = (targetEmail || profileEmail || user?.email || '').trim().toLowerCase();
    if (!emailToUse || !emailToUse.includes('@') || !emailToUse.includes('.')) {
      setVerifyEmailFeedbackMsg({ type: 'error', text: 'A valid customer email is required for verification.' });
      return;
    }

    setIsSendingVerifyEmail(true);
    setVerifyEmailFeedbackMsg(null);
    const result = await resendCustomerVerificationEmail(emailToUse);
    setIsSendingVerifyEmail(false);

    if (result.success) {
      setEmailVerifyCooldown(45);
      setVerifyEmailFeedbackMsg({
        type: 'success',
        text: result.message || `Verification link sent to ${emailToUse}. Check your inbox and spam folder.`
      });
    } else {
      setVerifyEmailFeedbackMsg({
        type: 'error',
        text: result.error || 'Could not dispatch verification email right now. Please try again later.'
      });
    }
  };

  // Self-Service Customer Account Deletion state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePasswordInput, setDeletePasswordInput] = useState('');
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [isDeletingUserAccount, setIsDeletingUserAccount] = useState(false);

  const handleConfirmAccountDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteErrorMessage('');
    if (!deletePasswordInput) {
      setDeleteErrorMessage('Please enter your current password to confirm account deletion.');
      return;
    }
    setIsDeletingUserAccount(true);
    const res = await deleteCustomerAccount(deletePasswordInput);
    setIsDeletingUserAccount(false);
    if (res.success) {
      setShowDeleteModal(false);
      alert('Your customer account and profile have been permanently deleted and order records anonymized.');
    } else {
      setDeleteErrorMessage(res.error || 'Failed to delete account. Please verify your password.');
    }
  };

  // Security & Change Password state (never stores or displays raw password)
  const [currentPwdInput, setCurrentPwdInput] = useState('');
  const [newPwdInput, setNewPwdInput] = useState('');
  const [confirmNewPwdInput, setConfirmNewPwdInput] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmNewPwd, setShowConfirmNewPwd] = useState(false);
  const [isChangingPwd, setIsChangingPwd] = useState(false);
  const [pwdChangeError, setPwdChangeError] = useState('');
  const [pwdChangeSuccess, setPwdChangeSuccess] = useState('');
  const [isSendingProfileReset, setIsSendingProfileReset] = useState(false);
  const [profileResetNotice, setProfileResetNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Customer Support & Help Center state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [ticketCategory, setTicketCategory] = useState<'Order Issue' | 'Payment / Refund' | 'Delivery Delay' | 'Account / App' | 'General'>('Order Issue');
  const [ticketOrderId, setTicketOrderId] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [ticketNotice, setTicketNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSupportTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTicketNotice(null);
    if (!ticketSubject.trim() || !ticketDescription.trim()) {
      setTicketNotice({ type: 'error', text: 'Please fill in both subject and issue description.' });
      return;
    }
    setIsSubmittingTicket(true);
    const res = await submitSupportTicket({
      category: ticketCategory,
      orderId: ticketOrderId || undefined,
      subject: ticketSubject.trim(),
      description: ticketDescription.trim()
    });
    setIsSubmittingTicket(false);
    if (res.success) {
      setTicketSubject('');
      setTicketDescription('');
      setTicketOrderId('');
      setTicketNotice({ type: 'success', text: 'Support ticket submitted! Our Chirala operations desk will reply shortly.' });
    } else {
      setTicketNotice({ type: 'error', text: res.error || 'Unable to submit ticket. Please try again.' });
    }
  };

  const handleChangeCustomerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdChangeError('');
    setPwdChangeSuccess('');

    if (!currentPwdInput) {
      setPwdChangeError('Please enter your current password.');
      return;
    }
    if (!newPwdInput || newPwdInput.length < 6) {
      setPwdChangeError('New password must be at least 6 characters long.');
      return;
    }
    if (newPwdInput !== confirmNewPwdInput) {
      setPwdChangeError('New password and confirm password do not match.');
      return;
    }
    if (newPwdInput === currentPwdInput) {
      setPwdChangeError('New password must be different from your current password.');
      return;
    }

    setIsChangingPwd(true);
    const res = await changeCustomerPassword(currentPwdInput, newPwdInput, confirmNewPwdInput);
    setIsChangingPwd(false);

    if (res.success) {
      setCurrentPwdInput('');
      setNewPwdInput('');
      setConfirmNewPwdInput('');
      setPwdChangeSuccess(res.message || 'Password updated successfully.');
    } else {
      setPwdChangeError(res.error || 'Unable to change password right now.');
    }
  };

  const handleSendProfileForgotReset = async () => {
    if (!user?.email) {
      setProfileResetNotice({ type: 'error', text: 'Add a verified email address to your profile before requesting a password reset.' });
      return;
    }
    setIsSendingProfileReset(true);
    setProfileResetNotice(null);
    const res = await requestCustomerPasswordReset(user.email);
    setIsSendingProfileReset(false);
    if (res.success) {
      setProfileResetNotice({
        type: 'success',
        text: res.message || `Password reset instructions sent to ${user.email}.`
      });
    } else {
      setProfileResetNotice({
        type: 'error',
        text: res.error || 'Unable to send password reset email right now.'
      });
    }
  };

  // Synchronize state variables with active user data on mount / change
  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setProfileEmail(user.email || '');
      setProfilePhone(user.phone || '');
      setProfileLocation(user.location || '');
      const waDigits = (user.whatsappNumber || '').replace(/\D/g, '');
      setProfileWhatsapp(waDigits.length >= 10 ? waDigits.slice(-10) : '');
      setProfileWhatsappOptIn(Boolean(user.whatsappOptIn));
      const primaryAddr = user.addresses?.find(a => a.isDefault) || user.addresses?.[0];
      setProfileFlatNo(primaryAddr?.flatNo || '');
      setProfileArea(primaryAddr?.area || '');
      setProfileCity(primaryAddr?.city || 'Chirala');
    }
  }, [user, isEditingInfo]);

  // Device camera photo capture states
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  // Hook to connect stream to video element when stream or active state updates
  useEffect(() => {
    if (isCameraActive && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [isCameraActive, cameraStream]);

  const startCamera = async () => {
    setCameraError(null);
    setCapturedPhoto(null);
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false
      });
      setCameraStream(stream);
    } catch (err: any) {
      console.warn("Camera access failed:", err);
      setCameraError("Unable to access camera. Please prompt/allow permissions or upload a portrait file below.");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      try {
        cameraStream.getTracks().forEach(track => track.stop());
      } catch (e) {
        // Safe stream closer
      }
      setCameraStream(null);
    }
    setIsCameraActive(false);
    setCameraError(null);
    setCapturedPhoto(null);
  };

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) {
        const videoWidth = video.videoWidth || 480;
        const videoHeight = video.videoHeight || 480;
        const size = Math.min(videoWidth, videoHeight);
        canvas.width = size;
        canvas.height = size;
        
        const startX = (videoWidth - size) / 2;
        const startY = (videoHeight - size) / 2;
        
        context.drawImage(
          video, 
          startX, startY, size, size,
          0, 0, size, size
        );
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedPhoto(dataUrl);
      }
    }
  };

  const saveCapturedAvatar = () => {
    if (capturedPhoto && user) {
      updateUserProfile(user.name, user.email, capturedPhoto);
      stopCamera();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setCapturedPhoto(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Loyalty local UI triggers (strictly isolated per userId)
  const [dailyClaimLoading, setDailyClaimLoading] = useState(false);
  const [dailyClaimed, setDailyClaimed] = useState<boolean>(() => {
    if (!user?.id) return false;
    return getUserScopedItem<string>(user.id, 'daily_pts_timestamp', '') === new Date().toLocaleDateString();
  });
  const [spinResultMsg, setSpinResultMsg] = useState<string | null>(null);

  const buildReferralCodeForUser = (name?: string, uid?: string) => {
    const userNamePart = name ? name.split(' ')[0].replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() : 'USER';
    const uidPart = uid ? uid.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() : Math.random().toString(36).substring(2, 6).toUpperCase();
    return `NUVVO-${userNamePart || 'VIP'}-${uidPart || '0000'}`;
  };

  // REFERRAL & STORE CREDITS SYSTEM STATES (isolated per customer userId)
  const [referralCode, setReferralCode] = useState<string>(() => {
    if (!user?.id) return '';
    const cached = getUserScopedItem<string>(user.id, 'referral_code', '');
    if (cached) return cached;
    const newCode = buildReferralCodeForUser(user.name, user.id);
    setUserScopedItem(user.id, 'referral_code', newCode);
    return newCode;
  });

  const [referralCredits, setReferralCredits] = useState<number>(() =>
    getUserScopedItem<number>(user?.id, 'referral_credits', 0)
  );

  const [inputReferralCode, setInputReferralCode] = useState('');
  const [appliedReferralCode, setAppliedReferralCode] = useState<string | null>(() =>
    getUserScopedItem<string | null>(user?.id, 'applied_referral_code', null)
  );

  const [referralMessage, setReferralMessage] = useState<string | null>(null);
  const [referralMsgType, setReferralMsgType] = useState<'success' | 'error' | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSimulatingFriend, setIsSimulatingFriend] = useState(false);
  const [isConvertingCredits, setIsConvertingCredits] = useState(false);

  const [referredFriendsList, setReferredFriendsList] = useState<any[]>(() =>
    getUserScopedItem<any[]>(user?.id, 'referred_friends', [])
  );

  // Admin-exclusive referral points control states
  const [adminReferrerBonus, setAdminReferrerBonus] = useState<number>(referralSettings?.referrerBonusPoints || 150);
  const [adminRefereeBonus, setAdminRefereeBonus] = useState<number>(referralSettings?.refereeBonusPoints || 100);
  const [adminTargetPhone, setAdminTargetPhone] = useState('');
  const [adminTargetPoints, setAdminTargetPoints] = useState('');
  const [adminReferralStatusMsg, setAdminReferralStatusMsg] = useState<string | null>(null);

  // NUVVO WALLET STATES (isolated per customer userId, starts at ₹0 for new user accounts)
  const [walletBalance, setWalletBalance] = useState<number>(() =>
    getUserScopedItem<number>(user?.id, 'wallet_balance', 0)
  );

  const [walletHistory, setWalletHistory] = useState<any[]>(() =>
    getUserScopedItem<any[]>(user?.id, 'wallet_history', [])
  );

  const [walletFlowStep, setWalletFlowStep] = useState<'view' | 'input' | 'processing' | 'success' | 'failed'>('view');
  const [walletRechargeAmt, setWalletRechargeAmt] = useState<string>('500');
  const [walletPaymentMethod, setWalletPaymentMethod] = useState<string>('UPI');
  const [walletProcessLog, setWalletProcessLog] = useState<string>('');
  const [walletSuccessMessage, setWalletSuccessMessage] = useState<string>('');

  // Rehydrate & isolate customer-local wallet/referral/cards/UPIs whenever authenticated user changes
  useEffect(() => {
    if (!user?.id) {
      setDailyClaimed(false);
      setReferralCode('');
      setReferralCredits(0);
      setAppliedReferralCode(null);
      setReferredFriendsList([]);
      setWalletBalance(0);
      setWalletHistory([]);
      return;
    }

    setDailyClaimed(
      getUserScopedItem<string>(user.id, 'daily_pts_timestamp', '') === new Date().toLocaleDateString()
    );
    const cachedRef = getUserScopedItem<string>(user.id, 'referral_code', '');
    if (cachedRef) {
      setReferralCode(cachedRef);
    } else {
      const freshCode = buildReferralCodeForUser(user.name, user.id);
      setUserScopedItem(user.id, 'referral_code', freshCode);
      setReferralCode(freshCode);
    }
    setReferralCredits(getUserScopedItem<number>(user.id, 'referral_credits', 0));
    setAppliedReferralCode(getUserScopedItem<string | null>(user.id, 'applied_referral_code', null));
    setReferredFriendsList(getUserScopedItem<any[]>(user.id, 'referred_friends', []));
    setWalletBalance(getUserScopedItem<number>(user.id, 'wallet_balance', 0));
    setWalletHistory(getUserScopedItem<any[]>(user.id, 'wallet_history', []));
  }, [user?.id, user?.name]);

  // Persist customer-scoped referral & wallet changes only for the active customer
  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'referral_credits', referralCredits);
    }
  }, [user?.id, referralCredits]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'referred_friends', referredFriendsList);
    }
  }, [user?.id, referredFriendsList]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'wallet_balance', walletBalance);
    }
  }, [user?.id, walletBalance]);

  useEffect(() => {
    if (user?.id) {
      setUserScopedItem(user.id, 'wallet_history', walletHistory);
    }
  }, [user?.id, walletHistory]);

  // SAVED ADDRESSES MANAGEMENT STATES
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrType, setAddrType] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [addrFlatNo, setAddrFlatNo] = useState('');
  const [addrArea, setAddrArea] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrCity, setAddrCity] = useState('Chirala');
  const [addrLat, setAddrLat] = useState(15.8270);
  const [addrLng, setAddrLng] = useState(80.3551);
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addressSuccessMsg, setAddressSuccessMsg] = useState<string | null>(null);

  // Vendor self-registration form states
  const [showRegForm, setShowRegForm] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerType, setPartnerType] = useState('Family');
  const [partnerCuisines, setPartnerCuisines] = useState('');
  const [partnerCost, setPartnerCost] = useState('250');
  const [partnerImage, setPartnerImage] = useState('');

  // Filter restaurants associated with the current user's phone
  const myRestaurants = user ? restaurants.filter(r => r.phone === user.phone) : [];

  const preSavedAddresses = user?.addresses || [];

  // INVOICE STATE FOR PROFILE VIEW
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<any | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [copiedInvoiceId, setCopiedInvoiceId] = useState<string | null>(null);
  const [invoiceSelectMode, setInvoiceSelectMode] = useState(false);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [showArchivedInvoices, setShowArchivedInvoices] = useState(false);
  const [invoicePage, setInvoicePage] = useState(1);
  const [invoiceActionBusy, setInvoiceActionBusy] = useState(false);
  const [invoiceActionFeedback, setInvoiceActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handlePrintInvoice = () => {
    window.print();
  };

  const handleCopyInvoiceText = (order: any) => {
    const itemsText = (Array.isArray(order?.items) ? order.items : []).map((i: any) => `- ${i?.foodItem?.name || i?.name || 'Item'} x${i?.quantity || 1} (₹${Number(i?.foodItem?.price || i?.price || 0) * Number(i?.quantity || 1)})`).join('\n');
    const invoiceText = `🧾 NUVVO GOURMET CO. - OFFICIAL TAX INVOICE
=========================================
Invoice Ref: INV-2026-${order.id.slice(-6).toUpperCase()}
Date: ${new Date(order.date).toLocaleString()}
Status: ${order.status.toUpperCase()} (${order.status !== 'cancelled' ? 'PAID' : 'CANCELLED'} via ${order.paymentMethod})
-----------------------------------------
CUSTOMER DETAILS:
Name: ${order.customerName || user?.name}
Phone: +91 ${order.customerPhone || user?.phone}
Address: ${order.deliveryAddress}
-----------------------------------------
ITEMIZED CHARGES:
${itemsText}

Subtotal: ₹${(Array.isArray(order?.items) ? order.items : []).reduce((sum: number, i: any) => sum + ((Number(i?.foodItem?.price) || 0) * (Number(i?.quantity) || 1)), 0)}
Packaging Charges: ₹${order.packagingFee !== undefined ? order.packagingFee : 10}
Delivery Fee: ₹${order.deliveryFee !== undefined ? order.deliveryFee : 20}
Rider Tip: ₹${order.deliveryPartnerTip || 0}
Promo Discount: -₹${order.discount || 0}
Loyalty Cashback: -₹${order.pointsRedeemed || 0}
-----------------------------------------
GRAND TOTAL: ₹${order.finalAmount ?? order.totalAmount ?? 0}
=========================================
Thank you for dining with Nuvvo Gourmet!`;

    navigator.clipboard.writeText(invoiceText);
    setCopiedInvoiceId(order.id);
    setTimeout(() => setCopiedInvoiceId(null), 2000);
  };

  // SAVED PAYMENT STATE (strictly isolated per authenticated customer userId)
  const [savedCards, setSavedCards] = useState<SavedCard[]>(() =>
    getUserScopedItem<SavedCard[]>(user?.id, 'saved_cards', [])
  );

  const [savedUPIs, setSavedUPIs] = useState<SavedUPI[]>(() =>
    getUserScopedItem<SavedUPI[]>(user?.id, 'saved_upis', [])
  );

  useEffect(() => {
    if (!user?.id) {
      setSavedCards([]);
      setSavedUPIs([]);
      return;
    }
    setSavedCards(getUserScopedItem<SavedCard[]>(user.id, 'saved_cards', []));
    setSavedUPIs(getUserScopedItem<SavedUPI[]>(user.id, 'saved_upis', []));
  }, [user?.id]);

  const [showPayForm, setShowPayForm] = useState<'card' | 'upi' | null>(null);

  // Card Form State
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardBrand, setCardBrand] = useState<'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other'>('Visa');

  // UPI Form State
  const [upiLabel, setUpiLabel] = useState('');
  const [upiIdInput, setUpiIdInput] = useState('');
  const [upiProvider, setUpiProvider] = useState<'GPAY' | 'PHONEPE' | 'PAYTM' | 'BHIM' | 'OTHER'>('GPAY');

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const parts = [];
    for (let i = 0; i < v.length; i += 4) {
      parts.push(v.substring(i, i + 4));
    }
    return parts.length > 0 ? parts.join(' ').substring(0, 19) : v;
  };

  const formatExpiry = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (v.length >= 2) {
      return `${v.slice(0, 2)}/${v.slice(2, 4)}`.substring(0, 5);
    }
    return v;
  };

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCardNumber(e.target.value);
    setCardNumber(formatted);

    // Detect card brand automatically
    const firstDigit = formatted.charAt(0);
    if (firstDigit === '4') {
      setCardBrand('Visa');
    } else if (firstDigit === '5') {
      setCardBrand('Mastercard');
    } else if (firstDigit === '3') {
      setCardBrand('Amex');
    } else if (firstDigit === '6' || firstDigit === '8' || firstDigit === '9') {
      setCardBrand('RuPay');
    }
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert("Please log in to preserve custom credit cards.");
      return;
    }
    if (!cardHolder.trim() || !cardNumber.trim() || !cardExpiry.trim() || !cardCvv.trim()) {
      alert('Kindly complete all fields to safely store card details.');
      return;
    }

    const cleanNum = cardNumber.replace(/\s+/g, '');
    if (cleanNum.length < 13 || isNaN(Number(cleanNum))) {
      alert('Invalid Card number. Please input a complete 13-16 digit number.');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) {
      alert('Invalid Expiration format. Please use MM/YY (e.g., 12/28)');
      return;
    }
    if (cardCvv.length < 3 || isNaN(Number(cardCvv))) {
      alert('Kindly supply a valid 3-4 digit Security Code (CVV).');
      return;
    }

    const last4 = cleanNum.slice(-4);
    const hiddenNum = `•••• •••• •••• ${last4}`;

    const newCard: SavedCard = {
      id: `card_${Date.now()}`,
      cardHolder: cardHolder.trim(),
      cardNumber: hiddenNum,
      expiryDate: cardExpiry,
      cardBrand: cardBrand
    };

    const executeSaveCard = () => {
      const updated = [...savedCards, newCard];
      setSavedCards(updated);
      setUserScopedItem(user.id, 'saved_cards', updated);

      // Reset Form
      setCardHolder('');
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      setShowPayForm(null);
    };

    requestAdminSaveConfirmation({
      title: `Save Payment Card: ${cardBrand} (${hiddenNum})`,
      itemType: 'Payment Method (చెల్లింపు కార్డు వివరాలు)',
      description: `Cardholder: ${cardHolder.trim()} • Expiration: ${cardExpiry}`,
      onConfirm: executeSaveCard
    });
  };

  const handleSaveUPI = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert("Please log in to preserve custom UPI IDs.");
      return;
    }
    if (!upiLabel.trim() || !upiIdInput.trim()) {
      alert('Kindly specify both Friendly Name and UPI Address fields.');
      return;
    }

    if (!upiIdInput.includes('@')) {
      alert('Invalid UPI format. An active UPI ID must contain "@" (e.g., name@okaxis)');
      return;
    }

    const newUpi: SavedUPI = {
      id: `upi_${Date.now()}`,
      name: upiLabel.trim(),
      upiId: upiIdInput.trim().toLowerCase(),
      provider: upiProvider
    };

    const executeSaveUPI = () => {
      const updated = [...savedUPIs, newUpi];
      setSavedUPIs(updated);
      setUserScopedItem(user.id, 'saved_upis', updated);

      // Reset Form
      setUpiLabel('');
      setUpiIdInput('');
      setShowPayForm(null);
    };

    requestAdminSaveConfirmation({
      title: `Save UPI ID: "${upiLabel.trim()}" (${upiIdInput.trim().toLowerCase()})`,
      itemType: 'UPI Profile (యూపీఐ వివరాలు)',
      description: `Provider: ${upiProvider} • ID: ${upiIdInput.trim().toLowerCase()}`,
      onConfirm: executeSaveUPI
    });
  };

  const handleDeleteCard = (cardId: string) => {
    if (!user) return;
    const targetCard = savedCards.find(c => c.id === cardId);
    requestAdminSaveConfirmation({
      title: `Remove Card: ${targetCard?.cardNumber || '••••'}`,
      itemType: 'Payment Method Removal (కార్డ్ తొలగింపు)',
      description: 'Are you sure you want to remove this saved payment card from your account?',
      onConfirm: () => {
        const updated = savedCards.filter(c => c.id !== cardId);
        setSavedCards(updated);
        setUserScopedItem(user.id, 'saved_cards', updated);
      }
    });
  };

  const handleDeleteUPI = (upiId: string) => {
    if (!user) return;
    const targetUpi = savedUPIs.find(u => u.id === upiId);
    requestAdminSaveConfirmation({
      title: `Remove UPI: ${targetUpi?.upiId || ''}`,
      itemType: 'Payment Method Removal (యూపీఐ తొలగింపు)',
      description: 'Are you sure you want to remove this saved UPI address from your account?',
      onConfirm: () => {
        const updated = savedUPIs.filter(u => u.id !== upiId);
        setSavedUPIs(updated);
        setUserScopedItem(user.id, 'saved_upis', updated);
      }
    });
  };

  // SAVED ADDRESS MANAGEMENT FUNCTIONS
  const handleOpenAddForm = () => {
    setEditingAddrId(null);
    setAddrType('Home');
    setAddrFlatNo('');
    setAddrArea('');
    setAddrLandmark('');
    setAddrCity('Chirala');
    setAddrLat(15.8270);
    setAddrLng(80.3551);
    setAddrIsDefault(preSavedAddresses.length === 0);
    setShowAddrForm(true);
  };

  const handleOpenEditForm = (addr: Address) => {
    setEditingAddrId(addr.id);
    setAddrType(addr.type);
    setAddrFlatNo(addr.flatNo);
    setAddrArea(addr.area);
    setAddrLandmark(addr.landmark || '');
    setAddrCity(addr.city);
    setAddrLat(addr.gpsCoordinates?.lat ?? 15.8270);
    setAddrLng(addr.gpsCoordinates?.lng ?? 80.3551);
    setAddrIsDefault(!!addr.isDefault);
    setShowAddrForm(true);
  };

  const handleDeleteAddress = (addrId: string) => {
    if (!user) return;
    const target = preSavedAddresses.find(a => a.id === addrId);
    requestAdminSaveConfirmation({
      title: `Delete Address: ${target?.type} (${target?.flatNo || ''})`,
      itemType: 'Address Removal (చిరునామా తొలగింపు)',
      description: `Are you sure you want to delete this saved delivery address (${target?.flatNo || ''}, ${target?.area || ''})?`,
      onConfirm: () => {
        let updatedList = preSavedAddresses.filter(a => a.id !== addrId);
        if (target?.isDefault && updatedList.length > 0) {
          updatedList[0].isDefault = true;
          setCurrentAddress(updatedList[0]);
        } else if (updatedList.length === 0) {
          setCurrentAddress(null);
        }

        updateUserAddresses(updatedList);
        setAddressSuccessMsg("Delivery address deleted successfully from your book.");
        setTimeout(() => {
          setAddressSuccessMsg(null);
        }, 3800);
      }
    });
  };

  const handleSetAddressAsDefault = (addr: Address) => {
    if (!user) return;
    const updatedList = preSavedAddresses.map(a => ({
      ...a,
      isDefault: a.id === addr.id
    }));
    updateUserAddresses(updatedList);
    setCurrentAddress(addr);
    setAddressSuccessMsg(`"${addr.type}" is now configured as your Primary delivery address for faster checkouts.`);
    setTimeout(() => {
      setAddressSuccessMsg(null);
    }, 4500);
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      alert("Please log in to preserve custom delivery locations.");
      return;
    }
    if (!addrFlatNo.trim() || !addrArea.trim()) {
      alert("Flat/House Number and Area/Street details are required.");
      return;
    }

    const newAddr: Address = {
      id: editingAddrId || `addr_${Date.now()}`,
      type: addrType,
      flatNo: addrFlatNo,
      area: addrArea,
      landmark: addrLandmark,
      city: addrCity,
      gpsCoordinates: { lat: addrLat, lng: addrLng },
      isDefault: addrIsDefault
    };

    const executeSaveAddress = () => {
      let updatedList: Address[] = [];
      if (editingAddrId) {
        updatedList = preSavedAddresses.map(a => a.id === editingAddrId ? newAddr : a);
      } else {
        updatedList = [...preSavedAddresses, newAddr];
      }

      if (addrIsDefault) {
        updatedList = updatedList.map(a => ({
          ...a,
          isDefault: a.id === newAddr.id
        }));
        setCurrentAddress(newAddr);
      } else {
        if (updatedList.length === 1) {
          updatedList[0].isDefault = true;
          setCurrentAddress(updatedList[0]);
        }
      }

      updateUserAddresses(updatedList);
      setShowAddrForm(false);
      setEditingAddrId(null);
      setAddressSuccessMsg(editingAddrId ? "Address updated successfully." : "New delivery location successfully stored in your profile.");
      setTimeout(() => {
        setAddressSuccessMsg(null);
      }, 4000);
    };

    requestAdminSaveConfirmation({
      title: `${editingAddrId ? 'Update Delivery Address' : 'Save New Delivery Address'}: ${addrFlatNo}, ${addrArea}`,
      itemType: 'Delivery Location (డెలివరీ చిరునామా సేవ్)',
      description: `Type: ${addrType} • City: ${addrCity} • Landmark: ${addrLandmark || 'N/A'}`,
      onConfirm: executeSaveAddress
    });
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaveError('');

    const trimmedName = profileName.trim();
    const trimmedEmail = (isCustomerAccount ? (user?.email || profileEmail) : profileEmail).trim();
    const trimmedLocation = profileLocation.trim();
    const cleanPhoneDigits = profilePhone.replace(/\D/g, '').slice(-10);
    const rawWa = profileWhatsapp.trim();

    if (!trimmedName) {
      setProfileSaveError('Please enter your full name.');
      return;
    }

    if (isCustomerAccount && cleanPhoneDigits.length !== 10) {
      setProfileSaveError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (rawWa.includes('@')) {
      setProfileSaveError('Email address cannot be used as a WhatsApp number. Please enter a 10-digit mobile number.');
      return;
    }

    const cleanWaDigits = rawWa.replace(/\D/g, '');
    if (rawWa && cleanWaDigits.length < 10) {
      setProfileSaveError('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    if (profileWhatsappOptIn && cleanWaDigits.length < 10) {
      setProfileSaveError('Please enter a valid 10-digit WhatsApp mobile number to enable WhatsApp order notifications.');
      return;
    }

    const formattedWhatsappE164 = cleanWaDigits.length >= 10
      ? (cleanWaDigits.length === 10 ? `+91${cleanWaDigits}` : `+${cleanWaDigits}`)
      : '';

    const executeUpdateProfile = async () => {
      setIsSavingProfile(true);
      setProfileSaveError('');
      let updatedAddresses = user?.addresses ? [...user.addresses] : [];
      if (profileFlatNo.trim() || profileArea.trim()) {
        const primaryAddr = user?.addresses?.find(a => a.isDefault) || user?.addresses?.[0];
        if (primaryAddr) {
          const updatedAddr: Address = {
            ...primaryAddr,
            flatNo: profileFlatNo.trim() || primaryAddr.flatNo,
            area: profileArea.trim() || primaryAddr.area,
            city: profileCity.trim() || primaryAddr.city
          };
          updatedAddresses = updatedAddresses.map(a => a.id === primaryAddr.id ? updatedAddr : a);
          setCurrentAddress(updatedAddr);
        } else {
          const newAddr: Address = {
            id: `addr_${Date.now()}`,
            type: 'Home',
            flatNo: profileFlatNo.trim() || 'N/A',
            area: profileArea.trim() || trimmedLocation || 'Chirala Delivery Point',
            city: profileCity.trim() || 'Chirala',
            isDefault: true
          };
          updatedAddresses = [newAddr];
          setCurrentAddress(newAddr);
        }
      }

      const combinedDeliveryAddress = [profileFlatNo.trim(), profileArea.trim(), profileCity.trim()]
        .filter(Boolean)
        .join(', ');

      // Persist name, mobile, location, addresses, and explicit WhatsApp consent to Supabase customer_profiles
      const saveResult = await updateUserProfile(
        trimmedName,
        trimmedEmail,
        user?.avatar,
        cleanPhoneDigits || user?.phone,
        updatedAddresses.length ? updatedAddresses : undefined,
        undefined,
        {
          whatsappNumber: formattedWhatsappE164 || undefined,
          whatsappOptIn: Boolean(formattedWhatsappE164 && profileWhatsappOptIn),
          whatsappOptInAt: profileWhatsappOptIn ? new Date().toISOString() : undefined,
          whatsappOptInSource: 'profile'
        },
        {
          location: trimmedLocation || undefined,
          deliveryAddress: combinedDeliveryAddress || undefined
        }
      );

      setIsSavingProfile(false);

      if (saveResult && !saveResult.success) {
        setProfileSaveError(saveResult.error || 'Failed to save profile changes to Supabase.');
        return;
      }

      if (formattedWhatsappE164) {
        const token = await getActiveAuthToken();
        fetch('/api/customer/whatsapp-consent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            customerEmail: trimmedEmail || user?.email,
            customerPhone: cleanPhoneDigits || user?.phone,
            whatsappNumber: formattedWhatsappE164,
            consentGranted: Boolean(profileWhatsappOptIn),
            consentSource: 'profile'
          })
        }).catch(() => {});
      }

      setProfileSavedSuccess(true);
      setTimeout(() => {
        setProfileSavedSuccess(false);
      }, 4000);
      setIsEditingInfo(false);
    };

    requestAdminSaveConfirmation({
      title: `Save Profile Details: "${trimmedName}"`,
      itemType: 'User Profile (ఖాతా ప్రొఫైల్ వివరాలు)',
      description: `Phone: ${cleanPhoneDigits || user?.phone} • Area: ${trimmedLocation || 'Not Set'} • Email: ${trimmedEmail || 'Not Provided'}`,
      onConfirm: executeUpdateProfile
    });
  };

  const handleSelfRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim()) {
      alert('Business name is required.');
      return;
    }
    const cuisinesList = partnerCuisines.split(',').map(s => s.trim()).filter(Boolean);
    registerNewRestaurantRequest(
      partnerName,
      cuisinesList.length ? cuisinesList : ['Andhra meals', 'Local specials'],
      parseInt(partnerCost) || 200,
      user?.phone || 'Guest Phone',
      partnerType,
      partnerImage
    );
    alert(`Thank you! "${partnerName}" registration has been filed successfully. Our Super Admin will verify and approve your listing shortly.`);
    setPartnerName('');
    setPartnerCuisines('');
    setPartnerImage('');
    setShowRegForm(false);
  };

  const handleClaimDailyReward = () => {
    if (dailyClaimed) return;
    setDailyClaimLoading(true);
    setSpinResultMsg(null);
    setTimeout(() => {
      const possibleAmounts = [15, 25, 35, 50];
      const selectedAmt = possibleAmounts[Math.floor(Math.random() * possibleAmounts.length)];
      awardPointsBonus(selectedAmt, "Daily reward gift claim bonus!", "spin_bonus");
      if (user?.id) {
        setUserScopedItem(user.id, 'daily_pts_timestamp', new Date().toLocaleDateString());
      }
      setDailyClaimed(true);
      setDailyClaimLoading(false);
      setSpinResultMsg(`🎉 Congratulations! You received +${selectedAmt} Nuvvo Points!`);
    }, 1200);
  };

  const handleCopyReferralCode = () => {
    setCopied(true);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(referralCode);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = referralCode;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
    } catch (e) {
      console.warn("Copy to clipboard failed:", e);
    }
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyReferralCode = (e: React.FormEvent) => {
    e.preventDefault();
    setReferralMessage(null);
    setReferralMsgType(null);

    const code = inputReferralCode.trim().toUpperCase();
    if (!code) {
      setReferralMessage("Please enter a valid referral code.");
      setReferralMsgType("error");
      return;
    }

    if (code === referralCode) {
      setReferralMessage("You cannot redeem your own referral code.");
      setReferralMsgType("error");
      return;
    }

    if (appliedReferralCode) {
      setReferralMessage(`You have already applied a referral code (${appliedReferralCode}).`);
      setReferralMsgType("error");
      return;
    }

    if (!code.startsWith("NUVVO-")) {
      setReferralMessage("Invalid code format. Referral codes must start with 'NUVVO-'.");
      setReferralMsgType("error");
      return;
    }

    // Add ₹100 credit on successful application
    setReferralCredits(prev => prev + 100);
    setAppliedReferralCode(code);
    if (user?.id) {
      setUserScopedItem(user.id, 'applied_referral_code', code);
    }
    setReferralMessage("🎉 Code applied successfully! ₹100 Store Credits have been credited to your balance.");
    setReferralMsgType("success");
    setInputReferralCode('');
  };

  const handleSimulateFriendSignUp = () => {
    setIsSimulatingFriend(true);
    setReferralMessage(null);
    setReferralMsgType(null);

    setTimeout(() => {
      const names = [
        "Siddharth Sharma", "Ananya Deshmukh", "Vikram Sen", "Priya Nair", 
        "Rohan Malhotra", "Sneha Iyer", "Karan Johar", "Pooja Hegde"
      ];
      const selectedName = names[Math.floor(Math.random() * names.length)];
      const randomId = `friend_sim_${Date.now()}`;
      const isCompleted = Math.random() > 0.4;
      const rewardAmt = isCompleted ? 150 : 100;

      const newFriendObj = {
        id: randomId,
        name: selectedName,
        status: isCompleted ? 'Completed Order' : 'Signed Up',
        reward: rewardAmt,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      };

      setReferredFriendsList(prev => [newFriendObj, ...prev]);
      setReferralCredits(prev => prev + rewardAmt);
      
      setReferralMessage(`🎉 ${selectedName} joined using your code. You earned ₹${rewardAmt} Store Credits!`);
      setReferralMsgType("success");
      setIsSimulatingFriend(false);
    }, 1200);
  };

  const handleConvertCredits = () => {
    if (referralCredits <= 0) {
      setReferralMessage("No credits available for conversion.");
      setReferralMsgType("error");
      return;
    }

    setIsConvertingCredits(true);
    const amt = referralCredits;

    setTimeout(() => {
      awardPointsBonus(amt, `Converted ${amt} Store Credits from Referrals`, "welcome");
      setReferralCredits(0);
      setReferralMessage(`🎉 Successfully converted ₹${amt} Store Credits into ${amt} Nuvvo Points!`);
      setReferralMsgType("success");
      setIsConvertingCredits(false);
    }, 1200);
  };

  const handleAddWalletMoney = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(walletRechargeAmt);
    if (isNaN(amt) || amt <= 0) {
      alert("Please enter a valid amount.");
      return;
    }
    if (amt > 20000) {
      alert("Recharge limit exceeded. Maximum amount per transaction is ₹20,000.");
      return;
    }

    setWalletFlowStep('processing');
    setWalletProcessLog("Initializing secure checkout gateway...");

    setTimeout(() => {
      setWalletProcessLog("Establishing direct communication with bank gateway...");
      setTimeout(() => {
        setWalletProcessLog("Verifying security token and balance availability...");
        setTimeout(() => {
          setWalletProcessLog("Finalizing transaction settlement...");
          setTimeout(() => {
            const newBalance = walletBalance + amt;
            const newTx = {
              id: `w_tx_${Date.now()}`,
              type: 'credit',
              amount: amt,
              description: `Loaded via Mock Payment (${walletPaymentMethod})`,
              date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            };
            const updatedHistory = [newTx, ...walletHistory];
            
            setWalletBalance(newBalance);
            setWalletHistory(updatedHistory);
            setWalletSuccessMessage(`₹${amt} successfully credited to your Nuvvo Wallet as active store credits!`);
            setWalletFlowStep('success');
          }, 800);
        }, 800);
      }, 800);
    }, 800);
  };

  const paymentProfilesMock = [
    { provider: 'Google Pay', value: '7702906994@okhdfcbank', checked: true, color: 'bg-blue-50 text-blue-600 border-blue-100' },
    { provider: 'PhonePe', value: '7702906994', checked: false, color: 'bg-violet-50 text-violet-600 border-violet-100' },
    { provider: 'Bharat UPI', value: '7702906994@ybl', checked: false, color: 'bg-emerald-50 text-emerald-600 border-emerald-100' }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-36 transition-colors duration-300">
      
      {/* Header */}
      <div className="sticky top-0 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-slate-100 dark:border-zinc-800 p-4 z-40 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          {activeSection !== null ? (
            <button
              type="button"
              onClick={() => openSection(null)}
              data-testid="account-section-back-btn"
              className="p-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-200 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
              title="Back to Account Hub"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={pageHistory.length > 1 ? goBack : closePage}
              className="p-1.5 bg-slate-150 dark:bg-zinc-800 hover:bg-slate-250 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
              title="Go Back"
              id="account-screen-back-btn"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={closePage}
            className="p-1.5 bg-slate-150 dark:bg-zinc-800 hover:bg-slate-250 dark:hover:bg-zinc-700 rounded-full text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer active:scale-95 flex items-center justify-center shrink-0"
            title="Close to Home"
            id="account-screen-close-btn"
          >
            <X className="w-4 h-4" />
          </button>
          <h2 className="text-lg sm:text-xl font-black text-zinc-900 dark:text-zinc-50 tracking-tight ml-1 truncate">
            {activeSection === null
              ? 'Your Account'
              : activeSection === 'wallet'
              ? 'Nuvvo Wallet'
              : activeSection === 'coupons'
              ? 'Available Coupons'
              : activeSection === 'rewards'
              ? 'Rewards & Loyalty'
              : activeSection === 'appearance'
              ? 'Appearance & Themes'
              : activeSection === 'notifications'
              ? 'Notification Preferences'
              : activeSection === 'payment'
              ? 'Payment Method & Receipts'
              : activeSection === 'orders'
              ? 'Your Orders & Receipts'
              : activeSection === 'addresses'
              ? 'Address Book'
              : activeSection === 'hidden'
              ? 'Hidden Restaurants'
              : activeSection === 'referral'
              ? 'Redeem & Refer Friends'
              : activeSection === 'support'
              ? 'Help & Customer Support'
              : activeSection === 'security'
              ? 'Security & Password'
              : activeSection === 'partner'
              ? 'Partner & Admin Portals'
              : activeSection === 'about'
              ? 'About Nuvvo'
              : 'Privacy Policy & Terms'}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="account-dark-mode-toggle"
            onClick={() => handleSelectAppearance(darkMode ? 'light' : 'dark')}
            aria-pressed={darkMode}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
              darkMode
                ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-amber-400'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-zinc-700'
            }`}
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
          <button 
            onClick={logoutUser}
            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" /> Log Out
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-5">
        {activeSection !== null && (
          <button
            type="button"
            onClick={() => openSection(null)}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer bg-transparent border-0 p-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Profile Hub</span>
          </button>
        )}

        {/* CORE USER BIO PROFILE (Shown on main Account Hub) */}
        {activeSection === null && (
        <>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-widest flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-orange-500" /> Customer Profile Details (ప్రొఫైల్ వివరాలు)
            </h3>
            {!isEditingInfo && (
              <button 
                type="button" 
                onClick={() => setIsEditingInfo(true)}
                className="text-[10px] font-extrabold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Edit className="w-2.5 h-2.5" /> Edit Details
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/10 rounded-full blur-2xl" />
            
            {/* Success Banner on Profile Save */}
            {profileSavedSuccess && (
              <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-2xl flex items-center gap-2.5 text-emerald-800 dark:text-emerald-200 text-xs font-black shadow-sm"
              >
                <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <p className="leading-tight font-extrabold">✓ Profile Details Saved Successfully!</p>
                  <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                    Name: <span className="font-bold underline">{user?.name}</span> • Email: <span className="font-bold underline">{user?.email || 'Saved'}</span>
                  </p>
                </div>
              </motion.div>
            )}

            <div className="flex items-center gap-4">
              <div className="relative group shrink-0">
                <div id="user-avatar-badge-container" className="w-16 h-16 rounded-full bg-orange-500 text-white font-black flex items-center justify-center text-xl shadow-lg shadow-orange-500/20 overflow-hidden border border-orange-200 dark:border-zinc-800">
                  {user?.avatar ? (
                    <img 
                      id="user-avatar-badge-img"
                      src={user.avatar} 
                      alt={`${user.name}'s Profile Avatar`} 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    user?.name ? user.name.charAt(0).toUpperCase() : <User className="w-6 h-6" />
                  )}
                </div>
                
                <button
                  id="profile-avatar-camera-trigger"
                  onClick={startCamera}
                  type="button"
                  className="absolute -bottom-1 -right-1 p-1.5 bg-orange-500 hover:bg-orange-600 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white rounded-full border border-white dark:border-zinc-900 shadow-lg cursor-pointer transition transform hover:scale-110 active:scale-95 flex items-center justify-center"
                  title="Update Profile Photo with Camera"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <h3 className="font-extrabold text-zinc-900 dark:text-zinc-50 leading-tight text-base truncate">
                    {user?.name || 'Incomplete Profile'}
                  </h3>
                  {!isEditingInfo && (
                    <button
                      type="button"
                      onClick={() => setIsEditingInfo(true)}
                      className="px-2.5 py-1 text-[10px] font-black text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-900/50 rounded-xl flex items-center gap-1 transition cursor-pointer active:scale-95 shrink-0 border border-orange-200/50 dark:border-orange-900/40"
                      title="Change Name or Email"
                    >
                      <Edit className="w-3 h-3" /> Edit
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-zinc-400 font-mono font-bold mt-1 tracking-tight">
                  {user?.username ? `@${user.username} • ` : ''}MOBILE: {isAuthorizedAdmin ? (user?.phone || 'Protected (Server-Verified)') : `+91 ${user?.phone || 'Not Set'}`}
                </p>
                <div className="mt-1 flex gap-1 items-center flex-wrap">
                  {user?.username && (
                    <span className="text-[9px] bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 px-2 py-0.5 rounded-full font-mono font-bold">
                      @{user.username}
                    </span>
                  )}
                  {user?.role && (
                    <span className="text-[9px] bg-orange-500/10 text-orange-600 px-2 py-0.5 rounded-full font-bold uppercase">
                      Role: {user?.role || 'Customer'}
                    </span>
                  )}
                  {isAuthorizedAdmin && (
                    <span className="text-[9px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold uppercase animate-pulse">Super Master</span>
                  )}
                </div>
                {isAuthorizedAdmin && (
                  <div className="mt-2.5 p-2.5 bg-gradient-to-r from-red-500/15 to-rose-500/15 border border-red-500/30 rounded-xl flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                      <div>
                        <p className="text-[11px] font-black text-red-700 dark:text-red-300">Master Admin Clearance</p>
                        <p className="text-[9.5px] text-zinc-500 font-mono">{user?.phone || 'Protected (Server-Verified)'}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCurrentPage('admin')}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-black text-[10.5px] rounded-lg shadow-xs transition active:scale-95 cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <Settings className="w-3 h-3" /> Admin Settings
                    </button>
                  </div>
                )}
              </div>
            </div>

            {isEditingInfo ? (
              <form onSubmit={handleUpdateProfile} className="space-y-4 pt-3 border-t dark:border-zinc-800 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-zinc-900 dark:text-zinc-100 uppercase tracking-tight flex items-center gap-1.5">
                    <Edit className="w-3.5 h-3.5 text-orange-500" /> Edit Profile Details
                  </span>
                  <span className="text-[9px] text-zinc-400 font-medium">Saved securely to Supabase</span>
                </div>

                {profileSaveError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{profileSaveError}</span>
                  </div>
                )}

                {/* USERNAME (READ-ONLY HANDLE FOR CUSTOMERS) */}
                {user?.username && (
                  <div>
                    <label className="block text-[10px] uppercase font-black text-zinc-400 dark:text-zinc-500 mb-1 tracking-wider">
                      Unique Username Handle
                    </label>
                    <input
                      type="text"
                      value={`@${user.username}`}
                      readOnly
                      className="w-full bg-slate-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 font-mono font-bold focus:outline-none cursor-not-allowed"
                    />
                  </div>
                )}

                {/* NAME FIELD */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[10px] uppercase font-black text-zinc-600 dark:text-zinc-300 tracking-wider flex items-center gap-1">
                      <User className="w-3 h-3 text-orange-500" /> Full Name (కస్టమర్ పేరు)
                    </label>
                    <span className="text-[9px] text-orange-500 font-bold">Required</span>
                  </div>
                  <input 
                    type="text" 
                    value={profileName} 
                    onChange={e => setProfileName(e.target.value)} 
                    required
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 font-extrabold focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm"
                    placeholder="Enter full name"
                  />
                  <p className="text-[9.5px] text-zinc-400 dark:text-zinc-500 mt-1">This name will appear on all delivery labels and restaurant orders.</p>
                </div>

                {/* EMAIL FIELD */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[10px] uppercase font-black text-zinc-600 dark:text-zinc-300 tracking-wider flex items-center gap-1">
                      <Mail className="w-3 h-3 text-orange-500" /> Account Email (ఈమెయిల్ అడ్రస్)
                    </label>
                    <span className="text-[9px] text-zinc-400 font-bold">
                      {isCustomerAccount ? 'Supabase Login Identity' : 'Contact Email'}
                    </span>
                  </div>
                  <input 
                    type="email" 
                    value={profileEmail} 
                    readOnly={isCustomerAccount}
                    onChange={e => { if (!isCustomerAccount) setProfileEmail(e.target.value); }} 
                    className={`w-full p-2.5 rounded-xl border font-bold text-sm focus:outline-none ${
                      isCustomerAccount
                        ? 'bg-slate-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-700 cursor-not-allowed'
                        : 'bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-slate-200 dark:border-zinc-700 focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500'
                    }`}
                    placeholder="name@example.com"
                  />
                  <p className="text-[9.5px] text-zinc-400 dark:text-zinc-500 mt-1">
                    {isCustomerAccount
                      ? 'Your email is linked to your verified Supabase Auth account.'
                      : 'Order confirmations, digital food receipts, and invoices are saved to this email.'}
                  </p>
                </div>

                {/* PHONE NUMBER */}
                <div>
                  <label className="block text-[10px] uppercase font-black text-zinc-600 dark:text-zinc-300 mb-1 tracking-wider">
                    Mobile Number
                  </label>
                  <div className={`relative ${!isCustomerAccount ? 'opacity-80' : ''}`}>
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold font-mono">+91</span>
                    <input 
                      type="tel" 
                      maxLength={10}
                      value={profilePhone} 
                      readOnly={!isCustomerAccount}
                      onChange={e => {
                        if (isCustomerAccount) {
                          setProfilePhone(e.target.value.replace(/\D/g, ''));
                        }
                      }}
                      className={`w-full pl-11 pr-2.5 py-2.5 rounded-xl border font-mono font-bold focus:outline-none ${
                        isCustomerAccount
                          ? 'bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-slate-200 dark:border-zinc-700 focus:border-orange-500'
                          : 'bg-slate-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 cursor-not-allowed'
                      }`}
                      placeholder="10-digit mobile number"
                    />
                  </div>
                  {!isCustomerAccount && (
                    <p className="text-[9px] text-zinc-400 mt-0.5 font-mono">Partner/Admin mobile login ID cannot be changed here.</p>
                  )}
                </div>

                {/* LOCATION / AREA */}
                <div>
                  <label className="block text-[10px] uppercase font-black text-zinc-600 dark:text-zinc-300 mb-1 tracking-wider flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-orange-500" /> Location / Area
                  </label>
                  <input
                    type="text"
                    value={profileLocation}
                    onChange={e => setProfileLocation(e.target.value)}
                    placeholder="e.g. Chirala Central Hub, Kothapet Road"
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-xs"
                  />
                </div>

                {/* WHATSAPP NUMBER & EXPLICIT OPT-IN CONSENT */}
                <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] uppercase font-black text-emerald-800 dark:text-emerald-300 tracking-wider flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" /> WhatsApp Notification Number
                    </label>
                    {profilePhone && (
                      <button
                        type="button"
                        onClick={() => setProfileWhatsapp(profilePhone.replace(/\D/g, '').slice(-10))}
                        className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Use Registered Phone
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold font-mono">+91</span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={profileWhatsapp}
                      onChange={e => setProfileWhatsapp(e.target.value.replace(/\D/g, ''))}
                      placeholder="10-digit WhatsApp mobile number"
                      className="w-full bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 pl-11 pr-2.5 py-2 rounded-xl border border-emerald-200 dark:border-zinc-700 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={profileWhatsappOptIn}
                      onChange={e => setProfileWhatsappOptIn(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                    />
                    <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 leading-snug">
                      Receive automatic Nuvvo order confirmations and delivery updates on WhatsApp (Explicit Opt-In Consent)
                    </span>
                  </label>
                </div>

                {/* PRIMARY DELIVERY PIN SUBSECTION */}
                <div className="pt-2.5 border-t border-dashed border-slate-200 dark:border-zinc-800 space-y-2">
                  <span className="block text-[9.5px] uppercase font-black text-orange-500 tracking-wider">
                    Primary Delivery Address
                  </span>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[8.5px] font-bold text-zinc-400 dark:text-zinc-500 uppercase mb-0.5">Flat / House No / Floor</label>
                      <input 
                        type="text" 
                        value={profileFlatNo} 
                        onChange={e => setProfileFlatNo(e.target.value)} 
                        className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border border-slate-250/60 dark:border-zinc-700 font-bold"
                        placeholder="e.g. Flat 301, Tulip Block"
                      />
                    </div>
                    <div>
                      <label className="block text-[8.5px] font-bold text-zinc-400 dark:text-zinc-500 uppercase mb-0.5">Area / Street Name</label>
                      <input 
                        type="text" 
                        value={profileArea} 
                        onChange={e => setProfileArea(e.target.value)} 
                        className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border border-slate-250/60 dark:border-zinc-700 font-bold"
                        placeholder="e.g. Kothapet Road"
                      />
                    </div>
                    <div>
                      <label className="block text-[8.5px] font-bold text-zinc-400 dark:text-zinc-500 uppercase mb-0.5">City</label>
                      <input 
                        type="text" 
                        value={profileCity} 
                        onChange={e => setProfileCity(e.target.value)} 
                        className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border border-slate-250/60 dark:border-zinc-700 font-bold"
                        placeholder="e.g. Chirala"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 justify-end pt-2 border-t dark:border-zinc-800">
                  <button 
                    type="button" 
                    onClick={() => { setIsEditingInfo(false); setProfileSaveError(''); }}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-650 dark:text-zinc-300 rounded-xl font-black uppercase text-[10px] tracking-wider transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={isSavingProfile}
                    className={`px-5 py-2.5 ${currentTheme.bgClass} hover:opacity-90 disabled:opacity-60 text-white rounded-xl font-black uppercase text-[10px] tracking-wider transition cursor-pointer shadow-md flex items-center gap-1.5 active:scale-95`}
                  >
                    <Check className="w-3.5 h-3.5" /> {isSavingProfile ? 'Saving...' : 'Save Details (వివరాలు సేవ్ చేయండి)'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="pt-3 border-t dark:border-zinc-800 text-xs space-y-2.5">
                <div className="space-y-2">
                  {/* NAME & USERNAME ROW */}
                  <div className="flex items-center justify-between text-[11px] p-2.5 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-100 dark:border-zinc-800/80">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="p-1.5 bg-white dark:bg-zinc-700 rounded-xl text-orange-500 shadow-2xs">
                        <User className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] uppercase font-bold text-zinc-400 block">Customer Name</span>
                          {user?.username && (
                            <span className="text-[8.5px] bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 px-1.5 py-0.2 rounded font-mono font-bold">
                              @{user.username}
                            </span>
                          )}
                        </div>
                        <strong className="text-zinc-850 dark:text-zinc-150 font-black block truncate text-xs">
                          {user?.name || 'Incomplete Profile'}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingInfo(true)}
                      className="text-[10px] text-orange-600 dark:text-orange-400 font-extrabold hover:underline cursor-pointer flex items-center gap-1 bg-orange-50 dark:bg-orange-950/40 px-2 py-1 rounded-lg shrink-0"
                    >
                      <Edit className="w-2.5 h-2.5" /> Edit Profile
                    </button>
                  </div>

                  {/* EMAIL ROW WITH HONEST SUPABASE AUTH VERIFICATION STATUS */}
                  <div className="p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-100 dark:border-zinc-800/80 space-y-2">
                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="p-1.5 bg-white dark:bg-zinc-700 rounded-xl text-indigo-500 shadow-2xs shrink-0">
                          <Mail className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] uppercase font-bold text-zinc-400 block">Customer Email</span>
                            {isEmailVerifiedState ? (
                              <span className="text-[8px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-black flex items-center gap-1">
                                <CheckCircle className="w-2.5 h-2.5" /> Email Verified
                              </span>
                            ) : user?.email ? (
                              <span className="text-[8px] bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-black flex items-center gap-1">
                                <AlertCircle className="w-2.5 h-2.5" /> Verification Pending
                              </span>
                            ) : null}
                          </div>
                          <strong className="text-zinc-850 dark:text-zinc-150 font-bold block truncate text-xs mt-0.5">
                            {user?.email ? (
                              user.email
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold italic">Not saved yet</span>
                            )}
                          </strong>
                        </div>
                      </div>

                      {user?.email && !isEmailVerifiedState && (
                        <button
                          type="button"
                          onClick={() => handleResendSupabaseVerification(user.email)}
                          disabled={isSendingVerifyEmail || emailVerifyCooldown > 0}
                          className="text-[10px] text-white font-extrabold cursor-pointer flex items-center gap-1 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-60 px-2.5 py-1.5 rounded-lg shadow-xs active:scale-95 transition-all shrink-0"
                        >
                          <Shield className="w-2.5 h-2.5" />
                          {isSendingVerifyEmail
                            ? 'Sending...'
                            : emailVerifyCooldown > 0
                            ? `Sent (${emailVerifyCooldown}s)`
                            : 'Resend Verification'}
                        </button>
                      )}
                    </div>

                    {verifyEmailFeedbackMsg && (
                      <div className={`p-2 rounded-xl text-[10.5px] font-medium flex items-start gap-1.5 ${
                        verifyEmailFeedbackMsg.type === 'success'
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                      }`}>
                        <span className="leading-snug">{verifyEmailFeedbackMsg.text}</span>
                      </div>
                    )}
                  </div>

                  {/* PHONE & LOCATION */}
                  <div className="flex items-center justify-between text-[11px] px-2.5 py-1">
                    <span className="text-zinc-400 font-semibold">Phone:</span>
                    <strong className="text-zinc-800 dark:text-zinc-200 font-mono font-bold">+91 {user?.phone || 'Not Set'}</strong>
                  </div>

                  {user?.location && (
                    <div className="flex items-center justify-between text-[11px] px-2.5 py-1">
                      <span className="text-zinc-400 font-semibold">Location / Area:</span>
                      <strong className="text-zinc-800 dark:text-zinc-200 font-bold text-right">{user.location}</strong>
                    </div>
                  )}

                  {/* WHATSAPP ORDER NOTIFICATIONS */}
                  <div className="flex items-center justify-between text-[11px] px-2.5 py-2 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-100 dark:border-zinc-800/80">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="p-1.5 bg-white dark:bg-zinc-700 rounded-xl text-emerald-600 shadow-2xs shrink-0">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[9px] uppercase font-bold text-zinc-400 block">WhatsApp Order Alerts</span>
                        <strong className="text-zinc-850 dark:text-zinc-150 font-mono font-bold block truncate text-xs">
                          {user?.whatsappNumber ? user.whatsappNumber : 'Not added'}
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${
                        user?.whatsappOptIn && user?.whatsappNumber
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                          : 'bg-slate-100 text-zinc-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700'
                      }`}>
                        {user?.whatsappOptIn && user?.whatsappNumber ? 'Opted In' : 'Not Opted In'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingInfo(true)}
                        className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold hover:underline cursor-pointer"
                      >
                        Manage
                      </button>
                    </div>
                  </div>

                  {/* ADDRESS */}
                  <div className="flex items-start justify-between text-[11px] px-2.5 py-1 gap-4">
                    <span className="text-zinc-400 font-semibold shrink-0">Delivery Address:</span>
                    <strong className="text-zinc-850 dark:text-zinc-250 text-right font-medium leading-tight">
                      {user?.addresses && user.addresses.length > 0 ? (
                        (() => {
                          const defaultAddr = user.addresses.find(a => a.isDefault) || user.addresses[0];
                          return `${defaultAddr.flatNo}, ${defaultAddr.area}, ${defaultAddr.city}`;
                        })()
                      ) : (
                        'No addresses configured yet'
                      )}
                    </strong>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2.5 border-t border-dashed dark:border-zinc-800">
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-550 font-mono italic">
                    {user?.createdAt
                      ? `Member since ${new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
                      : 'Nuvvo Member'}
                  </p>
                  <button 
                    onClick={() => setIsEditingInfo(true)}
                    className={`${currentTheme.textClass} font-extrabold text-[11px] focus:outline-none hover:underline cursor-pointer flex items-center gap-1`}
                  >
                    <Edit className="w-3 h-3" /> Edit All Profile Details
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* GROUPED ACCOUNT HUB (ZOMATO-INSPIRED CLEAN STRUCTURE) */}
        {(() => {
          const safeCoupons = (Array.isArray(couponsList) ? couponsList : []).filter(
            (c) => c && c.isActive !== false
          );
          const safeOrders = Array.isArray(orders) ? orders : [];
          const favCount =
            (Array.isArray(favoriteFoods) ? favoriteFoods.length : 0) +
            (Array.isArray(favoriteRestaurants) ? favoriteRestaurants.length : 0);
          const langLabel =
            language === 'te' ? 'తెలుగు' : language === 'hi' ? 'हिन्दी' : 'English';
          const appearanceLabel =
            appearanceMode === 'system'
              ? 'System'
              : appearanceMode === 'dark' || darkMode
              ? 'Dark'
              : 'Light';

          return (
            <div data-testid="account-grouped-hub" className="space-y-5">
              {/* Super Admin Quick Banner when Authorized */}
              {isAuthorizedAdmin && (
                <div className="bg-gradient-to-r from-red-500/10 via-rose-500/10 to-amber-500/10 border border-red-500/30 rounded-3xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-red-700 dark:text-red-300 uppercase tracking-wider">
                      {isSuperAdminCell ? 'Unified Super Admin Control' : 'Admin Dashboard'}
                    </p>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                      Manage restaurants, menus, orders, WhatsApp alerts & settings
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(isSuperAdminCell ? 'super-admin' : 'admin')}
                    className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shrink-0 cursor-pointer shadow-xs"
                  >
                    {isSuperAdminCell ? 'Super Admin' : 'Admin'}
                  </button>
                </div>
              )}

              {/* Account Overview 3 Quick Cards */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                <button
                  type="button"
                  data-testid="overview-wallet-btn"
                  onClick={() => openSection('wallet')}
                  className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-3.5 text-left hover:border-orange-400 transition-all cursor-pointer shadow-2xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-2">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">Wallet</p>
                  <p className="text-sm sm:text-base font-black text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5">
                    ₹{walletBalance}
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="overview-coupons-btn"
                  onClick={() => openSection('coupons')}
                  className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-3.5 text-left hover:border-orange-400 transition-all cursor-pointer shadow-2xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                    <Ticket className="w-4 h-4" />
                  </div>
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">Coupons</p>
                  <p className="text-sm sm:text-base font-black text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5">
                    {safeCoupons.length} active
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="overview-rewards-btn"
                  onClick={() => openSection('rewards')}
                  className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-3.5 text-left hover:border-orange-400 transition-all cursor-pointer shadow-2xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-2">
                    <Award className="w-4 h-4" />
                  </div>
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">Rewards</p>
                  <p className="text-sm sm:text-base font-black text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5">
                    {nuvvoPoints} pts
                  </p>
                </button>
              </div>

              {reorderFeedback && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300">
                  {reorderFeedback}
                </div>
              )}

              {/* Section 1: Your Preferences */}
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 px-1">
                  Your Preferences
                </h3>
                <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800 shadow-2xs">
                  {/* Veg Mode */}
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                        <Leaf className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Veg Mode</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Show only pure vegetarian dishes across Home & Menus
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={vegMode}
                      data-testid="account-veg-mode-toggle"
                      onClick={handleToggleVegMode}
                      className="cursor-pointer bg-transparent border-0 p-0 shrink-0"
                    >
                      {vegMode ? (
                        <ToggleRight className="w-10 h-6 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-10 h-6 text-zinc-300 dark:text-zinc-700" />
                      )}
                    </button>
                  </div>

                  {/* Language Settings */}
                  <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Language</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Active: {langLabel}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
                      {(
                        [
                          { id: 'en', label: 'EN' },
                          { id: 'te', label: 'తెలుగు' },
                          { id: 'hi', label: 'हिन्दी' },
                        ] as const
                      ).map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setLanguage(l.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                            language === l.id
                              ? 'bg-orange-600 text-white shadow-xs'
                              : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900'
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Appearance (Light / Dark / System + 20 Themes) */}
                  <button
                    type="button"
                    data-testid="account-row-appearance"
                    onClick={() => openSection('appearance')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center shrink-0">
                        <Monitor className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Appearance</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {appearanceLabel} • {currentTheme.name}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  {/* Notification Preferences */}
                  <button
                    type="button"
                    data-testid="account-row-notifications"
                    onClick={() => openSection('notifications')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                          Notification Preferences
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {[orderUpdatesEnabled && 'Orders', promotionalAlertsEnabled && 'Offers', deliveryUpdatesEnabled && 'Delivery']
                            .filter(Boolean)
                            .join(' • ') || 'Muted'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  {/* Recommendation & Data Saver Preferences */}
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                          Data Saver & Recommendations
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Lighter dish images on slow mobile networks
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="settings-slow-internet-toggle"
                      onClick={toggleSlowInternetMode}
                      className="cursor-pointer bg-transparent border-0 p-0 shrink-0"
                    >
                      {slowInternetMode ? (
                        <ToggleRight className="w-10 h-6 text-sky-600" />
                      ) : (
                        <ToggleLeft className="w-10 h-6 text-zinc-300 dark:text-zinc-700" />
                      )}
                    </button>
                  </div>

                  {/* Payment Method (Preserving COD cleanly) */}
                  <button
                    type="button"
                    data-testid="account-row-payment"
                    onClick={() => openSection('payment')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                        <Banknote className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Payment Method</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Cash on Delivery (COD) • Tax Invoices
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Section 2: Food Delivery */}
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 px-1">
                  Food Delivery
                </h3>
                <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800 shadow-2xs">
                  <button
                    type="button"
                    data-testid="account-row-orders"
                    onClick={() => openSection('orders')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center shrink-0">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Your Orders</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {safeOrders.length} orders placed
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-reorder"
                    onClick={handleQuickReorder}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                        <RotateCcw className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Reorder</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Quickly add items from your most recent meal
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-addresses"
                    onClick={() => openSection('addresses')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Address Book</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {user?.addresses?.length || 0} saved delivery locations
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-collections"
                    onClick={() => setCurrentPage('favorites')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
                        <Heart className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Your Collections</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {favCount} favourite dishes & restaurants
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-hidden"
                    onClick={() => openSection('hidden')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
                        <EyeOff className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Hidden Restaurants</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {hiddenRestaurantIds.length === 0
                            ? 'No hidden restaurants'
                            : `${hiddenRestaurantIds.length} hidden — tap to manage`}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-help"
                    onClick={() => {
                      setTicketCategory('Order Issue');
                      openSection('support');
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                        <HelpCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Ordering Help</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          FAQs, delivery charges & order cancellation help
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Section 3: Rewards & Offers */}
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 px-1">
                  Rewards & Offers
                </h3>
                <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800 shadow-2xs">
                  <button
                    type="button"
                    data-testid="account-row-coupons"
                    onClick={() => openSection('coupons')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                        <Ticket className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Available Coupons</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {safeCoupons.length} promo codes ready to apply
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-referral"
                    onClick={() => openSection('referral')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center shrink-0">
                        <Gift className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                          Redeem Referral & Invite Friends
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Share {referralCode || 'your code'} or redeem invite bonuses
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-loyalty"
                    onClick={() => openSection('rewards')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center shrink-0">
                        <Award className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Loyalty Rewards</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {nuvvoPoints} Nuvvo Points • Daily check-in & Lucky Wheel
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Section 4: More */}
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400 px-1">
                  More
                </h3>
                <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800 shadow-2xs">
                  <button
                    type="button"
                    data-testid="account-row-feedback"
                    onClick={() => {
                      setTicketCategory('General');
                      setTicketSubject('App & Order Feedback');
                      openSection('support');
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                        <Star className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Send Feedback</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-support"
                    onClick={() => openSection('support')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Customer Support</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Call, WhatsApp & Support Tickets ({supportTickets.length})
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-safety-report"
                    onClick={() => {
                      setTicketCategory('Order Issue');
                      setTicketSubject('Food Safety / Order Quality Report');
                      openSection('support');
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                        Report Order or Food Safety Issue
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 flex items-center justify-center shrink-0">
                        <Type className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Accessibility</p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Larger readable text across menus & checkout
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={accessibleText}
                      data-testid="account-accessibility-toggle"
                      onClick={handleToggleAccessibleText}
                      className="cursor-pointer bg-transparent border-0 p-0 shrink-0"
                    >
                      {accessibleText ? (
                        <ToggleRight className="w-10 h-6 text-sky-600" />
                      ) : (
                        <ToggleLeft className="w-10 h-6 text-zinc-300 dark:text-zinc-700" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="account-row-about"
                    onClick={() => openSection('about')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center shrink-0">
                        <Info className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">About Nuvvo</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    data-testid="account-row-privacy"
                    onClick={() => openSection('privacy')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                        Privacy Policy & Terms
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  {user && (
                    <button
                      type="button"
                      data-testid="account-row-security"
                      onClick={() => openSection('security')}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                          <Lock className="w-4 h-4" />
                        </div>
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                          Security & Change Password
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="account-row-partner"
                    onClick={() => openSection('partner')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                        Partner, Franchise & Vendor Hub
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>

                  {user && user.role === 'Customer' && (
                    <button
                      type="button"
                      data-testid="account-row-delete"
                      onClick={() => {
                        setDeletePasswordInput('');
                        setDeleteErrorMessage('');
                        setShowDeleteModal(true);
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-rose-50/60 dark:hover:bg-rose-950/20 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
                          <Trash className="w-4 h-4" />
                        </div>
                        <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400">Delete Account</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="account-row-logout"
                    onClick={logoutUser}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-rose-50/60 dark:hover:bg-rose-950/20 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
                        <LogOut className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400">Log Out</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        </>
        )}

        {/* FOCUSED SUB-VIEW: AVAILABLE COUPONS */}
        {activeSection === 'coupons' && (
          <div data-testid="account-coupons-panel" className="space-y-4">
            {couponActionFeedback && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {couponActionFeedback}
              </div>
            )}
            {(() => {
              const safeCoupons = (Array.isArray(couponsList) ? couponsList : []).filter(
                (c) => c && c.isActive !== false
              );
              if (safeCoupons.length === 0) {
                return (
                  <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 text-center">
                    <Ticket className="w-10 h-10 text-orange-400 mx-auto mb-2 opacity-75" />
                    <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                      No active coupons right now
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">
                      Check back soon or earn Nuvvo Points on every order.
                    </p>
                  </div>
                );
              }
              return (
                <div className="space-y-3">
                  {safeCoupons.map((coupon) => {
                    const isApplied = appliedCoupon?.code?.toUpperCase() === coupon.code.toUpperCase();
                    return (
                      <div
                        key={coupon.code}
                        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-4 shadow-2xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-1 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/50 text-orange-700 dark:text-orange-300 font-mono font-black text-xs">
                              {coupon.code}
                            </span>
                            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                              {coupon.discountType === 'percentage'
                                ? `${coupon.value}% OFF`
                                : `₹${coupon.value} OFF`}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                            {coupon.description}
                          </p>
                          <p className="text-[11px] text-zinc-400 tabular-nums">
                            Min order: ₹{coupon.minOrder || 0}
                            {coupon.expiryDate ? ` • Valid till ${coupon.expiryDate}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              navigator.clipboard?.writeText?.(coupon.code);
                            } catch {}
                            const res = applyCouponCode(coupon.code);
                            setCouponActionFeedback(
                              res.success
                                ? `Coupon ${coupon.code} copied & applied to your Cart!`
                                : `${coupon.code} copied! (${res.message})`
                            );
                            setTimeout(() => setCouponActionFeedback(null), 4000);
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-black shrink-0 cursor-pointer transition-all ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-orange-600 hover:bg-orange-700 text-white'
                          }`}
                        >
                          {isApplied ? 'Applied' : 'Copy & Apply'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* FOCUSED SUB-VIEW: HIDDEN RESTAURANTS */}
        {activeSection === 'hidden' && (
          <div data-testid="account-hidden-restaurants-panel" className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div>
                <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                  Hidden Restaurants ({hiddenRestaurantIds.length})
                </h4>
                <p className="text-xs text-zinc-500">
                  Restaurants hidden from your Home feed appear here. You can unhide them anytime.
                </p>
              </div>
              {hiddenRestaurantIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearHiddenRestaurants(user?.id);
                    setHiddenRestaurantIds([]);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 text-xs font-black cursor-pointer"
                >
                  Restore All
                </button>
              )}
            </div>

            {hiddenRestaurantIds.length === 0 ? (
              <div className="py-8 text-center">
                <EyeOff className="w-9 h-9 text-zinc-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No hidden restaurants</p>
                <p className="text-xs text-zinc-500 mt-1">
                  Tap the eye icon on any restaurant card on Home to hide it from your feed.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {hiddenRestaurantIds.map((hid) => {
                  const restObj = (Array.isArray(restaurants) ? restaurants : []).find((r) => r.id === hid);
                  return (
                    <div
                      key={hid}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                          {restObj?.name || 'Restaurant'}
                        </p>
                        {restObj?.address && (
                          <p className="text-[11px] text-zinc-500 truncate">{restObj.address}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setHiddenRestaurantIds(unhideRestaurantById(user?.id, hid))}
                        className="px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-black shrink-0 cursor-pointer"
                      >
                        Unhide
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* FOCUSED SUB-VIEW: ABOUT NUVVO */}
        {activeSection === 'about' && (
          <div data-testid="account-about-panel" className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-black p-1.5 border border-amber-500/40 shrink-0">
                <img
                  src="/nuvvo-logo.png"
                  alt="Nuvvo Logo"
                  className="w-full h-full object-contain rounded-xl"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <h3 className="text-lg font-black text-zinc-950 dark:text-zinc-50">Nuvvo Food Delivery</h3>
                <p className="text-xs font-bold text-orange-600 dark:text-orange-400">
                  Ruchi Nee Istam • Delivery Mem Istam
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Nuvvo connects Chirala households with verified local kitchens, tiffin centers, and biryani specialists. Every menu, dish price, and delivery radius is verified cleanly so you get reliable doorstep delivery with Cash on Delivery support and instant order updates.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60">
                <p className="text-zinc-400 font-bold uppercase text-[10px]">Service Area</p>
                <p className="font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">Chirala & Surrounding Towns</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60">
                <p className="text-zinc-400 font-bold uppercase text-[10px]">Operating Hours</p>
                <p className="font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
                  {storeOperationsConfig?.openingHoursLabel || '07:00 AM - 11:00 PM'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* FOCUSED SUB-VIEW: PRIVACY POLICY & TERMS */}
        {activeSection === 'privacy' && (
          <div data-testid="account-privacy-panel" className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-xs space-y-4 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            <h3 className="text-base font-black text-zinc-950 dark:text-zinc-50">Privacy Policy & Terms of Service</h3>
            <div className="space-y-3">
              <div>
                <h4 className="font-extrabold text-zinc-900 dark:text-zinc-100">1. Order & Contact Information</h4>
                <p className="mt-1">
                  Your name, mobile number, and saved delivery addresses are used strictly to prepare orders, dispatch deliveries, and send order status notifications. WhatsApp alerts are triggered only when opted in or initiated during checkout.
                </p>
              </div>
              <div>
                <h4 className="font-extrabold text-zinc-900 dark:text-zinc-100">2. Payments & Cash on Delivery</h4>
                <p className="mt-1">
                  Nuvvo supports Cash on Delivery (COD) along with verified order receipts. Item prices and delivery charges are validated server-side before order confirmation.
                </p>
              </div>
              <div>
                <h4 className="font-extrabold text-zinc-900 dark:text-zinc-100">3. Data Control & Account Deletion</h4>
                <p className="mt-1">
                  You can update your profile, hide or unhide restaurants, adjust notification preferences, or permanently delete your customer account anytime directly from Your Account.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* NUVVO POINTS LOYALTY REWARDS COMPONENT */}
        {activeSection === 'rewards' && (
        <div id="nuvvo-points-loyalty-rewards" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-500 animate-bounce" />
              <div className="leading-tight">
                <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-widest">
                  Loyalty Passport
                </h4>
                <p className="text-[9px] text-[#555a64] font-semibold dark:text-zinc-400">Nuvvo Rewards Club</p>
              </div>
            </div>
            
            {/* Tier Badge */}
            <span className={`text-[9.5px] px-2.5 py-1 rounded-full font-black tracking-wide uppercase ${
              nuvvoPoints <= 200 
                ? 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700'
                : nuvvoPoints <= 500
                  ? 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-500/30'
                  : 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 border border-indigo-500/30 animate-pulse'
            }`}>
              {nuvvoPoints <= 200 ? '🥈 Silver Foodie' : nuvvoPoints <= 500 ? '🥇 Gold Gourmet' : '👑 Platinum Elite'}
            </span>
          </div>

          {/* Points Passport Card */}
          <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 shadow-md relative overflow-hidden">
            <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-white/5 rounded-full" />
            <div className="absolute right-4 top-4 opacity-10">
              <Sparkles className="w-16 h-16" />
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[9px] text-indigo-300 font-mono tracking-widest uppercase block font-bold">Available Balance</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-3xl font-black font-mono tracking-tight text-white">{nuvvoPoints}</span>
                  <span className="text-[10px] text-indigo-300 font-black uppercase">Nuvvo Points</span>
                </div>
              </div>

              {/* Progress to next tier */}
              <div className="space-y-1 pt-1.5">
                <div className="flex justify-between items-center text-[9px] font-mono font-bold text-indigo-300">
                  <span>
                    {nuvvoPoints <= 200 
                      ? 'Progress to Gold' 
                      : nuvvoPoints <= 500 
                        ? 'Progress to Platinum Elite' 
                        : 'Max Tier Reached'}
                  </span>
                  <span>
                    {nuvvoPoints <= 200 
                      ? `${nuvvoPoints}/200 PTS` 
                      : nuvvoPoints <= 500 
                        ? `${nuvvoPoints}/500 PTS` 
                        : 'LEVEL MAX'}
                  </span>
                </div>
                <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                  <div 
                    className="bg-indigo-400 h-full rounded-full transition-all duration-300"
                    style={{ 
                      width: `${
                        nuvvoPoints <= 200 
                          ? Math.min(100, (nuvvoPoints / 200) * 100)
                          : nuvvoPoints <= 500
                            ? Math.min(100, ((nuvvoPoints - 200) / 300) * 100)
                            : 100
                      }%` 
                    }}
                  />
                </div>
                <p className="text-[9px] text-indigo-200 leading-snug">
                  ✨ Earn 1 Point for every ₹10 spent. Redeem points at checkout for direct reward cashback.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Claim Bonus / Daily Gift */}
          <div className="bg-slate-50 dark:bg-zinc-800/40 rounded-2xl p-3.5 border border-slate-100 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center gap-2 justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <span className="text-[11px] font-extrabold text-zinc-800 dark:text-zinc-200">Daily Rewards Challenge</span>
              </div>
              <span className="text-[8px] font-mono font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">24h Cooldown</span>
            </div>

            <p className="text-[10.5px] text-zinc-550 dark:text-zinc-400 leading-relaxed">
              Open today's mystery gourmet bundle to claim up to <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold font-mono">50 Nuvvo Points</strong> instantly!
            </p>

            {spinResultMsg && (
              <div className="bg-emerald-50 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400 text-[10px] p-2.5 rounded-xl font-bold border border-emerald-200/50 dark:border-emerald-500/20 flex items-center gap-1.5">
                <span>{spinResultMsg}</span>
              </div>
            )}

            <button
              onClick={handleClaimDailyReward}
              disabled={dailyClaimed || dailyClaimLoading}
              className={`w-full py-2.5 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-2 border-none cursor-pointer ${
                dailyClaimed 
                  ? 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-650 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-600/15 active:scale-98'
              }`}
            >
              {dailyClaimLoading ? (
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 border-2 border-indigo-200 border-t-white rounded-full animate-spin" />
                  <span>Unboxing Gourmet Parcel...</span>
                </div>
              ) : dailyClaimed ? (
                '🎁 Reward Claimed Today'
              ) : (
                '🎁 Claim Instant Nuvvo Points'
              )}
            </button>
          </div>

          {/* Points Transaction Ledger */}
          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-zinc-800/85">
            <div className="flex items-center gap-1">
              <History className="w-3.5 h-3.5 text-zinc-400" />
              <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase font-black">Points Ledger</span>
            </div>
            
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-zinc-800/60 font-mono text-[9.5px]">
              {pointsHistory && pointsHistory.length > 0 ? (
                pointsHistory.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between py-1.5 first:pt-0">
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-zinc-800 dark:text-zinc-200 block truncate max-w-40 md:max-w-xs">{tx.description}</span>
                      <span className="text-[8px] text-zinc-450 dark:text-zinc-500 block">{tx.date}</span>
                    </div>
                    <span className={`font-black ${
                      tx.type === 'redeem' 
                        ? 'text-orange-600 dark:text-orange-400' 
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {tx.type === 'redeem' ? '-' : '+'}{tx.amount}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-zinc-400 text-center py-3">No transactions found.</p>
              )}
            </div>
          </div>
        </div>

        )}

        {/* NUVVO WALLET SECTION */}
        {activeSection === 'wallet' && (
        <div id="nuvvo-wallet-section" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-500" />
              <div className="leading-tight">
                <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-widest">
                  Nuvvo Wallet
                </h4>
                <p className="text-[9px] text-[#555a64] font-semibold dark:text-zinc-400">Manage Store Credits</p>
              </div>
            </div>
            
            <span className="text-[9.5px] bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full font-black tracking-wide uppercase">
              Secure Store Credits
            </span>
          </div>

          {walletFlowStep === 'view' && (
            <div className="space-y-4">
              {/* Wallet Card */}
              <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-2xl p-4 shadow-md relative overflow-hidden">
                <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-white/5 rounded-full" />
                <div className="absolute right-4 top-4 opacity-10">
                  <Wallet className="w-16 h-16" />
                </div>

                <div className="space-y-4">
                  <div>
                    <span className="text-[9px] text-emerald-100 font-mono tracking-widest uppercase block font-bold">Active Store Credits</span>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-3xl font-black font-mono tracking-tight text-white">₹{walletBalance}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setWalletRechargeAmt('100');
                        setWalletFlowStep('input');
                      }}
                      className="flex-1 py-1.5 bg-white/15 hover:bg-white/25 active:scale-95 transition text-[10px] font-extrabold rounded-xl text-white cursor-pointer border-none"
                    >
                      +₹100
                    </button>
                    <button
                      onClick={() => {
                        setWalletRechargeAmt('500');
                        setWalletFlowStep('input');
                      }}
                      className="flex-1 py-1.5 bg-white/15 hover:bg-white/25 active:scale-95 transition text-[10px] font-extrabold rounded-xl text-white cursor-pointer border-none"
                    >
                      +₹500
                    </button>
                    <button
                      onClick={() => {
                        setWalletRechargeAmt('1000');
                        setWalletFlowStep('input');
                      }}
                      className="flex-1 py-1.5 bg-white/15 hover:bg-white/25 active:scale-95 transition text-[10px] font-extrabold rounded-xl text-white cursor-pointer border-none"
                    >
                      +₹1000
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Trigger */}
              <button
                onClick={() => setWalletFlowStep('input')}
                className="w-full py-2.5 rounded-xl text-[11px] font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-650/15 active:scale-98 transition flex items-center justify-center gap-2 border-none cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Money to Wallet
              </button>

              {/* Wallet Ledger */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800/85">
                <div className="flex items-center gap-1">
                  <History className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase font-black">Wallet Statements</span>
                </div>
                
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-zinc-800/60 font-mono text-[9.5px]">
                  {walletHistory && walletHistory.length > 0 ? (
                    walletHistory.map((tx: any) => (
                      <div key={tx.id} className="flex items-center justify-between py-1.5 first:pt-0">
                        <div className="space-y-0.5">
                          <span className="font-extrabold text-zinc-800 dark:text-zinc-200 block truncate max-w-40 md:max-w-xs">{tx.description}</span>
                          <span className="text-[8px] text-zinc-450 dark:text-zinc-500 block">{tx.date}</span>
                        </div>
                        <span className="font-black text-emerald-600 dark:text-emerald-400">
                          +₹{tx.amount}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-zinc-400 text-center py-3">No statements found.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {walletFlowStep === 'input' && (
            <form onSubmit={handleAddWalletMoney} className="space-y-3.5 text-xs animate-fadeIn">
              <div className="flex justify-between items-center">
                <span className="font-extrabold text-zinc-800 dark:text-zinc-200 uppercase text-[9.5px] tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-500" /> Payment Simulation Setup
                </span>
                <button 
                  type="button" 
                  onClick={() => setWalletFlowStep('view')}
                  className="p-1 bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-full transition cursor-pointer"
                >
                  <X className="w-3 h-3 text-zinc-500" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-zinc-400 mb-1">Recharge Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    max="20000"
                    required
                    value={walletRechargeAmt}
                    onChange={(e) => setWalletRechargeAmt(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2.5 rounded-lg border font-black font-mono text-sm"
                    placeholder="Enter amount (e.g. 500)"
                  />
                  <div className="flex gap-1.5 mt-2">
                    {['200', '500', '1000', '2000'].map((quickAmt) => (
                      <button
                        key={quickAmt}
                        type="button"
                        onClick={() => setWalletRechargeAmt(quickAmt)}
                        className={`px-3 py-1 rounded-lg font-bold font-mono text-[10px] border transition ${
                          walletRechargeAmt === quickAmt
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-600 dark:bg-emerald-950/20 dark:border-emerald-800 dark:text-emerald-400'
                            : 'bg-slate-50 border-slate-200 text-zinc-600 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-400 hover:bg-slate-100'
                        }`}
                      >
                        ₹{quickAmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-zinc-400 mb-1">Select Payment Channel (Mock)</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'UPI', label: 'UPI / NetBanking', desc: 'Secure Instant' },
                      { id: 'Card', label: 'Saved Visa Card', desc: 'Ending in 4821' },
                      { id: 'RuPay', label: 'RuPay Debit Card', desc: 'Zero Merchant Charge' },
                      { id: 'NetBanking', label: 'HDFC NetBanking', desc: 'Bank Secure Redirect' }
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setWalletPaymentMethod(method.id)}
                        className={`p-2.5 text-left rounded-xl border transition flex flex-col justify-between ${
                          walletPaymentMethod === method.id
                            ? 'bg-emerald-50/50 border-emerald-400 dark:bg-emerald-950/10 dark:border-emerald-800 text-zinc-800 dark:text-zinc-150'
                            : 'bg-slate-50 border-slate-200 dark:bg-zinc-800/30 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-slate-100/50'
                        }`}
                      >
                        <span className="font-extrabold text-[10px]">{method.label}</span>
                        <span className="text-[8.5px] text-zinc-450 mt-0.5">{method.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWalletFlowStep('view')}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-650 dark:text-zinc-300 font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-xs transition cursor-pointer"
                >
                  Proceed to Pay ₹{walletRechargeAmt || '0'}
                </button>
              </div>
            </form>
          )}

          {walletFlowStep === 'processing' && (
            <div className="py-6 text-center space-y-4">
              <div className="relative w-12 h-12 mx-auto">
                <div className="absolute inset-0 border-4 border-emerald-100 rounded-full dark:border-emerald-950/20" />
                <div className="absolute inset-0 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              </div>
              <div className="space-y-1">
                <h5 className="font-black text-zinc-850 dark:text-zinc-150 text-xs uppercase tracking-wider">Securing Connection...</h5>
                <p className="text-[10px] text-zinc-500 font-mono italic max-w-[240px] mx-auto animate-pulse">
                  {walletProcessLog}
                </p>
              </div>
            </div>
          )}

          {walletFlowStep === 'success' && (
            <div className="py-4 text-center space-y-4 animate-fadeIn">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto text-2xl shadow-sm">
                <CheckCircle className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h5 className="font-black text-emerald-600 dark:text-emerald-400 text-sm uppercase tracking-wide">Transaction Approved</h5>
                <p className="text-[10.5px] text-zinc-600 dark:text-zinc-300 leading-relaxed font-bold px-2">
                  {walletSuccessMessage}
                </p>
                <div className="pt-2">
                  <div className="inline-block bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 text-left font-mono text-[9px] text-zinc-500">
                    <span className="block">📜 TX REF: NUV-RECH-{Date.now().toString().slice(-6)}</span>
                    <span className="block">💵 NEW BALANCE: ₹{walletBalance}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWalletFlowStep('view')}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] rounded-xl transition cursor-pointer"
              >
                Back to Wallet
              </button>
            </div>
          )}
        </div>

        )}

        {/* REFER A FRIEND & STORE CREDITS MODULE */}
        {activeSection === 'referral' && (
        <div id="refer-a-friend-module" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-orange-500 animate-bounce" />
              <div className="leading-tight">
                <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-widest">
                  Refer & Earn
                </h4>
                <p className="text-[9px] text-[#555a64] font-semibold dark:text-zinc-400">Gourmet Rewards Program</p>
              </div>
            </div>
            
            <span className="text-[9.5px] bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full font-black tracking-wide uppercase">
              ₹{referralSettings?.referrerBonusPoints || 150} Per Referral
            </span>
          </div>

          {/* Credits wallet view */}
          <div className="bg-gradient-to-r from-orange-500 to-rose-500 text-white rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 w-16 h-16 bg-white/10 rounded-full" />
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[9px] text-orange-100 font-mono tracking-widest uppercase block font-bold">Referral Wallet Balance</span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-2xl font-black font-mono tracking-tight text-white">₹{referralCredits}</span>
                  <span className="text-[9px] text-orange-100 font-extrabold uppercase">Store Credits</span>
                </div>
              </div>

              {referralCredits > 0 && (
                <button
                  onClick={handleConvertCredits}
                  disabled={isConvertingCredits}
                  className="px-2.5 py-1.5 bg-white text-orange-600 hover:bg-orange-50 transition text-[9px] font-black rounded-xl shadow-xs cursor-pointer flex items-center gap-1 border-none"
                >
                  {isConvertingCredits ? (
                    <span className="w-2.5 h-2.5 border-2 border-orange-200 border-t-orange-600 rounded-full animate-spin" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  <span>Convert to Points</span>
                </button>
              )}
            </div>
            <p className="text-[8.5px] text-orange-100 mt-2 leading-snug">
              ✨ Store credits can be converted directly into Nuvvo Points (1 Credit = 1 Point) to unlock immediate order checkout discounts!
            </p>
          </div>

          {/* User's Referral Code Section */}
          <div className="space-y-2">
            <span className="text-[9px] text-zinc-400 dark:text-zinc-500 font-mono tracking-wider uppercase font-black block">Your Unique Invite Code</span>
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-zinc-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800">
              <span className="font-mono text-xs font-black tracking-wider text-zinc-800 dark:text-zinc-150 flex-grow px-1">
                {referralCode}
              </span>
              
              <div className="relative flex items-center gap-1.5">
                <button
                  onClick={handleCopyReferralCode}
                  className="p-1.5 bg-white dark:bg-zinc-850 hover:bg-slate-50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-lg border cursor-pointer transition relative group"
                  title="Copy Invite Code"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>

                <a
                  href={`https://api.whatsapp.com/send?text=Hey! Join me on Nuvvo, the premier food delivery app! Use my referral code *${referralCode}* to get ₹100 instantly on sign-up! Download now.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg cursor-pointer transition flex items-center justify-center"
                  title="Share on WhatsApp"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </a>

                <AnimatePresence>
                  {copied && (
                    <motion.span
                      initial={{ opacity: 0, y: 10, scale: 0.9 }}
                      animate={{ opacity: 1, y: -25, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="absolute right-0 bg-zinc-900 text-white text-[9px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap shadow-md z-20"
                    >
                      Copied!
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Form to Apply Friend's Code */}
          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/60 space-y-2">
            <span className="text-[9px] text-zinc-400 dark:text-zinc-500 font-mono tracking-wider uppercase font-black block">Have a Referral Code?</span>
            
            {appliedReferralCode ? (
              <div className="bg-slate-50 dark:bg-zinc-800/30 p-2.5 rounded-xl border border-slate-150 dark:border-zinc-800/80 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[10px] text-zinc-650 dark:text-zinc-350 font-bold">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  <span>Applied: <code className="font-black text-zinc-800 dark:text-zinc-200">{appliedReferralCode}</code></span>
                </div>
                <span className="text-[8px] bg-emerald-100 text-emerald-600 font-black px-2 py-0.5 rounded-full uppercase">Redeemed</span>
              </div>
            ) : (
              <form onSubmit={handleApplyReferralCode} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter friend's code (e.g. NUVVO-...)"
                  value={inputReferralCode}
                  onChange={e => setInputReferralCode(e.target.value)}
                  className="bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-zinc-800/80 flex-grow font-mono font-bold placeholder-zinc-450 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 transition text-xs font-black rounded-xl cursor-pointer border-none"
                >
                  Apply
                </button>
              </form>
            )}

            {referralMessage && (
              <div className={`text-[10px] p-2.5 rounded-xl font-bold border ${
                referralMsgType === 'success'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-500/20'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/20 dark:text-rose-400 border-rose-200/50 dark:border-rose-500/20'
              }`}>
                {referralMessage}
              </div>
            )}
          </div>

          {/* Referred Friends Tracker list */}
          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-zinc-400" />
                <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase font-black">Referred Friends</span>
              </div>
              
              {isSuperAdminCell && (
                <button
                  onClick={handleSimulateFriendSignUp}
                  disabled={isSimulatingFriend}
                  className="text-[9px] text-orange-500 font-black hover:underline cursor-pointer flex items-center gap-1 bg-transparent border-none"
                >
                  {isSimulatingFriend ? (
                    <span className="w-2.5 h-2.5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span>⚡ Admin: Test Referral</span>
                  )}
                </button>
              )}
            </div>

            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-zinc-800/60 font-mono text-[9.5px]">
              {referredFriendsList && referredFriendsList.length > 0 ? (
                referredFriendsList.map((friend) => (
                  <div key={friend.id} className="flex items-center justify-between py-1.5 first:pt-0">
                    <div className="space-y-0.5">
                      <span className="font-extrabold text-zinc-800 dark:text-zinc-200 block truncate max-w-[150px]">{friend.name}</span>
                      <span className="text-[8px] text-zinc-400 dark:text-zinc-500 block">Joined {friend.date}</span>
                    </div>
                    <div className="text-right space-y-0.5 flex flex-col items-end">
                      <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded-md ${
                        friend.status === 'Completed Order'
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400'
                          : 'bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400'
                      }`}>
                        {friend.status}
                      </span>
                      <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 block">+₹{friend.reward}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-zinc-400 text-center py-3">No referred friends yet.</p>
              )}
            </div>
          </div>

          {/* ADMIN-ONLY REFERRAL POINTS CONTROL & RESET CONSOLE */}
          {isSuperAdminCell ? (
            <div id="admin-referral-control-desk" className="mt-4 pt-3 border-t-2 border-dashed border-red-300 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-3.5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase font-mono tracking-wider text-red-600 dark:text-red-400 flex items-center gap-1">
                  👑 Super Admin Referral Control
                </span>
                <span className="text-[9px] bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">Admin Clearance</span>
              </div>

              {adminReferralStatusMsg && (
                <div className="p-2 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold rounded-lg">
                  {adminReferralStatusMsg}
                </div>
              )}

              {/* Adjust Referral Bonus Rules */}
              <div className="grid grid-cols-2 gap-2 text-left">
                <div>
                  <label className="block text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase">Referrer Bonus (₹)</label>
                  <input
                    type="number"
                    value={adminReferrerBonus}
                    onChange={e => setAdminReferrerBonus(Number(e.target.value))}
                    className="w-full bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold mt-0.5"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-zinc-600 dark:text-zinc-400 uppercase">Referee Bonus (₹)</label>
                  <input
                    type="number"
                    value={adminRefereeBonus}
                    onChange={e => setAdminRefereeBonus(Number(e.target.value))}
                    className="w-full bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold mt-0.5"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    requestAdminSaveConfirmation({
                      title: `Update Referral & Loyalty Bonus Rules`,
                      itemType: 'Platform Referral Rules (లాయల్టీ బోనస్ నిబంధనలు)',
                      description: `Referrer Bonus: ₹${adminReferrerBonus} • Referee Bonus: ₹${adminRefereeBonus}`,
                      onConfirm: () => {
                        const success = updateReferralSettings({
                          referrerBonusPoints: adminReferrerBonus,
                          refereeBonusPoints: adminRefereeBonus
                        });
                        if (success) {
                          setAdminReferralStatusMsg('Referral bonus rules saved successfully!');
                          setTimeout(() => setAdminReferralStatusMsg(null), 3000);
                        }
                      }
                    });
                  }}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-black text-[10px] uppercase rounded-xl transition cursor-pointer shadow-sm"
                >
                  Save Points Rules
                </button>
                <button
                  type="button"
                  onClick={() => {
                    requestAdminSaveConfirmation({
                      title: "Reset ALL Referral Points",
                      itemType: "Referral Points System (రెఫరల్ పాయింట్స్ రీసెట్)",
                      description: "WARNING: Are you sure you want to reset ALL users' referral points and credits to 0? This cannot be undone.",
                      onConfirm: () => {
                        const success = resetAllReferralPoints();
                        if (success) {
                          setReferralCredits(0);
                          setAdminReferralStatusMsg('All customer referral points reset to 0.');
                          setTimeout(() => setAdminReferralStatusMsg(null), 3000);
                        }
                      }
                    });
                  }}
                  className="py-2 px-3 bg-zinc-900 dark:bg-zinc-800 hover:bg-black text-red-400 font-black text-[10px] uppercase rounded-xl transition cursor-pointer"
                >
                  Reset All to 0
                </button>
              </div>

              {/* Adjust Individual Customer Points */}
              <div className="pt-2 border-t border-red-200/50 dark:border-red-900/30 text-left space-y-1.5">
                <span className="text-[9px] font-bold text-zinc-500 uppercase block font-mono">Reset / Adjust Customer Points</span>
                <div className="flex gap-1.5">
                  <input
                    type="tel"
                    placeholder="Customer Mobile"
                    value={adminTargetPhone}
                    onChange={e => setAdminTargetPhone(e.target.value.replace(/[^0-9]/g, ''))}
                    className="flex-1 bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-lg border text-xs font-mono"
                  />
                  <input
                    type="number"
                    placeholder="Points (e.g. 0)"
                    value={adminTargetPoints}
                    onChange={e => setAdminTargetPoints(e.target.value)}
                    className="w-24 bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-lg border text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!adminTargetPhone) {
                        alert('Enter customer phone number');
                        return;
                      }
                      const pts = Number(adminTargetPoints || 0);
                      const ok = adjustUserReferralPoints(adminTargetPhone, pts);
                      if (ok) {
                        setAdminReferralStatusMsg(`Points for ${adminTargetPhone} set to ${pts}`);
                        setTimeout(() => setAdminReferralStatusMsg(null), 3000);
                      }
                    }}
                    className="px-2.5 py-1.5 bg-zinc-800 text-white rounded-lg text-[9.5px] font-bold cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 p-2.5 bg-slate-50 dark:bg-zinc-800/40 rounded-xl border border-slate-100 dark:border-zinc-800 text-[9.5px] text-zinc-500 dark:text-zinc-400 font-medium text-center">
              🔒 Referral point values and reset procedures are managed exclusively by authorized administrators.
            </div>
          )}
        </div>

        )}

        {/* APP APPEARANCE (LIGHT / DARK / SYSTEM) & ACCENT THEMES QUICK SETTINGS */}
        {activeSection === 'appearance' && (
        <>
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
            Color Mode (Light / Dark / System)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as const
            ).map((opt) => {
              const IconC = opt.icon;
              const selected = appearanceMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`appearance-mode-${opt.id}`}
                  onClick={() => handleSelectAppearance(opt.id)}
                  className={`py-2.5 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    selected
                      ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700'
                  }`}
                >
                  <IconC className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div id="quick-app-theme-settings" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Settings className={`w-5 h-5 ${currentTheme.textClass}`} />
              <div className="leading-tight">
                <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-widest">
                  App Theme Settings
                </h4>
                <p className="text-[9px] text-[#555a64] font-semibold dark:text-zinc-400">Custom Accent & Style Toggles</p>
              </div>
            </div>
            
            <span className={`text-[9.5px] font-black uppercase px-2.5 py-1 rounded-full ${currentTheme.lightBgClass} ${currentTheme.textClass} tracking-wide`}>
              {currentTheme.name}
            </span>
          </div>

          {/* Quick Accent Color Picker option */}
          <div className="space-y-2">
            <label className="block text-[10px] uppercase font-black text-zinc-400 tracking-wider">
              Change App Accent Color Theme
            </label>
            <p className="text-[9.5px] text-zinc-400 dark:text-zinc-500 leading-relaxed mb-3">
              Personalize the interface beyond signature orange. Choose a new core shade to refresh your dashboard, carts, and buttons.
            </p>
            
            {/* Swatch circle row */}
            <div className="flex flex-wrap items-center gap-3 py-1">
              {[
                { id: 'classic-orange', colorClass: 'bg-orange-500', label: 'Orange' },
                { id: 'forest-emerald', colorClass: 'bg-emerald-600', label: 'Emerald' },
                { id: 'ocean-blue', colorClass: 'bg-sky-500', label: 'Sky' },
                { id: 'crimson-spice', colorClass: 'bg-red-600', label: 'Crimson' },
                { id: 'royal-velvet', colorClass: 'bg-purple-600', label: 'Royal' },
                { id: 'midnight-noir', colorClass: 'bg-zinc-900 dark:bg-zinc-100', label: 'Noir' },
                { id: 'cyber-neon', colorClass: 'bg-violet-600', label: 'Neon' },
                { id: 'bubblegum-pop', colorClass: 'bg-fuchsia-500', label: 'Pop' },
              ].map((swatch) => {
                const isSelected = currentTheme.id === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => {
                      setThemeId(swatch.id);
                      setSelectedPreviewThemeId(swatch.id);
                    }}
                    className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 active:scale-90 cursor-pointer ${swatch.colorClass} ${
                      isSelected 
                        ? 'ring-4 ring-offset-2 ring-zinc-400 dark:ring-offset-zinc-900 scale-110 shadow-md' 
                        : 'opacity-70 hover:opacity-100 hover:scale-105'
                    }`}
                    title={swatch.label}
                  >
                    {isSelected && (
                      <Check className="w-4.5 h-4.5 text-white stroke-[3.5] drop-shadow-sm" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dark Mode Toggle inside settings option */}
          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                darkMode ? 'bg-amber-500/15 text-amber-400' : 'bg-slate-100 text-zinc-600'
              }`}>
                {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </div>
              <div className="space-y-0.5">
                <span className="text-[11px] font-extrabold text-zinc-800 dark:text-zinc-200 block uppercase tracking-wide">
                  Dark Mode Palette
                </span>
                <span className="text-[9.5px] text-zinc-400 dark:text-zinc-550 leading-snug block">
                  Toggle between bright crisp modes and dark night views.
                </span>
              </div>
            </div>
            
            <button
              type="button"
              id="settings-dark-mode-toggle"
              onClick={toggleDarkMode}
              aria-pressed={darkMode}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-extrabold flex items-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-95 shrink-0 ${
                darkMode
                  ? 'bg-orange-500/15 border-orange-500/40 text-orange-400 hover:bg-orange-500/25'
                  : 'bg-slate-100 border-slate-200 text-zinc-700 hover:bg-slate-200'
              }`}
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {darkMode ? (
                <>
                  <ToggleRight className="w-5 h-5" />
                  <span>Dark On</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-5 h-5" />
                  <span>Light On</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-zinc-800">
            <div className="space-y-0.5">
              <span className="text-[11px] font-extrabold text-zinc-800 dark:text-zinc-200 block uppercase tracking-wide">
                Slow Internet Mode (Save Data)
              </span>
              <span className="text-[9.5px] text-zinc-400 dark:text-zinc-550 leading-snug block">
                Loads lighter dish images and reduces background data use on weak connections.
              </span>
            </div>
            <button
              type="button"
              data-testid="settings-slow-internet-toggle"
              onClick={toggleSlowInternetMode}
              aria-pressed={slowInternetMode}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-extrabold flex items-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-95 shrink-0 ${
                slowInternetMode
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {slowInternetMode ? (
                <>
                  <ToggleRight className="w-5 h-5" />
                  <span>Data Saver On</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-5 h-5" />
                  <span>Standard</span>
                </>
              )}
            </button>
          </div>

          {/* Quick link button to advanced designer customizer */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                document.getElementById('app-theme-customizer')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`w-full py-2 bg-slate-50 dark:bg-zinc-850 hover:bg-slate-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-extrabold text-[10px] uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 border border-slate-100 dark:border-zinc-800 cursor-pointer`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500 animate-pulse" />
              <span>Explore 20 Curated Designer Themes</span>
            </button>
          </div>
        </div>

        {/* BEAUTIFUL TOP 20 APP THEMES SELECTOR */}
        <div id="app-theme-customizer" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className={`w-4.5 h-4.5 ${currentTheme.textClass}`} />
              <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-wider">
                Aura & Theme Customizer
              </h4>
            </div>
            <span className={`text-[9px] font-black uppercase px-2.5 py-0.75 rounded-full ${currentTheme.lightBgClass} ${currentTheme.textClass} tracking-wider shadow-2xs`}>
              Active: {currentTheme.name}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left side: Grid of themes */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-3.5">
              <p className="text-[10px] text-zinc-500 dark:text-zinc-450 leading-relaxed">
                Select from our <span className="font-extrabold text-zinc-700 dark:text-zinc-300">20 curated designer themes</span>. Tap on any theme card to load its primary solid palettes, brand accents and live visual rendering in the smartphone mock on the right before applying.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1.5">
                {themesList.map((theme) => {
                  const isSelectedForPreview = selectedPreviewThemeId === theme.id;
                  const isCurrentlyApplied = currentTheme.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() => setSelectedPreviewThemeId(theme.id)}
                      className={`group relative flex flex-col justify-between p-3.5 rounded-2xl border text-left cursor-pointer transition-all duration-300 ${
                        isSelectedForPreview 
                          ? `border-2 ${theme.borderClass} bg-slate-50/80 dark:bg-zinc-850/60 shadow-md scale-[1.01]` 
                          : 'border-slate-100 dark:border-zinc-800/80 hover:border-slate-350 dark:hover:border-zinc-700 hover:bg-slate-50/40 dark:hover:bg-zinc-850/10'
                      }`}
                    >
                      <div className="w-full space-y-3.5">
                        {/* Header: Name and Active Check */}
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`w-3 h-3 rounded-full bg-gradient-to-br ${theme.bgGradient} shrink-0`} />
                            <span className="text-[11px] font-extrabold text-zinc-900 dark:text-zinc-100 truncate tracking-tight">
                              {theme.name}
                            </span>
                          </div>
                          {isSelectedForPreview ? (
                            <div className={`p-0.5 rounded-full ${theme.bgClass} text-white`}>
                              <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                            </div>
                          ) : isCurrentlyApplied ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Currently Active" />
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border border-slate-200 dark:border-zinc-850 shrink-0" />
                          )}
                        </div>

                        {/* Description */}
                        <p className="text-[9px] text-zinc-450 dark:text-zinc-500 leading-normal line-clamp-2 h-7.5">
                          {theme.description}
                        </p>

                        {/* Rich Visual Palette Swatch Block */}
                        <div className="bg-slate-100/45 dark:bg-zinc-950/45 rounded-xl p-2.5 flex items-center justify-between border border-slate-100/60 dark:border-zinc-900/40 gap-2">
                          {/* Color dots */}
                          <div className="flex items-center gap-1 shrink-0">
                            <div 
                              className={`w-3.5 h-3.5 rounded-full ${theme.bgClass} shadow-xs`} 
                              title="Solid Accent"
                            />
                            <div 
                              className={`w-3.5 h-3.5 rounded-full border border-slate-200 dark:border-zinc-800 ${theme.lightBgClass}`} 
                              title="Light Backdrop"
                            />
                            <div 
                              className={`w-3.5 h-3.5 rounded-full bg-gradient-to-br ${theme.bgGradient}`} 
                              title="Linear Gradient"
                            />
                          </div>

                          {/* Micro components mock */}
                          <div className="flex items-center gap-1 shrink-0 scale-95 origin-right">
                            <span className={`text-[7px] font-black uppercase tracking-wider px-1 py-0.5 rounded-md ${theme.lightBgClass} ${theme.textClass}`}>
                              TAG
                            </span>
                            <div className={`h-2 w-5 rounded-md ${theme.bgClass}`} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right side: Sticky Live Preview frame */}
            <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-4 bg-slate-50/60 dark:bg-zinc-950/40 p-4.5 rounded-2xl border border-slate-150 dark:border-zinc-850 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Live Preview Overlay
                </span>
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                </div>
              </div>

              {/* Simulated Mobile Interface Frame */}
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-150 dark:border-zinc-800 shadow-md overflow-hidden relative">
                {/* Simulated Notch / Topbar */}
                <div className="bg-slate-50 dark:bg-zinc-850 border-b border-slate-100 dark:border-zinc-800/60 px-3.5 py-1.5 flex justify-between text-[8px] text-zinc-400 font-bold font-mono">
                  <span>9:41 AM</span>
                  <div className="flex gap-1 items-center">
                    <span>5G</span>
                    <div className="w-3.5 h-1.75 border border-zinc-400 rounded-xs flex items-center p-0.25">
                      <div className="bg-zinc-400 h-full w-2" />
                    </div>
                  </div>
                </div>

                {/* Simulated App Header */}
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-zinc-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[12px] font-black tracking-tight ${selectedPreviewTheme.textClass}`}>
                      nuvvo
                    </span>
                    <span className="w-1 h-1 rounded-full bg-red-500" />
                  </div>
                  <div className="flex items-center gap-2.5 text-zinc-400 dark:text-zinc-500">
                    <Search className="w-3.5 h-3.5 cursor-pointer" />
                    <div className="relative cursor-pointer">
                      <ShoppingBag className={`w-3.5 h-3.5 ${selectedPreviewTheme.textClass}`} />
                      <span className={`absolute -top-1 -right-1.5 text-[6.5px] font-bold text-white w-3 h-3 rounded-full flex items-center justify-center ${selectedPreviewTheme.bgClass} shadow-xs`}>
                        3
                      </span>
                    </div>
                  </div>
                </div>

                {/* Simulated Product Card Block */}
                <div className="p-3 space-y-3">
                  <div className="relative rounded-xl overflow-hidden h-28 bg-slate-50 dark:bg-zinc-850 flex items-center justify-center border border-slate-100 dark:border-zinc-800/60">
                    {/* Glowing Accent Gradient Background overlay */}
                    <div className={`absolute inset-0 bg-gradient-to-tr ${selectedPreviewTheme.bgGradient} opacity-[0.08]`} />
                    <span className="text-4xl select-none drop-shadow-md">🍔</span>
                    
                    {/* Mini Badge overlay */}
                    <span className={`absolute top-2.5 right-2.5 text-[7px] font-black px-2 py-0.5 rounded-full text-white tracking-wider shadow-xs ${selectedPreviewTheme.bgClass}`}>
                      FREE DEL
                    </span>
                  </div>

                  {/* Rating, Title, Description */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <h5 className="text-[11px] font-black text-zinc-900 dark:text-zinc-100 tracking-tight leading-tight">
                        Signature Spicy Tiffin
                      </h5>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        <span className="text-[8px] font-black text-zinc-600 dark:text-zinc-400">4.8</span>
                      </div>
                    </div>
                    <p className="text-[8.5px] text-zinc-400 dark:text-zinc-500 leading-normal line-clamp-1">
                      Steaming hot homecooked multi-grain organic curry recipe.
                    </p>
                  </div>

                  {/* Simulated Core Application Button */}
                  <button className={`w-full py-2 rounded-xl text-[9px] font-black uppercase tracking-wider text-white text-center shadow-sm select-none transition-all duration-300 ${selectedPreviewTheme.bgClass} ${selectedPreviewTheme.hoverBgClass}`}>
                    Add to Basket • $12.50
                  </button>
                </div>
              </div>

              {/* Persistent Apply Choice Panel */}
              <div className="pt-3 border-t border-slate-150 dark:border-zinc-800">
                <button
                  onClick={() => {
                    setThemeId(selectedPreviewThemeId);
                    setShowThemeAppliedMessage(true);
                    setTimeout(() => {
                      setShowThemeAppliedMessage(false);
                    }, 3000);
                  }}
                  className={`w-full py-2.5 rounded-xl text-[10px] font-black tracking-wider uppercase text-white shadow-md transition-all duration-300 transform active:scale-95 cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                    selectedPreviewTheme.bgClass
                  } ${selectedPreviewTheme.hoverBgClass}`}
                >
                  {currentTheme.id === selectedPreviewThemeId ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      Theme Active & Persisted
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                      Apply Theme: {selectedPreviewTheme.name}
                    </>
                  )}
                </button>

                <AnimatePresence>
                  {showThemeAppliedMessage && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="mt-2.5 text-center"
                    >
                      <p className={`text-[9.5px] font-black uppercase tracking-wider ${selectedPreviewTheme.textClass} flex items-center justify-center gap-1`}>
                        <CheckCircle className="w-3.5 h-3.5" /> Applied and Persisted Globally!
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
        </>
        )}

        {/* PUSH NOTIFICATIONS & ALERTS TOGGLES CARD */}
        {activeSection === 'notifications' && (
        <div id="push-notification-settings" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-2.5">
            <Settings className="w-4.5 h-4.5 text-orange-500" />
            <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-wider">
              Alert Preferences
            </h4>
          </div>

          <div className="space-y-4">
            {/* Permission status warning/info */}
            <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <span className="text-[11px] font-extrabold text-zinc-900 dark:text-zinc-100 block uppercase tracking-wide">
                  Browser Push Permissions
                </span>
                <span className="text-[9.5px] text-zinc-400 dark:text-zinc-550 leading-snug block">
                  Enables background alerts when your app is minimized.
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {notificationPermission === 'granted' ? (
                  <span className="text-[9.5px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 font-mono font-black px-2.5 py-1 rounded-full border border-emerald-100/30">
                    🟢 ACTIVE
                  </span>
                ) : notificationPermission === 'denied' ? (
                  <button
                    type="button"
                    onClick={() => {
                      alert("Push Notifications are blocked in your browser. Please click the padlock icon in your URL address bar to enable notifications for this page.");
                    }}
                    className="text-[9.5px] bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 font-mono font-black px-2.5 py-1 rounded-full border border-red-100/30 hover:bg-red-100 cursor-pointer transition-colors"
                  >
                    🚫 BLOCKED ℹ️
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await requestNotificationPermission();
                    }}
                    className="text-[9.5px] bg-orange-100 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 font-mono font-black px-3 py-1 rounded-full border border-orange-200 hover:bg-orange-200 cursor-pointer transition-all active:scale-95 animate-pulse"
                  >
                    ⚡ REQUEST
                  </button>
                )}
              </div>
            </div>

            {/* Toggle 1: Order Updates */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block">
                  Order Status Updates
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-snug block">
                  Receive instant push chime notifications for accepted, preparing, dispatcher picked up, and delivered states.
                </span>
              </div>
              <button
                type="button"
                id="toggle-order-updates-btn"
                onClick={async () => {
                  const nextVal = !orderUpdatesEnabled;
                  setOrderUpdatesEnabled(nextVal);
                  if (nextVal && notificationPermission !== 'granted') {
                    await requestNotificationPermission();
                  }
                }}
                className="focus:outline-none shrink-0 cursor-pointer pt-0.5 transition-transform active:scale-95"
              >
                {orderUpdatesEnabled ? (
                  <ToggleRight id="toggle-order-updates-on" className="w-11 h-7 text-orange-500" />
                ) : (
                  <ToggleLeft id="toggle-order-updates-off" className="w-11 h-7 text-zinc-300 dark:text-zinc-700" />
                )}
              </button>
            </div>

            {/* Toggle 2: Promotional Alerts */}
            <div className="flex items-start justify-between gap-3 pt-1 border-t border-slate-100/50 dark:border-zinc-800/40">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block mt-2">
                  Promotional Alerts
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-snug block">
                  Get real-time notification alerts regarding Chirala beach resort flash deals, active coupon codes, and meal combo offers.
                </span>
              </div>
              <button
                type="button"
                id="toggle-promo-alerts-btn"
                onClick={async () => {
                  const nextVal = !promotionalAlertsEnabled;
                  setPromotionalAlertsEnabled(nextVal);
                  if (nextVal && notificationPermission !== 'granted') {
                    await requestNotificationPermission();
                  }
                }}
                className="focus:outline-none shrink-0 cursor-pointer pt-2.5 transition-transform active:scale-95"
              >
                {promotionalAlertsEnabled ? (
                  <ToggleRight id="toggle-promo-alerts-on" className="w-11 h-7 text-orange-500" />
                ) : (
                  <ToggleLeft id="toggle-promo-alerts-off" className="w-11 h-7 text-zinc-300 dark:text-zinc-700" />
                )}
              </button>
            </div>

            {/* Toggle 3: Delivery Updates */}
            <div className="flex items-start justify-between gap-3 pt-1 border-t border-slate-100/50 dark:border-zinc-800/40">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 block mt-2">
                  Delivery Updates
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-snug block">
                  Receive real-time push notes of rider assignment details, order picked up, and proximity alerts when approaching.
                </span>
              </div>
              <button
                type="button"
                id="toggle-delivery-updates-btn"
                onClick={async () => {
                  const nextVal = !deliveryUpdatesEnabled;
                  setDeliveryUpdatesEnabled(nextVal);
                  if (nextVal && notificationPermission !== 'granted') {
                    await requestNotificationPermission();
                  }
                }}
                className="focus:outline-none shrink-0 cursor-pointer pt-2.5 transition-transform active:scale-95"
              >
                {deliveryUpdatesEnabled ? (
                  <ToggleRight id="toggle-delivery-updates-on" className="w-11 h-7 text-orange-500" />
                ) : (
                  <ToggleLeft id="toggle-delivery-updates-off" className="w-11 h-7 text-zinc-300 dark:text-zinc-700" />
                )}
              </button>
            </div>
          </div>
        </div>
        )}

        {activeSection === 'orders' && (
          <div className="space-y-4">
            <OrderHistory />
          </div>
        )}

        {/* PAYMENT METHOD (COD PRESERVED) & TAX INVOICES HUB */}
        {(activeSection === 'payment' || activeSection === 'orders') && (
          <div className="space-y-4">
            {activeSection === 'payment' && (
              <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                    <Banknote className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                      Cash on Delivery (COD) — Active Default
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Pay securely in cash when your fresh food arrives at your doorstep.
                    </p>
                  </div>
                </div>
              </div>
            )}
        <div id="customer-payment-invoices-workspace" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 dark:border-zinc-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-orange-500" />
              <div>
                <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase">
                  Payment Invoices Hub
                </h4>
                <p className="text-[9.5px] text-zinc-400 font-semibold dark:text-zinc-400">Verify GST, itemized billing, and download official receipts</p>
              </div>
            </div>
            <span className="text-[8.5px] font-mono bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 border border-orange-100/50 px-2 py-0.5 rounded font-black tracking-wider uppercase">
              Tax Compliant
            </span>
          </div>

          {/* Invoice search & Admin Receipt Management controls */}
          {orders.length > 0 && (
            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by Order ID or restaurant..."
                  value={invoiceSearchQuery}
                  onChange={(e) => {
                    setInvoiceSearchQuery(e.target.value);
                    setInvoicePage(1);
                  }}
                  className="w-full text-[10.5px] pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100 focus:outline-none focus:border-orange-500 transition-all font-medium placeholder-zinc-400"
                />
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                {invoiceSearchQuery && (
                  <button
                    onClick={() => {
                      setInvoiceSearchQuery('');
                      setInvoicePage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-650 text-[10px] font-bold"
                  >
                    Clear
                  </button>
                )}
              </div>

              {isAuthorizedAdmin && isAdmin && isAdminRole(user?.role) && (() => {
                const scopedOrders = orders.filter(o =>
                  showArchivedInvoices ? Boolean(o.receiptArchived) : !o.receiptArchived
                );
                const matchingAdminOrders = scopedOrders.filter(o => {
                  const search = invoiceSearchQuery.toLowerCase();
                  if (!search) return true;
                  const oId = o.id.toLowerCase();
                  const firstItem = o.items?.[0]?.foodItem?.name?.toLowerCase() || '';
                  const cust = (o.customerName || '').toLowerCase();
                  return oId.includes(search) || firstItem.includes(search) || cust.includes(search);
                });
                const runBulkInvoiceAction = (targetIds: string[], isAll: boolean) => {
                  if (targetIds.length === 0) return;
                  if (!hasActiveAdminJwtSession()) {
                    setInvoiceActionFeedback({
                      type: 'error',
                      text: 'Unauthorized: Active Admin session required.'
                    });
                    return;
                  }
                  const count = targetIds.length;
                  requestAdminSaveConfirmation({
                    title: showArchivedInvoices
                      ? (isAll ? `Restore All ${count} Receipts` : `Restore ${count} Archived Receipts`)
                      : (isAll ? `Delete All ${count} Receipts` : `Delete ${count} Selected Receipts`),
                    itemType: showArchivedInvoices ? 'Receipt Restore' : 'Receipt Archival',
                    actionVariant: showArchivedInvoices ? 'save' : 'delete',
                    confirmLabel: showArchivedInvoices
                      ? (isAll ? `Restore All (${count})` : `Restore ${count} Receipts`)
                      : (isAll ? `Delete All (${count})` : `Delete ${count} Receipts`),
                    description: showArchivedInvoices
                      ? 'Restore the selected archived receipts to the active list?'
                      : 'Reversibly archive receipts across all matching pages while preserving all original orders, payment records, revenue totals, and financial history.',
                    onConfirm: async () => {
                      setInvoiceActionBusy(true);
                      setInvoiceActionFeedback(null);
                      const res = showArchivedInvoices
                        ? await restoreOrderReceipts(targetIds)
                        : await archiveOrderReceipts(targetIds);
                      setInvoiceActionBusy(false);
                      if (!res.success) {
                        setInvoiceActionFeedback({
                          type: 'error',
                          text: res.error || 'Unable to update selected receipts.'
                        });
                        return;
                      }
                      const processedSet = new Set(targetIds);
                      setSelectedInvoiceIds(prev => prev.filter(id => !processedSet.has(id)));
                      setInvoiceSelectMode(false);
                      setInvoiceActionFeedback({
                        type: 'success',
                        text: showArchivedInvoices
                          ? `${count} archived receipt(s) restored.`
                          : `${count} receipt(s) archived reversibly. Original orders & revenue preserved.`
                      });
                    }
                  });
                };

                return (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={invoiceActionBusy}
                        onClick={() => {
                          setShowArchivedInvoices(prev => !prev);
                          setInvoiceSelectMode(false);
                          setSelectedInvoiceIds([]);
                          setInvoicePage(1);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                          showArchivedInvoices
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                            : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {showArchivedInvoices ? 'Viewing Archived' : `Archived (${orders.filter(o => o.receiptArchived).length})`}
                      </button>

                      {matchingAdminOrders.length > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={invoiceActionBusy}
                            onClick={() => {
                              setInvoiceSelectMode(true);
                              setSelectedInvoiceIds(matchingAdminOrders.map(o => o.id));
                            }}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-900/50 cursor-pointer"
                          >
                            Select All ({matchingAdminOrders.length})
                          </button>

                          {selectedInvoiceIds.length > 0 && (
                            <button
                              type="button"
                              disabled={invoiceActionBusy}
                              onClick={() => {
                                setSelectedInvoiceIds([]);
                                setInvoiceSelectMode(false);
                              }}
                              className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                            >
                              Deselect ({selectedInvoiceIds.length})
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={invoiceActionBusy}
                            onClick={() => {
                              if (invoiceSelectMode) {
                                setInvoiceSelectMode(false);
                                setSelectedInvoiceIds([]);
                              } else {
                                setInvoiceSelectMode(true);
                              }
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-black transition cursor-pointer inline-flex items-center gap-1 ${
                              invoiceSelectMode
                                ? 'bg-orange-500 text-white'
                                : 'bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                            }`}
                          >
                            <CheckSquare className="w-3 h-3" />
                            <span>{invoiceSelectMode ? 'Done' : 'Pick'}</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedInvoiceIds.length > 0 && (
                        <button
                          type="button"
                          disabled={invoiceActionBusy}
                          onClick={() => runBulkInvoiceAction(selectedInvoiceIds, false)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black text-white transition cursor-pointer inline-flex items-center gap-1 ${
                            showArchivedInvoices ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                          }`}
                        >
                          {showArchivedInvoices ? <RotateCcw className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                          <span>
                            {showArchivedInvoices
                              ? `Restore Selected (${selectedInvoiceIds.length})`
                              : `Delete Selected (${selectedInvoiceIds.length})`}
                          </span>
                        </button>
                      )}

                      {matchingAdminOrders.length > 0 && (
                        <button
                          type="button"
                          disabled={invoiceActionBusy}
                          onClick={() => runBulkInvoiceAction(matchingAdminOrders.map(o => o.id), true)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer inline-flex items-center gap-1 border ${
                            showArchivedInvoices
                              ? 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border-emerald-200'
                              : 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border-rose-200'
                          }`}
                        >
                          {showArchivedInvoices ? <RotateCcw className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                          <span>
                            {showArchivedInvoices
                              ? `Restore All (${matchingAdminOrders.length})`
                              : `Delete All Receipts (${matchingAdminOrders.length})`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {invoiceActionFeedback && (
                <div
                  role="alert"
                  className={`p-2.5 rounded-xl text-[10.5px] font-semibold flex items-start gap-1.5 border ${
                    invoiceActionFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{invoiceActionFeedback.text}</span>
                </div>
              )}
            </div>
          )}

          {/* Invoices list (strictly scoped to current customer unless authorized Admin) */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {(() => {
              const ownedOrders = orders.filter(o => {
                if (isAuthorizedAdmin && isAdmin && isAdminRole(user?.role)) {
                  return showArchivedInvoices ? Boolean(o.receiptArchived) : !o.receiptArchived;
                }
                if (o.receiptArchived) return false;
                if (o.customerId && user?.id) return o.customerId === user.id;
                return Boolean(user?.phone && o.customerPhone === user.phone);
              });

              if (ownedOrders.length === 0) {
                return (
                  <div className="py-6 text-center text-zinc-400">
                    <Receipt className="w-8 h-8 text-zinc-300 mx-auto mb-1.5" />
                    <p className="text-[10.5px] font-medium">
                      {showArchivedInvoices ? 'No archived receipts found.' : 'No orders found to generate tax invoices.'}
                    </p>
                  </div>
                );
              }

              const filteredOrders = ownedOrders.filter(o => {
                const search = invoiceSearchQuery.toLowerCase();
                const oId = o.id.toLowerCase();
                const firstItem = o.items?.[0]?.foodItem?.name?.toLowerCase() || '';
                const cust = (o.customerName || '').toLowerCase();
                return oId.includes(search) || firstItem.includes(search) || cust.includes(search);
              });

              if (filteredOrders.length === 0) {
                return (
                  <p className="text-zinc-400 text-center py-4 text-[10px]">No matching order invoices found.</p>
                );
              }

              const pageSize = 10;
              const totalInvPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
              const safeInvPage = Math.min(invoicePage, totalInvPages);
              const pagedOrders = filteredOrders.slice((safeInvPage - 1) * pageSize, safeInvPage * pageSize);

              return (
                <>
                  {pagedOrders.map((order) => {
                const itemNames = (Array.isArray(order.items) ? order.items : []).map(i => `${i?.foodItem?.name || (i as any)?.name || 'Item'} x${i?.quantity || 1}`).join(', ');
                const formattedDate = new Date(order.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
                const isPaid = order.status !== 'cancelled';
                const displayAmount = order.finalAmount ?? (order as any).totalAmount ?? 0;
                const isAdminManager = Boolean(isAuthorizedAdmin && isAdmin && isAdminRole(user?.role));
                const isChecked = selectedInvoiceIds.includes(order.id);
                const invTag = `#INV-${order.id.slice(-6).toUpperCase()}`;
                
                return (
                  <div 
                    key={order.id} 
                    className="p-3 bg-slate-50/60 dark:bg-zinc-900/60 border border-slate-100 dark:border-zinc-800/80 rounded-2xl flex items-center justify-between gap-3 hover:border-orange-500/30 transition-all"
                  >
                    {isAdminManager && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedInvoiceIds(prev =>
                            prev.includes(order.id) ? prev.filter(id => id !== order.id) : [...prev, order.id]
                          )
                        }
                        className="text-orange-600 shrink-0 cursor-pointer"
                        aria-label={`Select receipt ${invTag}`}
                      >
                        {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-zinc-400" />}
                      </button>
                    )}

                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-[10.5px] text-zinc-850 dark:text-zinc-150 font-mono">
                          {invTag}
                        </span>
                        <span className={`text-[8px] font-extrabold px-1.5 py-0.2 rounded uppercase font-mono tracking-wider ${
                          isPaid 
                            ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100/40' 
                            : 'bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 border border-red-100/40'
                        }`}>
                          {isPaid ? 'PAID' : 'CANCELLED'}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-zinc-450 dark:text-zinc-400 truncate font-semibold">
                        {itemNames}
                      </p>
                      <span className="text-[8.5px] text-zinc-400 font-medium block">
                        Placed on {formattedDate} • via {order.paymentMethod}
                      </span>
                    </div>

                    <div className="text-right shrink-0 space-y-1.5">
                      <span className="font-black text-[11.5px] text-zinc-900 dark:text-zinc-50 font-mono block">
                        ₹{displayAmount}
                      </span>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoiceOrder(order)}
                          className="bg-orange-500 hover:bg-orange-600 text-white font-black text-[9.5px] px-2.5 py-1 rounded-lg uppercase tracking-wider transition-all cursor-pointer shadow-xs"
                        >
                          Receipt 🧾
                        </button>
                        {isAdminManager && (
                          <button
                            type="button"
                            disabled={invoiceActionBusy}
                            onClick={() => {
                              if (!hasActiveAdminJwtSession()) {
                                setInvoiceActionFeedback({
                                  type: 'error',
                                  text: 'Unauthorized: Active Admin session required.'
                                });
                                return;
                              }
                              requestAdminSaveConfirmation({
                                title: showArchivedInvoices ? `Restore Receipt ${invTag}` : `Delete Receipt ${invTag}`,
                                itemType: showArchivedInvoices ? 'Receipt Restore' : 'Receipt Archival',
                                actionVariant: showArchivedInvoices ? 'save' : 'delete',
                                confirmLabel: showArchivedInvoices ? 'Restore Receipt' : 'Delete Receipt',
                                description: showArchivedInvoices
                                  ? `Restore archived receipt ${invTag} back to active receipts?`
                                  : `Reversibly archive receipt ${invTag}? Original order, payment record, revenue totals, and financial history remain intact.`,
                                onConfirm: async () => {
                                  setInvoiceActionBusy(true);
                                  setInvoiceActionFeedback(null);
                                  const res = showArchivedInvoices
                                    ? await restoreOrderReceipts([order.id])
                                    : await archiveOrderReceipts([order.id]);
                                  setInvoiceActionBusy(false);
                                  if (!res.success) {
                                    setInvoiceActionFeedback({
                                      type: 'error',
                                      text: res.error || 'Unable to update receipt.'
                                    });
                                    return;
                                  }
                                  setInvoiceActionFeedback({
                                    type: 'success',
                                    text: showArchivedInvoices
                                      ? `Receipt ${invTag} restored.`
                                      : `Receipt ${invTag} archived reversibly.`
                                  });
                                }
                              });
                            }}
                            className={`font-black text-[9.5px] px-2 py-1 rounded-lg uppercase tracking-wider transition-all cursor-pointer ${
                              showArchivedInvoices
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-rose-500/10 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 dark:border-rose-900/40'
                            }`}
                            title={showArchivedInvoices ? 'Restore Receipt' : 'Delete / Archive Receipt'}
                          >
                            {showArchivedInvoices ? 'Restore' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
                  {totalInvPages > 1 && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800 text-[10px] font-bold text-zinc-500">
                      <span className="tabular-nums">
                        Page {safeInvPage} of {totalInvPages} ({filteredOrders.length} receipts)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safeInvPage <= 1}
                          onClick={() => setInvoicePage(p => Math.max(1, p - 1))}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={safeInvPage >= totalInvPages}
                          onClick={() => setInvoicePage(p => Math.min(totalInvPages, p + 1))}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
        </div>
        )}

        {/* PORTAL NAVIGATION BRIDGES, SUPER ADMIN & VENDOR HUB */}
        {activeSection === 'partner' && (
        <div className="space-y-4">
        {/* LOGISTICS BRIDGE HUB */}
        <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-3">
          <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1">
            <Settings className="w-4 h-4 text-orange-500" /> Portal Navigation Bridges
          </h4>
          <p className="text-[10px] text-zinc-400 leading-snug">Explore partner opportunities and other sections of the Nuvvo Ecosystem below:</p>
          
          <div className={`${isAuthorizedAdmin ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'} grid gap-2 text-center text-xs`}>
            <button 
              onClick={() => setCurrentPage('partner')}
              className="p-3 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-600 rounded-2xl font-black uppercase tracking-wider text-[9px] cursor-pointer transition active:scale-95"
            >
              🏍️ Partner
            </button>
            
            <button 
              onClick={() => setCurrentPage('franchise')}
              className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-100 text-amber-600 rounded-2xl font-black uppercase tracking-wider text-[9px] cursor-pointer transition active:scale-95"
            >
              🌴 Franchise
            </button>

            {isAuthorizedAdmin && (
              <button 
                onClick={() => setCurrentPage(isSuperAdminCell ? 'super-admin' : 'admin')}
                className="p-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black uppercase tracking-wider text-[9px] cursor-pointer shadow-xs transition active:scale-95 flex items-center justify-center gap-1"
              >
                <span>👑</span>
                <span>{isSuperAdminCell ? 'Super Admin' : 'Admin'}</span>
              </button>
            )}
          </div>
        </div>

        {/* UNIFIED SUPER ADMIN CONTROL CENTER */}
        {isAuthorizedAdmin && (
          <div id="settings-admin-master-hub" className="bg-gradient-to-r from-red-500/10 via-rose-500/10 to-amber-500/10 border-2 border-red-500/30 dark:border-red-500/20 rounded-3xl p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400" />
                <div>
                  <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase">
                    {isSuperAdminCell ? 'Unified Super Admin Control Center' : 'Admin Control Center'}
                  </h4>
                  <p className="text-[9px] text-zinc-400 font-mono">AUTHORIZED ROLE: {user?.role || 'Administrator'}</p>
                </div>
              </div>
              <span className="text-[8.5px] bg-red-600 text-white font-mono font-black px-2 py-0.5 rounded-full uppercase">
                Active Clearance
              </span>
            </div>

            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-snug">
              Access all Nuvvo restaurants, menus, orders, business controls, reports, payments, WhatsApp alerts, and system settings in one unified dashboard.
            </p>

            <button 
              onClick={() => setCurrentPage(isSuperAdminCell ? 'super-admin' : 'admin')}
              className="w-full p-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black uppercase tracking-wider text-xs cursor-pointer shadow-xs transition active:scale-95 flex items-center justify-center gap-2"
            >
              <span className="text-base">👑</span>
              <span>{isSuperAdminCell ? 'Open Super Admin Dashboard' : 'Open Admin Portal'}</span>
            </button>
          </div>
        )}

        {/* RESTAURANT & MENU MANAGEMENT (SUPER ADMIN ONLY) */}
        {isSuperAdminCell && (
          <AdminCatalogManager />
        )}

        {/* VENDOR SELF-REGISTRATION & PARTNER MANAGEMENT */}
        <div id="vendor-onboarding-hub" className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b pb-2">
            <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5">
              🏪 Partner Vendor Hub
            </h4>
            <span className="text-[9px] bg-red-550/10 text-red-600 px-2 py-0.5 rounded font-black font-mono">CHIRALA REGION</span>
          </div>

          {myRestaurants.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Your Registered Businesses ({myRestaurants.length})</p>
              <div className="space-y-2">
                {myRestaurants.map(myRest => {
                  const isApproved = myRest.isApproved !== false;
                  const isActive = myRest.isActive !== false;
                  
                  return (
                    <div key={myRest.id} className="p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-2 text-xs">
                      <div className="flex justify-between items-start">
                        <div>
                          <h5 className="font-extrabold text-zinc-90 w-max">{myRest.name}</h5>
                          <p className="text-[9.5px] text-zinc-400 mt-0.5">{myRest.businessType || 'Family'} • {(Array.isArray(myRest?.cuisines) ? myRest.cuisines : []).slice(0,2).join(', ')}</p>
                        </div>
                        <span className={`text-[8.5px] px-2 py-0.5 rounded font-extrabold uppercase ${
                          isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700 animate-pulse'
                        }`}>
                          {isApproved ? 'Approved' : 'Pending Rev'}
                        </span>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t text-[10px]">
                        <span className="text-zinc-450">
                          Active State: <strong className={isActive ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-400"}>{isActive ? 'LIVE IN CHIRALA' : 'SLEEPING / SWEEP'}</strong>
                        </span>
                        
                        {isApproved ? (
                          <button 
                            onClick={() => toggleRestaurantActiveStatus(myRest.id)}
                            className={`px-3 py-1 rounded-xl font-bold uppercase text-[9.5px] cursor-pointer transition ${
                              isActive 
                                ? 'bg-rose-550/10 text-rose-600 border border-rose-500/25 hover:bg-rose-500/20' 
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {isActive ? 'Go Offline' : 'Go Live'}
                          </button>
                        ) : (
                          <span className="text-[9px] text-zinc-400 italic">Locked until auto-approved by Admin</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!showRegForm ? (
            <div className="space-y-2 text-center pb-1">
              <p className="text-[10px] text-zinc-400 leading-relaxed">Own a restaurant, meals venue, fast food stall, sweet shop or resort in Chirala? Submit an onboarding application in seconds!</p>
              <button 
                onClick={() => setShowRegForm(true)}
                className="w-full bg-orange-500 hover:bg-orange-650 text-white font-black py-2.5 rounded-xl uppercase text-[10.5px] tracking-wide hover:scale-[1.01] active:scale-[0.99] transition cursor-pointer"
              >
                Onboard Your Restaurant Partner
              </button>
            </div>
          ) : (
            <form onSubmit={handleSelfRegister} className="space-y-3 pt-1 border-t text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9.5px] font-bold text-zinc-400 mb-0.5">Business Name *</label>
                  <input 
                    type="text" 
                    required 
                    placeholder="e.g. Chirala Biryani Club"
                    value={partnerName}
                    onChange={e => setPartnerName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[9.5px] font-bold text-zinc-400 mb-0.5">Primary Category *</label>
                  <select 
                    value={partnerType}
                    onChange={e => setPartnerType(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border font-bold"
                  >
                    <option value="Family">Family Multi-Cuisine</option>
                    <option value="Biryani & Mandi">Biryani & Mandi</option>
                    <option value="Fast Food">Fast Food & Snacks</option>
                    <option value="Meals & Tiffins">Andhra Meals & Tiffins</option>
                    <option value="Desserts & Bakery">Desserts & Cakes</option>
                    <option value="Juices & Cafe">Juice & Coffee Shop</option>
                    <option value="Seafood">Seafood Junction</option>
                    <option value="Hotel & Resort">Hotels & Resorts</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9.5px] font-bold text-zinc-400 mb-0.5">Estimated Cost for Two (₹)</label>
                  <input 
                    type="number" 
                    placeholder="e.g. 250"
                    value={partnerCost}
                    onChange={e => setPartnerCost(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[9.5px] font-bold text-zinc-400 mb-0.5">Linked Mobile Phone</label>
                  <input 
                    type="text" 
                    disabled 
                    value={user?.phone || 'Guest Phone'}
                    className="w-full bg-slate-100 dark:bg-zinc-800 text-zinc-400 tracking-wide p-2 rounded-lg border font-mono font-bold cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-zinc-400 mb-0.5">Cuisines Offered (comma separated)</label>
                <input 
                  type="text" 
                  placeholder="e.g. Biryani, Mandi, Chinese, South Indian"
                  value={partnerCuisines}
                  onChange={e => setPartnerCuisines(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-zinc-400 mb-1">Business Image (Upload Photo)</label>
                <div className="space-y-2">
                  {partnerImage ? (
                    <div className="relative w-full h-28 bg-slate-50 dark:bg-zinc-850 rounded-xl overflow-hidden border flex items-center justify-center">
                      <img 
                        src={partnerImage} 
                        alt="Venue Preview" 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => setPartnerImage('')}
                        className="absolute top-2 right-2 p-1 bg-rose-600 text-white rounded-full hover:bg-rose-700 transition shadow-md cursor-pointer"
                      >
                        <Trash className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition">
                      <div className="flex flex-col items-center justify-center text-center px-4">
                        <Upload className="w-5 h-5 text-orange-500 mb-1" />
                        <p className="text-[10px] font-extrabold text-zinc-700 dark:text-zinc-300 uppercase tracking-tight">Upload Hotel/Restaurant JPG/PNG</p>
                        <p className="text-[8.5px] text-zinc-400">Tap to browse files</p>
                      </div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              if (typeof reader.result === 'string') {
                                setPartnerImage(reader.result);
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-1 font-sans">
                <button 
                  type="button" 
                  onClick={() => setShowRegForm(false)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-zinc-800 text-zinc-650 hover:bg-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-1.5 bg-orange-500 hover:bg-orange-650 text-white rounded-lg font-black uppercase cursor-pointer"
                >
                  Submit Request
                </button>
              </div>
            </form>
          )}
        </div>
        </div>
        )}

        {/* SECURE SAVED PAYMENTS WORKSPACE (Only inside Payment section when needed) */}
        {false && (
        <div id="saved-payments-workspace" className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b pb-2">
            <div>
              <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-orange-500" /> Saved Payments
              </h4>
              <p className="text-[9px] text-zinc-400 font-bold uppercase mt-0.5">Secure card & UPI vault</p>
            </div>

            <div className="flex gap-1.5">
              <button 
                onClick={() => setShowPayForm(showPayForm === 'card' ? null : 'card')}
                className="text-[9.5px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-850 dark:hover:bg-zinc-805 text-zinc-800 dark:text-zinc-150 font-black px-2.5 py-1 rounded-xl uppercase tracking-wider flex items-center gap-1 cursor-pointer transition"
              >
                <Plus className="w-2.5 h-2.5" /> Card
              </button>
              <button 
                onClick={() => setShowPayForm(showPayForm === 'upi' ? null : 'upi')}
                className="text-[9.5px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-850 dark:hover:bg-zinc-805 text-zinc-800 dark:text-zinc-150 font-black px-2.5 py-1 rounded-xl uppercase tracking-wider flex items-center gap-1 cursor-pointer transition"
              >
                <Plus className="w-2.5 h-2.5" /> UPI
              </button>
            </div>
          </div>

          {/* CARD FORM */}
          {showPayForm === 'card' && (
            <form onSubmit={handleSaveCard} className="p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-150/75 dark:border-zinc-805 space-y-3.5 text-xs animate-fadeIn">
              <div className="flex justify-between items-center">
                <span className="font-extrabold text-zinc-800 dark:text-zinc-200 uppercase text-[9.5px] tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-500" /> Secure Card Tokenizer
                </span>
                <button 
                  type="button" 
                  onClick={() => setShowPayForm(null)}
                  className="p-1 bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-full transition cursor-pointer"
                >
                  <X className="w-3 h-3 text-zinc-500" />
                </button>
              </div>

              <div className="space-y-2 text-left">
                <div>
                  <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">Cardholder Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. AMIT KUMAR" 
                    value={cardHolder} 
                    onChange={e => setCardHolder(e.target.value.toUpperCase())} 
                    className="w-full bg-white dark:bg-zinc-900 border p-2 rounded-xl text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">Card Number (16-Digit)</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      placeholder="4111 2222 3333 4444" 
                      value={cardNumber} 
                      onChange={handleCardNumberChange} 
                      className="w-full bg-white dark:bg-zinc-900 border p-2 pr-12 rounded-xl font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-black px-1.5 py-0.5 rounded border uppercase bg-slate-50 dark:bg-zinc-800 border-zinc-200 text-zinc-700 dark:text-zinc-250">
                      {cardBrand}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">Expiry Date</label>
                    <input 
                      type="text" 
                      placeholder="MM/YY" 
                      value={cardExpiry} 
                      onChange={e => setCardExpiry(formatExpiry(e.target.value))} 
                      className="w-full bg-white dark:bg-zinc-900 border p-2 text-center rounded-xl font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">Security Code (CVV)</label>
                    <input 
                      type="password" 
                      maxLength={4}
                      placeholder="•••" 
                      value={cardCvv} 
                      onChange={e => setCardCvv(e.target.value.replace(/[^0-9]/g, ''))} 
                      className="w-full bg-white dark:bg-zinc-900 border p-2 text-center rounded-xl font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
              </div>

              <button 
                type="submit"
                className="w-full bg-orange-500 hover:bg-orange-650 text-white font-black py-2.5 rounded-xl uppercase tracking-wider text-[9.5px]"
              >
                🔒 Secure and Save Card
              </button>
            </form>
          )}

          {/* UPI FORM */}
          {showPayForm === 'upi' && (
            <form onSubmit={handleSaveUPI} className="p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-150/75 dark:border-zinc-805 space-y-3.5 text-xs animate-fadeIn">
              <div className="flex justify-between items-center">
                <span className="font-extrabold text-zinc-800 dark:text-zinc-200 uppercase text-[9.5px] tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-500" /> Link UPI ID Account
                </span>
                <button 
                  type="button" 
                  onClick={() => setShowPayForm(null)}
                  className="p-1 bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-full transition cursor-pointer"
                >
                  <X className="w-3 h-3 text-zinc-500" />
                </button>
              </div>

              <div className="space-y-2 text-left">
                <div>
                  <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">Account Label</label>
                  <input 
                    type="text" 
                    placeholder="e.g. My GPay, Business UPI" 
                    value={upiLabel} 
                    onChange={e => setUpiLabel(e.target.value)} 
                    className="w-full bg-white dark:bg-zinc-900 border p-2 rounded-xl text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">VPA / UPI ID Input</label>
                  <input 
                    type="text" 
                    placeholder="e.g. yourname@okhdfcbank" 
                    value={upiIdInput} 
                    onChange={e => setUpiIdInput(e.target.value)} 
                    className="w-full bg-white dark:bg-zinc-900 border p-2 rounded-xl font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-[8.5px] uppercase font-bold text-zinc-400 mb-1">Select UPI App Handle</label>
                  <div className="grid grid-cols-3 gap-1.5 text-[9px] font-black uppercase text-center">
                    {(['GPAY', 'PHONEPE', 'PAYTM', 'BHIM', 'OTHER'] as const).map(p => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setUpiProvider(p)}
                        className={`py-1.5 border rounded-lg transition-all cursor-pointer ${
                          upiProvider === p 
                            ? 'bg-orange-500 text-white border-orange-500' 
                            : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-350 hover:bg-slate-50'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button 
                type="submit"
                className="w-full bg-orange-500 hover:bg-orange-650 text-white font-black py-2.5 rounded-xl uppercase tracking-wider text-[9.5px]"
              >
                ⚡ Securely Register UPI ID
              </button>
            </form>
          )}

          {/* LIST SAVED METHODS */}
          <div className="space-y-4">
            
            {/* Cards Block */}
            <div className="space-y-2">
              <span className="text-[8.5px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                💳 Saved Cards ({savedCards.length})
              </span>
              
              {savedCards.length === 0 ? (
                <div className="text-center p-3.5 border border-dashed rounded-2xl bg-slate-50/50 dark:bg-zinc-950/20 text-zinc-400 text-[10px]">
                  No cards saved in your secure wallet yet. Add card for lightning-fast premium checkout!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {savedCards.map(card => {
                    // Pick credit card skin according to brand
                    let skin = 'bg-gradient-to-tr from-slate-900 to-slate-800 text-white';
                    if (card.cardBrand === 'Visa') skin = 'bg-gradient-to-br from-blue-900 via-blue-805 to-sky-905 text-white';
                    else if (card.cardBrand === 'Mastercard') skin = 'bg-gradient-to-br from-orange-600 via-yellow-600 to-red-650 text-white';
                    else if (card.cardBrand === 'RuPay') skin = 'bg-gradient-to-tr from-emerald-800 via-emerald-700 to-teal-850 text-white';
                    else if (card.cardBrand === 'Amex') skin = 'bg-gradient-to-br from-zinc-900 via-yellow-950/80 to-stone-900 border border-yellow-600/30 text-yellow-100';

                    return (
                      <div key={card.id} className={`p-4 rounded-2xl h-28 relative flex flex-col justify-between overflow-hidden shadow-sm transition hover:shadow-md ${skin}`}>
                        <div className="absolute right-0 top-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
                        
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10.5px] font-black uppercase tracking-wider block opacity-90">{card.cardBrand}</span>
                            <span className="text-[7.5px] font-mono leading-none tracking-tight block uppercase opacity-60">AUTHORIZED DEBT</span>
                          </div>
                          
                          <button
                            type="button"
                            onClick={() => handleDeleteCard(card.id)}
                            className="p-1.5 bg-white/10 hover:bg-white/20 hover:text-red-300 rounded-full cursor-pointer transition"
                            title="Delete card"
                          >
                            <Trash className="w-3 h-3 text-white" />
                          </button>
                        </div>

                        <div>
                          <p className="font-mono text-xs font-bold tracking-widest">{card.cardNumber}</p>
                        </div>

                        <div className="flex justify-between items-end text-[8.5px]">
                          <div>
                            <span className="text-[6.5px] uppercase block opacity-60">Card Holder</span>
                            <span className="font-extrabold uppercase font-mono tracking-tight">{card.cardHolder}</span>
                          </div>
                          <div>
                            <span className="text-[6.5px] uppercase block opacity-60">Expires</span>
                            <span className="font-extrabold font-mono">{card.expiryDate}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* UPI Profiles Block */}
            <div className="space-y-2 pt-1 border-t border-dashed border-slate-100 dark:border-zinc-800">
              <span className="text-[8.5px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1 mt-1.5">
                ⚡ Saved UPI IDs ({savedUPIs.length})
              </span>

              {savedUPIs.length === 0 ? (
                <div className="text-center p-3.5 border border-dashed rounded-2xl bg-slate-50/50 dark:bg-zinc-950/20 text-zinc-400 text-[10px]">
                  No VPA/UPI Addresses stored. Add a UPI ID profile for faster digital checkout.
                </div>
              ) : (
                <div className="space-y-2">
                  {savedUPIs.map(upi => {
                    let badgeColor = 'bg-slate-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200';
                    if (upi.provider === 'GPAY') badgeColor = 'bg-blue-500/10 text-blue-600 border border-blue-500/20';
                    else if (upi.provider === 'PHONEPE') badgeColor = 'bg-violet-500/10 text-violet-600 border border-violet-500/20';
                    else if (upi.provider === 'PAYTM') badgeColor = 'bg-cyan-500/10 text-cyan-600 border border-cyan-500/20';
                    else if (upi.provider === 'BHIM') badgeColor = 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20';

                    return (
                      <div key={upi.id} className="p-3 rounded-2xl border bg-slate-50/40 dark:bg-zinc-850/20 flex items-center justify-between text-xs transition hover:bg-slate-105">
                        <div className="flex gap-2 items-center">
                          <span className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase ${badgeColor}`}>
                            {upi.provider}
                          </span>
                          <div className="text-left">
                            <h5 className="font-black text-zinc-800 dark:text-zinc-200">{upi.name}</h5>
                            <p className="font-mono text-[9px] text-zinc-400 font-extrabold mt-0.5">{upi.upiId}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteUPI(upi.id)}
                          className="p-1 text-zinc-400 hover:text-red-500 hover:bg-red-500/10 rounded-full transition cursor-pointer"
                          title="Delete UPI Profile"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>
        )}

        {/* MANAGE ADDRESSES INTEGRATIVE WORKSPACE */}
        {activeSection === 'addresses' && (
        <div id="manage-addresses-workspace" className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b pb-2">
            <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5">
              <Map className="w-4 h-4 text-orange-500" /> Manage Addresses
            </h4>
            {!showAddrForm && (
              <button 
                onClick={handleOpenAddForm}
                className="text-[10px] bg-orange-500 hover:bg-orange-655 text-white font-black px-2.5 py-1 rounded-xl uppercase tracking-wider flex items-center gap-1 cursor-pointer transition shadow-sm"
              >
                <Plus className="w-3 h-3" /> Add New
              </button>
            )}
          </div>

          {/* ACTIVE SUCCESS MESSAGE BANNER */}
          {addressSuccessMsg && (
            <motion.div 
              id="address-success-banner"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] rounded-2xl flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{addressSuccessMsg}</span>
            </motion.div>
          )}

          {/* FAST CHECKOUT HIGHLIGHT INFO BANNER */}
          <div className="p-3 bg-orange-500/[0.03] border border-orange-500/10 rounded-2xl text-[10.5px] text-zinc-500 dark:text-zinc-450 font-medium leading-relaxed">
            💡 <strong className="text-orange-600 dark:text-orange-400">Instant Checkout Routing:</strong> Having multiple delivery locations lets you pre-configure standard destination pins. Your active <strong className="text-zinc-800 dark:text-zinc-200">Primary Location</strong> is auto-applied inside checkout workflows to bypass form entry steps!
          </div>

          {/* ADD / EDIT ADDRESS FORM */}
          {showAddrForm ? (
            <form onSubmit={handleSaveAddress} className="space-y-4 text-xs animate-fadeIn">
              <div className="p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-extrabold text-zinc-800 dark:text-zinc-250 uppercase text-[10px] tracking-wider">
                    {editingAddrId ? '✍️ Modify Saved Address' : '📍 Add New Delivery Pin'}
                  </span>
                  <button 
                    type="button" 
                    onClick={() => { setShowAddrForm(false); setEditingAddrId(null); }}
                    className="p-1 bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-full transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                  </button>
                </div>

                {/* ADDRESS LABELS BUTTON SELECTOR */}
                <div>
                  <label className="block text-[9.5px] font-bold text-zinc-450 uppercase mb-1">Address Label</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Home', 'Work', 'Other'] as const).map(type => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setAddrType(type)}
                        className={`py-2 px-1.5 rounded-xl font-bold uppercase text-[10px] border transition cursor-pointer ${
                          addrType === type
                            ? 'bg-orange-500 border-orange-500 text-white'
                            : 'bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-750 text-zinc-650 dark:text-zinc-333 hover:bg-slate-50 dark:hover:bg-zinc-750'
                        }`}
                      >
                        {type === 'Home' && '🏠 '}
                        {type === 'Work' && '💼 '}
                        {type === 'Other' && '📍 '}
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* FORM FIELDS */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9.5px] font-bold text-zinc-455 uppercase mb-1">Flat / House / Wing *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Flat 405, Block B"
                      value={addrFlatNo}
                      onChange={e => setAddrFlatNo(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-xl border border-slate-200 dark:border-zinc-800 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] font-bold text-zinc-455 uppercase mb-1">Street / Area Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. EPR Nagar bypass"
                      value={addrArea}
                      onChange={e => setAddrArea(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-xl border border-slate-200 dark:border-zinc-800 font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9.5px] font-bold text-zinc-455 uppercase mb-1">Landmark (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Near Clock tower"
                      value={addrLandmark}
                      onChange={e => setAddrLandmark(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-xl border border-slate-200 dark:border-zinc-800 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] font-bold text-zinc-455 uppercase mb-1">City / Town Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Chirala"
                      value={addrCity}
                      onChange={e => setAddrCity(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-805 text-zinc-900 dark:text-zinc-100 p-2 rounded-xl border border-slate-200 dark:border-zinc-800 font-bold"
                    />
                  </div>
                </div>

                {/* COMPACT INTERACTIVE MAP GEOPIN PICKER CONTAINER */}
                <div className="space-y-2 pt-1">
                  <div className="flex justify-between items-center">
                    <label className="block text-[9.5px] font-black text-orange-500 uppercase tracking-wide">📍 Delivery Geopin Locator</label>
                    <span className="text-[8.5px] text-zinc-400 dark:text-zinc-500 font-mono">Click anywhere to drop delivery pin</span>
                  </div>

                  {/* SVG MAP SHAPE PANEL */}
                  <div className="relative w-full h-[180px] bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-inner flex flex-col justify-between">
                    
                    {/* SVG Map Canvas */}
                    <svg 
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = e.clientX - rect.left;
                        const y = e.clientY - rect.top;
                        
                        // Conversion projections logic
                        // Center of map is Muntha Vari Center: x=170, y=90 at (15.8270, 80.3551)
                        const lng = 80.3551 + (x - 170) / 35000;
                        const lat = 15.8270 - (y - 90) / 35000;
                        setAddrLat(parseFloat(lat.toFixed(5)));
                        setAddrLng(parseFloat(lng.toFixed(5)));
                      }}
                      className="absolute inset-0 w-full h-full cursor-crosshair select-none"
                    >
                      {/* Grid Lines */}
                      <line x1="0" y1="45" x2="100%" y2="45" stroke="#ececec" strokeDasharray="3,3" className="dark:stroke-zinc-800" />
                      <line x1="0" y1="90" x2="100%" y2="90" stroke="#ececec" strokeDasharray="3,3" className="dark:stroke-zinc-800" />
                      <line x1="0" y1="135" x2="100%" y2="135" stroke="#ececec" strokeDasharray="3,3" className="dark:stroke-zinc-800" />
                      
                      <line x1="85" y1="0" x2="85" y2="100%" stroke="#ececec" strokeDasharray="3,3" className="dark:stroke-zinc-800" />
                      <line x1="170" y1="0" x2="170" y2="100%" stroke="#ececec" strokeDasharray="3,3" className="dark:stroke-zinc-800" />
                      <line x1="255" y1="0" x2="255" y2="100%" stroke="#ececec" strokeDasharray="3,3" className="dark:stroke-zinc-800" />

                      {/* Map Geography Shapes */}
                      {/* Gulf Coastline in south east corner */}
                      <path d="M 230 180 Q 280 140 340 120 L 340 180 Z" fill="#bae6fd" className="dark:fill-sky-950/40" />
                      <text x="290" y="160" className="text-[7.5px] font-bold font-mono fill-sky-500/80 tracking-wide rotate-[-15deg]">Bay Of Bengal</text>

                      {/* Greenary Area */}
                      <path d="M 10 110 Q 50 115 45 155 Z" fill="#dcfce7" className="dark:fill-emerald-950/20" />
                      <text x="18" y="135" className="text-[6.5px] font-bold font-sans fill-emerald-500/65 uppercase tracking-wider">ITC Reserve</text>

                      {/* Guntur Highway Main Line (West-East crossing) */}
                      <path d="M 0 35 H 340" stroke="#cbd5e1" strokeWidth="5" fill="none" className="dark:stroke-zinc-700/80" />
                      <path d="M 0 35 H 340" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4,4" fill="none" className="dark:stroke-zinc-500" />
                      <text x="10" y="28" className="text-[7px] font-mono font-extrabold fill-zinc-400 dark:fill-zinc-400 rotate-0">← Guntur Highway Bypass →</text>

                      {/* Direct Beach Highway road from Center to Coast */}
                      <path d="M 170 90 L 290 155" stroke="#94a3b8" strokeWidth="4" fill="none" className="dark:stroke-zinc-700/80" />
                      <text x="210" y="117" className="text-[7px] font-sans font-black fill-zinc-400 dark:fill-zinc-400 rotate-[25deg]">Ramapuram Beach Road</text>

                      {/* Local Market Lane (North-South Loop) */}
                      <path d="M 170 0 V 180" stroke="#e2e8f0" strokeWidth="3.5" fill="none" className="dark:stroke-zinc-805" />
                      <text x="175" y="145" className="text-[7.5px] font-bold font-sans fill-zinc-400 dark:fill-zinc-400 rotate-[90deg]">Station Loop</text>
                      
                      {/* Landmark Node Visuals */}
                      {/* Muntha Vari Center Circle (Central Crossing hub) */}
                      <circle cx="170" cy="90" r="10" fill="#fddf47" stroke="#fbbf24" strokeWidth="2" className="dark:fill-amber-950/60 dark:stroke-amber-500" />
                      <text x="183" y="93" className="text-[7.5px] font-black font-sans fill-amber-600 dark:fill-amber-400">Muntha Vari Center</text>

                      {/* Perala Clock Tower Node */}
                      <circle cx="260" cy="50" r="4" fill="#a78bfa" stroke="#c084fc" strokeWidth="1.5" />
                      <text x="268" y="52" className="text-[6.5px] font-bold font-mono fill-indigo-500">Perala Clock Tower</text>

                      {/* Missamma Temple Node */}
                      <polygon points="50,30 54,38 46,38" fill="#f43f5e" stroke="#fda4af" strokeWidth="1" />
                      <text x="35" y="47" className="text-[6.5px] font-bold font-semibold fill-rose-500">Missamma Devsthanam</text>

                      {/* ACTIVE DROPPED GEOPIN OVERLAY SHAPE */}
                      {(() => {
                        // Project live coordinates inside maps limits
                        // Reverse conversion: x = 170 + (lng - 80.3551) * 35000
                        //                    y = 90 - (lat - 15.8270) * 35000
                        const pinX = 170 + (addrLng - 80.3551) * 35000;
                        const pinY = 90 - (addrLat - 15.8270) * 35000;

                        // Ensure pins stay visible inside SVG frame boundaries
                        const safeX = Math.max(12, Math.min(328, pinX));
                        const safeY = Math.max(12, Math.min(168, pinY));

                        return (
                          <g transform={`translate(${safeX}, ${safeY})`} className="pointer-events-none">
                            {/* Glowing halo pulse */}
                            <circle cx="0" cy="0" r="15" fill="#f97316" className="animate-ping opacity-30" />
                            <circle cx="0" cy="0" r="5" fill="#ea580c" className="opacity-40" />
                            {/* Classic map pin path */}
                            <path 
                              d="M 0 0 C -4 -4, -8 -10, -8 -14 C -8 -19, -4 -22, 0 -22 C 4 -22, 8 -19, 8 -14 C 8 -10, 4 -4, 0 0 Z" 
                              fill="#ea580c" 
                              stroke="#ffffff" 
                              strokeWidth="1.5" 
                              className="filter drop-shadow-md"
                            />
                            {/* Inner white core dot */}
                            <circle cx="0" cy="-14" r="3.2" fill="#ffffff" />
                          </g>
                        );
                      })()}
                    </svg>

                    {/* Coordinates Monospace Ribbon Readout overlay */}
                    <div className="z-1 absolute bottom-0 left-0 right-0 py-1.5 px-3 bg-zinc-950/85 backdrop-blur-xs flex justify-between items-center text-[8.5px] text-zinc-100 border-t border-zinc-900 font-mono">
                      <span className="text-zinc-400">GPS ACCURATE LOCK:</span>
                      <span className="text-orange-400 font-black tracking-wider">
                        {addrLat.toFixed(5)}° N , {addrLng.toFixed(5)}° E
                      </span>
                    </div>
                  </div>

                  {/* QUICK ALIGNED RESTAURANT LANDMARK PRESETS */}
                  <div className="space-y-1">
                    <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">Tap to auto-snap pin location:</p>
                    <div className="flex flex-wrap gap-1">
                      {[
                        { label: '📍 Town Center', lat: 15.8270, lng: 80.3551, landmark: 'Near Muntha Vari Center Ring', area: 'Chirala Main Market Road' },
                        { label: '🌊 Beach Side', lat: 15.8080, lng: 80.3810, landmark: 'Near Ramapuram Beach Road Arch', area: 'Beach Road Highway' },
                        { label: '🏛️ Clock Tower', lat: 15.8315, lng: 80.3602, landmark: 'Opposite Perala Heritage Clock Tower', area: 'Kothapet Loop Rd' },
                        { label: '🏗️ Missamma Temple', lat: 15.8322, lng: 80.3421, landmark: 'Near Entrance Arch', area: 'Missamma Guntur Bypass Rd' },
                        { label: '🚉 Rail Station', lat: 15.8252, lng: 80.3501, landmark: 'Near Platform 1 Parking Area', area: 'Station Junction Road' }
                      ].map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setAddrLat(preset.lat);
                            setAddrLng(preset.lng);
                            setAddrLandmark(preset.landmark);
                            setAddrArea(preset.area);
                          }}
                          className="px-2 py-1 text-[8.5px] bg-slate-100 hover:bg-orange-500/10 hover:text-orange-600 dark:bg-zinc-800 dark:hover:bg-zinc-750 font-bold border border-slate-200 dark:border-zinc-750 text-zinc-650 dark:text-zinc-300 rounded-lg transition cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* DEFAULT TOGGLE */}
                <div className="flex items-center gap-2 py-0.5">
                  <input
                    type="checkbox"
                    id="addressIsDefault"
                    checked={addrIsDefault}
                    onChange={e => setAddrIsDefault(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-orange-500 focus:ring-orange-500 cursor-pointer"
                  />
                  <label htmlFor="addressIsDefault" className="font-extrabold text-zinc-700 dark:text-zinc-300 select-none cursor-pointer">
                    Set as my standard 'Default' checkout address
                  </label>
                </div>
              </div>

              {/* FORM FOOTER CONTROLS */}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => { setShowAddrForm(false); setEditingAddrId(null); }}
                  className="px-3.5 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-zinc-700 dark:text-zinc-300 rounded-xl font-bold cursor-pointer transition uppercase text-[10px] tracking-wider"
                >
                  Discard Changes
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-orange-500 hover:bg-orange-655 text-white rounded-xl font-black transition uppercase text-[10px] tracking-wider cursor-pointer shadow-md shadow-orange-500/10 hover:scale-[1.01] active:scale-[0.99]"
                >
                  Save Delivery Address
                </button>
              </div>
            </form>
          ) : (
            /* LIST SAVED ADDRESSES */
            <div className="space-y-3 animate-fadeIn">
              {preSavedAddresses.length === 0 ? (
                <div className="py-6 text-center text-zinc-450 space-y-2 border border-dashed rounded-2xl p-4 bg-slate-50/50 dark:bg-zinc-850/20">
                  <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-400">
                    <MapPin className="w-5 h-5 text-zinc-450" />
                  </div>
                  <div>
                    <h5 className="text-[11px] font-black text-zinc-700 dark:text-zinc-300 uppercase">No delivery locations saved yet</h5>
                    <p className="text-[9.5px] text-zinc-450 mt-0.5">Configure your Work, Home or other accurate destination pins to checkout under 3 seconds.</p>
                  </div>
                  <button
                    onClick={handleOpenAddForm}
                    className="text-[10px] bg-orange-500 hover:bg-orange-600 text-white font-black px-3.5 py-1.5 rounded-xl uppercase tracking-wider transition shadow-sm"
                  >
                    Setup Coordinates Now
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                  {preSavedAddresses.map(addr => (
                    <div 
                      key={addr.id} 
                      className={`p-3.5 rounded-2xl border transition-all text-[11px] text-left relative space-y-3 ${
                        addr.isDefault 
                          ? 'bg-orange-500/[0.02] dark:bg-orange-500/[0.01] border-orange-500/40 shadow-sm ring-1 ring-orange-500/10' 
                          : 'bg-slate-50/60 dark:bg-zinc-850/40 border-slate-100 dark:border-zinc-800/80 hover:border-slate-200 dark:hover:border-zinc-750'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2">
                          <span className="text-orange-500 text-sm">
                            {addr.type === 'Home' && '🏠'}
                            {addr.type === 'Work' && '💼'}
                            {addr.type === 'Other' && '📍'}
                          </span>
                          <span className="font-extrabold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
                            {addr.type} Address
                          </span>
                          {addr.isDefault ? (
                            <span className="text-[8.5px] bg-orange-500/10 text-orange-600 dark:text-orange-400 font-black uppercase px-2 py-0.5 rounded-md border border-orange-500/20 flex items-center gap-0.5">
                              ★ PRIMARY TARGET
                            </span>
                          ) : (
                            <span className="text-[8.5px] bg-slate-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 font-bold uppercase px-1.5 py-0.5 rounded-md">
                              SECONDARY
                            </span>
                          )}
                        </div>

                        {/* Edit / Trash Actions */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditForm(addr)}
                            title="Edit Address"
                            className="p-1 px-1.5 bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700 text-zinc-600 dark:text-zinc-350 hover:text-orange-500 rounded-md transition hover:border-orange-500/40 cursor-pointer"
                          >
                            <Edit className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleDeleteAddress(addr.id)}
                            title="Delete Address"
                            className="p-1 px-1.5 bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700 text-zinc-650 dark:text-zinc-400 hover:text-rose-500 rounded-md transition hover:border-rose-500/40 cursor-pointer"
                          >
                            <Trash className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Info Readout */}
                      <div className="space-y-1 text-zinc-600 dark:text-zinc-350 text-left">
                        {addr.isManual ? (
                          <div className="space-y-0.5 font-medium leading-relaxed text-[11.5px]">
                            {addr.customerName && <p className="font-black text-zinc-900 dark:text-zinc-100">Contact: {addr.customerName} (+91 {addr.mobileNumber})</p>}
                            <p className="font-extrabold text-zinc-850 dark:text-zinc-150">Door: {addr.houseNumber}, {addr.streetName}</p>
                            <p>Locality: {addr.locality} {addr.landmark ? `• Landmark: ${addr.landmark}` : ''}</p>
                            {addr.villageTown && <p>Village/Town: {addr.villageTown}</p>}
                            <p className="text-[10px] text-zinc-450 font-mono font-bold">{addr.city}, {addr.district || 'Bapatla'}, {addr.state || 'AP'} - {addr.pincode}</p>
                          </div>
                        ) : (
                          <div className="space-y-0.5 font-medium leading-relaxed">
                            <p className="font-black text-zinc-850 dark:text-zinc-100">{addr.flatNo}</p>
                            <p>{addr.area}, {addr.landmark || 'No landmarks configured'}</p>
                            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">Location: {addr.city}</p>
                          </div>
                        )}

                        {addr.deliveryNotes && (
                          <p className="text-[10.5px] italic text-orange-655 font-bold bg-orange-500/5 p-2 rounded-xl border border-orange-500/10 mt-2">
                            📝 Delivery note: "{addr.deliveryNotes}"
                          </p>
                        )}

                        {addr.gpsCoordinates && (
                          <p className="text-[9px] font-mono text-zinc-400 italic pt-1 flex items-center gap-1">
                            📍 Geopin coordinates: ({addr.gpsCoordinates.lat}, {addr.gpsCoordinates.lng})
                          </p>
                        )}
                      </div>

                      {/* Default Toggle action button if not default */}
                      {!addr.isDefault && (
                        <div className="pt-2.5 border-t border-dashed border-slate-200/50 dark:border-zinc-800 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleSetAddressAsDefault(addr)}
                            className="text-[9.5px] bg-orange-50 hover:bg-orange-500/10 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 font-extrabold uppercase px-3 py-1.5 rounded-xl border border-orange-200/50 dark:border-orange-900/40 cursor-pointer flex items-center gap-1 transition"
                          >
                            ☆ Set as Primary Location
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        )}

        {/* CUSTOMER SECURITY & PASSWORD MANAGEMENT */}
        {activeSection === 'security' && user && !isCustomerAccount && (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Admin and Partner accounts authenticate securely via mobile verification and Master PIN.
          </div>
        )}
        {activeSection === 'security' && user && isCustomerAccount && (
          <div id="customer-security-password-card" className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 uppercase tracking-tight">
                    Security & Password
                  </h4>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    Passwords are encrypted and never displayed or stored in plain text
                  </p>
                </div>
              </div>
              <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50">
                Session Isolated
              </span>
            </div>

            {pwdChangeError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs rounded-2xl font-medium">
                {pwdChangeError}
              </div>
            )}

            {pwdChangeSuccess && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs rounded-2xl font-semibold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{pwdChangeSuccess}</span>
              </div>
            )}

            <form onSubmit={handleChangeCustomerPassword} autoComplete="on" className="space-y-3">
              <input type="text" name="username" autoComplete="username" value={user.username || user.email || ''} readOnly className="hidden" aria-hidden="true" />
              <div>
                <label htmlFor="profile-current-password" className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-current-password"
                    name="current-password"
                    type={showCurrentPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter current password"
                    value={currentPwdInput}
                    onChange={e => setCurrentPwdInput(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPwd(p => !p)}
                    aria-label={showCurrentPwd ? 'Hide current password' : 'Show current password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                  >
                    {showCurrentPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="profile-new-password" className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                    New Password (Min 6 chars)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-new-password"
                      name="new-password"
                      type={showNewPwd ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Enter new password"
                      value={newPwdInput}
                      onChange={e => setNewPwdInput(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd(p => !p)}
                      aria-label={showNewPwd ? 'Hide new password' : 'Show new password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                    >
                      {showNewPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-confirm-new-password" className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-confirm-new-password"
                      name="confirm-new-password"
                      type={showConfirmNewPwd ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter new password"
                      value={confirmNewPwdInput}
                      onChange={e => setConfirmNewPwdInput(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPwd(p => !p)}
                      aria-label={showConfirmNewPwd ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                    >
                      {showConfirmNewPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSendingProfileReset || !user.email}
                  onClick={handleSendProfileForgotReset}
                  className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {isSendingProfileReset ? 'Sending Reset Link...' : 'Forgot Password? Send Reset Email'}
                </button>
                <button
                  type="submit"
                  disabled={isChangingPwd}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-black rounded-xl transition cursor-pointer shadow-xs active:scale-98"
                >
                  {isChangingPwd ? 'Updating Password...' : 'Change Password'}
                </button>
              </div>
            </form>

            {profileResetNotice && (
              <div className={`p-2.5 rounded-xl text-[11px] font-medium border ${
                profileResetNotice.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400'
              }`}>
                {profileResetNotice.text}
              </div>
            )}
          </div>
        )}

        {/* HELP, FAQ & CUSTOMER SUPPORT TICKETS */}
        {activeSection === 'support' && user && (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-orange-500 shrink-0" />
                <div>
                  <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-100 uppercase tracking-tight">
                    Help, FAQ &amp; Customer Support
                  </h4>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    Chirala Support Desk • {storeOperationsConfig?.openingHoursLabel || '07:00 AM - 11:00 PM'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {storeOperationsConfig?.supportPhone && (
                  <a
                    href={`tel:${storeOperationsConfig.supportPhone.replace(/[^\d+]/g, '')}`}
                    data-testid="customer-call-support-btn"
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-[11px] font-black inline-flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Call Support</span>
                  </a>
                )}
                <button
                  type="button"
                  data-testid="customer-whatsapp-support-btn"
                  onClick={() => clickToWhatsAppSupport('Hi Nuvvo Support Desk, I need help with my order.')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-500 shadow-sm text-[11px] font-black cursor-pointer inline-flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp Support</span>
                </button>
              </div>
            </div>

            {/* Quick Collapsible FAQs */}
            <div className="space-y-1.5">
              {[
                {
                  q: 'How do delivery fees and free delivery work?',
                  a: 'Orders above the free-delivery threshold (default ₹400 in Chirala) qualify for ₹0 delivery fee. Smaller orders incur the standard delivery fee displayed transparently in your cart before payment.'
                },
                {
                  q: 'When can I cancel an order?',
                  a: 'You can cancel an order directly from Order History while it is still Confirmed or In Kitchen. Prepaid refunds are initiated back to your original payment source.'
                },
                {
                  q: 'How do I report a missing item or delivery issue?',
                  a: 'Select the affected order below and raise a support ticket. Our Chirala operations team reviews every ticket and responds directly here.'
                }
              ].map((faq, idx) => (
                <div key={idx} className="rounded-2xl border border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    {openFaqIndex === idx ? <ChevronUp className="w-4 h-4 text-orange-500 shrink-0" /> : <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />}
                  </button>
                  {openFaqIndex === idx && (
                    <p className="px-3.5 pb-3 text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {faq.a}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Raise Support Ticket Form */}
            <form onSubmit={handleSupportTicketSubmit} className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500">Raise a Support Ticket</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={ticketCategory}
                  onChange={e => setTicketCategory(e.target.value as any)}
                  className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-200"
                >
                  <option value="Order Issue">Order / Missing Item</option>
                  <option value="Delivery Delay">Delivery Delay / Rider</option>
                  <option value="Payment / Refund">Payment / Refund</option>
                  <option value="Account / App">Account / Address</option>
                  <option value="General">General Inquiry</option>
                </select>
                <select
                  value={ticketOrderId}
                  onChange={e => setTicketOrderId(e.target.value)}
                  className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-200"
                >
                  <option value="">Related Order (Optional)</option>
                  {orders.slice(0, 10).map(o => (
                    <option key={o.id} value={o.id}>
                      #{o.id.slice(-6).toUpperCase()} — ₹{o.finalAmount}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={ticketSubject}
                onChange={e => setTicketSubject(e.target.value)}
                placeholder="Short summary (e.g., Need update on order delivery)"
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
              <textarea
                rows={2}
                value={ticketDescription}
                onChange={e => setTicketDescription(e.target.value)}
                placeholder="Describe your issue or feedback..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
              {ticketNotice && (
                <div className={`p-2.5 rounded-xl text-[11px] font-bold border ${
                  ticketNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400'
                }`}>
                  {ticketNotice.text}
                </div>
              )}
              <button
                type="submit"
                disabled={isSubmittingTicket}
                className="px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-black rounded-xl transition cursor-pointer"
              >
                {isSubmittingTicket ? 'Submitting...' : 'Submit Support Ticket'}
              </button>
            </form>

            {/* Customer Ticket History */}
            {supportTickets.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500">Your Support Tickets ({supportTickets.length})</p>
                {supportTickets.slice(0, 5).map(t => (
                  <div key={t.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-zinc-700/60 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 truncate">{t.subject}</span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        t.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : t.status === 'in_progress'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                      }`}>
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{t.description}</p>
                    {t.adminReply && (
                      <div className="mt-1.5 p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 text-[11px] text-emerald-800 dark:text-emerald-300">
                        <strong className="font-black">Support Reply:</strong> {t.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* NUVVO Brand Footer */}
        <div className="pt-6 pb-8 text-center flex flex-col items-center justify-center space-y-2 select-none opacity-80 hover:opacity-100 transition-opacity">
          <div className="w-16 h-16 rounded-full bg-black p-1 shadow-xl border border-amber-500/40 shrink-0 flex items-center justify-center overflow-hidden">
            <img 
              src="/nuvvo-logo.png" 
              alt="Nuvvo Logo" 
              className="w-full h-full rounded-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex flex-col items-center">
            <span className="font-black text-sm tracking-wider uppercase text-zinc-800 dark:text-zinc-200">
              Nuvvo
            </span>
            <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest font-mono mt-0.5">
              Ruchi Nee Istam • Delivery Mem Istam
            </span>
            <span className="text-[8.5px] font-mono text-zinc-400 dark:text-zinc-500 mt-1">
              Version 1.0.0 • Hyperlocal Chirala Network
            </span>
          </div>
        </div>

      </div>

      {/* DEVICE CAMERA PHOTO CAPTURE MODAL OVERLAY */}
      <AnimatePresence>
        {isCameraActive && (
          <div 
            id="camera-capture-modal-backdrop"
            className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              id="camera-capture-modal-card"
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl relative"
            >
              {/* Dismiss button */}
              <button
                id="camera-modal-close-btn"
                onClick={stopCamera}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-zinc-400 dark:text-zinc-500 transition-colors cursor-pointer"
                title="Close camera"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center space-y-4">
                <div className="space-y-1">
                  <div className="w-12 h-12 bg-orange-100 dark:bg-orange-950/20 rounded-full flex items-center justify-center text-orange-500 mx-auto border border-orange-200 dark:border-orange-900/40">
                    <Camera className="w-6 h-6 animate-pulse" />
                  </div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50 tracking-tight pt-1">
                    Take Profile Selfie
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                    Use your device's camera to frame a real-time profile picture.
                  </p>
                </div>

                {/* Main Viewport Container */}
                <div className="relative w-48 h-48 mx-auto rounded-full border-4 border-slate-100 dark:border-zinc-800 shadow-inner overflow-hidden bg-slate-50 dark:bg-zinc-950 flex items-center justify-center aspect-square">
                  {capturedPhoto ? (
                    <img 
                      id="camera-captured-preview-img"
                      src={capturedPhoto} 
                      alt="Captured Profile Snapshot" 
                      className="w-full h-full object-cover rounded-full rotate-0 transition-transform animate-fadeIn"
                      referrerPolicy="no-referrer"
                    />
                  ) : cameraError ? (
                    <div id="camera-error-notice" className="flex flex-col items-center justify-center p-4 text-center space-y-2">
                      <ShieldAlert className="w-8 h-8 text-rose-500" />
                      <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest leading-none">Access Restricted</p>
                      <p className="text-[9px] text-zinc-400 dark:text-zinc-500 font-semibold px-2 leading-relaxed">
                        {cameraError}
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Active viewfinder guideline frame overlay */}
                      <div className="absolute inset-2 border border-dashed border-orange-500/20 rounded-full pointer-events-none animate-pulse z-10" />
                      <video 
                        ref={videoRef} 
                        autoPlay 
                        playsInline 
                        muted 
                        className="w-full h-full object-cover rounded-full transform scale-x-[-1]" 
                      />
                    </>
                  )}
                  
                  {/* Subtle active camera indicator light */}
                  {!capturedPhoto && !cameraError && (
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-emerald-500/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                      <span className="text-[7.5px] font-black uppercase text-emerald-400 font-mono tracking-widest">Live Feed</span>
                    </div>
                  )}
                </div>

                {/* Hidden drafting canvas of 480x480 resolution */}
                <canvas ref={canvasRef} className="hidden" />

                {/* Dynamic Context Controller Actions */}
                <div className="pt-2">
                  {capturedPhoto ? (
                    <div className="space-y-2.5">
                      <button
                        id="camera-confirm-photo-btn"
                        onClick={saveCapturedAvatar}
                        className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black text-xs uppercase py-3 rounded-2xl transition cursor-pointer shadow-lg shadow-orange-500/15 flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle className="w-4 h-4" /> Save As Profile Avatar
                      </button>
                      <button
                        id="camera-retake-photo-btn"
                        onClick={() => setCapturedPhoto(null)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-750 text-zinc-650 dark:text-zinc-300 font-bold text-xs py-2.5 rounded-2xl border border-slate-150 dark:border-zinc-750/80 transition cursor-pointer"
                      >
                        Retake Selfie Photo
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <button
                        id="camera-snap-trigger-btn"
                        type="button"
                        onClick={takePhoto}
                        disabled={!!cameraError}
                        className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-black text-xs uppercase py-3 rounded-2xl transition cursor-pointer shadow-lg shadow-orange-500/15 flex items-center justify-center gap-1.5 disabled:cursor-not-allowed"
                      >
                        <Camera className="w-4 h-4 font-black" /> Snap Photo 📸
                      </button>

                      {/* Fallback File Uploader Block */}
                      <div className="pt-2 border-t border-dashed border-slate-150 dark:border-zinc-800/60 space-y-2">
                        <p className="text-[10px] text-zinc-400 font-mono uppercase tracking-widest">Or Import Photo</p>
                        <label 
                          id="avatar-file-upload-label"
                          className="flex items-center justify-center gap-2 w-full py-2.5 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-855 rounded-2xl cursor-pointer hover:bg-slate-105 dark:hover:bg-zinc-850/50 transition text-zinc-600 dark:text-zinc-300"
                        >
                          <Upload className="w-3.5 h-3.5 text-orange-500" />
                          <span className="text-[10px] font-extrabold uppercase tracking-tight">Browse portrait file</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleFileUpload}
                            className="hidden" 
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  id="camera-modal-cancel-btn"
                  onClick={stopCamera}
                  className="w-full text-zinc-400 hover:text-zinc-500 text-[10px] font-mono tracking-widest uppercase cursor-pointer py-1 block hover:underline animate-pulse"
                >
                  Cancel & Dismiss
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CUSTOMER TAX INVOICE GENERATOR / PREVIEW MODAL */}
      <AnimatePresence>
        {selectedInvoiceOrder && (() => {
          const order = selectedInvoiceOrder;
          const isPaid = order.status !== 'cancelled';
          const itemsSubtotal = (Array.isArray(order?.items) ? order.items : []).reduce((sum: number, i: any) => sum + ((Number(i?.foodItem?.price) || 0) * (Number(i?.quantity) || 1)), 0);
          const pkgFee = order.packagingFee !== undefined ? order.packagingFee : 10;
          const delFee = order.deliveryFee !== undefined ? order.deliveryFee : 20;
          const riderTip = order.deliveryPartnerTip || 0;
          const promoDiscount = order.discount || 0;
          const ptsRedeemed = order.pointsRedeemed || 0;
          
          // Composite 5% GST calculation for food items
          const cgst = parseFloat((itemsSubtotal * 0.025).toFixed(2));
          const sgst = parseFloat((itemsSubtotal * 0.025).toFixed(2));
          
          return (
            <div 
              id="customer-invoice-modal-backdrop"
              className="fixed inset-0 bg-zinc-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
            >
              <motion.div
                id="customer-invoice-modal-card"
                initial={{ opacity: 0, scale: 0.95, y: 40 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 30 }}
                transition={{ type: "spring", duration: 0.4 }}
                className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl relative space-y-4 text-xs text-zinc-800 dark:text-zinc-200"
              >
                {/* Dismiss button */}
                <button
                  onClick={() => setSelectedInvoiceOrder(null)}
                  className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 text-zinc-400 dark:text-zinc-500 transition-colors cursor-pointer"
                  title="Close Invoice"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Printable Invoice Container */}
                <div id="printable-invoice-container" className="space-y-4 p-2 print:p-0 print:text-black">
                  
                  {/* Brand & Invoice title */}
                  <div className="text-center pb-3 border-b border-dashed border-slate-200 dark:border-zinc-800 space-y-1">
                    <span className="text-xl font-black tracking-tight text-orange-500 font-mono">
                      NUVVO GOURMET CO.
                    </span>
                    <p className="text-[9px] text-zinc-400 font-mono font-bold tracking-widest uppercase">
                      CHIRALA REGIONAL FLAVOURS HUB
                    </p>
                    <p className="text-[8px] text-zinc-400 font-mono">
                      GSTIN: 37AAECN9912F1Z8 • Registered Composite Dealer
                    </p>
                    <div className="inline-block px-3 py-1 bg-zinc-50 dark:bg-zinc-950 rounded-lg text-[9.5px] font-black border border-slate-100 dark:border-zinc-850 tracking-wider uppercase mt-1">
                      OFFICIAL TAX INVOICE
                    </div>
                  </div>

                  {/* Meta Details Grid */}
                  <div className="grid grid-cols-2 gap-3 text-[9.5px] border-b border-dashed border-slate-200 dark:border-zinc-800 pb-3">
                    <div className="space-y-1.5">
                      <div>
                        <span className="text-zinc-400 uppercase font-black tracking-wider block text-[7.5px]">INVOICE REF</span>
                        <span className="font-extrabold text-zinc-800 dark:text-zinc-200 font-mono">
                          INV-2026-{order.id.slice(-6).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 uppercase font-black tracking-wider block text-[7.5px]">BILL DATE</span>
                        <span className="font-bold text-zinc-700 dark:text-zinc-300 font-mono">
                          {new Date(order.date).toLocaleDateString()} {new Date(order.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 uppercase font-black tracking-wider block text-[7.5px]">PAYMENT MODE</span>
                        <span className="font-bold text-orange-600 dark:text-orange-400 font-mono">
                          {order.paymentMethod}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-right">
                      <div>
                        <span className="text-zinc-400 uppercase font-black tracking-wider block text-[7.5px]">BILLED TO</span>
                        <span className="font-black text-zinc-855 dark:text-zinc-150 block truncate">
                          {order.customerName || user?.name}
                        </span>
                        <span className="font-semibold text-zinc-500 font-mono">
                          +91 {order.customerPhone || user?.phone || 'Guest'}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-400 uppercase font-black tracking-wider block text-[7.5px]">DELIVERED AT</span>
                        <span className="font-medium text-zinc-500 block truncate max-w-[180px] ml-auto">
                          {order.deliveryAddress}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Itemized Table */}
                  <div className="space-y-2">
                    <span className="text-[8px] text-zinc-400 uppercase font-black tracking-widest block font-mono">Bill Items</span>
                    <div className="divide-y divide-slate-100 dark:divide-zinc-800/60 font-mono text-[9.5px]">
                      
                      {/* Table Header */}
                      <div className="flex justify-between font-black text-zinc-400 py-1 uppercase text-[8px]">
                        <span className="flex-1 text-left">Description</span>
                        <span className="w-12 text-center">Qty</span>
                        <span className="w-16 text-right">Rate</span>
                        <span className="w-16 text-right">Total</span>
                      </div>

                      {/* Items loop */}
                      {(Array.isArray(order.items) ? order.items : []).map((item: any, index: number) => {
                        const itemPrice = Number(item?.foodItem?.price ?? item?.price ?? 0);
                        const qty = Number(item?.quantity || 1);
                        const itemTotal = itemPrice * qty;
                        return (
                          <div key={index} className="flex justify-between items-start py-2">
                            <div className="flex-1 min-w-0 pr-2 text-left">
                              <span className="font-black text-zinc-800 dark:text-zinc-200 block truncate">{item?.foodItem?.name || item?.name || 'Item'}</span>
                              {item.selectedCustomizations && Object.keys(item.selectedCustomizations).length > 0 && (
                                <span className="text-[8px] text-orange-500 block truncate">
                                  └ {Object.values(item.selectedCustomizations).map((v: any) => v.name || v).join(', ')}
                                </span>
                              )}
                            </div>
                            <span className="w-12 text-center text-zinc-500 font-extrabold">x{item.quantity}</span>
                            <span className="w-16 text-right text-zinc-500">₹{itemPrice}</span>
                            <span className="w-16 text-right font-bold text-zinc-800 dark:text-zinc-200 font-mono">₹{itemTotal}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Financial Breakdown Receipt */}
                  <div className="border-t border-dashed border-slate-200 dark:border-zinc-800 pt-2.5 text-[9.5px] font-mono space-y-1.5">
                    <div className="flex justify-between text-zinc-500">
                      <span>Items Subtotal:</span>
                      <span>₹{itemsSubtotal}</span>
                    </div>

                    {/* GST Breakdown Row */}
                    <div className="flex justify-between text-zinc-400 text-[8.5px] italic pl-2.5">
                      <span>• CGST (2.5%):</span>
                      <span>₹{cgst}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400 text-[8.5px] italic pl-2.5">
                      <span>• SGST (2.5%):</span>
                      <span>₹{sgst}</span>
                    </div>

                    <div className="flex justify-between text-zinc-500">
                      <span>Restaurant Packaging Charge:</span>
                      <span>₹{pkgFee}</span>
                    </div>
                    <div className="flex justify-between text-zinc-500">
                      <span>Contactless Delivery Fee:</span>
                      <span>₹{delFee}</span>
                    </div>

                    {riderTip > 0 && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                        <span>Delivery Partner Tip (100% credited):</span>
                        <span>₹{riderTip}</span>
                      </div>
                    )}

                    {promoDiscount > 0 && (
                      <div className="flex justify-between text-orange-600 dark:text-orange-400 font-bold">
                        <span>Promo Discount applied:</span>
                        <span>-₹{promoDiscount}</span>
                      </div>
                    )}

                    {ptsRedeemed > 0 && (
                      <div className="flex justify-between text-[#4f46e5] dark:text-indigo-400 font-bold">
                        <span>Nuvvo Points Cashback redeemed:</span>
                        <span>-₹{ptsRedeemed}</span>
                      </div>
                    )}

                    {/* Final Grand Total Row */}
                    <div className="flex justify-between items-baseline pt-2 border-t border-dashed border-slate-200 dark:border-zinc-800 text-xs font-black">
                      <span className="text-zinc-900 dark:text-zinc-50 uppercase tracking-wide">Grand Total Payable</span>
                      <span className="text-lg text-orange-500 font-black">₹{order.finalAmount ?? order.totalAmount ?? 0}</span>
                    </div>
                  </div>

                  {/* Stamp of payment status */}
                  <div className="flex justify-between items-center pt-3 border-t border-dashed border-slate-200 dark:border-zinc-800">
                    <div className="text-[8px] text-zinc-400 max-w-[65%] leading-normal text-left">
                      This is a computer-generated tax invoice issued on behalf of the registered regional kitchen. No physical signature is required. For inquiries, contact support.
                    </div>
                    
                    {/* Stamp */}
                    <div className={`border-2 rounded-xl px-2.5 py-1 font-black text-[9.5px] uppercase tracking-widest font-mono text-center rotate-[-4deg] shrink-0 ${
                      isPaid 
                        ? 'border-emerald-500/50 text-emerald-600 bg-emerald-500/[0.04]' 
                        : 'border-rose-500/50 text-rose-600 bg-rose-500/[0.04]'
                    }`}>
                      {isPaid ? 'PAID IN FULL' : 'CANCELLED'}
                      <span className="block text-[7px] font-bold mt-0.5 tracking-tight font-sans text-zinc-400">
                        {isPaid ? `via ${order.paymentMethod}` : 'REFUND VOID'}
                      </span>
                    </div>
                  </div>

                </div>

                {/* Actions Bar */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-zinc-850">
                  <button
                    type="button"
                    onClick={handlePrintInvoice}
                    className="flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-800 dark:text-zinc-200 font-bold text-[10px] py-2 rounded-xl border border-slate-200 dark:border-zinc-700 transition active:scale-95 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-orange-500" /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyInvoiceText(order)}
                    className="flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-800 dark:text-zinc-200 font-bold text-[10px] py-2 rounded-xl border border-slate-200 dark:border-zinc-700 transition active:scale-95 cursor-pointer"
                  >
                    {copiedInvoiceId === order.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-orange-500" /> Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedInvoiceOrder(null)}
                    className="flex items-center justify-center gap-1 bg-orange-500 hover:bg-orange-600 text-white font-black text-[10px] py-2 rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>

              </motion.div>
            </div>
          );
        })()}

        {/* SELF-SERVICE CUSTOMER ACCOUNT DELETION MODAL */}
        {showDeleteModal && (
          <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200 dark:border-rose-900/50">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                    Delete Customer Account
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-medium">
                    This action is immediate and cannot be undone.
                  </p>
                </div>
              </div>

              {deleteErrorMessage && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs rounded-xl font-medium">
                  {deleteErrorMessage}
                </div>
              )}

              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Please enter your account password to authorize permanent deletion of your profile, login credentials, and stored addresses. Past order records will be anonymized for compliance.
              </p>

              <form onSubmit={handleConfirmAccountDeletion} className="space-y-3">
                <div>
                  <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Enter your current password"
                    value={deletePasswordInput}
                    onChange={e => setDeletePasswordInput(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(false);
                      setDeletePasswordInput('');
                      setDeleteErrorMessage('');
                    }}
                    className="flex-1 py-2.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-zinc-700 dark:text-zinc-300 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isDeletingUserAccount}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-black text-xs rounded-xl transition cursor-pointer shadow-md shadow-rose-600/20 active:scale-98"
                  >
                    {isDeletingUserAccount ? 'Deleting...' : 'Confirm Deletion'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
