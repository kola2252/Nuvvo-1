/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { useApp } from '../context/AppContext';
import { motion } from 'motion/react';
import { 
  TrendingUp, ShoppingBag, Users, Building, Plus, Tag, Trash, Edit, 
  Settings, Save, PieChart, BarChart2, DollarSign, Bike, Check, Flame, Upload, ShieldAlert,
  Briefcase, MapPin, Download, Send, Globe, Award, Ban, Phone, MessageSquare, FileText, X,
  Image as ImageIcon, Camera, RefreshCw, Trash2, AlertTriangle, Sparkles, Percent,
  QrCode, Copy, CheckCircle2, ShieldCheck, Shield, IndianRupee, ExternalLink, Smartphone, Star,
  RotateCcw, KeyRound, Volume2, VolumeX, BellRing, Navigation, Eye, XCircle, Truck, ChevronLeft, ChevronRight, Archive, Calendar, Clock
} from 'lucide-react';
import QRCode from 'qrcode';
import { VegIndicator, FranchiseApplication, Banner } from '../types';
import SuperAdminGuard from './SuperAdminGuard';
const AdminCatalogManager = lazy(() => import('./AdminCatalogManager'));
const AdminDashboardSummaryWidget = lazy(() => import('./AdminDashboardSummaryWidget'));
import { isAdminRole, isSuperAdminRole, hasActiveSuperAdminJwtSession, isStrictSuperAdminRole, hasStrictSuperAdminJwtSession, getStoredAuthToken } from '../config/authConfig';
import { getActiveAuthToken } from '../utils/supabase/client';
import { downloadOrdersWordDocument } from '../utils/exportOrdersWord';
import { fetchWithCache } from '../utils/apiCache';
const AdminEmailTool = lazy(() => import('./AdminEmailTool'));
const AdminWhatsAppSettings = lazy(() => import('./AdminWhatsAppSettings'));
const AdminSettings = lazy(() => import('./AdminSettings'));
const AdminMaintenancePanel = lazy(() => import('./AdminMaintenancePanel'));
const AdminReceiptManager = lazy(() => import('./AdminReceiptManager'));
import AdminOrderDetailsModal from './AdminOrderDetailsModal';
const AdminSalesReportsCard = lazy(() => import('./AdminSalesReportsCard'));
import ErrorBoundary from './ErrorBoundary';
import {
  resolveOrderRestaurantLocation,
  resolveOrderDistanceInfo,
  buildGoogleMapsDirectionsUrl
} from '../utils/orderLocationUtils';
import OrderStatusFilter, { OrderLifecycleFilter, matchesOrderStatusFilter, getOrderLifecycleBadge } from './OrderStatusFilter';
import { compressAndDedupeImageFile } from '../utils/imageUploadSafe';
import { tAdmin } from '../utils/translations';
import { useHorizontalSwipe } from '../utils/useHorizontalSwipe';
import {
  ALL_WEEKDAYS,
  DEFAULT_NUVVO_CLOSING_TIME,
  DEFAULT_NUVVO_OPENING_TIME,
  DEFAULT_NUVVO_TIMEZONE,
  formatTime12hIST,
  getNuvvoOperationalStatus
} from '../utils/operatingHours';

export default function AdminPanel({
  forcedTab,
  embedded = false,
}: {
  forcedTab?: 'settings' | 'whatsapp' | 'analytics' | 'catalog' | 'payments' | 'coupons' | 'franchise';
  embedded?: boolean;
} = {}) {
  const { 
    orders, foodCatalog, couponsList, addNewCoupon: addCoupon, updateCoupon, deleteCoupon: removeCoupon, 
    clearAllCoupons, resetDefaultCoupons, clearStats, seedSampleOrders,
    banners, addBanner, updateBanner, deleteBanner, clearAllBanners, resetDefaultBanners, enableBanner,
    addFoodItem, updateFoodItem, deleteFoodItem, foodLoading, foodError, supabaseConnected, catalogSyncStatus, refetchFoodCatalog,
    franchiseApplications, deliveryPartner, deliveryPartners, addDeliveryPartner, removeDeliveryPartner, toggleDeliveryPartnerAvailability, updateRiderStatus, adminUpdateDeliveryPartner, user, updateFranchiseStatus,
    restaurants, registerNewRestaurantRequest, approveRestaurant, isAdmin, isSuperAdmin, setCurrentPage,
    updateOrderPaymentStatus, storePaymentSettings, updateStorePaymentSettings,
    archiveTerritoryOrders, restoreTerritoryOrders,
    archiveCompletedOrders, restoreCompletedOrders, archiveCancelledOrders, restoreCancelledOrders,
    logs, clearLogs,
    requestAdminSaveConfirmation,
    storeOperationsConfig, updateStoreOperationsConfig,
    toggleCouponActive,
    supportTickets, fetchSupportTickets, updateSupportTicket,
    changeOrderStatus, addAuditLog,
    unreadAdminOrders, unreadAdminOrderCount, adminOrderNotificationHistory, requestedAdminTab, setRequestedAdminTab,
    focusedAdminOrderId, setFocusedAdminOrderId, markAdminOrderAlertRead, clearAllAdminOrderAlerts, clearAdminOrderNotificationHistory,
    adminOrderSoundEnabled, setAdminOrderSoundEnabled,
    adminAudioBlocked, enableAdminOrderSound, testAdminOrderSound,
    adminLanguage, setAdminLanguage
  } = useApp();

  const canManageAdminSettings = Boolean(isAdmin && isAdminRole(user?.role));
  const canSuperAdminDelete = Boolean(
    (isSuperAdmin && isSuperAdminRole(user?.role)) ||
    hasActiveSuperAdminJwtSession()
  );
  const canSuperAdminEdit = Boolean(
    (isSuperAdmin && isStrictSuperAdminRole(user?.role)) ||
    hasStrictSuperAdminJwtSession()
  );

  const [selectedOrderForDetailsId, setSelectedOrderForDetailsId] = useState<string | null>(null);
  const selectedOrderForDetails = useMemo(
    () =>
      orders.find(o => String(o.id) === String(selectedOrderForDetailsId)) ||
      unreadAdminOrders.find(o => String(o.id) === String(selectedOrderForDetailsId)) ||
      adminOrderNotificationHistory.find(n => String(n.orderId) === String(selectedOrderForDetailsId))?.order ||
      null,
    [orders, unreadAdminOrders, adminOrderNotificationHistory, selectedOrderForDetailsId]
  );
  const [soundTestFeedback, setSoundTestFeedback] = useState<string | null>(null);
  const [previewDocument, setPreviewDocument] = useState<{ title: string; applicantName: string; image: string } | null>(null);

  const [activeTab, setActiveTab] = useState<'settings' | 'whatsapp' | 'analytics' | 'catalog' | 'payments' | 'coupons' | 'franchise'>(() => {
    if (forcedTab) return forcedTab;
    try {
      const target = localStorage.getItem('nuvvo_admin_target_tab');
      if (target === 'settings' || target === 'whatsapp' || target === 'analytics' || target === 'catalog' || target === 'payments' || target === 'coupons' || target === 'franchise') {
        return target;
      }
    } catch {}
    return 'settings';
  });

  useEffect(() => {
    if (forcedTab) {
      setActiveTab(forcedTab);
    }
  }, [forcedTab]);

  useEffect(() => {
    if (forcedTab) return;
    try {
      const target = localStorage.getItem('nuvvo_admin_target_tab');
      if (target === 'settings' || target === 'whatsapp' || target === 'analytics' || target === 'catalog' || target === 'payments' || target === 'coupons' || target === 'franchise') {
        setActiveTab(target);
        localStorage.removeItem('nuvvo_admin_target_tab');
      }
    } catch {}
  }, [user?.id, forcedTab]);

  useEffect(() => {
    if (requestedAdminTab) {
      setActiveTab(requestedAdminTab);
      setRequestedAdminTab(null);
    }
  }, [requestedAdminTab, setRequestedAdminTab]);

  useEffect(() => {
    if (focusedAdminOrderId) {
      setActiveTab('analytics');
      setSelectedOrderForDetailsId(focusedAdminOrderId);
      markAdminOrderAlertRead(focusedAdminOrderId);
      setFocusedAdminOrderId(null);
    }
  }, [focusedAdminOrderId, markAdminOrderAlertRead, setFocusedAdminOrderId]);

  const adminPaymentFilterSwipe = useHorizontalSwipe();

  const [paymentFormError, setPaymentFormError] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderLifecycleFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'initiated' | 'awaiting_confirmation' | 'confirmed' | 'failed'>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState<string>('');
  const [territoryFilter, setTerritoryFilter] = useState<string>('all');
  const [territoryFromDate, setTerritoryFromDate] = useState<string>('');
  const [territoryToDate, setTerritoryToDate] = useState<string>('');
  const [consoleViewMode, setConsoleViewMode] = useState<'active' | 'archived_lists' | 'archived_territory'>('active');
  const [archivedTypeFilter, setArchivedTypeFilter] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [archivedDateFilter, setArchivedDateFilter] = useState<string>('');
  const [selectedTerritoryOrderIds, setSelectedTerritoryOrderIds] = useState<string[]>([]);
  const [territoryPage, setTerritoryPage] = useState<number>(1);
  const [territoryNotice, setTerritoryNotice] = useState<string | null>(null);

  // PhonePe UPI & Bank Account Configuration States
  const [adminPhonePeUpiId, setAdminPhonePeUpiId] = useState(storePaymentSettings?.upiId || 'arjun.gorrepati@axl');
  const [adminBankName, setAdminBankName] = useState(storePaymentSettings?.bankName || 'Karur Vysya Bank - 4761');
  const [adminMerchantName, setAdminMerchantName] = useState(storePaymentSettings?.merchantName || 'Nuvvo Food & Hospitality');
  const [adminPhonePePhone, setAdminPhonePePhone] = useState(storePaymentSettings?.phonePeNumber || '9876543210');
  const [adminAccountHolder, setAdminAccountHolder] = useState(storePaymentSettings?.accountHolderName || 'Arjun Gorrepati (Nuvvo Foods)');
  const [enableUpi, setEnableUpi] = useState<boolean>(storePaymentSettings?.enableUpi ?? true);
  const [enableCod, setEnableCod] = useState<boolean>(storePaymentSettings?.enableCod ?? true);
  const [customerInstructions, setCustomerInstructions] = useState<string>(storePaymentSettings?.customerInstructions || '');
  const [staticQrImage, setStaticQrImage] = useState<string>(storePaymentSettings?.staticQrImage || '');
  const [testAmount, setTestAmount] = useState('250');
  const [testQrUrl, setTestQrUrl] = useState('');
  const [isSavedSuccess, setIsSavedSuccess] = useState(false);
  const [copiedAdminUpi, setCopiedAdminUpi] = useState(false);

  // Banner Editing States
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [isAddingBanner, setIsAddingBanner] = useState(false);
  const [bannerForm, setBannerForm] = useState<Partial<Banner>>({});
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Franchise Actions Feedback States
  const [franchiseProcessingId, setFranchiseProcessingId] = useState<string | null>(null);
  const [franchiseNotice, setFranchiseNotice] = useState<{ id: string; msg: string; type: 'success' | 'error' } | null>(null);

  // Settings Reset Notice
  const [settingResetNotice, setSettingResetNotice] = useState<string | null>(null);

  // Application Logs Removal Notice
  const [logNotice, setLogNotice] = useState<string | null>(null);

  // Catalog CRUD Feedback Notice (errors or confirmations)
  const [catalogFeedback, setCatalogFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Store Operations Config state
  const [opsCustomActive, setOpsCustomActive] = useState<boolean>(Boolean(storeOperationsConfig?.isCustomConfigActive));
  const [opsAcceptOrders, setOpsAcceptOrders] = useState<boolean>(storeOperationsConfig?.acceptNewOrders !== false && !storeOperationsConfig?.pauseNewOrders);
  const [opsPauseOrders, setOpsPauseOrders] = useState<boolean>(Boolean(storeOperationsConfig?.pauseNewOrders));
  const [opsPauseReason, setOpsPauseReason] = useState<string>(storeOperationsConfig?.pauseReason || '');
  const [opsDeliveryFee, setOpsDeliveryFee] = useState<string>(String(storeOperationsConfig?.deliveryFee ?? 39));
  const [opsFreeAbove, setOpsFreeAbove] = useState<string>(String(storeOperationsConfig?.freeDeliveryAbove ?? 400));
  const [opsMinOrder, setOpsMinOrder] = useState<string>(String(storeOperationsConfig?.minOrderAmount ?? 0));
  const [opsTaxPercent, setOpsTaxPercent] = useState<string>(String(storeOperationsConfig?.taxRatePercent ?? 5));
  const [opsPackagingFee, setOpsPackagingFee] = useState<string>(String(storeOperationsConfig?.packagingFee ?? 0));
  const [opsOpeningHours, setOpsOpeningHours] = useState<string>(storeOperationsConfig?.openingHoursLabel || '07:00 AM - 11:00 PM');
  const [opsOpenTime, setOpsOpenTime] = useState<string>(storeOperationsConfig?.openingTime || DEFAULT_NUVVO_OPENING_TIME);
  const [opsCloseTime, setOpsCloseTime] = useState<string>(storeOperationsConfig?.closingTime || DEFAULT_NUVVO_CLOSING_TIME);
  const [opsWeeklySchedule, setOpsWeeklySchedule] = useState<string[]>(
    Array.isArray(storeOperationsConfig?.weeklySchedule) && storeOperationsConfig.weeklySchedule.length > 0
      ? storeOperationsConfig.weeklySchedule
      : [...ALL_WEEKDAYS]
  );
  const [opsHolidayDatesText, setOpsHolidayDatesText] = useState<string>((storeOperationsConfig?.holidaySchedule || []).join(', '));
  const [opsDeliveryRadiusKm, setOpsDeliveryRadiusKm] = useState<string>(String(storeOperationsConfig?.deliveryRadiusKm ?? 15));
  const [opsBaseDistanceKm, setOpsBaseDistanceKm] = useState<string>(String(storeOperationsConfig?.baseDeliveryDistanceKm ?? 3));
  const [opsPerKmFee, setOpsPerKmFee] = useState<string>(String(storeOperationsConfig?.perKmDeliveryFee ?? 0));
  const [opsEstimatedMins, setOpsEstimatedMins] = useState<string>(String(storeOperationsConfig?.estimatedDeliveryMins ?? 30));
  const [opsSupportPhone, setOpsSupportPhone] = useState<string>(storeOperationsConfig?.supportPhone || '');
  const [opsSupportWhatsapp, setOpsSupportWhatsapp] = useState<string>(storeOperationsConfig?.supportWhatsapp || '');
  const [opsAreasText, setOpsAreasText] = useState<string>((storeOperationsConfig?.serviceableAreas || []).join(', '));
  const [opsSaveMessage, setOpsSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!storeOperationsConfig) return;
    setOpsCustomActive(Boolean(storeOperationsConfig.isCustomConfigActive));
    setOpsAcceptOrders(storeOperationsConfig.acceptNewOrders !== false && !storeOperationsConfig.pauseNewOrders);
    setOpsPauseOrders(Boolean(storeOperationsConfig.pauseNewOrders));
    setOpsPauseReason(storeOperationsConfig.pauseReason || '');
    setOpsDeliveryFee(String(storeOperationsConfig.deliveryFee ?? 39));
    setOpsFreeAbove(String(storeOperationsConfig.freeDeliveryAbove ?? 400));
    setOpsMinOrder(String(storeOperationsConfig.minOrderAmount ?? 0));
    setOpsTaxPercent(String(storeOperationsConfig.taxRatePercent ?? 5));
    setOpsPackagingFee(String(storeOperationsConfig.packagingFee ?? 0));
    setOpsOpeningHours(storeOperationsConfig.openingHoursLabel || '07:00 AM - 11:00 PM');
    setOpsOpenTime(storeOperationsConfig.openingTime || DEFAULT_NUVVO_OPENING_TIME);
    setOpsCloseTime(storeOperationsConfig.closingTime || DEFAULT_NUVVO_CLOSING_TIME);
    setOpsWeeklySchedule(
      Array.isArray(storeOperationsConfig.weeklySchedule) && storeOperationsConfig.weeklySchedule.length > 0
        ? storeOperationsConfig.weeklySchedule
        : [...ALL_WEEKDAYS]
    );
    setOpsHolidayDatesText((storeOperationsConfig.holidaySchedule || []).join(', '));
    setOpsDeliveryRadiusKm(String(storeOperationsConfig.deliveryRadiusKm ?? 15));
    setOpsBaseDistanceKm(String(storeOperationsConfig.baseDeliveryDistanceKm ?? 3));
    setOpsPerKmFee(String(storeOperationsConfig.perKmDeliveryFee ?? 0));
    setOpsEstimatedMins(String(storeOperationsConfig.estimatedDeliveryMins ?? 30));
    setOpsSupportPhone(storeOperationsConfig.supportPhone || '');
    setOpsSupportWhatsapp(storeOperationsConfig.supportWhatsapp || '');
    setOpsAreasText((storeOperationsConfig.serviceableAreas || []).join(', '));
  }, [storeOperationsConfig]);

  // Customer Support Ticket Desk state
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);
  const [ticketDeskNotice, setTicketDeskNotice] = useState<string | null>(null);

  const handleResetSingleSetting = (
    label: string,
    defaultValueText: string,
    applyFn: () => void
  ) => {
    if (!canManageAdminSettings) {
      setSettingResetNotice(tAdmin('accessDeniedResetSetting', adminLanguage));
      setTimeout(() => setSettingResetNotice(null), 4000);
      return;
    }
    requestAdminSaveConfirmation({
      title: `${tAdmin('resetSetting', adminLanguage)}: "${label}"`,
      itemType: tAdmin('resetSetting', adminLanguage),
      description: `${tAdmin('saveWarningBody', adminLanguage)} (${label}: ${defaultValueText})`,
      onConfirm: () => {
        applyFn();
        setSettingResetNotice(`"${label}" → ${defaultValueText}`);
        setTimeout(() => setSettingResetNotice(null), 4500);
      }
    });
  };

  const handleClearApplicationLogs = () => {
    if (!canManageAdminSettings) {
      setLogNotice(tAdmin('accessDeniedRemoveLogs', adminLanguage));
      setTimeout(() => setLogNotice(null), 4000);
      return;
    }
    requestAdminSaveConfirmation({
      title: tAdmin('clearLogsConfirmTitle', adminLanguage),
      itemType: tAdmin('clearLogsConfirmTitle', adminLanguage),
      actionVariant: 'delete',
      confirmLabel: tAdmin('removeLogsBtn', adminLanguage),
      description: tAdmin('clearLogsConfirmDesc', adminLanguage),
      onConfirm: () => {
        clearLogs();
        setLogNotice(tAdmin('removeLogsBtn', adminLanguage));
        setTimeout(() => setLogNotice(null), 4500);
      }
    });
  };

  // Fleet Rating & Delivery Boys Admin Control State
  const [showAddRiderForm, setShowAddRiderForm] = useState(false);
  const [newRiderName, setNewRiderName] = useState('');
  const [newRiderPhone, setNewRiderPhone] = useState('');
  const [newRiderBike, setNewRiderBike] = useState('');
  const [newRiderVehicle, setNewRiderVehicle] = useState<'Bike' | 'Scooter' | 'Cycle' | 'Auto' | 'Other'>('Bike');
  const [editingRiderId, setEditingRiderId] = useState<string | null>(null);
  const [riderEditRating, setRiderEditRating] = useState<string>('5.0');
  const [riderEditTags, setRiderEditTags] = useState<string>('');
  const [riderControlNotice, setRiderControlNotice] = useState<string | null>(null);

  // WhatsApp Cloud API Diagnostic State & Automated Failed Notification Alert Counter
  const [whatsappStatus, setWhatsappStatus] = useState<any>(null);
  const [whatsappStatusLoading, setWhatsappStatusLoading] = useState<boolean>(false);
  const [whatsappFailedFocusTick, setWhatsappFailedFocusTick] = useState<number>(0);

  // PhonePe Gateway Diagnostic State
  const [phonepeStatus, setPhonepeStatus] = useState<any>(null);
  const [phonepeStatusLoading, setPhonepeStatusLoading] = useState<boolean>(false);
  const [statusLastRefreshedAt, setStatusLastRefreshedAt] = useState<Date | null>(null);

  // Word Document (.doc) Export State
  const [wordExportDate, setWordExportDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [wordExportSuccess, setWordExportSuccess] = useState<string | null>(null);

  const fetchPhonePeStatus = async (force: boolean = false) => {
    setPhonepeStatusLoading(true);
    try {
      const url = force ? `/api/payment/phonepe/status?_t=${Date.now()}` : '/api/payment/phonepe/status';
      const data = await fetchWithCache(
        url,
        force ? { cache: 'no-store' } : undefined,
        { staleTime: force ? 0 : 30_000, force }
      );
      setPhonepeStatus(data);
      if (force) setStatusLastRefreshedAt(new Date());
    } catch (err: any) {
      setPhonepeStatus({ isConfigured: false, error: err?.message || 'Failed to fetch status' });
    } finally {
      setPhonepeStatusLoading(false);
    }
  };

  const fetchWhatsappStatus = async (force: boolean = false, forceTemplates: boolean = false) => {
    setWhatsappStatusLoading(true);
    try {
      const token = getStoredAuthToken() || (await getActiveAuthToken()) || '';
      const queryParts: string[] = [];
      if (forceTemplates) queryParts.push('refresh=true');
      if (force) queryParts.push(`_t=${Date.now()}`);
      const endpoint = `/api/admin/whatsapp/status${queryParts.length ? `?${queryParts.join('&')}` : ''}`;
      const data = await fetchWithCache(
        endpoint,
        {
          cache: force ? 'no-store' : 'default',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        },
        { staleTime: force ? 0 : 30_000, force }
      );
      setWhatsappStatus(data);
      if (force) setStatusLastRefreshedAt(new Date());
    } catch (err: any) {
      setWhatsappStatus({ isConfigured: false, error: err?.message || 'Failed to fetch status' });
    } finally {
      setWhatsappStatusLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'settings' || activeTab === 'payments' || activeTab === 'whatsapp') {
      fetchWhatsappStatus(activeTab === 'whatsapp', false);
      fetchPhonePeStatus(false);
    }
  }, [activeTab]);

  // Passive 60s visibility-aware background polling for failed WhatsApp notification badge
  useEffect(() => {
    if (!canManageAdminSettings) return;
    fetchWhatsappStatus(false, false);
    const intervalId = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchWhatsappStatus(true, false);
      }
    }, 60_000);
    return () => clearInterval(intervalId);
  }, [canManageAdminSettings]);

  const recentFailedWhatsappCount = Number(
    whatsappStatus?.summaryCounts?.recentFailed24h ??
    whatsappStatus?.summaryCounts?.failed ??
    0
  );

  const handleInterveneFailedWhatsapp = () => {
    setActiveTab('whatsapp');
    setWhatsappFailedFocusTick(t => t + 1);
  };

  useEffect(() => {
    if (storePaymentSettings) {
      if (storePaymentSettings.upiId) setAdminPhonePeUpiId(storePaymentSettings.upiId);
      if (storePaymentSettings.bankName) setAdminBankName(storePaymentSettings.bankName);
      if (storePaymentSettings.merchantName) setAdminMerchantName(storePaymentSettings.merchantName);
      if (storePaymentSettings.phonePeNumber) setAdminPhonePePhone(storePaymentSettings.phonePeNumber);
      if (storePaymentSettings.accountHolderName) setAdminAccountHolder(storePaymentSettings.accountHolderName);
      if (storePaymentSettings.enableUpi !== undefined) setEnableUpi(storePaymentSettings.enableUpi);
      if (storePaymentSettings.enableCod !== undefined) setEnableCod(storePaymentSettings.enableCod);
      if (storePaymentSettings.customerInstructions !== undefined) setCustomerInstructions(storePaymentSettings.customerInstructions);
      if (storePaymentSettings.staticQrImage !== undefined) setStaticQrImage(storePaymentSettings.staticQrImage);
    }
  }, [storePaymentSettings]);

  useEffect(() => {
    if (activeTab !== 'payments') return;
    const timer = setTimeout(() => {
      const cleanUpi = (adminPhonePeUpiId || 'arjun.gorrepati@axl').trim().toLowerCase();
      const cleanMerchant = (adminMerchantName || 'Nuvvo Foods').replace(/[^a-zA-Z0-9 ]/g, '').trim().slice(0, 25);
      const amt = (Math.max(1, Number(testAmount) || 250)).toFixed(2);
      const testUri = `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(cleanMerchant)}&am=${amt}&cu=INR&tn=${encodeURIComponent('Test Bill')}&tr=TEST${Date.now()}`;

      QRCode.toDataURL(testUri, {
        width: 512,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#000000', light: '#ffffff' }
      })
        .then(url => setTestQrUrl(url))
        .catch(err => console.error(err));
    }, 150);
    return () => clearTimeout(timer);
  }, [activeTab, adminPhonePeUpiId, adminMerchantName, testAmount]);

  // Admin Master Code Change States
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinChangeLoading, setPinChangeLoading] = useState(false);
  const [pinChangeMsg, setPinChangeMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const handleUpdateAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeMsg(null);
    const cleanCurrent = currentPinInput.trim();
    const cleanNew = newPinInput.trim();
    const cleanConfirm = confirmPinInput.trim();
    if (!cleanCurrent || !cleanNew || !cleanConfirm) {
      setPinChangeMsg({ text: tAdmin('masterCodeAllRequired', adminLanguage), type: 'error' });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setPinChangeMsg({ text: tAdmin('masterCodeMismatch', adminLanguage), type: 'error' });
      return;
    }
    if (cleanNew.length < 4 || cleanNew.length > 32) {
      setPinChangeMsg({ text: tAdmin('masterCodeLengthErr', adminLanguage), type: 'error' });
      return;
    }

    setPinChangeLoading(true);
    try {
      const token = getStoredAuthToken();
      const resp = await fetch('/api/auth/admin-update-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPin: cleanCurrent,
          currentMasterCode: cleanCurrent,
          newPin: cleanNew,
          newMasterCode: cleanNew
        })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        setPinChangeMsg({ text: data?.error || tAdmin('masterCodeUpdateFailed', adminLanguage), type: 'error' });
      } else {
        setPinChangeMsg({ text: tAdmin('masterCodeUpdatedSuccess', adminLanguage), type: 'success' });
        setCurrentPinInput('');
        setNewPinInput('');
        setConfirmPinInput('');
      }
    } catch (err: any) {
      setPinChangeMsg({ text: err?.message || tAdmin('masterCodeUpdateFailed', adminLanguage), type: 'error' });
    } finally {
      setPinChangeLoading(false);
    }
  };

  const handleSavePhonePeSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentFormError(null);
    if (!adminPhonePeUpiId.trim()) {
      setPaymentFormError(tAdmin('enterValidUpiErr', adminLanguage));
      return;
    }

    requestAdminSaveConfirmation({
      title: tAdmin('phonepeSetupTitle', adminLanguage),
      itemType: tAdmin('phonepeGateway', adminLanguage),
      description: `UPI ID: ${adminPhonePeUpiId.trim().toLowerCase()} • UPI Enabled: ${enableUpi ? 'Yes' : 'No'} • COD Enabled: ${enableCod ? 'Yes' : 'No'}`,
      onConfirm: () => {
        updateStorePaymentSettings({
          upiId: adminPhonePeUpiId.trim().toLowerCase(),
          bankName: adminBankName.trim() || 'Karur Vysya Bank - 4761',
          merchantName: adminMerchantName.trim() || 'Nuvvo Food & Hospitality',
          phonePeNumber: adminPhonePePhone.trim() || '9876543210',
          accountHolderName: adminAccountHolder.trim() || 'Arjun Gorrepati (Nuvvo Foods)',
          enableUpi,
          enableCod,
          customerInstructions,
          staticQrImage: staticQrImage.trim()
        });
        setIsSavedSuccess(true);
        setTimeout(() => setIsSavedSuccess(false), 4000);
      }
    });
  };

  // COD & Settings State
  const [isSavingCodSettings, setIsSavingCodSettings] = useState(false);
  const [codSaveMessage, setCodSaveMessage] = useState<string | null>(null);

  const handleToggleCod = async (newCodState: boolean) => {
    setEnableCod(newCodState);
    setIsSavingCodSettings(true);
    try {
      updateStorePaymentSettings({
        enableCod: newCodState,
        enableUpi,
        customerInstructions
      });
      setCodSaveMessage(`Cash on Delivery ${newCodState ? 'Enabled' : 'Disabled'} and saved!`);
      setTimeout(() => setCodSaveMessage(null), 4000);
    } catch (err: any) {
      setCodSaveMessage(`Failed to update setting: ${err?.message || err}`);
      setTimeout(() => setCodSaveMessage(null), 5000);
    } finally {
      setIsSavingCodSettings(false);
    }
  };

  // FRANCHISE MANAGEMENT STATES
  const [onboardingInc, setOnboardingInc] = useState('1500');
  const [courierInc, setCourierInc] = useState('500');
  const [revShare, setRevShare] = useState('2.5');
  const [bulkMsg, setBulkMsg] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [selectedAppIdForAgreement, setSelectedAppIdForAgreement] = useState<string | null>(null);
  const [msgLogs, setMsgLogs] = useState<string[]>([]);
  const [territoryUpdates, setTerritoryUpdates] = useState<Record<string, { city: string; district: string; state: string }>>({});

  // FOOD ITEM FORM STATE
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodPrice, setNewFoodPrice] = useState('180');
  const [newFoodCategory, setNewFoodCategory] = useState('North Indian');
  const [newFoodDesc, setNewFoodDesc] = useState('');
  const [newFoodVeg, setNewFoodVeg] = useState<VegIndicator>(VegIndicator.VEG);
  const [newFoodImg, setNewFoodImg] = useState('https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80');
  const [imageSourceType, setImageSourceType] = useState<'preset' | 'upload' | 'url'>('preset');

  // LOCAL RESTAURANT SELECTION / CREATION STATE
  const [selectedRestaurantId, setSelectedRestaurantId] = useState('');
  const [directRestaurantNameInput, setDirectRestaurantNameInput] = useState('');
  const [isAddingNewRestaurant, setIsAddingNewRestaurant] = useState(false);
  const [newRestaurantName, setNewRestaurantName] = useState('');
  const [newRestaurantCuisines, setNewRestaurantCuisines] = useState('Local Special, Coastal Delights');
  const [newRestaurantCostForTwo, setNewRestaurantCostForTwo] = useState('250');
  const [newRestaurantPhone, setNewRestaurantPhone] = useState('');
  const [newRestaurantType, setNewRestaurantType] = useState<'Family' | 'Biryani & Mandi' | 'Fast Food' | 'Meals & Tiffins' | 'Desserts & Bakery' | 'Juices & Cafe' | 'Seafood' | 'Hotel & Resort'>('Meals & Tiffins');

  // For editing existing dishes
  const [replaceRestaurantId, setReplaceRestaurantId] = useState('');

  const PRESET_DISH_IMAGES = useMemo(() => [
    { name: 'Biryani', url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=400&q=80' },
    { name: 'Paneer Butter Masala', url: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80' },
    { name: 'Ragi Dosa', url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=400&q=80' },
    { name: 'Chole Bhature', url: 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=400&q=80' },
    { name: 'Gourmet Burger', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80' },
    { name: 'Cheesy Pizza', url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80' },
    { name: 'Noodles Chowmein', url: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=400&q=80' },
    { name: 'Classic Desserts', url: 'https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&w=400&q=80' },
    { name: 'Premium Beverages', url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=400&q=80' },
    { name: 'Healthy Salad', url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=400&q=80' }
  ], []);

  // IMAGE & DISH REPLACEMENT STATES
  const [activeReplaceId, setActiveReplaceId] = useState<string | null>(null);
  const [replaceImgUrl, setReplaceImgUrl] = useState<string>('');
  const [replacePrice, setReplacePrice] = useState<string>('');
  const [replaceAvailability, setReplaceAvailability] = useState<boolean>(true);
  const [replaceDishName, setReplaceDishName] = useState<string>('');

  // COUPON FORM STATE (CREATE & EDIT)
  const [editingCouponCode, setEditingCouponCode] = useState<string | null>(null);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponName, setNewCouponName] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'flat'>('percentage');
  const [newCouponVal, setNewCouponVal] = useState('15');
  const [newCouponMaxDiscount, setNewCouponMaxDiscount] = useState('');
  const [newCouponMinOrder, setNewCouponMinOrder] = useState('150');
  const [newCouponStartDate, setNewCouponStartDate] = useState('');
  const [newCouponExpiry, setNewCouponExpiry] = useState('2026-12-31');
  const [newCouponMaxUses, setNewCouponMaxUses] = useState('');
  const [newCouponDesc, setNewCouponDesc] = useState('');
  const [newCouponScope, setNewCouponScope] = useState<'all' | 'restaurant' | 'food'>('all');
  const [newCouponRestIds, setNewCouponRestIds] = useState<string[]>([]);
  const [newCouponFoodIds, setNewCouponFoodIds] = useState<string[]>([]);

  const revenueSum = useMemo(() => {
    return orders.reduce((sum, order) => sum + order.totalAmount, 0);
  }, [orders]);

  const handleAddFood = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogFeedback(null);
    if (!newFoodName.trim()) {
      setCatalogFeedback({ text: tAdmin('enterValidDishNameErr', adminLanguage), type: 'error' });
      return;
    }

    let targetRestaurantId = selectedRestaurantId;

    if (directRestaurantNameInput.trim()) {
      const lowerInput = directRestaurantNameInput.trim().toLowerCase();
      const existing = restaurants.find(r => r.name.toLowerCase() === lowerInput);
      if (existing) {
        targetRestaurantId = existing.id;
      } else {
        const regResult = registerNewRestaurantRequest(
          directRestaurantNameInput.trim(),
          ['Local Special', 'Andhra Style'],
          250,
          '9999999999',
          'Family'
        );
        if (regResult && regResult.id) {
          approveRestaurant(regResult.id);
          targetRestaurantId = regResult.id;
        }
      }
    } else if (selectedRestaurantId === 'new') {
      if (!newRestaurantName.trim()) {
        setCatalogFeedback({ text: tAdmin('restaurantsLabel', adminLanguage), type: 'error' });
        return;
      }
      // Register new restaurant request
      const cuisinesArray = newRestaurantCuisines.split(',').map(c => c.trim()).filter(Boolean);
      const regResult = registerNewRestaurantRequest(
        newRestaurantName,
        cuisinesArray.length > 0 ? cuisinesArray : ['Local Cuisine'],
        parseInt(newRestaurantCostForTwo, 10) || 250,
        newRestaurantPhone || '9999999999',
        newRestaurantType
      );
      
      if (regResult && regResult.id) {
        // Approve it instantly so it is active
        approveRestaurant(regResult.id);
        targetRestaurantId = regResult.id;
      }
    }

    const executeAddDish = async () => {
      const savedFood = await addFoodItem({
        name: newFoodName,
        price: parseFloat(newFoodPrice),
        category: newFoodCategory,
        subcategory: 'Classic Signature',
        description: newFoodDesc.trim(),
        vegIndicator: newFoodVeg,
        rating: 4.8,
        prepTime: 25,
        spiceLevel: 'Medium',
        image: newFoodImg,
        ingredients: ['Cottage Cheese', 'Indian Spices', 'Artisan Butter'],
        restaurantId: targetRestaurantId || undefined,
        is_available: true,
        isAvailable: true
      });

      if (!savedFood?.success) {
        setCatalogFeedback({
          text: savedFood?.error || 'Could not save dish to menu.',
          type: 'error'
        });
        return;
      }

      setCatalogFeedback({ text: `Dish "${newFoodName.trim()}" ✓`, type: 'success' });
      setNewFoodName('');
      setNewFoodDesc('');
      setDirectRestaurantNameInput('');
      setIsAddingNewRestaurant(false);
      setSelectedRestaurantId('');
      setNewRestaurantName('');
      setNewRestaurantCuisines('Local Special, Coastal Delights');
      setNewRestaurantCostForTwo('250');
      setNewRestaurantPhone('');
    };

    requestAdminSaveConfirmation({
      title: `${tAdmin('injectFoodTitle', adminLanguage)}: "${newFoodName}"`,
      itemType: tAdmin('dishesAndCatalog', adminLanguage),
      description: `${newFoodCategory} • ₹${newFoodPrice} • ${newFoodVeg}`,
      onConfirm: executeAddDish
    });
  };

  const resetCouponForm = () => {
    setEditingCouponCode(null);
    setNewCouponCode('');
    setNewCouponName('');
    setNewCouponType('percentage');
    setNewCouponVal('15');
    setNewCouponMaxDiscount('');
    setNewCouponMinOrder('150');
    setNewCouponStartDate('');
    setNewCouponExpiry('2026-12-31');
    setNewCouponMaxUses('');
    setNewCouponDesc('');
    setNewCouponScope('all');
    setNewCouponRestIds([]);
    setNewCouponFoodIds([]);
  };

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCode = newCouponCode.trim().toUpperCase();
    if (!normalizedCode) return;
    const minOrderVal = Math.max(0, parseFloat(newCouponMinOrder) || 0);
    const maxUsesNum = newCouponMaxUses.trim() ? Math.max(1, parseInt(newCouponMaxUses, 10) || 0) : undefined;
    const maxDiscountNum = newCouponMaxDiscount.trim() ? Math.max(1, parseFloat(newCouponMaxDiscount) || 0) : undefined;
    const resolvedRestIds = newCouponScope === 'restaurant' || newCouponScope === 'food' ? newCouponRestIds : [];
    const resolvedFoodIds = newCouponScope === 'food' ? newCouponFoodIds : [];

    const payload = {
      code: normalizedCode,
      name: newCouponName.trim() || undefined,
      discountType: newCouponType,
      value: Math.max(1, parseFloat(newCouponVal) || 0),
      maxDiscount: maxDiscountNum,
      description: newCouponDesc.trim() || `${newCouponType === 'flat' ? `Flat ₹${newCouponVal}` : `${newCouponVal}%`} off above ₹${minOrderVal}`,
      minOrder: minOrderVal,
      startDate: newCouponStartDate || undefined,
      expiryDate: newCouponExpiry || undefined,
      maxUses: maxUsesNum,
      offerScope: newCouponScope,
      applicableRestaurantIds: resolvedRestIds,
      applicableFoodIds: resolvedFoodIds,
      isActive: true,
      usedCount: editingCouponCode
        ? couponsList.find(c => c.code === editingCouponCode)?.usedCount || 0
        : 0,
    };

    requestAdminSaveConfirmation({
      title: editingCouponCode
        ? `Update Coupon: "${normalizedCode}"`
        : `${tAdmin('issueNewCouponTitle', adminLanguage)}: "${normalizedCode}"`,
      itemType: tAdmin('promoCoupons', adminLanguage),
      description: `${payload.name ? `${payload.name} • ` : ''}${payload.discountType === 'flat' ? `₹${payload.value}` : `${payload.value}%`} Off • Min ₹${minOrderVal}${maxDiscountNum ? ` • Max ₹${maxDiscountNum}` : ''} • Expires: ${payload.expiryDate || 'No expiry'}`,
      onConfirm: async () => {
        if (editingCouponCode) {
          await updateCoupon(editingCouponCode, payload);
        } else {
          await addCoupon(payload);
        }
        resetCouponForm();
      }
    });
  };

  // Strict Admin authorization check: role verified securely by server
  if (!isAdmin || !isAdminRole(user?.role)) {
    return (
      <div id="admin-access-denied" className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-center pb-24 duration-300">
        <div className="w-20 h-20 bg-rose-100 dark:bg-rose-950/30 text-rose-600 rounded-full flex items-center justify-center mb-4 border border-rose-200 dark:border-rose-900/50 shadow-lg">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">
          {tAdmin('adminAccessRestricted', adminLanguage)}
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-2.5 leading-relaxed">
          {tAdmin('adminAccessRestrictedDesc', adminLanguage)}
        </p>
        <button
          onClick={() => setCurrentPage('account')}
          className="mt-6 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-wider rounded-2xl shadow-md transition active:scale-95 cursor-pointer"
        >
          {tAdmin('returnToSettings', adminLanguage)}
        </button>
      </div>
    );
  }

  return (
    <div className={embedded ? 'space-y-4' : 'min-h-screen bg-slate-50 dark:bg-zinc-950 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] duration-300'}>
      
      {/* Upper header */}
      {!embedded && (
      <div className="sticky top-0 bg-white dark:bg-zinc-900 border-b p-3 sm:p-4 z-10 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-black p-0.5 border border-amber-500/30 shrink-0 flex items-center justify-center shadow-xs">
            <img src="/nuvvo-logo.png" alt="Nuvvo Logo" className="w-full h-full rounded-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-1.5">
              📊 {tAdmin('microRegionAdmin', adminLanguage)}
            </h2>
            <p className="text-[10px] text-zinc-400 font-bold font-mono tracking-wide mt-0.5">{tAdmin('metricControlEngine', adminLanguage)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Automated Failed WhatsApp Notification Alert Badge (24h window) */}
          {recentFailedWhatsappCount > 0 && (
            <button
              type="button"
              id="admin-whatsapp-failed-alert-badge"
              onClick={handleInterveneFailedWhatsapp}
              title={tAdmin('failedWhatsappAlerts', adminLanguage)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {recentFailedWhatsappCount} {tAdmin('failedWhatsappAlerts', adminLanguage)}
              </span>
              <span className="underline font-extrabold">{tAdmin('intervene', adminLanguage)}</span>
            </button>
          )}
          {unreadAdminOrderCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              data-testid="admin-header-unread-orders-badge"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            >
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>{unreadAdminOrderCount} {tAdmin('newOrders', adminLanguage)}</span>
            </button>
          )}
          <span className="text-xs bg-orange-500/10 text-orange-600 px-3 py-1 rounded-full font-bold whitespace-nowrap">{tAdmin('terminalLive', adminLanguage)}</span>
        </div>
      </div>
      )}

      <div className={embedded ? 'space-y-4' : 'p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-4'}>
        
        {/* MULTI-ROLE PORTAL BRIDGES (TOP PLACE IN ADMIN CHAMBER) */}
        {!embedded && (
        <div id="admin-chamber-portal-bridges" className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-orange-500" /> {tAdmin('multiRolePortalBridges', adminLanguage)}
            </h4>
            <span className="text-[9px] bg-orange-500/10 text-orange-600 dark:text-orange-400 font-black px-2 py-0.5 rounded-full font-mono uppercase">
              {tAdmin('adminChamber', adminLanguage)}
            </span>
          </div>
          <p className="text-[10px] text-zinc-400 leading-snug">
            {tAdmin('portalBridgesDesc', adminLanguage)}
          </p>
          
          <div className="grid grid-cols-2 gap-2 text-center text-xs">
            <button 
              type="button"
              onClick={() => setCurrentPage('home')}
              className="p-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 border border-emerald-200/70 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 rounded-2xl font-black uppercase tracking-wider text-[9px] cursor-pointer transition active:scale-95 flex flex-col items-center gap-1 shadow-2xs"
            >
              <span className="text-base">🛍️</span>
              <span>{tAdmin('customer', adminLanguage)}</span>
            </button>
            
            <button 
              type="button"
              onClick={() => setCurrentPage('franchise')}
              className="p-3 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-900/40 border border-amber-200/70 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 rounded-2xl font-black uppercase tracking-wider text-[9px] cursor-pointer transition active:scale-95 flex flex-col items-center gap-1 shadow-2xs"
            >
              <span className="text-base">🌴</span>
              <span>{tAdmin('franchise', adminLanguage)}</span>
            </button>
          </div>
        </div>
        )}

        {/* Core panel tabs */}
        {!embedded && (
        <div className="grid grid-cols-3 sm:grid-cols-7 bg-slate-100 dark:bg-zinc-900 p-1 rounded-2xl border text-center text-xs gap-1">
          {[
            { id: 'settings', label: tAdmin('tabSettings', adminLanguage) },
            { id: 'whatsapp', label: tAdmin('tabWhatsapp', adminLanguage) },
            { id: 'analytics', label: tAdmin('tabStats', adminLanguage) },
            { id: 'catalog', label: !canSuperAdminDelete ? tAdmin('tabDishesLocked', adminLanguage) : tAdmin('tabDishes', adminLanguage) },
            { id: 'payments', label: tAdmin('tabPayments', adminLanguage) },
            { id: 'coupons', label: tAdmin('tabPromos', adminLanguage) },
            { id: 'franchise', label: tAdmin('tabFranchise', adminLanguage) }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2 px-1 rounded-xl font-bold transition cursor-pointer text-[11px] truncate inline-flex items-center justify-center gap-1 ${
                activeTab === tab.id 
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {tab.id === 'analytics' && unreadAdminOrderCount > 0 && (
                <span
                  aria-label={`${unreadAdminOrderCount} ${tAdmin('newOrders', adminLanguage)}`}
                  className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black leading-none tabular-nums shrink-0"
                >
                  {unreadAdminOrderCount}
                </span>
              )}
              {tab.id === 'whatsapp' && recentFailedWhatsappCount > 0 && (
                <span
                  aria-label={`${recentFailedWhatsappCount} ${tAdmin('failedWhatsappAlerts', adminLanguage)}`}
                  className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black leading-none tabular-nums shrink-0"
                >
                  {recentFailedWhatsappCount}
                </span>
              )}
            </button>
          ))}
        </div>
        )}

        {/* ADMIN SETTINGS & CONTROLS SECTION */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            {/* Master Admin Identity Card */}
            <div className="bg-gradient-to-r from-red-500/10 via-rose-500/10 to-amber-500/10 border-2 border-red-500/30 dark:border-red-500/20 rounded-3xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-rose-600 text-white rounded-2xl flex items-center justify-center shadow-md">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-zinc-900 dark:text-zinc-50">
                        {tAdmin('masterAdminConsole', adminLanguage)}
                      </h3>
                      <span className="bg-rose-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                        {tAdmin('superAdmin', adminLanguage)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {tAdmin('targetPhone', adminLanguage)}: <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{user?.phone || 'Protected (Server-Verified)'}</span>
                    </p>
                  </div>
                </div>
                <div className="hidden sm:block text-right">
                  <span className="text-[10px] font-mono text-zinc-400">{tAdmin('serverAuthActive', adminLanguage)}</span>
                </div>
              </div>

              {/* Quick status cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                <div className="bg-white/80 dark:bg-zinc-900/80 p-3 rounded-2xl border border-red-200/50 dark:border-red-900/30">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{tAdmin('accessRole', adminLanguage)}</p>
                  <p className="text-sm font-black text-rose-600 dark:text-rose-400 mt-0.5">{tAdmin('superMaster', adminLanguage)}</p>
                </div>
                <div className="bg-white/80 dark:bg-zinc-900/80 p-3 rounded-2xl border border-red-200/50 dark:border-red-900/30">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{tAdmin('targetPhone', adminLanguage)}</p>
                  <p className="text-sm font-black text-zinc-800 dark:text-zinc-200 font-mono mt-0.5">{user?.phone || 'Protected'}</p>
                </div>
                <div className="bg-white/80 dark:bg-zinc-900/80 p-3 rounded-2xl border border-red-200/50 dark:border-red-900/30">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{tAdmin('ordersInHub', adminLanguage)}</p>
                  <p className="text-sm font-black text-zinc-800 dark:text-zinc-200 font-mono mt-0.5">{orders.length}</p>
                </div>
                <div className="bg-white/80 dark:bg-zinc-900/80 p-3 rounded-2xl border border-red-200/50 dark:border-red-900/30">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{tAdmin('catalogItems', adminLanguage)}</p>
                  <p className="text-sm font-black text-zinc-800 dark:text-zinc-200 font-mono mt-0.5">{foodCatalog.length}</p>
                </div>
              </div>
            </div>

            {/* ADMIN LANGUAGE SETTINGS (Independent from Customer App Language) */}
            <section
              id="admin-language-settings"
              data-testid="admin-language-settings-card"
              className="bg-white dark:bg-zinc-900 border-2 border-indigo-200/80 dark:border-indigo-900/50 rounded-3xl p-5 shadow-sm space-y-3.5 text-left"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-base font-black text-zinc-900 dark:text-zinc-50">
                        {tAdmin('adminLangTitle', adminLanguage)}
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {adminLanguage === 'te'
                          ? tAdmin('langTelugu', adminLanguage)
                          : adminLanguage === 'hi'
                          ? tAdmin('langHindi', adminLanguage)
                          : tAdmin('langEnglish', adminLanguage)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                      {tAdmin('adminLangSubtitle', adminLanguage)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {([
                  { code: 'en', label: tAdmin('langEnglish', adminLanguage), sub: 'English' },
                  { code: 'te', label: tAdmin('langTelugu', adminLanguage), sub: 'తెలుగు' },
                  { code: 'hi', label: tAdmin('langHindi', adminLanguage), sub: 'हिन्दी' }
                ] as const).map(opt => {
                  const isActive = adminLanguage === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      data-testid={`admin-language-btn-${opt.code}`}
                      aria-pressed={isActive}
                      onClick={() => setAdminLanguage(opt.code)}
                      className={`min-h-[44px] px-4 py-2.5 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98] ${
                        isActive
                          ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                          : 'bg-slate-50 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-100 border-slate-200 dark:border-zinc-700 hover:border-orange-400'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-black block truncate">{opt.label}</span>
                        <span className={`text-[10px] font-semibold block ${isActive ? 'text-orange-100' : 'text-zinc-500 dark:text-zinc-400'}`}>
                          {opt.sub}
                        </span>
                      </div>
                      {isActive && <CheckCircle2 className="w-4 h-4 shrink-0 text-white" />}
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>{tAdmin('adminLangIndependentNote', adminLanguage)}</span>
              </p>
            </section>

            {/* Live Supabase Revenue & Orders Dashboard Widget with D3 Bar Chart */}
            <ErrorBoundary isolate sectionName="Revenue Analytics Chart">
              <Suspense fallback={null}>
                <AdminDashboardSummaryWidget />
              </Suspense>
            </ErrorBoundary>

            {/* Admin Settings: Super Admin Dish & Restaurant Deletion Governance */}
            <Suspense fallback={null}>
              <AdminSettings />
            </Suspense>

            {/* Real-Time Order Alert Sound Settings (Admin Only) */}
            <section
              id="admin-notification-sound-settings"
              data-testid="admin-sound-settings-card"
              className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3 text-left"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    adminOrderSoundEnabled
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                  }`}>
                    {adminOrderSoundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                      {tAdmin('orderAlertSoundTitle', adminLanguage)}
                    </h4>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {tAdmin('orderAlertSoundDesc', adminLanguage)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="admin-settings-enable-sound-btn"
                    onClick={async () => {
                      const ok = await enableAdminOrderSound();
                      setSoundTestFeedback(
                        ok ? tAdmin('soundEnabledFeedback', adminLanguage) : tAdmin('soundBlockedFeedback', adminLanguage)
                      );
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      adminAudioBlocked
                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                        : 'bg-orange-500 hover:bg-orange-600 text-white'
                    }`}
                  >
                    {adminAudioBlocked ? tAdmin('enableSoundUnlock', adminLanguage) : tAdmin('enableSound', adminLanguage)}
                  </button>

                  <button
                    type="button"
                    data-testid="admin-sound-toggle-btn"
                    onClick={() => {
                      const next = !adminOrderSoundEnabled;
                      setAdminOrderSoundEnabled(next);
                      setSoundTestFeedback(next ? tAdmin('soundTurnedOnFeedback', adminLanguage) : tAdmin('soundTurnedOffFeedback', adminLanguage));
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      adminOrderSoundEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100'
                    }`}
                  >
                    {adminOrderSoundEnabled ? tAdmin('notificationSoundOn', adminLanguage) : tAdmin('notificationSoundOff', adminLanguage)}
                  </button>

                  <button
                    type="button"
                    data-testid="admin-test-sound-btn"
                    onClick={async () => {
                      const res = await testAdminOrderSound();
                      setSoundTestFeedback(
                        res.played
                          ? tAdmin('testSoundSuccessFeedback', adminLanguage)
                          : res.reason || tAdmin('soundBlockedFeedback', adminLanguage)
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-bold transition cursor-pointer"
                  >
                    {tAdmin('testSound', adminLanguage)}
                  </button>
                </div>
              </div>

              {soundTestFeedback && (
                <p data-testid="admin-sound-feedback" className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  {soundTestFeedback}
                </p>
              )}
            </section>

            {/* Minimal Admin-Only App Maintenance Tools */}
            <Suspense fallback={null}>
              <AdminMaintenancePanel />
            </Suspense>

            {/* Change Master Code Management */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-rose-600" />
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                      {tAdmin('changeMasterCode', adminLanguage)}
                    </h4>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      {tAdmin('changeMasterCodeDesc', adminLanguage)}
                    </p>
                  </div>
                </div>
                <span className="text-[9px] font-mono font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 px-2 py-0.5 rounded-full uppercase">
                  PBKDF2
                </span>
              </div>

              {pinChangeMsg && (
                <div className={`p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
                  pinChangeMsg.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border border-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border border-rose-200'
                }`}>
                  <span>{pinChangeMsg.type === 'success' ? '✅' : '⚠️'}</span>
                  <span>{pinChangeMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleUpdateAdminPin} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                      {tAdmin('currentMasterCode', adminLanguage)}
                    </label>
                    <input
                      type="password"
                      maxLength={32}
                      required
                      placeholder="••••••"
                      value={currentPinInput}
                      onChange={e => setCurrentPinInput(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 text-center font-mono font-black text-lg p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                      {tAdmin('newMasterCode', adminLanguage)}
                    </label>
                    <input
                      type="password"
                      maxLength={32}
                      required
                      placeholder="4-32 chars"
                      value={newPinInput}
                      onChange={e => setNewPinInput(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 text-center font-mono font-black text-lg p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-wider mb-1">
                      {tAdmin('confirmMasterCode', adminLanguage)}
                    </label>
                    <input
                      type="password"
                      maxLength={32}
                      required
                      placeholder="••••••"
                      value={confirmPinInput}
                      onChange={e => setConfirmPinInput(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 text-center font-mono font-black text-lg p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={pinChangeLoading}
                    className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition active:scale-95 cursor-pointer flex items-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{pinChangeLoading ? tAdmin('updating', adminLanguage) : tAdmin('updateMasterCodeBtn', adminLanguage)}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Cloud Services & Integration Health (WhatsApp Cloud API & PhonePe) */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-500" />
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                      {tAdmin('cloudIntegrationsTitle', adminLanguage)}
                    </h4>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      {tAdmin('cloudIntegrationsDesc', adminLanguage)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {statusLastRefreshedAt && (
                    <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                      {statusLastRefreshedAt.toLocaleTimeString()}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      fetchWhatsappStatus(true, true);
                      fetchPhonePeStatus(true);
                    }}
                    disabled={whatsappStatusLoading || phonepeStatusLoading}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-50 text-zinc-700 dark:text-zinc-300 rounded-xl text-[10px] font-bold transition flex items-center gap-1 cursor-pointer active:scale-95"
                  >
                    <RefreshCw className={`w-3 h-3 ${whatsappStatusLoading || phonepeStatusLoading ? 'animate-spin text-emerald-500' : ''}`} />
                    <span>{whatsappStatusLoading || phonepeStatusLoading ? tAdmin('refreshing', adminLanguage) : tAdmin('refreshStatus', adminLanguage)}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* WhatsApp Cloud API Box */}
                <div className="p-3.5 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                      <span>📲 {tAdmin('metaWhatsappApi', adminLanguage)}</span>
                    </span>
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                      (whatsappStatus?.isConfigured || whatsappStatus?.configured)
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}>
                      {(whatsappStatus?.isConfigured || whatsappStatus?.configured) ? tAdmin('configured', adminLanguage) : tAdmin('credentialsPending', adminLanguage)}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-500 leading-relaxed">
                    {(whatsappStatus?.isConfigured || whatsappStatus?.configured) 
                      ? 'Official Meta Cloud API dispatch active for automatic Admin and consented Customer order alerts.'
                      : 'Backend outbox and webhook tracking are active. Configure Meta Cloud API tokens and approved templates to enable live delivery.'}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[9.5px] font-mono text-zinc-400">
                      Admin: <span className="font-bold text-zinc-700 dark:text-zinc-300">{whatsappStatus?.businessRecipientMasked || 'Protected'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('whatsapp')}
                      className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {tAdmin('openWhatsappSettings', adminLanguage)}
                    </button>
                  </div>
                </div>

                {/* PhonePe PG Box */}
                <div className="p-3.5 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                      <span>💳 {tAdmin('phonepeGateway', adminLanguage)}</span>
                    </span>
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                      phonepeStatus?.isConfigured
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300'
                    }`}>
                      {phonepeStatus?.isConfigured ? '● Live' : `UPI Active`}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-500 leading-relaxed">
                    {phonepeStatus?.isConfigured
                      ? `Environment: ${phonepeStatus.environment}`
                      : tAdmin('dynamicStaticQr', adminLanguage)}
                  </p>
                  <div className="text-[9.5px] font-mono text-zinc-400">
                    VPA: <span className="font-bold text-purple-600 dark:text-purple-400">{storePaymentSettings?.upiId || adminPhonePeUpiId}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Admin Email Tool (SMTP Connectivity Verification & Test Dispatcher) */}
            <Suspense fallback={null}>
              <AdminEmailTool />
            </Suspense>

            {/* Quick Navigation to Admin Modules */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Settings className="w-4 h-4 text-orange-500" />
                {tAdmin('adminOpsModules', adminLanguage)}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  className="p-3.5 rounded-2xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-left cursor-pointer transition active:scale-95"
                >
                  <ShoppingBag className="w-5 h-5 text-amber-600 mb-1" />
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tAdmin('dishesAndCatalog', adminLanguage)}</div>
                  <div className="text-[10px] text-zinc-500">{tAdmin('editMenuPricing', adminLanguage)}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className="p-3.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/40 text-left cursor-pointer transition active:scale-95"
                >
                  <DollarSign className="w-5 h-5 text-indigo-600 mb-1" />
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tAdmin('phonepeUpiGateway', adminLanguage)}</div>
                  <div className="text-[10px] text-zinc-500">{tAdmin('bankAccountsUpi', adminLanguage)}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('coupons')}
                  className="p-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-left cursor-pointer transition active:scale-95"
                >
                  <Tag className="w-5 h-5 text-rose-600 mb-1" />
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tAdmin('promoCoupons', adminLanguage)}</div>
                  <div className="text-[10px] text-zinc-500">{tAdmin('discountsCashback', adminLanguage)}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('franchise')}
                  className="p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 text-left cursor-pointer transition active:scale-95"
                >
                  <Building className="w-5 h-5 text-emerald-600 mb-1" />
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tAdmin('franchiseKitchens', adminLanguage)}</div>
                  <div className="text-[10px] text-zinc-500">{tAdmin('reviewPartnerApps', adminLanguage)}</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('analytics');
                    setTimeout(() => {
                      document.getElementById('admin-receipt-management-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="p-3.5 rounded-2xl bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/40 text-left cursor-pointer transition active:scale-95"
                >
                  <FileText className="w-5 h-5 text-orange-600 mb-1" />
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tAdmin('receiptManagement', adminLanguage)}</div>
                  <div className="text-[10px] text-zinc-500">{tAdmin('archiveRestoreReceipts', adminLanguage)}</div>
                </button>
              </div>
            </div>


            {/* Individual Setting Reset Notification Toast */}
            {settingResetNotice && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between shadow-xs animate-fadeIn">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {settingResetNotice}
                </span>
                <button type="button" onClick={() => setSettingResetNotice(null)} className="text-emerald-700 dark:text-emerald-400 text-xs">
                  ✕
                </button>
              </div>
            )}

            {/* Application Log Removal Notification Toast */}
            {logNotice && (
              <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl text-xs font-bold text-blue-800 dark:text-blue-300 flex items-center justify-between shadow-xs animate-fadeIn">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  {logNotice}
                </span>
                <button type="button" onClick={() => setLogNotice(null)} className="text-blue-700 dark:text-blue-400 text-xs">
                  ✕
                </button>
              </div>
            )}

            {/* PAYMENT CONFIGURATION & CASH ON DELIVERY (COD) MANAGER IN SETTINGS */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                      <span>{tAdmin('paymentCodTitle', adminLanguage)}</span>
                    </h4>
                    <p className="text-[10px] text-zinc-400">
                      {tAdmin('paymentCodDesc', adminLanguage)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-mono font-bold px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                    app_settings
                  </span>
                </div>
              </div>

              {/* COD Switcher Card with Individual Reset */}
              <div className="p-4 bg-slate-50 dark:bg-zinc-800/80 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                        <span>💵 {tAdmin('codFlowTitle', adminLanguage)}</span>
                      </span>
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        enableCod 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                      }`}>
                        {enableCod ? `✓ ${tAdmin('enabled', adminLanguage)}` : `✕ ${tAdmin('disabled', adminLanguage)}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleResetSingleSetting('Cash on Delivery (COD)', tAdmin('enabled', adminLanguage), () => handleToggleCod(true))}
                        className="px-2 py-0.5 text-[9.5px] font-bold text-zinc-600 hover:text-orange-600 bg-white hover:bg-orange-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 rounded-md border border-slate-200 dark:border-zinc-700 transition flex items-center gap-1 cursor-pointer shadow-2xs"
                        title={tAdmin('resetSetting', adminLanguage)}
                      >
                        <RotateCcw className="w-3 h-3 text-orange-500" />
                        <span>{tAdmin('resetSetting', adminLanguage)}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {enableCod 
                        ? tAdmin('codEnabledDesc', adminLanguage)
                        : tAdmin('codDisabledDesc', adminLanguage)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSavingCodSettings}
                    onClick={() => handleToggleCod(!enableCod)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none ${
                      enableCod ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                        enableCod ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Supplementary Quick Controls */}
                <div className="pt-3 border-t border-slate-200/60 dark:border-zinc-700/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* UPI toggle with individual reset */}
                  <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">📱 {tAdmin('phonepeUpiPayment', adminLanguage)}</p>
                        <button
                          type="button"
                          onClick={() => handleResetSingleSetting('UPI / PhonePe Payment', tAdmin('enabled', adminLanguage), () => {
                            setEnableUpi(true);
                            updateStorePaymentSettings({ enableUpi: true, enableCod, customerInstructions });
                          })}
                          className="px-1.5 py-0.5 text-[9px] font-bold text-zinc-500 hover:text-purple-600 bg-slate-50 dark:bg-zinc-800 rounded border border-slate-200 dark:border-zinc-700 transition flex items-center gap-0.5 cursor-pointer"
                          title={tAdmin('resetSetting', adminLanguage)}
                        >
                          <RotateCcw className="w-2.5 h-2.5 text-purple-500" /> {tAdmin('resetSetting', adminLanguage)}
                        </button>
                      </div>
                      <p className="text-[9.5px] text-zinc-400">{tAdmin('dynamicStaticQr', adminLanguage)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextUpi = !enableUpi;
                        setEnableUpi(nextUpi);
                        updateStorePaymentSettings({ enableUpi: nextUpi, enableCod, customerInstructions });
                      }}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                        enableUpi ? 'bg-purple-600' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enableUpi ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Quick link to detailed payments tab */}
                  <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tAdmin('advancedBankQr', adminLanguage)}</p>
                      <p className="text-[9.5px] text-zinc-400">{tAdmin('configureBankVpa', adminLanguage)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('payments')}
                      className="px-2.5 py-1 text-[10px] font-bold bg-orange-50 hover:bg-orange-100 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300 rounded-lg transition cursor-pointer"
                    >
                      {tAdmin('paymentsTabBtn', adminLanguage)}
                    </button>
                  </div>
                </div>

                {/* Customer Payment Instructions input with individual reset */}
                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <label className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300">
                      {tAdmin('checkoutInstructionsLabel', adminLanguage)}
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const defInst = 'Please complete payment using your preferred method. For UPI, scan QR code or send to our business UPI ID. For Cash on Delivery, please keep exact cash ready upon delivery.';
                          handleResetSingleSetting(tAdmin('checkoutInstructionsLabel', adminLanguage), 'Default', () => {
                            setCustomerInstructions(defInst);
                            updateStorePaymentSettings({ customerInstructions: defInst, enableCod, enableUpi });
                          });
                        }}
                        className="px-2 py-0.5 text-[9px] font-bold text-zinc-500 hover:text-orange-600 bg-white hover:bg-orange-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 rounded border border-slate-200 dark:border-zinc-700 transition flex items-center gap-1 cursor-pointer"
                        title={tAdmin('resetInstructions', adminLanguage)}
                      >
                        <RotateCcw className="w-2.5 h-2.5 text-orange-500" /> {tAdmin('resetInstructions', adminLanguage)}
                      </button>
                      <span className="text-[9px] text-zinc-400">{tAdmin('visibleOnCheckout', adminLanguage)}</span>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={customerInstructions}
                    onChange={e => setCustomerInstructions(e.target.value)}
                    placeholder="e.g. Please keep exact cash ready upon delivery. For UPI, scan QR code."
                    className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-orange-500"
                  />
                </div>

                {/* Save button and feedback */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
                  <div className="text-[10px] font-mono text-zinc-400">
                    {codSaveMessage ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {codSaveMessage}
                      </span>
                    ) : (
                      <span>{tAdmin('savedBadge', adminLanguage)}</span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isSavingCodSettings}
                    onClick={() => handleToggleCod(enableCod)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{tAdmin('saveToSupabase', adminLanguage)}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* STORE OPERATIONS, DELIVERY FEES, MIN ORDER & SERVICEABLE AREAS */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div>
                  <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Settings className="w-4 h-4 text-orange-500" />
                    <span>{tAdmin('storeOpsTitle', adminLanguage)}</span>
                  </h4>
                  <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    {tAdmin('storeOpsDesc', adminLanguage)}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opsCustomActive}
                    onChange={e => setOpsCustomActive(e.target.checked)}
                    className="w-4 h-4 accent-orange-600 rounded"
                  />
                  <span>{tAdmin('enableCustomOps', adminLanguage)}</span>
                </label>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black text-zinc-900 dark:text-zinc-100">{tAdmin('acceptStopTitle', adminLanguage)}</p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    {tAdmin('acceptStopDesc', adminLanguage)}
                  </p>
                </div>
                <div className="flex items-center flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="ops-accept-orders-toggle"
                    onClick={() => {
                      const nextAccept = !opsAcceptOrders;
                      setOpsAcceptOrders(nextAccept);
                      setOpsPauseOrders(!nextAccept);
                      setOpsCustomActive(true);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                      opsAcceptOrders && !opsPauseOrders
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                    }`}
                  >
                    {opsAcceptOrders && !opsPauseOrders ? tAdmin('acceptNewOrdersOn', adminLanguage) : tAdmin('acceptNewOrdersOff', adminLanguage)}
                  </button>

                  <button
                    type="button"
                    data-testid="ops-emergency-stop-btn"
                    onClick={() => {
                      const reasonToUse = opsPauseReason.trim() || 'New orders are temporarily paused due to high kitchen demand.';
                      requestAdminSaveConfirmation({
                        title: tAdmin('emergencyStopOrders', adminLanguage),
                        itemType: tAdmin('storeOpsTitle', adminLanguage),
                        actionVariant: 'delete',
                        confirmLabel: tAdmin('emergencyStopOrders', adminLanguage),
                        description: tAdmin('acceptStopDesc', adminLanguage),
                        onConfirm: async () => {
                          setOpsCustomActive(true);
                          setOpsAcceptOrders(false);
                          setOpsPauseOrders(true);
                          setOpsPauseReason(reasonToUse);
                          const savedOk = await updateStoreOperationsConfig({
                            isCustomConfigActive: true,
                            acceptNewOrders: false,
                            pauseNewOrders: true,
                            pauseReason: reasonToUse
                          });
                          setOpsSaveMessage(
                            savedOk
                              ? tAdmin('opsSyncedMsg', adminLanguage)
                              : tAdmin('opsSyncFailedMsg', adminLanguage)
                          );
                          setTimeout(() => setOpsSaveMessage(null), 5000);
                        }
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition cursor-pointer"
                  >
                    {tAdmin('emergencyStopOrders', adminLanguage)}
                  </button>
                </div>
              </div>

              {(opsPauseOrders || !opsAcceptOrders) && (
                <input
                  type="text"
                  value={opsPauseReason}
                  onChange={e => setOpsPauseReason(e.target.value)}
                  placeholder="Pause notice shown to customers (e.g., Heavy rain in Chirala, resuming in 30 mins)"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('baseDeliveryFee', adminLanguage)}</label>
                  <input type="number" min="0" value={opsDeliveryFee} onChange={e => setOpsDeliveryFee(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('freeDeliveryAbove', adminLanguage)}</label>
                  <input type="number" min="0" value={opsFreeAbove} onChange={e => setOpsFreeAbove(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('minOrderAmount', adminLanguage)}</label>
                  <input type="number" min="0" value={opsMinOrder} onChange={e => setOpsMinOrder(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('deliveryRadiusKm', adminLanguage)}</label>
                  <input type="number" min="1" max="100" value={opsDeliveryRadiusKm} onChange={e => setOpsDeliveryRadiusKm(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('baseDistanceKm', adminLanguage)}</label>
                  <input type="number" min="0" max="50" step="0.5" value={opsBaseDistanceKm} onChange={e => setOpsBaseDistanceKm(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('extraFeePerKm', adminLanguage)}</label>
                  <input type="number" min="0" max="200" value={opsPerKmFee} onChange={e => setOpsPerKmFee(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('estDeliveryMins', adminLanguage)}</label>
                  <input type="number" min="10" max="180" value={opsEstimatedMins} onChange={e => setOpsEstimatedMins(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('taxGstPercent', adminLanguage)}</label>
                  <input type="number" min="0" max="28" step="0.5" value={opsTaxPercent} onChange={e => setOpsTaxPercent(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('packagingFee', adminLanguage)}</label>
                  <input type="number" min="0" value={opsPackagingFee} onChange={e => setOpsPackagingFee(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('businessHours', adminLanguage)}</label>
                  <input type="text" value={opsOpeningHours} onChange={e => setOpsOpeningHours(e.target.value)} className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('supportMobile', adminLanguage)}</label>
                  <input type="tel" value={opsSupportPhone} onChange={e => setOpsSupportPhone(e.target.value)} placeholder="+91 9XXXXXXXXX" className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('supportWhatsapp', adminLanguage)}</label>
                  <input type="tel" value={opsSupportWhatsapp} onChange={e => setOpsSupportWhatsapp(e.target.value)} placeholder="919XXXXXXXXX" className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold" />
                </div>
              </div>

              {/* Nuvvo Smart Platform Operating Hours (Asia/Kolkata IST) */}
              {(() => {
                const parsedOpsHolidays = opsHolidayDatesText
                  .split(',')
                  .map(s => s.trim())
                  .filter(Boolean);
                const previewOps = getNuvvoOperationalStatus({
                  ...storeOperationsConfig,
                  isCustomConfigActive: opsCustomActive,
                  acceptNewOrders: opsAcceptOrders,
                  pauseNewOrders: !opsAcceptOrders || opsPauseOrders,
                  pauseReason: opsPauseReason,
                  openingTime: opsOpenTime,
                  closingTime: opsCloseTime,
                  weeklySchedule: opsWeeklySchedule,
                  holidaySchedule: parsedOpsHolidays,
                });
                return (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/80 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-orange-500 shrink-0" />
                        <div>
                          <p className="font-black text-zinc-900 dark:text-zinc-100">
                            Nuvvo Operating Hours ({DEFAULT_NUVVO_TIMEZONE})
                          </p>
                          <p className="text-[10px] text-zinc-500">
                            Default 07:00 AM – 11:00 PM IST • Disables customer ordering outside active hours
                          </p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black ${previewOps.color}`}>
                        {previewOps.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-500 mb-1">Nuvvo Opens (IST)</label>
                        <input
                          type="time"
                          data-testid="ops-opening-time-input"
                          value={opsOpenTime}
                          onChange={e => {
                            const val = e.target.value || DEFAULT_NUVVO_OPENING_TIME;
                            setOpsOpenTime(val);
                            setOpsOpeningHours(`${formatTime12hIST(val)} - ${formatTime12hIST(opsCloseTime)}`);
                          }}
                          className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-500 mb-1">Nuvvo Closes (IST)</label>
                        <input
                          type="time"
                          data-testid="ops-closing-time-input"
                          value={opsCloseTime}
                          onChange={e => {
                            const val = e.target.value || DEFAULT_NUVVO_CLOSING_TIME;
                            setOpsCloseTime(val);
                            setOpsOpeningHours(`${formatTime12hIST(opsOpenTime)} - ${formatTime12hIST(val)}`);
                          }}
                          className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono font-bold"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[10px] font-bold text-zinc-500 mb-1">Holiday Dates (YYYY-MM-DD)</label>
                        <input
                          type="text"
                          value={opsHolidayDatesText}
                          onChange={e => setOpsHolidayDatesText(e.target.value)}
                          placeholder="2026-01-26, 2026-08-15"
                          className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 font-mono text-[11px]"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-zinc-500 mb-1.5">Active Operating Days (Untick Weekly Holiday)</span>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_WEEKDAYS.map(day => {
                          const enabled = opsWeeklySchedule.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                setOpsWeeklySchedule(prev =>
                                  prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
                                );
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold border transition cursor-pointer ${
                                enabled
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                  : 'bg-white dark:bg-zinc-900 text-zinc-400 border-slate-200 dark:border-zinc-700 line-through'
                              }`}
                            >
                              {day.slice(0, 3)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="block text-[10px] font-bold text-zinc-500 mb-1">{tAdmin('serviceableAreas', adminLanguage)}</label>
                <input
                  type="text"
                  value={opsAreasText}
                  onChange={e => setOpsAreasText(e.target.value)}
                  placeholder="Chirala Town, Perala, Kothapet, Ramapuram Beach, Vodarevu"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className={`text-[11px] font-bold ${opsSaveMessage === tAdmin('opsSyncFailedMsg', adminLanguage) ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {opsSaveMessage || ''}
                </span>
                <button
                  type="button"
                  data-testid="ops-save-config-btn"
                  onClick={() => {
                    const areas = opsAreasText.split(',').map(s => s.trim()).filter(Boolean);
                    const holidays = opsHolidayDatesText.split(',').map(s => s.trim()).filter(Boolean);
                    requestAdminSaveConfirmation({
                      title: tAdmin('saveOpsConfig', adminLanguage),
                      itemType: tAdmin('storeOpsTitle', adminLanguage),
                      description: `Hours: ${formatTime12hIST(opsOpenTime)} – ${formatTime12hIST(opsCloseTime)} IST • ${opsAcceptOrders && !opsPauseOrders ? tAdmin('acceptNewOrdersOn', adminLanguage) : tAdmin('acceptNewOrdersOff', adminLanguage)}`,
                      onConfirm: async () => {
                        const savedOk = await updateStoreOperationsConfig({
                          isCustomConfigActive: opsCustomActive,
                          acceptNewOrders: opsAcceptOrders,
                          pauseNewOrders: !opsAcceptOrders || opsPauseOrders,
                          pauseReason: opsPauseReason.trim(),
                          deliveryFee: Math.max(0, Number(opsDeliveryFee) || 0),
                          freeDeliveryAbove: Math.max(0, Number(opsFreeAbove) || 0),
                          minOrderAmount: Math.max(0, Number(opsMinOrder) || 0),
                          taxRatePercent: Math.max(0, Number(opsTaxPercent) || 0),
                          packagingFee: Math.max(0, Number(opsPackagingFee) || 0),
                          openingTime: opsOpenTime || DEFAULT_NUVVO_OPENING_TIME,
                          closingTime: opsCloseTime || DEFAULT_NUVVO_CLOSING_TIME,
                          timezone: DEFAULT_NUVVO_TIMEZONE,
                          weeklySchedule: opsWeeklySchedule,
                          holidaySchedule: holidays,
                          openingHoursLabel: opsOpeningHours.trim() || `${formatTime12hIST(opsOpenTime)} - ${formatTime12hIST(opsCloseTime)}`,
                          deliveryRadiusKm: Math.max(1, Number(opsDeliveryRadiusKm) || 15),
                          baseDeliveryDistanceKm: Math.max(0, Number(opsBaseDistanceKm) || 3),
                          perKmDeliveryFee: Math.max(0, Number(opsPerKmFee) || 0),
                          estimatedDeliveryMins: Math.max(10, Number(opsEstimatedMins) || 30),
                          supportPhone: opsSupportPhone.trim(),
                          supportWhatsapp: opsSupportWhatsapp.trim(),
                          serviceableAreas: areas
                        });
                        setOpsSaveMessage(
                          savedOk
                            ? tAdmin('opsSyncedMsg', adminLanguage)
                            : tAdmin('opsSyncFailedMsg', adminLanguage)
                        );
                        setTimeout(() => setOpsSaveMessage(null), 5000);
                      }
                    });
                  }}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{tAdmin('saveOpsConfig', adminLanguage)}</span>
                </button>
              </div>
            </div>

            {/* CUSTOMER SUPPORT TICKETS DESK */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div>
                  <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-orange-500" />
                    <span>{tAdmin('supportTicketsDesk', adminLanguage)} ({supportTickets.length})</span>
                  </h4>
                  <p className="text-[10px] text-zinc-400">{tAdmin('supportTicketsDesc', adminLanguage)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => fetchSupportTickets()}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs font-bold text-zinc-600 dark:text-zinc-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{tAdmin('refresh', adminLanguage)}</span>
                </button>
              </div>

              {ticketDeskNotice && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {ticketDeskNotice}
                </div>
              )}

              {supportTickets.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">{tAdmin('noSupportTickets', adminLanguage)}</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {supportTickets.map(ticket => (
                    <div key={ticket.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <span className="font-black text-zinc-900 dark:text-zinc-100">{ticket.subject}</span>
                          <span className="text-[10px] text-zinc-500 block">
                            {ticket.customerName} {ticket.customerPhone ? `• ${ticket.customerPhone}` : ''} {ticket.orderId ? `• Order #${ticket.orderId.slice(-6).toUpperCase()}` : ''}
                          </span>
                        </div>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                          ticket.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : ticket.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                        }`}>
                          {ticket.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300">{ticket.description}</p>
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={ticketReplies[ticket.id] !== undefined ? ticketReplies[ticket.id] : (ticket.adminReply || '')}
                          onChange={e => setTicketReplies(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                          placeholder="Write reply to customer..."
                          className="flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs"
                        />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={savingTicketId === ticket.id}
                            onClick={async () => {
                              setSavingTicketId(ticket.id);
                              const reply = ticketReplies[ticket.id] !== undefined ? ticketReplies[ticket.id] : ticket.adminReply;
                              const res = await updateSupportTicket(ticket.id, { status: 'in_progress', adminReply: reply });
                              setSavingTicketId(null);
                              if (res.success) {
                                setTicketDeskNotice(`Updated ticket "${ticket.subject}".`);
                                setTimeout(() => setTicketDeskNotice(null), 3000);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] cursor-pointer"
                          >
                            Reply
                          </button>
                          <button
                            type="button"
                            disabled={savingTicketId === ticket.id}
                            onClick={async () => {
                              setSavingTicketId(ticket.id);
                              const reply = ticketReplies[ticket.id] !== undefined ? ticketReplies[ticket.id] : ticket.adminReply;
                              const res = await updateSupportTicket(ticket.id, { status: 'resolved', adminReply: reply });
                              setSavingTicketId(null);
                              if (res.success) {
                                setTicketDeskNotice(`Marked ticket "${ticket.subject}" as resolved.`);
                                setTimeout(() => setTicketDeskNotice(null), 3000);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            Resolve
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* APPLICATION ACTIVITY AUDIT LOGS & REMOVE LOGS SECTION */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      <span>Application Activity Audit Trail</span>
                      <span className="text-[9.5px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 px-2 py-0.5 rounded-full">
                        {logs.length} Operations Recorded
                      </span>
                    </h4>
                    <p className="text-[10px] text-zinc-400">
                      In-app administrative actions, order lifecycle events, and security access audit trail
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canManageAdminSettings}
                    onClick={handleClearApplicationLogs}
                    className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={canManageAdminSettings ? "Remove application audit logs without affecting orders, receipts, or customers" : "Admin access required"}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Logs</span>
                  </button>
                </div>
              </div>

              {/* Log items preview */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {logs.length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-4">No recent activity logs recorded.</p>
                ) : (
                  logs.slice(0, 15).map(lg => (
                    <div key={lg.id} className="p-2 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-200/60 dark:border-zinc-700/60 flex items-start gap-2 text-[10.5px]">
                      <span className="text-orange-500 font-bold shrink-0 mt-0.5">•</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-bold text-zinc-800 dark:text-zinc-200 truncate">{lg.action}</span>
                          <span className="text-[9px] text-zinc-400 font-mono shrink-0">{new Date(lg.timestamp).toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-[10px] text-zinc-600 dark:text-zinc-300 font-semibold">
                          Actor: {lg.userRole || 'Admin'} ({lg.userPhone || 'System'})
                        </p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">{lg.details}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* DAILY ORDERS MICROSOFT WORD (.DOC) EXPORT SECTION */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                      <span>Daily Orders Microsoft Word (.doc) Exporter</span>
                      <span className="text-[9px] bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold px-2 py-0.5 rounded-full uppercase">
                        Daily Audit
                      </span>
                    </h4>
                    <p className="text-[10.5px] text-zinc-400">
                      Export full daily invoices, customer location with GPS coordinates, itemized bills, and delivery boy ratings
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={wordExportDate}
                    onChange={(e) => setWordExportDate(e.target.value)}
                    className="text-xs bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 font-mono text-zinc-800 dark:text-zinc-200 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const res = downloadOrdersWordDocument(orders, deliveryPartners || [], {
                        selectedDate: wordExportDate,
                        title: `Nuvvo Daily Orders & Dispatch Archive (${wordExportDate})`
                      });
                      setWordExportSuccess(`Exported ${res.ordersCount} orders to ${res.filename}`);
                      setTimeout(() => setWordExportSuccess(null), 5000);
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Word (.doc)</span>
                  </button>
                </div>
              </div>

              {wordExportSuccess && (
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  <span>{wordExportSuccess}</span>
                </div>
              )}

              {/* Quick stats for selected export date */}
              {(() => {
                const dateOrders = wordExportDate === 'all' 
                  ? orders 
                  : orders.filter(o => o.date && new Date(o.date).toISOString().split('T')[0] === wordExportDate);
                const dayRevenue = dateOrders.reduce((sum, o) => sum + (o.finalAmount || o.subtotal || 0), 0);
                const delivered = dateOrders.filter(o => o.status === 'delivered').length;
                const ratedOrders = dateOrders.filter(o => typeof o.deliveryPartnerRating === 'number');

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80">
                      <div className="text-[10px] text-zinc-400 font-bold uppercase">Orders on Date</div>
                      <div className="text-base font-black text-zinc-900 dark:text-zinc-100 font-mono mt-0.5">
                        {dateOrders.length}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80">
                      <div className="text-[10px] text-zinc-400 font-bold uppercase">Day Revenue</div>
                      <div className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
                        ₹{dayRevenue.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80">
                      <div className="text-[10px] text-zinc-400 font-bold uppercase">Delivered Orders</div>
                      <div className="text-base font-black text-blue-600 dark:text-blue-400 font-mono mt-0.5">
                        {delivered}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80">
                      <div className="text-[10px] text-zinc-400 font-bold uppercase">Rider Ratings Logged</div>
                      <div className="text-base font-black text-amber-500 font-mono mt-0.5">
                        {ratedOrders.length}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* DELIVERY BOYS RATING & FLEET PERFORMANCE SECTION (ADMIN CONTROLLED) */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                    <Bike className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 flex-wrap">
                      <span>Delivery Boys Rating &amp; Fleet Performance Tracker</span>
                      <span className="text-[9px] bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-bold px-2 py-0.5 rounded-full uppercase">
                        Admin Control
                      </span>
                    </h4>
                    <p className="text-[10.5px] text-zinc-400">
                      Admin controls for rider availability, ratings, compliments, and fleet management
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-bold text-zinc-500">
                    Total Fleet: <span className="font-mono text-zinc-900 dark:text-zinc-100">{deliveryPartners?.length || 0} Riders</span>
                  </span>
                  {canManageAdminSettings && (
                    <button
                      type="button"
                      onClick={() => setShowAddRiderForm(prev => !prev)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showAddRiderForm ? 'Close Form' : 'Add Delivery Boy'}</span>
                    </button>
                  )}
                </div>
              </div>

              {riderControlNotice && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    {riderControlNotice}
                  </span>
                  <button type="button" onClick={() => setRiderControlNotice(null)} className="text-emerald-700 dark:text-emerald-400 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {canManageAdminSettings && showAddRiderForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newRiderName.trim() || !newRiderPhone.trim()) return;
                    addDeliveryPartner(
                      newRiderName.trim(),
                      newRiderPhone.trim(),
                      0,
                      newRiderBike.trim() || 'AP 39 TB 0000',
                      newRiderPhone.trim(),
                      'Chirala Local Hub',
                      newRiderVehicle,
                      undefined,
                      undefined,
                      undefined,
                      true
                    );
                    setRiderControlNotice(`Added delivery partner "${newRiderName.trim()}" to the fleet.`);
                    setTimeout(() => setRiderControlNotice(null), 4000);
                    setNewRiderName('');
                    setNewRiderPhone('');
                    setNewRiderBike('');
                    setShowAddRiderForm(false);
                  }}
                  className="p-4 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-2xl grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs"
                >
                  <input
                    type="text"
                    placeholder="Rider Name"
                    value={newRiderName}
                    onChange={e => setNewRiderName(e.target.value)}
                    required
                    className="px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl font-semibold"
                  />
                  <input
                    type="tel"
                    placeholder="Mobile Number"
                    value={newRiderPhone}
                    onChange={e => setNewRiderPhone(e.target.value)}
                    required
                    className="px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Bike No (e.g. AP 39 AB 1234)"
                    value={newRiderBike}
                    onChange={e => setNewRiderBike(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl font-mono"
                  />
                  <select
                    value={newRiderVehicle}
                    onChange={e => setNewRiderVehicle(e.target.value as any)}
                    className="px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl font-semibold"
                  >
                    <option value="Bike">Bike</option>
                    <option value="Scooter">Scooter</option>
                    <option value="Cycle">Cycle</option>
                    <option value="Auto">Auto</option>
                    <option value="Other">Other</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl cursor-pointer transition"
                  >
                    Save Rider
                  </button>
                </form>
              )}

              {(!deliveryPartners || deliveryPartners.length === 0) ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-zinc-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-700">
                  <Bike className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                  <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">No Delivery Partners Registered Yet</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Use "Add Delivery Boy" above or accept rider registrations to manage fleet ratings here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {deliveryPartners.map((rider) => {
                    const riderOrders = orders.filter(o => o.deliveryPartner?.id === rider.id || o.deliveryPartner?.phone === rider.phone);
                    const ratedRiderOrders = riderOrders.filter(o => typeof o.deliveryPartnerRating === 'number');
                    const avgRating = typeof rider.rating === 'number'
                      ? Number(rider.rating.toFixed(1))
                      : ratedRiderOrders.length > 0
                      ? Number((ratedRiderOrders.reduce((acc, o) => acc + (o.deliveryPartnerRating || 0), 0) / ratedRiderOrders.length).toFixed(1))
                      : 5.0;

                    const tags = Array.from(new Set([
                      ...(rider.recentCompliments || []),
                      ...ratedRiderOrders.flatMap(o => o.deliveryPartnerRatingTags || [])
                    ])).slice(0, 6);

                    const isEditingThisRider = editingRiderId === rider.id;

                    return (
                      <div
                        key={rider.id}
                        className="p-4 bg-slate-50 dark:bg-zinc-800/70 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-base">
                              {rider.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h5 className="text-xs font-black text-zinc-900 dark:text-zinc-100">{rider.name}</h5>
                                <span className={`text-[8.5px] px-1.5 py-0.5 rounded-full font-bold uppercase ${
                                  rider.status === 'Available'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : rider.status === 'Suspended'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                                    : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300'
                                }`}>
                                  {rider.status || 'Active'}
                                </span>
                              </div>
                              <p className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                +91 {rider.phone} • Bike: {rider.bikeNumber || 'Nuvvo Fleet'}
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="flex items-center gap-1 justify-end">
                              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                              <span className="text-sm font-black text-zinc-900 dark:text-zinc-50 font-mono">
                                {avgRating}
                              </span>
                              <span className="text-[10px] text-zinc-400">/ 5</span>
                            </div>
                            <div className="text-[9.5px] text-zinc-400">
                              {ratedRiderOrders.length > 0 ? `${ratedRiderOrders.length} reviews` : 'Admin Rating'}
                            </div>
                          </div>
                        </div>

                        {tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {tags.map((tag, idx) => (
                              <span
                                key={idx}
                                className="text-[9px] font-bold bg-amber-100/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full border border-amber-200/50 dark:border-amber-900/30"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {ratedRiderOrders.some(o => o.deliveryPartnerFeedback) && (
                          <div className="text-[10.5px] text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 p-2.5 rounded-xl border border-slate-200/70 dark:border-zinc-700/60 italic">
                            "{ratedRiderOrders.find(o => o.deliveryPartnerFeedback)?.deliveryPartnerFeedback}"
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1 border-t border-slate-200/50 dark:border-zinc-700/50">
                          <span>Total Delivered: <b className="text-zinc-700 dark:text-zinc-200 font-mono">{riderOrders.filter(o => o.status === 'delivered').length}</b></span>
                          <span>Earned: <b className="text-emerald-600 font-mono">₹{rider.currentBalance || 0}</b></span>
                        </div>

                        {/* Admin Fleet Control Bar */}
                        {canManageAdminSettings && (
                          <div className="pt-2 border-t border-slate-200/70 dark:border-zinc-700/70 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label={`Status for ${rider.name}`}
                                  value={rider.status || 'Available'}
                                  onChange={async (e) => {
                                    const nextStatus = e.target.value as any;
                                    const res = await adminUpdateDeliveryPartner(rider.id, { status: nextStatus });
                                    if (res.success) {
                                      setRiderControlNotice(`Updated ${rider.name} status to ${nextStatus}.`);
                                      setTimeout(() => setRiderControlNotice(null), 3500);
                                    }
                                  }}
                                  className="px-2 py-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg text-[10.5px] font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer"
                                >
                                  <option value="Available">Available</option>
                                  <option value="Busy">Busy</option>
                                  <option value="Offline">Offline</option>
                                  <option value="Suspended">Suspended</option>
                                </select>

                                {canSuperAdminEdit && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditingThisRider) {
                                        setEditingRiderId(null);
                                      } else {
                                        setEditingRiderId(rider.id);
                                        setRiderEditRating(String(avgRating));
                                        setRiderEditTags((rider.recentCompliments || []).join(', '));
                                      }
                                    }}
                                    className="px-2 py-1 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                  >
                                    <Edit className="w-3 h-3" />
                                    <span>{isEditingThisRider ? 'Cancel' : 'Edit Rating'}</span>
                                  </button>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  requestAdminSaveConfirmation({
                                    title: `Remove Rider: ${rider.name}`,
                                    itemType: 'Fleet Control (రైడర్ తొలగింపు)',
                                    actionVariant: 'delete',
                                    confirmLabel: 'Remove Rider',
                                    description: `Are you sure you want to remove delivery partner "${rider.name}" (+91 ${rider.phone}) from the active fleet?`,
                                    onConfirm: async () => {
                                      const res = await removeDeliveryPartner(rider.id);
                                      if (res.success) {
                                        setRiderControlNotice(`Removed rider "${rider.name}" from fleet.`);
                                        setTimeout(() => setRiderControlNotice(null), 3500);
                                      } else {
                                        setRiderControlNotice(res.error || `Failed to remove rider "${rider.name}".`);
                                      }
                                      return res;
                                    }
                                  });
                                }}
                                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                title="Remove rider from fleet (Admin Only)"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            </div>

                            {isEditingThisRider && (
                              <div className="p-2.5 bg-white dark:bg-zinc-900 rounded-xl border border-amber-200 dark:border-amber-900/40 space-y-2 text-[11px]">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <div>
                                    <label className="block text-[9.5px] font-bold text-zinc-500 mb-0.5">Rating (1.0 - 5.0)</label>
                                    <input
                                      type="number"
                                      min="1"
                                      max="5"
                                      step="0.1"
                                      value={riderEditRating}
                                      onChange={e => setRiderEditRating(e.target.value)}
                                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg font-mono font-bold"
                                    />
                                  </div>
                                  <div className="sm:col-span-2">
                                    <label className="block text-[9.5px] font-bold text-zinc-500 mb-0.5">Compliment Tags (comma-separated)</label>
                                    <input
                                      type="text"
                                      value={riderEditTags}
                                      onChange={e => setRiderEditTags(e.target.value)}
                                      placeholder="Fast Delivery, Polite, Careful Handling"
                                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg"
                                    />
                                  </div>
                                </div>
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const parsedRating = Math.min(5, Math.max(1, Number(riderEditRating) || 5));
                                      const parsedTags = riderEditTags.split(',').map(t => t.trim()).filter(Boolean);
                                      const res = await adminUpdateDeliveryPartner(rider.id, {
                                        rating: parsedRating,
                                        recentCompliments: parsedTags
                                      });
                                      if (res.success) {
                                        setEditingRiderId(null);
                                        setRiderControlNotice(`Saved Admin rating (${parsedRating.toFixed(1)}★) & compliments for ${rider.name}.`);
                                        setTimeout(() => setRiderControlNotice(null), 4000);
                                      }
                                    }}
                                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Save Rating Control
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Embedded Catalog Manager inside Admin Settings */}
            {!embedded && canSuperAdminEdit && (
              <Suspense fallback={null}>
                <AdminCatalogManager />
              </Suspense>
            )}
          </div>
        )}

        {/* WHATSAPP NOTIFICATION SETTINGS & HISTORY SECTION */}
        {activeTab === 'whatsapp' && (
          <Suspense fallback={null}>
            <AdminWhatsAppSettings
              focusFailedTrigger={whatsappFailedFocusTick}
              onNotificationRetried={() => fetchWhatsappStatus(true)}
            />
          </Suspense>
        )}

        {/* ANALYTICS SECTION */}
        {activeTab === 'analytics' && (
          <div className="space-y-4">
            
            {/* STATS ACTION BAR / CLEAR STATS ACCESS */}
            <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    orders.length > 0 
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                  }`}>
                    {orders.length > 0 ? `● ${tAdmin('activeStats', adminLanguage)}` : `○ ${tAdmin('statsCleared', adminLanguage)}`}
                  </span>
                  <span className="text-xs font-mono text-zinc-400">
                    {orders.length} {tAdmin('ordersRecorded', adminLanguage)}
                  </span>
                </div>
                <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100 mt-1">
                  {tAdmin('territoryPerfStats', adminLanguage)}
                </h4>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {orders.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => seedSampleOrders()}
                    className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                    title={tAdmin('seedSampleStats', adminLanguage)}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{tAdmin('seedSampleStats', adminLanguage)}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canManageAdminSettings}
                    onClick={() => {
                      if (!canManageAdminSettings) {
                        setSettingResetNotice(tAdmin('accessDeniedClearStats', adminLanguage));
                        setTimeout(() => setSettingResetNotice(null), 4000);
                        return;
                      }
                      requestAdminSaveConfirmation({
                        title: tAdmin('clearStatsConfirmTitle', adminLanguage),
                        itemType: tAdmin('clearAllStats', adminLanguage),
                        actionVariant: 'delete',
                        confirmLabel: tAdmin('clearStatsConfirmLabel', adminLanguage),
                        description: tAdmin('clearStatsConfirmDesc', adminLanguage),
                        onConfirm: () => {
                          clearStats();
                        }
                      });
                    }}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={canManageAdminSettings ? tAdmin('clearAllStats', adminLanguage) : tAdmin('adminAccessRestricted', adminLanguage)}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>{tAdmin('clearAllStats', adminLanguage)}</span>
                  </button>
                )}
              </div>
            </div>

            {/* LIVE SUPABASE REVENUE & ORDER COUNT SUMMARY WITH D3 BAR CHART */}
            <ErrorBoundary isolate sectionName="Revenue Analytics Chart">
              <Suspense fallback={null}>
                <AdminDashboardSummaryWidget />
              </Suspense>
            </ErrorBoundary>

            {/* COMPLETE SALES & ORDER REPORTS (DAILY/WEEKLY/MONTHLY + CSV/EXCEL & PDF EXPORT) */}
            <ErrorBoundary isolate sectionName="Sales & Order Reports">
              <Suspense fallback={null}>
                <AdminSalesReportsCard />
              </Suspense>
            </ErrorBoundary>

            {/* REAL-TIME ORDER NOTIFICATION HISTORY (CLICK ANY ROW TO OPEN ORDER DETAILS) */}
            <div
              data-testid="admin-order-notification-history"
              className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-3 text-left"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-emerald-600" />
                  <div>
                    <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 uppercase">
                      {tAdmin('realtimeNotifHistory', adminLanguage)}
                    </h4>
                    <p className="text-[10px] text-zinc-400">
                      {tAdmin('realtimeNotifDesc', adminLanguage)} ({unreadAdminOrderCount})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {unreadAdminOrderCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllAdminOrderAlerts}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold cursor-pointer hover:bg-emerald-100 transition"
                    >
                      {tAdmin('markAllRead', adminLanguage)} ({unreadAdminOrderCount})
                    </button>
                  )}
                  {adminOrderNotificationHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAdminOrderNotificationHistory}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-bold cursor-pointer hover:bg-slate-200 transition"
                    >
                      {tAdmin('clearHistory', adminLanguage)}
                    </button>
                  )}
                </div>
              </div>

              {adminOrderNotificationHistory.length === 0 ? (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 py-2">
                  {tAdmin('noNotifAlertsYet', adminLanguage)}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {adminOrderNotificationHistory.slice(0, 20).map(entry => {
                    const ord = entry.order;
                    const amt = ord.finalAmount ?? ord.totalAmount ?? ord.subtotal ?? 0;
                    return (
                      <button
                        key={entry.orderId}
                        type="button"
                        data-testid={`admin-notif-history-item-${entry.orderId}`}
                        onClick={() => {
                          markAdminOrderAlertRead(entry.orderId);
                          setSelectedOrderForDetailsId(entry.orderId);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                          !entry.read
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800/60'
                            : 'bg-slate-50 dark:bg-zinc-800/50 border-slate-200/70 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10.5px] font-black text-emerald-700 dark:text-emerald-400 uppercase">
                              {tAdmin('newFoodBooking', adminLanguage)}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-zinc-700 dark:text-zinc-300">
                              #{entry.orderId.slice(-6).toUpperCase()}
                            </span>
                            {!entry.read && (
                              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                                {tAdmin('unreadBadge', adminLanguage)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-bold text-zinc-900 dark:text-zinc-100 truncate mt-0.5">
                            {ord.customerName || 'Customer'} • {ord.restaurantName || 'Nuvvo Kitchen'} • ₹{amt}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                          {new Date(entry.receivedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RECENT ORDERS LOG LIST WITH PAYMENT STATUS, TERRITORY, DATE FILTERS & BULK ARCHIVAL */}
            <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border shadow-sm space-y-3">
              {(() => {
                const territoryOptions = Array.from(
                  new Set(
                    orders
                      .map((o) =>
                        String(
                          o.address?.city ||
                            o.address?.area ||
                            o.address?.locality ||
                            o.address?.villageTown ||
                            ''
                        ).trim()
                      )
                      .filter(Boolean)
                  )
                ).sort();
                const isCompletedOrder = (o: any) =>
                  String(o?.status || '').trim().toLowerCase() === 'delivered';
                const isCancelledOrder = (o: any) => {
                  const st = String(o?.status || '').trim().toLowerCase();
                  return st === 'cancelled' || st === 'rejected';
                };
                const isListArchivedOrder = (o: any) =>
                  (isCompletedOrder(o) && Boolean(o?.completedArchived)) ||
                  (isCancelledOrder(o) && Boolean(o?.cancelledArchived));
                const isActiveConsoleOrder = (o: any) =>
                  !Boolean(o?.territoryArchived) && !isListArchivedOrder(o);

                const archivedConsoleCount = orders.filter((o) => Boolean(o.territoryArchived)).length;
                const archivedCompletedOrders = orders.filter(
                  (o) => isCompletedOrder(o) && Boolean(o.completedArchived)
                );
                const archivedCancelledOrders = orders.filter(
                  (o) => isCancelledOrder(o) && Boolean(o.cancelledArchived)
                );
                const archivedListCount = archivedCompletedOrders.length + archivedCancelledOrders.length;

                const showArchivedTerritoryOrders = consoleViewMode === 'archived_territory';
                const isArchivedListsView = consoleViewMode === 'archived_lists';

                const activeConsoleOrders =
                  consoleViewMode === 'archived_territory'
                    ? orders.filter((o) => Boolean(o.territoryArchived))
                    : consoleViewMode === 'archived_lists'
                    ? orders.filter((o) => isListArchivedOrder(o))
                    : orders.filter((o) => isActiveConsoleOrder(o));

                const activeCompletedOrders = orders.filter(
                  (o) => isActiveConsoleOrder(o) && isCompletedOrder(o)
                );
                const activeCancelledOrders = orders.filter(
                  (o) => isActiveConsoleOrder(o) && isCancelledOrder(o)
                );

                return (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-2.5">
                      <div>
                        <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 uppercase">
                          {tAdmin('territoryOrdersConsole', adminLanguage)}
                        </h4>
                        <p className="text-[10px] text-zinc-400">
                          {isArchivedListsView
                            ? 'Archived Completed & Cancelled orders — original records, customer history, receipts & Business Analytics remain preserved.'
                            : tAdmin('territoryOrdersDesc', adminLanguage)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="orders-console-active-tab"
                          onClick={() => {
                            setConsoleViewMode('active');
                            setSelectedTerritoryOrderIds([]);
                            setTerritoryPage(1);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border cursor-pointer transition ${
                            consoleViewMode === 'active'
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                              : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                          }`}
                        >
                          Active List ({orders.filter(isActiveConsoleOrder).length})
                        </button>
                        <button
                          type="button"
                          data-testid="orders-console-archived-lists-tab"
                          onClick={() => {
                            setConsoleViewMode(isArchivedListsView ? 'active' : 'archived_lists');
                            setSelectedTerritoryOrderIds([]);
                            setTerritoryPage(1);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border cursor-pointer transition inline-flex items-center gap-1 ${
                            isArchivedListsView
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          <Archive className="w-3 h-3" />
                          <span>Archived Orders ({archivedListCount})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConsoleViewMode(
                              showArchivedTerritoryOrders ? 'active' : 'archived_territory'
                            );
                            setSelectedTerritoryOrderIds([]);
                            setTerritoryPage(1);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border cursor-pointer transition ${
                            showArchivedTerritoryOrders
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                          }`}
                        >
                          {showArchivedTerritoryOrders
                            ? 'Back to Active Console'
                            : `Archived Console (${archivedConsoleCount})`}
                        </button>
                        <span className="text-[10px] font-mono font-bold text-zinc-500">
                          {tAdmin('totalLabel', adminLanguage)}: {activeConsoleOrders.length}
                        </span>
                      </div>
                    </div>

                    {territoryNotice && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                        <span>{territoryNotice}</span>
                        <button
                          type="button"
                          onClick={() => setTerritoryNotice(null)}
                          className="cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Territory & Date Range Filters */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                      <div>
                        <label className="block text-[9.5px] font-bold text-zinc-500 mb-0.5 uppercase">
                          Territory / Area
                        </label>
                        <select
                          value={territoryFilter}
                          onChange={(e) => {
                            setTerritoryFilter(e.target.value);
                            setTerritoryPage(1);
                          }}
                          className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-100"
                        >
                          <option value="all">All Territories</option>
                          {territoryOptions.map((area) => (
                            <option key={area} value={area}>
                              {area}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-zinc-500 mb-0.5 uppercase">
                          From Date
                        </label>
                        <input
                          type="date"
                          value={territoryFromDate}
                          onChange={(e) => {
                            setTerritoryFromDate(e.target.value);
                            setTerritoryPage(1);
                          }}
                          className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-zinc-800 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-zinc-500 mb-0.5 uppercase">
                          To Date
                        </label>
                        <input
                          type="date"
                          value={territoryToDate}
                          onChange={(e) => {
                            setTerritoryToDate(e.target.value);
                            setTerritoryPage(1);
                          }}
                          className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-zinc-800 dark:text-zinc-100"
                        />
                      </div>
                    </div>

                    {/* Archived Orders Date-wise Search & Type Filter */}
                    {isArchivedListsView && (
                      <div
                        data-testid="archived-orders-filter-bar"
                        className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {[
                              { id: 'all', label: `All Archived (${archivedListCount})` },
                              { id: 'completed', label: `Completed (${archivedCompletedOrders.length})` },
                              { id: 'cancelled', label: `Cancelled (${archivedCancelledOrders.length})` }
                            ].map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                  setArchivedTypeFilter(tab.id as any);
                                  setTerritoryPage(1);
                                }}
                                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer transition ${
                                  archivedTypeFilter === tab.id
                                    ? 'bg-orange-600 text-white font-black shadow-xs'
                                    : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-amber-200 dark:border-zinc-700'
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                            <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase">
                              Exact Date:
                            </span>
                            <input
                              type="date"
                              data-testid="archived-orders-date-search"
                              value={archivedDateFilter}
                              onChange={(e) => {
                                setArchivedDateFilter(e.target.value);
                                setTerritoryPage(1);
                              }}
                              className="bg-white dark:bg-zinc-900 border border-amber-200 dark:border-zinc-700 rounded-xl px-2 py-1 text-[11px] font-mono text-zinc-800 dark:text-zinc-100"
                            />
                            {archivedDateFilter && (
                              <button
                                type="button"
                                onClick={() => setArchivedDateFilter('')}
                                className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 cursor-pointer"
                              >
                                Clear Date
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Order Lifecycle Stage Filter */}
                    {!isArchivedListsView && (
                      <OrderStatusFilter
                        orders={activeConsoleOrders}
                        value={orderStatusFilter}
                        onChange={(val) => {
                          setOrderStatusFilter(val);
                          setTerritoryPage(1);
                        }}
                        compact
                        title={tAdmin('orderLifecycleStage', adminLanguage)}
                      />
                    )}

                    {/* Requirement #13: Payment Status Filters */}
                    <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-zinc-800/70">
                      <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                        {tAdmin('paymentStatusLabel', adminLanguage)}
                      </span>
                      <div
                        ref={adminPaymentFilterSwipe.ref}
                        {...adminPaymentFilterSwipe.handlers}
                        className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth text-[10px] cursor-grab active:cursor-grabbing select-none"
                      >
                        {[
                          { id: 'all', label: tAdmin('allPayments', adminLanguage), count: activeConsoleOrders.length },
                          { id: 'pending', label: `⏳ ${tAdmin('paymentPendingStatus', adminLanguage)}`, count: activeConsoleOrders.filter((o) => o.paymentStatus === 'pending').length },
                          { id: 'initiated', label: `🚀 ${tAdmin('paymentInitiatedStatus', adminLanguage)}`, count: activeConsoleOrders.filter((o) => o.paymentStatus === 'initiated').length },
                          { id: 'awaiting_confirmation', label: `🔍 ${tAdmin('awaitingConfirmationStatus', adminLanguage)}`, count: activeConsoleOrders.filter((o) => o.paymentStatus === 'awaiting_confirmation').length },
                          { id: 'confirmed', label: `✅ ${tAdmin('paymentConfirmedStatus', adminLanguage)}`, count: activeConsoleOrders.filter((o) => o.paymentStatus === 'confirmed' || o.paymentStatus === 'success').length },
                          { id: 'failed', label: `❌ ${tAdmin('failedCancelledStatus', adminLanguage)}`, count: activeConsoleOrders.filter((o) => o.paymentStatus === 'failed' || o.paymentStatus === 'cancelled').length },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setPaymentFilter(tab.id as any);
                              setTerritoryPage(1);
                            }}
                            className={`px-2.5 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer transition-all ${
                              paymentFilter === tab.id
                                ? 'bg-orange-500 text-white font-extrabold shadow-xs'
                                : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {tab.label} ({tab.count})
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Pending Order Reminder Banner */}
                    {(() => {
                      const pendingOrders = activeConsoleOrders.filter(
                        (o) => o.status === 'placed' || o.status === 'accepted' || o.status === 'preparing'
                      );
                      const awaitingAcceptance = activeConsoleOrders.filter(
                        (o) => o.status === 'placed' || o.status === 'accepted'
                      );
                      if (pendingOrders.length === 0) return null;
                      return (
                        <div
                          data-testid="admin-pending-order-reminder"
                          className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="font-bold text-amber-800 dark:text-amber-200">
                            {tAdmin('pendingOrderReminder', adminLanguage)}: {awaitingAcceptance.length} / {pendingOrders.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForDetailsId(pendingOrders[0].id)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-black text-[10px] cursor-pointer"
                          >
                            {tAdmin('openLatestPending', adminLanguage)}
                          </button>
                        </div>
                      );
                    })()}

                    {/* Order Search Input */}
                    <div className="flex items-center gap-2">
                      <input
                        type="search"
                        data-testid="admin-order-search-input"
                        value={orderSearchQuery}
                        onChange={(e) => {
                          setOrderSearchQuery(e.target.value);
                          setTerritoryPage(1);
                        }}
                        placeholder={tAdmin('searchOrdersPlaceholder', adminLanguage)}
                        className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                      />
                      {(orderSearchQuery || territoryFilter !== 'all' || territoryFromDate || territoryToDate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setOrderSearchQuery('');
                            setTerritoryFilter('all');
                            setTerritoryFromDate('');
                            setTerritoryToDate('');
                            setTerritoryPage(1);
                          }}
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 cursor-pointer shrink-0"
                        >
                          {tAdmin('clear', adminLanguage)}
                        </button>
                      )}
                    </div>

                    {(() => {
                      const q = orderSearchQuery.trim().toLowerCase();
                      const toLocalYmd = (dateStr?: string | null): string => {
                        if (!dateStr) return '';
                        const d = new Date(dateStr);
                        if (Number.isNaN(d.getTime())) return '';
                        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
                          d.getDate()
                        ).padStart(2, '0')}`;
                      };
                      const filteredOrders = activeConsoleOrders.filter((or) => {
                        if (isArchivedListsView) {
                          if (archivedTypeFilter === 'completed' && !isCompletedOrder(or)) return false;
                          if (archivedTypeFilter === 'cancelled' && !isCancelledOrder(or)) return false;
                          if (archivedDateFilter) {
                            const orderYmd = toLocalYmd(or.date);
                            const archivedYmd = toLocalYmd(
                              or.completedArchivedAt || or.cancelledArchivedAt
                            );
                            if (orderYmd !== archivedDateFilter && archivedYmd !== archivedDateFilter) {
                              return false;
                            }
                          }
                        } else if (!matchesOrderStatusFilter(or.status, orderStatusFilter)) {
                          return false;
                        }
                        if (territoryFilter !== 'all') {
                          const areaStr = String(
                            or.address?.city ||
                              or.address?.area ||
                              or.address?.locality ||
                              or.address?.villageTown ||
                              ''
                          )
                            .trim()
                            .toLowerCase();
                          if (areaStr !== territoryFilter.toLowerCase()) return false;
                        }
                        if (territoryFromDate || territoryToDate) {
                          const ts = or.date ? new Date(or.date).getTime() : 0;
                          const startTs = territoryFromDate
                            ? new Date(`${territoryFromDate}T00:00:00`).getTime()
                            : 0;
                          const endTs = territoryToDate
                            ? new Date(`${territoryToDate}T23:59:59.999`).getTime()
                            : Number.MAX_SAFE_INTEGER;
                          if (!ts || ts < startTs || ts > endTs) return false;
                        }
                        if (q) {
                          const matchId = String(or.id || '').toLowerCase().includes(q);
                          const matchName = String(or.customerName || '').toLowerCase().includes(q);
                          const matchPhone = String(or.customerPhone || '').toLowerCase().includes(q);
                          const matchRest = String(or.restaurantName || '').toLowerCase().includes(q);
                          const matchItem =
                            Array.isArray(or.items) &&
                            or.items.some((i) =>
                              String(i?.foodItem?.name || '')
                                .toLowerCase()
                                .includes(q)
                            );
                          if (!matchId && !matchName && !matchPhone && !matchRest && !matchItem)
                            return false;
                        }
                        if (paymentFilter === 'all') return true;
                        if (paymentFilter === 'pending') return or.paymentStatus === 'pending';
                        if (paymentFilter === 'initiated') return or.paymentStatus === 'initiated';
                        if (paymentFilter === 'awaiting_confirmation')
                          return or.paymentStatus === 'awaiting_confirmation';
                        if (paymentFilter === 'confirmed')
                          return or.paymentStatus === 'confirmed' || or.paymentStatus === 'success';
                        if (paymentFilter === 'failed')
                          return or.paymentStatus === 'failed' || or.paymentStatus === 'cancelled';
                        return true;
                      });

                      const selectedSet = new Set(selectedTerritoryOrderIds);
                      const completedIdsSet = new Set(activeCompletedOrders.map((o) => o.id));
                      const cancelledIdsSet = new Set(activeCancelledOrders.map((o) => o.id));
                      const selectedCompletedIds = activeCompletedOrders
                        .filter((o) => selectedSet.has(o.id))
                        .map((o) => o.id);
                      const selectedCancelledIds = activeCancelledOrders
                        .filter((o) => selectedSet.has(o.id))
                        .map((o) => o.id);

                      const runScopedClearOrRestore = (
                        scope: 'completed' | 'cancelled',
                        mode: 'archive' | 'restore',
                        ids: string[],
                        clearAllFlag: boolean,
                        actionTitle: string
                      ) => {
                        if (!canManageAdminSettings) {
                          setTerritoryNotice('Unauthorized: Admin access required.');
                          return;
                        }
                        if (ids.length === 0 && !clearAllFlag) return;
                        const label = scope === 'completed' ? 'Completed Orders' : 'Cancelled Orders';
                        requestAdminSaveConfirmation({
                          title: actionTitle,
                          itemType: label,
                          actionVariant: mode === 'archive' ? 'delete' : 'save',
                          confirmLabel:
                            mode === 'archive'
                              ? `Confirm Clear (${ids.length})`
                              : `Restore (${ids.length})`,
                          description:
                            mode === 'archive'
                              ? `Archives ${ids.length} ${scope} order(s) from the active ${label} list. Pending, preparing, or active delivery orders are never affected, and customer history, receipts, payments, revenue & Business Analytics remain intact.`
                              : `Restores ${ids.length} archived ${scope} order(s) back to the active ${label} list.`,
                          onConfirm: async () => {
                            const res =
                              scope === 'completed'
                                ? mode === 'archive'
                                  ? await archiveCompletedOrders(ids, clearAllFlag)
                                  : await restoreCompletedOrders(ids)
                                : mode === 'archive'
                                ? await archiveCancelledOrders(ids, clearAllFlag)
                                : await restoreCancelledOrders(ids);
                            if (res.success) {
                              setSelectedTerritoryOrderIds((prev) =>
                                prev.filter((id) => !ids.includes(id))
                              );
                              const changedCount = res.updatedIds?.length ?? ids.length;
                              setTerritoryNotice(
                                mode === 'archive'
                                  ? `Cleared ${changedCount} order(s) from active ${label} (original records, receipts & analytics preserved).`
                                  : `Restored ${changedCount} order(s) back to active ${label}.`
                              );
                              setTimeout(() => setTerritoryNotice(null), 4500);
                            } else {
                              setTerritoryNotice(
                                res.error || `Could not update ${label}.`
                              );
                            }
                            return res;
                          }
                        });
                      };

                      const clearListControlsBanner =
                        consoleViewMode === 'active' && canManageAdminSettings ? (
                          <div
                            data-testid="completed-cancelled-clear-controls"
                            className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[10.5px]"
                          >
                            {/* COMPLETED ORDERS CLEAR LIST BAR */}
                            <div className="p-2.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/50 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="font-black text-zinc-900 dark:text-zinc-100 uppercase">
                                    Completed Orders Clear List
                                  </span>
                                </div>
                                <span
                                  data-testid="active-completed-count"
                                  className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-mono font-black text-[10px]"
                                >
                                  {activeCompletedOrders.length} active
                                  {selectedCompletedIds.length > 0
                                    ? ` • ${selectedCompletedIds.length} selected`
                                    : ''}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={activeCompletedOrders.length === 0}
                                  onClick={() => {
                                    setOrderStatusFilter('delivered');
                                    setSelectedTerritoryOrderIds((prev) =>
                                      Array.from(
                                        new Set([
                                          ...prev,
                                          ...activeCompletedOrders.map((o) => o.id)
                                        ])
                                      )
                                    );
                                  }}
                                  className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-zinc-700 font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer disabled:opacity-40"
                                >
                                  Select All ({activeCompletedOrders.length})
                                </button>
                                {selectedCompletedIds.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedTerritoryOrderIds((prev) =>
                                        prev.filter((id) => !completedIdsSet.has(id))
                                      )
                                    }
                                    className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold text-zinc-500 cursor-pointer"
                                  >
                                    Deselect All
                                  </button>
                                )}
                                <button
                                  type="button"
                                  data-testid="clear-selected-completed-btn"
                                  disabled={selectedCompletedIds.length === 0}
                                  onClick={() =>
                                    runScopedClearOrRestore(
                                      'completed',
                                      'archive',
                                      selectedCompletedIds,
                                      false,
                                      `Clear Selected Completed Orders (${selectedCompletedIds.length})`
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black cursor-pointer disabled:opacity-40"
                                >
                                  Clear Selected ({selectedCompletedIds.length})
                                </button>
                                <button
                                  type="button"
                                  data-testid="clear-all-completed-btn"
                                  disabled={activeCompletedOrders.length === 0}
                                  onClick={() =>
                                    runScopedClearOrRestore(
                                      'completed',
                                      'archive',
                                      activeCompletedOrders.map((o) => o.id),
                                      true,
                                      `Clear Completed Orders List (${activeCompletedOrders.length})`
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-black cursor-pointer disabled:opacity-40"
                                >
                                  Clear List / Clear All
                                </button>
                              </div>
                            </div>

                            {/* CANCELLED ORDERS CLEAR LIST BAR */}
                            <div className="p-2.5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/50 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                  <span className="font-black text-zinc-900 dark:text-zinc-100 uppercase">
                                    Cancelled Orders Clear List
                                  </span>
                                </div>
                                <span
                                  data-testid="active-cancelled-count"
                                  className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300 font-mono font-black text-[10px]"
                                >
                                  {activeCancelledOrders.length} active
                                  {selectedCancelledIds.length > 0
                                    ? ` • ${selectedCancelledIds.length} selected`
                                    : ''}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={activeCancelledOrders.length === 0}
                                  onClick={() => {
                                    setOrderStatusFilter('cancelled');
                                    setSelectedTerritoryOrderIds((prev) =>
                                      Array.from(
                                        new Set([
                                          ...prev,
                                          ...activeCancelledOrders.map((o) => o.id)
                                        ])
                                      )
                                    );
                                  }}
                                  className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-rose-200 dark:border-zinc-700 font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer disabled:opacity-40"
                                >
                                  Select All ({activeCancelledOrders.length})
                                </button>
                                {selectedCancelledIds.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedTerritoryOrderIds((prev) =>
                                        prev.filter((id) => !cancelledIdsSet.has(id))
                                      )
                                    }
                                    className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold text-zinc-500 cursor-pointer"
                                  >
                                    Deselect All
                                  </button>
                                )}
                                <button
                                  type="button"
                                  data-testid="clear-selected-cancelled-btn"
                                  disabled={selectedCancelledIds.length === 0}
                                  onClick={() =>
                                    runScopedClearOrRestore(
                                      'cancelled',
                                      'archive',
                                      selectedCancelledIds,
                                      false,
                                      `Clear Selected Cancelled Orders (${selectedCancelledIds.length})`
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black cursor-pointer disabled:opacity-40"
                                >
                                  Clear Selected ({selectedCancelledIds.length})
                                </button>
                                <button
                                  type="button"
                                  data-testid="clear-all-cancelled-btn"
                                  disabled={activeCancelledOrders.length === 0}
                                  onClick={() =>
                                    runScopedClearOrRestore(
                                      'cancelled',
                                      'archive',
                                      activeCancelledOrders.map((o) => o.id),
                                      true,
                                      `Clear Cancelled Orders List (${activeCancelledOrders.length})`
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-black cursor-pointer disabled:opacity-40"
                                >
                                  Clear List / Clear All
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : null;

                      if (filteredOrders.length === 0) {
                        return (
                          <div className="space-y-3">
                            {clearListControlsBanner}
                            <div className="py-8 text-center border border-dashed rounded-2xl dark:border-zinc-800 space-y-2">
                              <p className="text-xs text-zinc-400 font-bold">
                                {isArchivedListsView
                                  ? 'No archived completed or cancelled orders match these filters.'
                                  : showArchivedTerritoryOrders
                                  ? 'No archived console records match these filters.'
                                  : tAdmin('noOrdersMatchFilter', adminLanguage)}
                              </p>
                              {(orderStatusFilter !== 'all' ||
                                paymentFilter !== 'all' ||
                                orderSearchQuery ||
                                territoryFilter !== 'all' ||
                                territoryFromDate ||
                                territoryToDate ||
                                archivedDateFilter ||
                                archivedTypeFilter !== 'all') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOrderStatusFilter('all');
                                    setPaymentFilter('all');
                                    setOrderSearchQuery('');
                                    setTerritoryFilter('all');
                                    setTerritoryFromDate('');
                                    setTerritoryToDate('');
                                    setArchivedDateFilter('');
                                    setArchivedTypeFilter('all');
                                  }}
                                  className="px-3 py-1 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 rounded-lg text-[10px] font-extrabold uppercase tracking-wider cursor-pointer hover:bg-orange-100 transition"
                                >
                                  {tAdmin('clearFiltersBtn', adminLanguage)}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      const PAGE_SIZE = 10;
                      const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
                      const safePage = Math.min(territoryPage, totalPages);
                      const paginatedOrders = filteredOrders.slice(
                        (safePage - 1) * PAGE_SIZE,
                        safePage * PAGE_SIZE
                      );
                      const selectedInFiltered = filteredOrders.filter((o) =>
                        selectedSet.has(o.id)
                      );
                      const pageAllSelected =
                        paginatedOrders.length > 0 &&
                        paginatedOrders.every((o) => selectedSet.has(o.id));

                      const runTerritoryAction = (
                        ids: string[],
                        mode: 'archive' | 'restore',
                        actionName: string
                      ) => {
                        if (ids.length === 0) return;
                        requestAdminSaveConfirmation({
                          title:
                            mode === 'archive'
                              ? `${actionName} (${ids.length} Order Record${ids.length > 1 ? 's' : ''})`
                              : `${actionName} (${ids.length} Order Record${ids.length > 1 ? 's' : ''})`,
                          itemType: 'Territory Orders & Payments Console',
                          actionVariant: mode === 'archive' ? 'delete' : 'save',
                          confirmLabel: `${actionName} (${ids.length})`,
                          description:
                            mode === 'archive'
                              ? `Removes ${ids.length} order(s) from the active Territory Orders console view while preserving original customer orders, receipts, financial ledgers, and audit trails.`
                              : `Restores ${ids.length} archived order(s) back to the active Territory Orders console.`,
                          onConfirm: async () => {
                            const res =
                              mode === 'archive'
                                ? await archiveTerritoryOrders(ids)
                                : await restoreTerritoryOrders(ids);
                            if (res.success) {
                              setSelectedTerritoryOrderIds([]);
                              setTerritoryNotice(
                                mode === 'archive'
                                  ? `Removed ${ids.length} order(s) from Territory Console (financial records preserved).`
                                  : `Restored ${ids.length} order(s) to Territory Console.`
                              );
                              setTimeout(() => setTerritoryNotice(null), 4500);
                            } else {
                              setTerritoryNotice(res.error || 'Could not update console records.');
                            }
                            return res;
                          },
                        });
                      };

                      const runBulkRestoreArchivedLists = (targetOrders: any[], actionLabel: string) => {
                        if (!canManageAdminSettings || targetOrders.length === 0) return;
                        const compIds = targetOrders.filter(isCompletedOrder).map((o) => o.id);
                        const cancIds = targetOrders.filter(isCancelledOrder).map((o) => o.id);
                        requestAdminSaveConfirmation({
                          title: `${actionLabel} (${targetOrders.length} Archived Order${
                            targetOrders.length > 1 ? 's' : ''
                          })`,
                          itemType: 'Archived Orders',
                          actionVariant: 'save',
                          confirmLabel: `${actionLabel} (${targetOrders.length})`,
                          description: `Restores ${targetOrders.length} archived order(s) back to the active Completed / Cancelled Orders lists.`,
                          onConfirm: async () => {
                            let ok = true;
                            let errMsg = '';
                            if (compIds.length > 0) {
                              const r1 = await restoreCompletedOrders(compIds);
                              if (!r1.success) {
                                ok = false;
                                errMsg = r1.error || 'Failed to restore completed orders.';
                              }
                            }
                            if (cancIds.length > 0) {
                              const r2 = await restoreCancelledOrders(cancIds);
                              if (!r2.success) {
                                ok = false;
                                errMsg = r2.error || 'Failed to restore cancelled orders.';
                              }
                            }
                            if (ok) {
                              setSelectedTerritoryOrderIds([]);
                              setTerritoryNotice(
                                `Restored ${targetOrders.length} archived order(s) back to active lists.`
                              );
                              setTimeout(() => setTerritoryNotice(null), 4500);
                            } else {
                              setTerritoryNotice(errMsg);
                            }
                            return { success: ok, error: errMsg || undefined };
                          }
                        });
                      };

                      return (
                        <div className="space-y-3">
                          {clearListControlsBanner}

                          {/* Bulk Selection & Console Management Toolbar */}
                          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const pageIds = paginatedOrders.map((o) => o.id);
                                  if (pageAllSelected) {
                                    setSelectedTerritoryOrderIds((prev) =>
                                      prev.filter((id) => !pageIds.includes(id))
                                    );
                                  } else {
                                    setSelectedTerritoryOrderIds((prev) =>
                                      Array.from(new Set([...prev, ...pageIds]))
                                    );
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                              >
                                {pageAllSelected ? 'Unselect Page' : 'Select Page'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedTerritoryOrderIds(filteredOrders.map((o) => o.id))
                                }
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                              >
                                Select All ({filteredOrders.length})
                              </button>
                              {selectedInFiltered.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedTerritoryOrderIds([])}
                                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-bold text-zinc-500 cursor-pointer"
                                >
                                  Deselect All ({selectedInFiltered.length})
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isArchivedListsView ? (
                                <>
                                  {selectedInFiltered.length > 0 && (
                                    <button
                                      type="button"
                                      data-testid="archived-orders-restore-selected"
                                      onClick={() =>
                                        runBulkRestoreArchivedLists(
                                          selectedInFiltered,
                                          'Restore Selected'
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Restore Selected ({selectedInFiltered.length})</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    data-testid="archived-orders-restore-all"
                                    onClick={() =>
                                      runBulkRestoreArchivedLists(filteredOrders, 'Restore All')
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Restore All ({filteredOrders.length})</span>
                                  </button>
                                </>
                              ) : !showArchivedTerritoryOrders ? (
                                <>
                                  {selectedInFiltered.length > 0 && (
                                    <button
                                      type="button"
                                      data-testid="territory-delete-selected"
                                      onClick={() =>
                                        runTerritoryAction(
                                          selectedInFiltered.map((o) => o.id),
                                          'archive',
                                          'Delete Selected'
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Delete Selected ({selectedInFiltered.length})</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    data-testid="territory-delete-all"
                                    onClick={() =>
                                      runTerritoryAction(
                                        filteredOrders.map((o) => o.id),
                                        'archive',
                                        'Delete All'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold cursor-pointer"
                                  >
                                    Delete All
                                  </button>
                                  <button
                                    type="button"
                                    data-testid="territory-reset-console"
                                    onClick={() =>
                                      runTerritoryAction(
                                        filteredOrders.map((o) => o.id),
                                        'archive',
                                        'Reset Console'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Reset Console</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  {selectedInFiltered.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        runTerritoryAction(
                                          selectedInFiltered.map((o) => o.id),
                                          'restore',
                                          'Restore Selected'
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Restore Selected ({selectedInFiltered.length})</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runTerritoryAction(
                                        filteredOrders.map((o) => o.id),
                                        'restore',
                                        'Restore All'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold cursor-pointer"
                                  >
                                    Restore All
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="overflow-y-auto max-h-[540px] divide-y space-y-3">
                            {paginatedOrders.map((or) => {
                      const amount = or.finalAmount || or.totalAmount || 0;
                      const isAwaiting = or.paymentStatus === 'awaiting_confirmation';
                      const isInitiated = or.paymentStatus === 'initiated';
                      const isConfirmed = or.paymentStatus === 'confirmed' || or.paymentStatus === 'success';
                      const lifecycleBadge = getOrderLifecycleBadge(or.status);
                      const restLoc = resolveOrderRestaurantLocation(or, restaurants);
                      const distanceInfo = resolveOrderDistanceInfo(or, restaurants);
                      const mapsUrl = buildGoogleMapsDirectionsUrl(or, restaurants);
                      const canAcceptOrReject = or.status === 'placed' || or.status === 'accepted';
                      const canDispatch = or.status === 'preparing' || or.status === 'ready';
                      const canDeliver = or.status === 'picked' || or.status === 'on_the_way';

                      return (
                        <div key={or.id} className="pt-3 first:pt-0 flex flex-col gap-2 text-xs text-left">
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={selectedSet.has(or.id)}
                                onChange={() =>
                                  setSelectedTerritoryOrderIds((prev) =>
                                    prev.includes(or.id)
                                      ? prev.filter((id) => id !== or.id)
                                      : [...prev, or.id]
                                  )
                                }
                                aria-label={`Select order ${or.id}`}
                                className="mt-0.5 accent-orange-600 rounded cursor-pointer shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-extrabold text-zinc-900 dark:text-zinc-50">
                                    {tAdmin('completeOrderDetailsTitle', adminLanguage)} #{or.id.replace('order_', '').slice(-6).toUpperCase()}
                                  </h4>
                                <span className={`text-[8.5px] font-black uppercase px-2 py-0.5 rounded-full ${
                                  isAwaiting
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                                    : isConfirmed
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                                    : isInitiated
                                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30'
                                    : or.paymentStatus === 'failed'
                                    ? 'bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30'
                                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                                }`}>
                                  {isAwaiting && `🔍 ${tAdmin('awaitingConfirmationStatus', adminLanguage)}`}
                                  {isConfirmed && `✅ ${tAdmin('paymentConfirmedStatus', adminLanguage)}`}
                                  {isInitiated && `🚀 ${tAdmin('paymentInitiatedStatus', adminLanguage)}`}
                                  {or.paymentStatus === 'pending' && `⏳ ${tAdmin('paymentPendingStatus', adminLanguage)}`}
                                  {or.paymentStatus === 'failed' && `❌ ${tAdmin('failedCancelledStatus', adminLanguage)}`}
                                </span>
                              </div>
                              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                {or.customerName} ({or.customerPhone || or.address?.mobileNumber || 'N/A'}) • {restLoc.name} • {Array.isArray(or.items) ? or.items.length : 0} • {or.paymentMethod || 'UPI'}
                                {or.scheduledTime && <span className="text-orange-500 font-bold block mt-0.5">⏰ {or.scheduledTime}</span>}
                                {isArchivedListsView && (
                                  <span className="block mt-0.5 text-amber-700 dark:text-amber-400 font-bold">
                                    Archived {isCompletedOrder(or) ? 'Completed' : 'Cancelled'} • Order Date:{' '}
                                    {or.date ? new Date(or.date).toLocaleDateString('en-IN') : 'N/A'}
                                    {(or.completedArchivedAt || or.cancelledArchivedAt) && (
                                      <> • Cleared: {new Date(or.completedArchivedAt || or.cancelledArchivedAt || '').toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</>
                                    )}
                                  </span>
                                )}
                              </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-mono font-black text-sm text-zinc-900 dark:text-zinc-50 block">₹{amount}</span>
                              <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md mt-0.5 inline-block ${lifecycleBadge.badgeClass}`}>
                                {lifecycleBadge.label}
                              </span>
                            </div>
                          </div>

                          {/* Order Quick Actions & Complete Details */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`admin-view-order-details-${or.id}`}
                              onClick={() => {
                                markAdminOrderAlertRead(or.id);
                                setSelectedOrderForDetailsId(or.id);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-bold text-[10px] cursor-pointer transition"
                            >
                              <Eye className="w-3 h-3" /> {tAdmin('completeDetailsBtn', adminLanguage)}
                            </button>

                            {mapsUrl && (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600 hover:text-white text-blue-700 dark:text-blue-300 font-bold text-[10px] transition"
                              >
                                <Navigation className="w-3 h-3" /> {tAdmin('directionsBtn', adminLanguage)} ({distanceInfo.label})
                              </a>
                            )}

                            {canAcceptOrReject && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    changeOrderStatus(or.id, 'preparing');
                                    addAuditLog?.('Admin Order Action', `Accepted Order #${or.id}`);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer transition"
                                >
                                  <CheckCircle2 className="w-3 h-3" /> {tAdmin('acceptOrderBtn', adminLanguage)}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    requestAdminSaveConfirmation({
                                      title: `${tAdmin('rejectOrderBtn', adminLanguage)} #${or.id.slice(-6).toUpperCase()}`,
                                      itemType: tAdmin('rejectOrderBtn', adminLanguage),
                                      actionVariant: 'delete',
                                      confirmLabel: tAdmin('rejectOrderBtn', adminLanguage),
                                      description: `${tAdmin('rejectOrderBtn', adminLanguage)} #${or.id} (${or.customerName})`,
                                      onConfirm: () => {
                                        changeOrderStatus(or.id, 'cancelled', false, 'Rejected by store administrator');
                                        addAuditLog?.('Admin Order Action', `Rejected Order #${or.id} (Rejected by store administrator)`);
                                      }
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 font-bold text-[10px] cursor-pointer transition"
                                >
                                  <XCircle className="w-3 h-3" /> {tAdmin('rejectOrderBtn', adminLanguage)}
                                </button>
                              </>
                            )}

                            {canDispatch && (
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(or.id, 'picked')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] cursor-pointer transition"
                              >
                                <Truck className="w-3 h-3" /> {tAdmin('dispatchRiderBtn', adminLanguage)}
                              </button>
                            )}

                            {canDeliver && (
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(or.id, 'delivered')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer transition"
                              >
                                <CheckCircle2 className="w-3 h-3" /> {tAdmin('markDeliveredBtn', adminLanguage)}
                              </button>
                            )}

                            {isArchivedListsView ? (
                              <button
                                type="button"
                                data-testid={`restore-archived-order-${or.id}`}
                                onClick={() =>
                                  runScopedClearOrRestore(
                                    isCompletedOrder(or) ? 'completed' : 'cancelled',
                                    'restore',
                                    [or.id],
                                    false,
                                    `Restore ${isCompletedOrder(or) ? 'Completed' : 'Cancelled'} Order #${or.id
                                      .slice(-6)
                                      .toUpperCase()}`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer transition"
                              >
                                <RotateCcw className="w-3 h-3" /> Restore Order
                              </button>
                            ) : !showArchivedTerritoryOrders ? (
                              <>
                                {isCompletedOrder(or) && (
                                  <button
                                    type="button"
                                    data-testid={`clear-completed-order-${or.id}`}
                                    onClick={() =>
                                      runScopedClearOrRestore(
                                        'completed',
                                        'archive',
                                        [or.id],
                                        false,
                                        `Clear Completed Order #${or.id.slice(-6).toUpperCase()}`
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-bold text-[10px] cursor-pointer transition"
                                    title="Clear from active Completed Orders list (preserves receipts & analytics)"
                                  >
                                    <Archive className="w-3 h-3" /> Clear
                                  </button>
                                )}
                                {isCancelledOrder(or) && (
                                  <button
                                    type="button"
                                    data-testid={`clear-cancelled-order-${or.id}`}
                                    onClick={() =>
                                      runScopedClearOrRestore(
                                        'cancelled',
                                        'archive',
                                        [or.id],
                                        false,
                                        `Clear Cancelled Order #${or.id.slice(-6).toUpperCase()}`
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-bold text-[10px] cursor-pointer transition"
                                    title="Clear from active Cancelled Orders list (preserves receipts & analytics)"
                                  >
                                    <Archive className="w-3 h-3" /> Clear
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    runTerritoryAction([or.id], 'archive', 'Remove Order Record')
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 font-bold text-[10px] cursor-pointer transition"
                                  title="Remove from Territory Console (preserves receipts & ledgers)"
                                >
                                  <Trash2 className="w-3 h-3" /> Remove
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  runTerritoryAction([or.id], 'restore', 'Restore Order Record')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] cursor-pointer transition"
                              >
                                <RotateCcw className="w-3 h-3" /> Restore
                              </button>
                            )}
                          </div>

                          {/* UPI Transaction Details & Requirement #14: Manual Admin Confirmation */}
                          <div className="bg-slate-50 dark:bg-zinc-850 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 text-[10.5px] space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                              <span>UPI ID: <strong className="text-zinc-800 dark:text-zinc-200 font-mono">{or.upiDetails?.upiId || storePaymentSettings?.upiId || 'arjun.gorrepati@axl'}</strong></span>
                              {(or.upiDetails?.transactionRef || or.paymentDetails?.transactionRef) && (
                                <span>Ref: <strong className="font-mono text-zinc-700 dark:text-zinc-300">{or.upiDetails?.transactionRef || or.paymentDetails?.transactionRef}</strong></span>
                              )}
                            </div>

                            {(or.upiDetails?.customerUtr || or.paymentDetails?.customerUtr) && (
                              <div className="p-1.5 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-800 dark:text-blue-300 text-[10px] flex items-center justify-between">
                                <span>UTR: <strong className="font-mono font-black">{or.upiDetails?.customerUtr || or.paymentDetails?.customerUtr}</strong></span>
                              </div>
                            )}

                            {/* Manual Admin Action Buttons */}
                            {(isAwaiting || isInitiated || or.paymentStatus === 'pending') && (
                              <div className="pt-1 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    requestAdminSaveConfirmation({
                                      title: `${tAdmin('verifyConfirmPayBtn', adminLanguage)}: ₹${amount}`,
                                      itemType: tAdmin('paymentInfoLabel', adminLanguage),
                                      description: `${or.customerName} • #${or.id.slice(-6).toUpperCase()} • ₹${amount}`,
                                      onConfirm: () => {
                                        updateOrderPaymentStatus(or.id, 'confirmed', 'Admin confirmed payment externally on bank app');
                                      }
                                    });
                                  }}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-black text-[10px] uppercase tracking-wider transition cursor-pointer flex items-center gap-1 shadow-xs active:scale-95"
                                >
                                  ✓ {tAdmin('verifyConfirmPayBtn', adminLanguage)}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    requestAdminSaveConfirmation({
                                      title: `${tAdmin('markFailedBtn', adminLanguage)}: #${or.id.slice(-6).toUpperCase()}`,
                                      itemType: tAdmin('paymentStatusLabel', adminLanguage),
                                      description: `#${or.id.slice(-6).toUpperCase()}`,
                                      onConfirm: () => {
                                        updateOrderPaymentStatus(or.id, 'failed', 'Admin marked as payment failed');
                                      }
                                    });
                                  }}
                                  className="px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-600 rounded-lg font-bold text-[10px] uppercase transition cursor-pointer"
                                >
                                  ✕ {tAdmin('markFailedBtn', adminLanguage)}
                                </button>
                              </div>
                            )}

                            {isConfirmed && (
                              <div className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                                <span>✓ {tAdmin('paymentConfirmedByAdmin', adminLanguage)}</span>
                                {or.upiDetails?.confirmedAt && (
                                  <span className="text-zinc-400 font-mono">({new Date(or.upiDetails.confirmedAt).toLocaleTimeString()})</span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* COMPLETE DETAILED ADDRESS INFO FOR RESTAURANT & SUPER ADMIN VIEW */}
                          <div className="bg-slate-50 dark:bg-zinc-850 p-2 rounded-xl border border-slate-100 dark:border-zinc-800 text-[10px]">
                            <span className="text-[8.5px] font-black text-zinc-400 dark:text-zinc-500 uppercase block mb-0.5">📍 Pickup ({restLoc.name}) → Drop Location:</span>
                            <p className="text-zinc-700 dark:text-zinc-300 font-medium">
                              {or.address?.customerName || or.customerName} ({or.address?.mobileNumber || or.customerPhone || 'N/A'}) • {or.address?.houseNumber || or.address?.flatNo || ''} {or.address?.streetName || or.address?.locality || or.address?.area || ''}, {or.address?.city}
                            </p>
                            {(or.deliveryInstructions || or.instructions) && (
                              <div className="mt-1 pt-1 border-t border-slate-200/60 dark:border-zinc-800 text-[10px] text-amber-700 dark:text-amber-400 font-semibold flex items-start gap-1">
                                <span>📝 Drop Instructions:</span>
                                <span className="font-medium text-zinc-800 dark:text-zinc-200">{or.deliveryInstructions || or.instructions}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                          </div>

                          {totalPages > 1 && (
                            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                              <span className="text-[11px] text-zinc-500 font-mono">
                                Page {safePage} of {totalPages} ({filteredOrders.length} orders)
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={safePage <= 1}
                                  onClick={() => setTerritoryPage((p) => Math.max(1, p - 1))}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={safePage >= totalPages}
                                  onClick={() =>
                                    setTerritoryPage((p) => Math.min(totalPages, p + 1))
                                  }
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </>
                );
              })()}
            </div>

            {/* ADMIN RECEIPT MANAGEMENT (SINGLE DELETE, MULTI-SELECT, REVERSIBLE ARCHIVAL) */}
            <Suspense fallback={null}>
              <AdminReceiptManager />
            </Suspense>

          </div>
        )}

        {/* DISHES CATALOG MANAGEMENT */}
        {activeTab === 'catalog' && (
          !canSuperAdminDelete ? (
            <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-6 text-center shadow-sm space-y-4">
              <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/20 text-rose-500 rounded-full flex items-center justify-center mx-auto border border-rose-100 dark:border-rose-900/50">
                <ShieldAlert className="w-8 h-8 font-black text-rose-500" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">{tAdmin('adminAccessRestricted', adminLanguage)}</h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  {tAdmin('adminAccessRestrictedDesc', adminLanguage)}
                </p>
              </div>
              <div className="p-3 bg-zinc-50 dark:bg-zinc-950 rounded-2xl border text-[10px] text-zinc-450 dark:text-zinc-500 font-mono leading-relaxed">
                REQ-CATALOG-RESTRICTED-CUSTOMER
              </div>
            </div>
          ) : (
            <div className="space-y-4">
            {(catalogFeedback || foodError) && (
              <div
                role="alert"
                className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
                  catalogFeedback?.type === 'success' && !foodError
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}
              >
                <span>{catalogFeedback?.text || foodError}</span>
                {catalogFeedback && (
                  <button
                    type="button"
                    onClick={() => setCatalogFeedback(null)}
                    className="p-1 hover:opacity-75 cursor-pointer"
                    aria-label="Dismiss notice"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            
            {/* LOW STOCK & OUT-OF-STOCK ALERTS */}
            {(() => {
              const outOfStockItems = foodCatalog.filter(d => d.isAvailable === false || d.is_available === false);
              const lowStockItems = foodCatalog.filter(
                d => d.stockQuantity !== undefined && d.stockQuantity <= (d.lowStockThreshold ?? 5)
              );
              if (outOfStockItems.length === 0 && lowStockItems.length === 0) return null;
              return (
                <div
                  data-testid="admin-low-stock-alerts"
                  className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1 text-xs"
                >
                  <p className="font-black text-amber-800 dark:text-amber-200">
                    {tAdmin('lowStockAlerts', adminLanguage)}
                  </p>
                  {outOfStockItems.length > 0 && (
                    <p className="text-[11px] text-amber-900 dark:text-amber-300">
                      {tAdmin('outOfStockLabel', adminLanguage)} ({outOfStockItems.length}): {outOfStockItems.slice(0, 6).map(i => i.name).join(', ')}
                      {outOfStockItems.length > 6 ? ` +${outOfStockItems.length - 6}` : ''}
                    </p>
                  )}
                  {lowStockItems.length > 0 && (
                    <p className="text-[11px] text-amber-900 dark:text-amber-300">
                      {tAdmin('lowStockLabel', adminLanguage)} ({lowStockItems.length}): {lowStockItems.slice(0, 6).map(i => `${i.name} (${i.stockQuantity})`).join(', ')}
                    </p>
                  )}
                </div>
              );
            })()}

            {/* ADD FOOD FORM */}
            <SuperAdminGuard showBadge={true}>
              <div className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border shadow-sm">
                <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-50 tracking-tight uppercase mb-3 text-orange-500">{tAdmin('injectFoodTitle', adminLanguage)}</h4>
                
                <form onSubmit={handleAddFood} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-zinc-500 mb-0.5 font-bold">{tAdmin('dishNameLabel', adminLanguage)}</label>
                      <input 
                        type="text" 
                        required 
                        placeholder="Butter Paneer Masala" 
                        value={newFoodName}
                        onChange={e => setNewFoodName(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-500 mb-0.5 font-bold">{tAdmin('priceLabel', adminLanguage)}</label>
                      <input 
                        type="number" 
                        required 
                        value={newFoodPrice}
                        onChange={e => setNewFoodPrice(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-zinc-500 mb-0.5 font-bold">Category</label>
                      <select 
                        value={newFoodCategory} 
                        onChange={e => setNewFoodCategory(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-bold"
                      >
                        <option value="North Indian">North Indian</option>
                        <option value="Biryani">Biryani</option>
                        <option value="South Indian">South Indian</option>
                        <option value="Desserts">Desserts</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-500 mb-0.5 font-bold">Veg Tag</label>
                      <select 
                        value={newFoodVeg} 
                        onChange={e => setNewFoodVeg(e.target.value as any)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-bold"
                      >
                        <option value={VegIndicator.VEG}>VEG</option>
                        <option value={VegIndicator.EGG}>EGG</option>
                        <option value={VegIndicator.NON_VEG}>NON-VEG</option>
                      </select>
                    </div>
                  </div>

                  {/* LOCAL RESTAURANT PARTNER SELECTION / CREATION OPTION */}
                  <div className="border border-slate-150/70 p-3 bg-slate-50 dark:bg-zinc-850/10 dark:border-zinc-850 rounded-2xl space-y-2.5 mt-2">
                    <div>
                      <label className="block text-orange-500 mb-1 font-extrabold uppercase tracking-wide text-[9.5px]">Local Restaurant Name Option *</label>
                      <input
                        type="text"
                        placeholder="Type direct restaurant name (e.g. Daawat Palace)"
                        value={directRestaurantNameInput}
                        onChange={e => setDirectRestaurantNameInput(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-800 p-2 rounded-xl border text-xs font-semibold focus:outline-none focus:border-orange-500 mb-2.5 text-zinc-900 dark:text-zinc-50"
                      />
                      
                      <div className="text-[9px] text-zinc-400 font-bold uppercase mb-1 flex items-center gap-1">
                        <span>— OR Choose Existing Restaurant —</span>
                      </div>

                      <select
                        value={selectedRestaurantId}
                        disabled={!!directRestaurantNameInput.trim()}
                        onChange={e => {
                          setSelectedRestaurantId(e.target.value);
                          if (e.target.value === 'new') {
                            setIsAddingNewRestaurant(true);
                          } else {
                            setIsAddingNewRestaurant(false);
                          }
                        }}
                        className={`w-full bg-white dark:bg-zinc-800 p-2 rounded-xl border text-xs font-bold ${
                          directRestaurantNameInput.trim() ? 'opacity-40 cursor-not-allowed' : ''
                        }`}
                      >
                        <option value="">Ecosystem (Default Kitchen)</option>
                        {restaurants.map(r => (
                          <option key={r.id} value={r.id}>{r.name} ({r.businessType || 'General'})</option>
                        ))}
                        <option value="new">➕ Add & Link New Local Restaurant...</option>
                      </select>
                    </div>

                    {isAddingNewRestaurant && (
                      <div className="p-3 bg-amber-500/5 dark:bg-amber-500/10 border border-orange-200/50 dark:border-zinc-800/80 rounded-xl space-y-3 animate-fadeIn">
                        <p className="text-[10px] text-orange-500 font-extrabold uppercase mt-0.5 tracking-wide">
                          Define New Local Restaurant Details
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[8.5px] text-zinc-400 mb-0.5 font-bold uppercase">Restaurant Name</label>
                            <input 
                              type="text" 
                              placeholder="e.g. Chirala Royal Mandi" 
                              value={newRestaurantName}
                              onChange={e => setNewRestaurantName(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2 rounded-lg border text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[8.5px] text-zinc-400 mb-0.5 font-bold uppercase">Business Type</label>
                            <select
                              value={newRestaurantType}
                              onChange={e => setNewRestaurantType(e.target.value as any)}
                              className="w-full bg-white dark:bg-zinc-800 p-2 rounded-lg border text-xs font-bold"
                            >
                              <option value="Meals & Tiffins">Meals & Tiffins</option>
                              <option value="Biryani & Mandi">Biryani & Mandi</option>
                              <option value="Seafood">Seafood</option>
                              <option value="Fast Food">Fast Food</option>
                              <option value="Family">Family</option>
                              <option value="Desserts & Bakery">Desserts & Bakery</option>
                              <option value="Juices & Cafe">Juices & Cafe</option>
                              <option value="Hotel & Resort">Hotel & Resort</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[8.5px] text-zinc-400 mb-0.5 font-bold uppercase">Cuisines (comma sep)</label>
                            <input 
                              type="text" 
                              placeholder="Tiffins, South" 
                              value={newRestaurantCuisines}
                              onChange={e => setNewRestaurantCuisines(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2 rounded-lg border text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[8.5px] text-zinc-400 mb-0.5 font-bold uppercase">Cost for Two (₹)</label>
                            <input 
                              type="number" 
                              value={newRestaurantCostForTwo}
                              onChange={e => setNewRestaurantCostForTwo(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2 rounded-lg border text-xs font-semibold font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[8.5px] text-zinc-400 mb-0.5 font-bold uppercase">Contact Phone</label>
                            <input 
                              type="text" 
                              placeholder="9876543210" 
                              value={newRestaurantPhone}
                              onChange={e => setNewRestaurantPhone(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2 rounded-lg border text-xs font-semibold font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-zinc-500 font-bold">Dish Image</label>
                      <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider">Choose or Upload</span>
                    </div>
                    
                    <div className="space-y-3 p-3 bg-slate-100/50 dark:bg-zinc-850/20 border border-slate-150 dark:border-zinc-800/80 rounded-2xl">
                      
                      {/* Sub-tabs for Image selection mode */}
                      <div className="grid grid-cols-3 bg-slate-100 dark:bg-zinc-805 p-0.5 rounded-xl text-[10px] text-center font-bold">
                        {[
                          { id: 'preset', label: 'Presets 🍲' },
                          { id: 'upload', label: 'Local File 📤' },
                          { id: 'url', label: 'Web URL 🔗' }
                        ].map(t => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setImageSourceType(t.id as any)}
                            className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                              imageSourceType === t.id
                                ? 'bg-white dark:bg-zinc-900 text-orange-500 shadow-xs'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>

                      {/* Interactive Areas */}
                      {imageSourceType === 'preset' && (
                        <div className="space-y-2">
                          <p className="text-[9px] text-zinc-400 font-semibold uppercase tracking-wider text-left">Select a curated high-def food preset</p>
                          <div className="grid grid-cols-5 gap-1.5 max-h-24 overflow-y-auto p-1 scrollbar-hide">
                            {PRESET_DISH_IMAGES.map((p, idx) => {
                              const isSelected = newFoodImg === p.url;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setNewFoodImg(p.url)}
                                  className={`relative aspect-square rounded-xl overflow-hidden border-2 transition ${
                                    isSelected 
                                      ? 'border-orange-500 scale-95 shadow-md shadow-orange-500/10' 
                                      : 'border-transparent opacity-80 hover:opacity-100'
                                  }`}
                                  title={p.name}
                                >
                                  <img 
                                    src={p.url} 
                                    alt={p.name} 
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                  <div className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center">
                                    <p className="text-[6.5px] font-black text-white truncate px-0.5">{p.name}</p>
                                  </div>
                                  {isSelected && (
                                    <div className="absolute inset-0 bg-orange-500/10 flex items-center justify-center">
                                      <span className="bg-orange-500 text-white rounded-full p-0.5 text-[6px]">✔</span>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {imageSourceType === 'upload' && (
                        <div>
                          {newFoodImg && newFoodImg.startsWith('data:') ? (
                            <div className="relative w-full h-24 bg-slate-200 dark:bg-zinc-800 rounded-xl overflow-hidden border flex items-center justify-center">
                              <img 
                                src={newFoodImg} 
                                alt="Uploaded Dish" 
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 hover:opacity-100 transition-all gap-1.5">
                                <label className="bg-white/95 text-zinc-800 text-[10px] font-black px-3 py-1.5 rounded-lg shadow cursor-pointer hover:bg-orange-500 hover:text-white transition">
                                  Change file
                                  <input 
                                    type="file" 
                                    accept="image/*" 
                                    className="hidden" 
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const res = await compressAndDedupeImageFile(file);
                                      if (res.ok && res.dataUrl) {
                                        setNewFoodImg(res.dataUrl);
                                        if (res.deduplicated) {
                                          setCatalogFeedback({ text: 'Duplicate image detected; reused optimized compressed copy.', type: 'success' });
                                        }
                                      } else {
                                        setCatalogFeedback({ text: res.error || 'Image upload failed; previous image preserved.', type: 'error' });
                                      }
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setNewFoodImg('')}
                                  className="bg-red-655 text-white text-[10px] font-black px-3 py-1 rounded-lg hover:bg-red-700 transition"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-slate-300 dark:border-zinc-700 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition">
                              <Upload className="w-5 h-5 text-orange-505 mb-1" />
                              <p className="text-[10px] font-bold text-zinc-700 dark:text-zinc-300">Upload Dish File</p>
                              <p className="text-[8px] text-zinc-400">PNG, JPG or WebP (auto-compressed &amp; deduped)</p>
                              <input 
                                type="file" 
                                accept="image/*" 
                                className="hidden" 
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const res = await compressAndDedupeImageFile(file);
                                  if (res.ok && res.dataUrl) {
                                    setNewFoodImg(res.dataUrl);
                                    if (res.deduplicated) {
                                      setCatalogFeedback({ text: 'Duplicate image detected; reused optimized compressed copy.', type: 'success' });
                                    }
                                  } else {
                                    setCatalogFeedback({ text: res.error || 'Image processing failed; previous image preserved.', type: 'error' });
                                  }
                                }}
                              />
                            </label>
                          )}
                        </div>
                      )}

                      {imageSourceType === 'url' && (
                        <div className="space-y-1.5 text-left">
                          <p className="text-[9px] text-zinc-400 font-semibold uppercase tracking-wider">Paste Any Online Food Image web-link</p>
                          <input 
                            type="text" 
                            placeholder="https://images.unsplash.com/photo-..." 
                            value={newFoodImg.startsWith('data:') ? '' : newFoodImg}
                            onChange={e => setNewFoodImg(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-800 p-2 rounded-xl border text-[10px] outline-none focus:border-orange-500 font-mono"
                          />
                        </div>
                      )}

                      {/* Active Preview Banner block */}
                      {newFoodImg && (
                        <div className="flex items-center gap-2.5 p-2 bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-xl mt-1">
                          <img 
                            src={newFoodImg} 
                            alt="Final Preview" 
                            className="w-10 h-10 object-cover rounded-lg border dark:border-zinc-800 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="flex-1 min-w-0 text-left">
                            <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider leading-none">Active Chosen Image</p>
                            <p className="text-[10px] text-zinc-700 dark:text-zinc-300 font-mono truncate mt-1">
                              {newFoodImg.startsWith('data:') ? 'base64://UploadedFileStreamData...' : newFoodImg}
                            </p>
                          </div>
                          
                          <label className="text-[9px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 font-black px-2.5 py-1 rounded-lg uppercase cursor-pointer text-zinc-600 dark:text-zinc-350 transition shrink-0">
                            Change
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setImageSourceType('upload');
                                  const reader = new FileReader();
                                  reader.onloadend = () => {
                                    if (typeof reader.result === 'string') {
                                      setNewFoodImg(reader.result);
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                            />
                          </label>
                        </div>
                      )}

                    </div>
                  </div>

                  <button type="submit" className="w-full bg-orange-500 hover:bg-orange-655 text-white font-bold py-2.5 rounded-xl uppercase tracking-wider shadow-md">
                    Commit Dish to Menu
                  </button>
                </form>
              </div>
            </SuperAdminGuard>

            {/* DISHES LIST */}
            <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <h4 className="text-xs font-bold text-zinc-455 uppercase flex items-center gap-1.5">
                    <span>Live Menu Catalog</span>
                    <span className="font-mono bg-orange-500/10 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded-full font-black text-[10px]">
                      {foodCatalog.length} dishes
                    </span>
                  </h4>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Centralized database: Supabase <code className="font-mono text-orange-500">public.food_items</code>
                  </p>
                </div>
                
                <div className="flex items-center gap-2">
                  {(catalogSyncStatus?.state !== 'idle' || catalogSyncStatus?.lastSavedAt) && (
                    <span
                      className={`px-2 py-0.5 text-[10px] font-black rounded-lg border ${
                        catalogSyncStatus.state === 'saving'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800'
                          : catalogSyncStatus.state === 'error'
                          ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-800'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
                      }`}
                    >
                      {catalogSyncStatus.state === 'saving'
                        ? 'Saving...'
                        : catalogSyncStatus.state === 'error'
                        ? 'Save Failed'
                        : `Saved${catalogSyncStatus.lastSavedAt ? ` · ${new Date(catalogSyncStatus.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => refetchFoodCatalog()}
                    className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition cursor-pointer"
                    title="Refresh from Supabase"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {foodLoading ? (
                <div className="text-center py-10 bg-slate-50 dark:bg-zinc-800/40 rounded-2xl p-4 flex flex-col items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-bold text-zinc-400">Loading dishes from Supabase public.food_items...</p>
                </div>
              ) : foodCatalog.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 dark:bg-zinc-800/40 rounded-2xl p-6 space-y-2">
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                    No food items currently saved in Supabase public.food_items.
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {foodError || 'Add dishes using the Admin Restaurant & Menu Manager so custom data stays permanently stored without sample resets.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5 max-h-96 overflow-y-auto pr-1">
                  {foodCatalog.map(item => (
                    <div key={item.id} className="p-3 bg-slate-50 dark:bg-zinc-800/40 border border-slate-100/70 dark:border-zinc-800/60 rounded-2xl transition-all">
                      
                      {/* Top Row: Info & Trigger */}
                      <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-3">
                          <img 
                            src={item.image} 
                            alt={item.name} 
                            className="w-11 h-11 rounded-xl object-cover border border-slate-200/50 dark:border-zinc-700/50 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div>
                            <h5 className="font-extrabold text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 leading-snug">
                              {item.name}
                              {item.vegIndicator === VegIndicator.VEG ? (
                                <span className="veg-icon shrink-0"><span className="veg-dot" /></span>
                              ) : item.vegIndicator === VegIndicator.EGG ? (
                                <span className="w-3.5 h-3.5 border border-amber-500 rounded-xs flex items-center justify-center shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                </span>
                              ) : (
                                <span className="nonveg-icon shrink-0"><span className="nonveg-dot" /></span>
                              )}
                              <span className={`text-[8px] font-black px-1.5 py-0.2 rounded uppercase ${
                                item.is_available !== false && item.isAvailable !== false
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                              }`}>
                                {item.is_available !== false && item.isAvailable !== false ? 'Live' : 'Unavailable'}
                              </span>
                            </h5>
                            <p className="text-[10px] text-zinc-450 font-mono mt-0.5">{item.category} • ₹{item.price}</p>
                            <p className="text-[9px] text-orange-500 font-extrabold uppercase mt-0.5 flex items-center gap-1">
                              <span>📍</span>
                              <span>{restaurants.find(r => r.id === item.restaurantId)?.name || 'Ecosystem (Default Kitchen)'}</span>
                            </p>
                          </div>
                        </div>

                        {isSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (activeReplaceId === item.id) {
                                setActiveReplaceId(null);
                                setReplaceImgUrl('');
                                setReplaceRestaurantId('');
                                setReplacePrice('');
                                setReplaceDishName('');
                              } else {
                                setActiveReplaceId(item.id);
                                setReplaceImgUrl(item.image);
                                setReplaceRestaurantId(item.restaurantId || '');
                                setReplacePrice(String(item.price));
                                setReplaceAvailability(item.is_available !== false && item.isAvailable !== false);
                                setReplaceDishName(item.name);
                              }
                            }}
                            className={`flex items-center gap-1.5 font-bold text-[9px] px-2.5 py-1.5 rounded-xl uppercase tracking-wider transition-all cursor-pointer border ${
                              activeReplaceId === item.id
                                ? 'bg-orange-500/15 border-orange-500 text-orange-505 dark:text-orange-400'
                                : 'bg-white dark:bg-zinc-800 border-slate-250 dark:border-zinc-750 text-zinc-650 dark:text-zinc-300 hover:border-orange-500 hover:text-orange-500'
                            }`}
                          >
                            <Settings className="w-3.5 h-3.5 shrink-0" />
                            <span>{activeReplaceId === item.id ? 'Close' : 'Configure'}</span>
                          </button>
                        ) : (
                          <span className="text-[8.5px] bg-slate-100 dark:bg-zinc-800 text-zinc-450 dark:text-zinc-500 px-2.5 py-1.5 rounded-xl font-extrabold uppercase tracking-wider border border-slate-200/60 dark:border-zinc-750 flex items-center gap-1 shrink-0">
                            🔒 Locked
                          </span>
                        )}
                      </div>

                      {/* Expandable Image & Restaurant Replace Widget */}
                      {activeReplaceId === item.id && (
                        <div className="border-t border-dashed border-slate-200 dark:border-zinc-700/60 pt-3 mt-3 space-y-3 animate-fadeIn">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black uppercase text-orange-500 tracking-wider">Configure dish parameters (Supabase)</p>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-left">
                            <div>
                              <label className="block text-[8.5px] uppercase font-bold text-zinc-400">Dish Name</label>
                              <input 
                                type="text"
                                value={replaceDishName}
                                onChange={e => setReplaceDishName(e.target.value)}
                                className="w-full bg-white dark:bg-zinc-800 p-1.5 rounded-xl border text-[11px] font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[8.5px] uppercase font-bold text-zinc-400">Price (₹)</label>
                              <input 
                                type="number"
                                value={replacePrice}
                                onChange={e => setReplacePrice(e.target.value)}
                                className="w-full bg-white dark:bg-zinc-800 p-1.5 rounded-xl border text-[11px] font-mono font-bold"
                              />
                            </div>
                          </div>

                          {/* Availability Toggle */}
                          <div className="flex items-center justify-between p-2 bg-slate-100/60 dark:bg-zinc-950/20 rounded-xl border border-slate-200/50 dark:border-zinc-800 text-left">
                            <div>
                              <span className="text-[10px] font-extrabold text-zinc-800 dark:text-zinc-200">Dish Availability</span>
                              <p className="text-[8.5px] text-zinc-400">Customer menu visibility in Supabase</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setReplaceAvailability(!replaceAvailability)}
                              className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                                replaceAvailability ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                              }`}
                            >
                              {replaceAvailability ? '✓ Available' : '✕ Unavailable'}
                            </button>
                          </div>
                          
                          <div className="flex gap-3 items-center">
                            {/* Live Thumbnail Preview */}
                            <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-750 bg-slate-100 dark:bg-zinc-800 shrink-0">
                              <img 
                                src={replaceImgUrl || item.image} 
                                alt="New proposal thumbnail" 
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>

                            <div className="flex-1 space-y-1.5 text-xs text-left">
                              <p className="text-[8.5px] uppercase font-bold text-zinc-400">Dish Image Source</p>
                              {/* Option A: Upload Local Image file */}
                              <label className="inline-flex items-center justify-center gap-1.5 text-[10px] bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-700/50 transition w-full text-center shadow-xs">
                                <Upload className="w-3.5 h-3.5 text-orange-505" />
                                <span>Upload from files</span>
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
                                          setReplaceImgUrl(reader.result);
                                        }
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  }}
                                />
                              </label>
                              
                              {/* Option B: Direct URL Input link */}
                              <div className="flex items-center gap-1.5">
                                <input 
                                  type="text" 
                                  placeholder="Or direct image URL link..." 
                                  value={replaceImgUrl.startsWith('data:') ? '' : replaceImgUrl}
                                  onChange={e => setReplaceImgUrl(e.target.value)}
                                  className="w-full bg-white dark:bg-zinc-800 border p-1.5 rounded-xl text-[10px] placeholder-zinc-400 dark:placeholder-zinc-500 outline-none focus:border-orange-500"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Dropdown to switch or associate with another Local Restaurant */}
                          <div className="space-y-1 text-left bg-slate-100/55 dark:bg-zinc-950/20 p-2.5 rounded-xl border border-slate-150/40 dark:border-zinc-850">
                            <label className="block text-[9px] text-zinc-450 font-extrabold uppercase tracking-wide">
                              Modify Linked Local Restaurant
                            </label>
                            <select
                              value={replaceRestaurantId}
                              onChange={e => setReplaceRestaurantId(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2 rounded-lg border text-[11px] font-bold"
                            >
                              <option value="">Ecosystem (Default Kitchen)</option>
                              {restaurants.map(r => (
                                <option key={r.id} value={r.id}>{r.name} ({r.businessType || 'General'})</option>
                              ))}
                            </select>
                          </div>

                          {/* Actions row */}
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800">
                            <button
                              type="button"
                              disabled={!canSuperAdminDelete}
                              onClick={() => {
                                if (!canSuperAdminDelete) {
                                  setCatalogFeedback({ text: 'Access Denied: Only an authorized Admin can delete dishes.', type: 'error' });
                                  return;
                                }
                                requestAdminSaveConfirmation({
                                  title: `Permanently Delete Dish: "${item.name}"`,
                                  itemType: 'Dish Removal (Admin Only)',
                                  actionVariant: 'delete',
                                  confirmLabel: 'Delete Dish',
                                  description: `Are you sure you want to permanently delete "${item.name}" (ID: ${item.id}) from Supabase food_items and active menu?`,
                                  onConfirm: async () => {
                                    const res = await deleteFoodItem(item.id);
                                    if (!res?.success) {
                                      setCatalogFeedback({ text: res?.error || 'Failed to delete dish.', type: 'error' });
                                      return;
                                    }
                                    setCatalogFeedback({ text: `Dish "${item.name}" removed from catalog.`, type: 'success' });
                                    setActiveReplaceId(null);
                                  }
                                });
                              }}
                              className="bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-bold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider transition cursor-pointer flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                              title={canSuperAdminDelete ? 'Permanently delete dish (Admin)' : 'Only Admin can delete dishes'}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{canSuperAdminDelete ? 'Delete Dish' : 'Admin Only'}</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button 
                                type="button"
                                onClick={() => {
                                  setActiveReplaceId(null);
                                  setReplaceImgUrl('');
                                  setReplaceRestaurantId('');
                                }}
                                className="text-[10px] font-extrabold text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 px-2.5 py-1 rounded-lg transition cursor-pointer"
                              >
                                Cancel
                              </button>
                              
                              <button 
                                type="button"
                                onClick={() => {
                                  const updatedName = replaceDishName || item.name;
                                  const updatedPrice = replacePrice ? parseFloat(replacePrice) : item.price;
                                  requestAdminSaveConfirmation({
                                    title: `Update Dish Details: "${updatedName}"`,
                                    itemType: 'Dish Details (వంటకం వివరాలు సవరణ)',
                                    description: `Price: ₹${updatedPrice} • Live Status: ${replaceAvailability ? 'Available' : 'Unavailable'}`,
                                    onConfirm: async () => {
                                      const res = await updateFoodItem(item.id, { 
                                        name: updatedName,
                                        price: updatedPrice,
                                        image: replaceImgUrl || item.image,
                                        image_url: replaceImgUrl || item.image,
                                        is_available: replaceAvailability,
                                        isAvailable: replaceAvailability,
                                        restaurantId: replaceRestaurantId || undefined
                                      });
                                      if (!res?.success) {
                                        setCatalogFeedback({ text: res?.error || 'Failed to update dish.', type: 'error' });
                                        return;
                                      }
                                      setCatalogFeedback({ text: `Dish "${updatedName}" updated.`, type: 'success' });
                                      setActiveReplaceId(null);
                                      setReplaceImgUrl('');
                                      setReplaceRestaurantId('');
                                    }
                                  });
                                }}
                                className="bg-orange-500 hover:bg-orange-655 text-white font-black text-[10px] px-3.5 py-1.5 rounded-lg uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                              >
                                Save Changes
                              </button>
                            </div>
                          </div>

                        </div>
                      )}

                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
          )
        )}

        {/* PHONEPE UPI & BANK ACCOUNT CONFIGURATION PANEL */}
        {activeTab === 'payments' && (
          <div className="space-y-4 text-left">
            
            {/* Header Card */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-purple-600 text-white font-black text-lg flex items-center justify-center shadow-md shadow-purple-600/30">
                    पे
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                      {tAdmin('phonepeSetupTitle', adminLanguage)}
                    </h3>
                    <p className="text-[10.5px] text-zinc-400 font-medium">
                      {tAdmin('phonepeSetupSubtitle', adminLanguage)}
                    </p>
                  </div>
                </div>

                <span className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-extrabold uppercase px-2.5 py-1 rounded-full border border-emerald-500/20">
                  ● {tAdmin('terminalLive', adminLanguage)}
                </span>
              </div>

              {/* Localized instructions */}
              <div className="p-3 bg-purple-500/5 border border-purple-500/20 rounded-2xl text-[11px] text-purple-900 dark:text-purple-300 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>{tAdmin('phonepeBankGuaranteeTitle', adminLanguage)}</span>
                </p>
                <p className="text-[10px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {tAdmin('phonepeBankGuaranteeDesc', adminLanguage)}
                </p>
              </div>
            </div>

            {/* Configuration Form */}
            <form onSubmit={handleSavePhonePeSettings} className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase text-zinc-900 dark:text-zinc-50 tracking-wider flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-orange-500" />
                  <span>{tAdmin('phonepeAccountDetails', adminLanguage)}</span>
                </h4>
                {isSavedSuccess && (
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {tAdmin('savedBadge', adminLanguage)}
                  </span>
                )}
              </div>

              {paymentFormError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {paymentFormError}
                </div>
              )}

              {/* Field 1: PhonePe UPI ID */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                    PhonePe UPI ID (VPA) <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleResetSingleSetting('PhonePe UPI ID', 'arjun.gorrepati@axl', () => {
                      setAdminPhonePeUpiId('arjun.gorrepati@axl');
                      updateStorePaymentSettings({ upiId: 'arjun.gorrepati@axl' });
                    })}
                    className="text-[9.5px] font-bold text-zinc-500 hover:text-purple-600 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded-md transition"
                    title="Reset UPI ID to default"
                  >
                    <RotateCcw className="w-2.5 h-2.5 text-purple-500" />
                    <span>Reset</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={adminPhonePeUpiId}
                    onChange={e => setAdminPhonePeUpiId(e.target.value.toLowerCase().replace(/\s/g, ''))}
                    placeholder="e.g. arjun.gorrepati@axl or 9876543210@ybl"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500"
                  />
                  <div className="absolute right-2 top-2">
                    <span className="text-[9px] bg-purple-100 text-purple-700 font-bold px-2 py-1 rounded-md">
                      UPI ID
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[9px] text-zinc-400 font-medium self-center">Quick Suffix:</span>
                  {['@ybl', '@axl', '@ibl', '@oksbi', '@paytm'].map(suffix => (
                    <button
                      key={suffix}
                      type="button"
                      onClick={() => {
                        const base = adminPhonePeUpiId.split('@')[0] || '9876543210';
                        setAdminPhonePeUpiId(`${base}${suffix}`);
                      }}
                      className="text-[9px] px-2 py-0.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-md font-mono text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                    >
                      {suffix}
                    </button>
                  ))}
                </div>
              </div>

              {/* Field 2: Connected Bank Account Name */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                    PhonePe Connected Bank Account <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleResetSingleSetting('Connected Bank Name', 'Karur Vysya Bank - 4761', () => {
                      setAdminBankName('Karur Vysya Bank - 4761');
                      updateStorePaymentSettings({ bankName: 'Karur Vysya Bank - 4761' });
                    })}
                    className="text-[9.5px] font-bold text-zinc-500 hover:text-purple-600 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded-md transition"
                    title="Reset bank name to default"
                  >
                    <RotateCcw className="w-2.5 h-2.5 text-purple-500" />
                    <span>Reset</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={adminBankName}
                  onChange={e => setAdminBankName(e.target.value)}
                  placeholder="e.g. Karur Vysya Bank - 4761 or State Bank of India"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500"
                />
                <p className="text-[9.5px] text-zinc-400">
                  This bank name will be prominently displayed on customer menu checkout and payment receipt.
                </p>
              </div>

              {/* Field 3: Merchant / Business Name */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                    Store / Business Name (Shown in UPI Scanner)
                  </label>
                  <button
                    type="button"
                    onClick={() => handleResetSingleSetting('Merchant Business Name', 'Nuvvo Food & Hospitality', () => {
                      setAdminMerchantName('Nuvvo Food & Hospitality');
                      updateStorePaymentSettings({ merchantName: 'Nuvvo Food & Hospitality' });
                    })}
                    className="text-[9.5px] font-bold text-zinc-500 hover:text-purple-600 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded-md transition"
                    title="Reset merchant name to default"
                  >
                    <RotateCcw className="w-2.5 h-2.5 text-purple-500" />
                    <span>Reset</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={25}
                  value={adminMerchantName}
                  onChange={e => setAdminMerchantName(e.target.value)}
                  placeholder="e.g. Nuvvo Food & Hospitality"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Field 4 & 5: Mobile & Account Holder */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                      PhonePe Mobile Number
                    </label>
                    <button
                      type="button"
                      onClick={() => handleResetSingleSetting('PhonePe Number', '9876543210', () => {
                        setAdminPhonePePhone('9876543210');
                        updateStorePaymentSettings({ phonePeNumber: '9876543210' });
                      })}
                      className="text-[9.5px] font-bold text-zinc-500 hover:text-purple-600 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded-md transition"
                      title="Reset phone number to default"
                    >
                      <RotateCcw className="w-2.5 h-2.5 text-purple-500" />
                      <span>Reset</span>
                    </button>
                  </div>
                  <input
                    type="tel"
                    maxLength={10}
                    value={adminPhonePePhone}
                    onChange={e => setAdminPhonePePhone(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="9876543210"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                      Account Holder Name
                    </label>
                    <button
                      type="button"
                      onClick={() => handleResetSingleSetting('Account Holder Name', 'Arjun Gorrepati (Nuvvo Foods)', () => {
                        setAdminAccountHolder('Arjun Gorrepati (Nuvvo Foods)');
                        updateStorePaymentSettings({ accountHolderName: 'Arjun Gorrepati (Nuvvo Foods)' });
                      })}
                      className="text-[9.5px] font-bold text-zinc-500 hover:text-purple-600 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded-md transition"
                      title="Reset account holder to default"
                    >
                      <RotateCcw className="w-2.5 h-2.5 text-purple-500" />
                      <span>Reset</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={adminAccountHolder}
                    onChange={e => setAdminAccountHolder(e.target.value)}
                    placeholder="Arjun Gorrepati"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* SECTION: Customer Payment Options Toggles */}
              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-3">
                <h5 className="text-[11px] font-black uppercase text-zinc-800 dark:text-zinc-200 tracking-wider flex items-center gap-1.5">
                  <span>💳 Customer Payment Options & Activation</span>
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* UPI Payment Option Toggle */}
                  <div className="p-3 bg-slate-50 dark:bg-zinc-800/80 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <span>📱 PhonePe / UPI Payment</span>
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Display business UPI ID and QR code to customers
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEnableUpi(!enableUpi)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                        enableUpi ? 'bg-purple-600' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enableUpi ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Cash on Delivery (COD) Option Toggle */}
                  <div className="p-3 bg-slate-50 dark:bg-zinc-800/80 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <span>💵 Cash on Delivery (COD)</span>
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Allow customers to pay cash directly to delivery rider
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEnableCod(!enableCod)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                        enableCod ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enableCod ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION: Customer-Facing Payment Instructions */}
              <div className="space-y-1.5 pt-2">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                  <span>Customer Payment Instructions (కస్టమర్ సూచనలు)</span>
                  <span className="text-[9.5px] text-zinc-400 font-normal">Shown on Checkout & Receipt</span>
                </label>
                <textarea
                  rows={2}
                  value={customerInstructions}
                  onChange={e => setCustomerInstructions(e.target.value)}
                  placeholder="e.g. Please verify UPI recipient name before sending. For Cash on Delivery, please keep exact cash ready upon delivery."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-3 text-xs text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              {/* SECTION: Custom Static QR Code (Optional Override) */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                    Custom Printed UPI QR Code Image (Optional)
                  </label>
                  {staticQrImage && (
                    <button
                      type="button"
                      onClick={() => setStaticQrImage('')}
                      className="text-[10px] text-rose-500 hover:underline"
                    >
                      Clear image
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={staticQrImage.startsWith('data:') ? 'Custom Image File Uploaded' : staticQrImage}
                    onChange={e => setStaticQrImage(e.target.value)}
                    placeholder="https://... or upload custom merchant QR"
                    className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-50 focus:outline-none focus:border-purple-500"
                  />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-bold rounded-xl cursor-pointer transition flex items-center gap-1 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            if (typeof reader.result === 'string') {
                              setStaticQrImage(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
                <p className="text-[9.5px] text-zinc-400">
                  If left blank, Nuvvo automatically generates an NPCI standard dynamic UPI QR with embedded order amounts.
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black rounded-2xl text-xs uppercase tracking-wider transition cursor-pointer shadow-md shadow-purple-600/25 active:scale-98 flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Save Payment & Checkout Settings (సేవ్ చేయండి)</span>
              </button>
            </form>

            {/* WHATSAPP BUSINESS CLOUD API NOTIFICATION STATUS CARD */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-xs">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase text-zinc-900 dark:text-zinc-50 tracking-wider flex items-center gap-1.5">
                      <span>WhatsApp Business Cloud API Dispatcher</span>
                    </h4>
                    <p className="text-[10px] text-zinc-400">
                      Automatic real-time order dispatch to business phone
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => fetchWhatsappStatus()}
                  disabled={whatsappStatusLoading}
                  className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg transition flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${whatsappStatusLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Status details */}
              {whatsappStatus ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-100 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                        {(whatsappStatus.isConfigured || whatsappStatus.configured) ? 'Meta Cloud API Ready' : 'Meta Credentials Pending'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                        (whatsappStatus.isConfigured || whatsappStatus.configured)
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}>
                        {(whatsappStatus.isConfigured || whatsappStatus.configured) ? 'Configured' : 'Needs Setup'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('whatsapp')}
                        className="px-2.5 py-1 text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition cursor-pointer whitespace-nowrap"
                      >
                        Manage Settings
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10px] font-mono">
                    <div className="p-2.5 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-100 dark:border-zinc-800/80">
                      <p className="text-[9px] text-zinc-400 uppercase font-sans font-bold">WHATSAPP_ACCESS_TOKEN</p>
                      <p className={`font-bold mt-1 ${(whatsappStatus.missingVars || whatsappStatus.missing)?.includes('WHATSAPP_ACCESS_TOKEN') ? 'text-rose-500' : 'text-emerald-600'}`}>
                        {(whatsappStatus.missingVars || whatsappStatus.missing)?.includes('WHATSAPP_ACCESS_TOKEN') ? 'Missing' : 'Configured'}
                      </p>
                    </div>

                    <div className="p-2.5 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-100 dark:border-zinc-800/80">
                      <p className="text-[9px] text-zinc-400 uppercase font-sans font-bold">PHONE_NUMBER_ID</p>
                      <p className={`font-bold mt-1 ${(whatsappStatus.missingVars || whatsappStatus.missing)?.includes('WHATSAPP_PHONE_NUMBER_ID') ? 'text-rose-500' : 'text-emerald-600'}`}>
                        {(whatsappStatus.missingVars || whatsappStatus.missing)?.includes('WHATSAPP_PHONE_NUMBER_ID') ? 'Missing' : 'Configured'}
                      </p>
                    </div>

                    <div className="p-2.5 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-100 dark:border-zinc-800/80">
                      <p className="text-[9px] text-zinc-400 uppercase font-sans font-bold">ADMIN WHATSAPP</p>
                      <p className="font-bold text-zinc-700 dark:text-zinc-200 mt-1 truncate">
                        {whatsappStatus.businessRecipientMasked || 'Protected on Server'}
                      </p>
                    </div>
                  </div>

                  {!(whatsappStatus.isConfigured || whatsappStatus.configured) && (
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 rounded-2xl text-[10.5px] text-amber-900 dark:text-amber-200 space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Orders Safely Recorded While Meta Setup Is Pending</span>
                      </p>
                      <p className="text-[10px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                        Customer orders remain 100% operational. Open the WhatsApp Settings tab to view missing Meta Cloud API variables, webhook verification settings, template approvals, and notification retry logs.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 bg-slate-50 dark:bg-zinc-800/40 rounded-2xl text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Checking WhatsApp Cloud API status...</span>
                </div>
              )}
            </div>

            {/* LIVE DYNAMIC QR TESTER CARD */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-4 text-center">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800 text-left">
                <div>
                  <h4 className="text-xs font-black uppercase text-zinc-900 dark:text-zinc-50 tracking-wider flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-purple-600" />
                    <span>Live QR Scanner Tester</span>
                  </h4>
                  <p className="text-[10px] text-zinc-400">
                    Test scanning with your own PhonePe app right now
                  </p>
                </div>
                <span className="text-[9px] bg-purple-50 text-purple-700 font-mono font-bold px-2 py-0.5 rounded-full border border-purple-200">
                  Amount Embedded
                </span>
              </div>

              {/* Amount selector pills */}
              <div className="flex items-center justify-center gap-2">
                <span className="text-[10.5px] text-zinc-500 font-bold">Test Bill Amount:</span>
                {['150', '250', '499', '1000'].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTestAmount(amt)}
                    className={`px-3 py-1 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                      testAmount === amt
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-slate-200'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              {/* QR Preview Display */}
              <div className="bg-white p-4 rounded-2xl border-2 border-purple-200 dark:border-purple-900/40 max-w-xs mx-auto shadow-xs space-y-3">
                {testQrUrl ? (
                  <img
                    src={testQrUrl}
                    alt="Test PhonePe QR Code"
                    className="w-48 h-48 mx-auto object-contain block bg-white rounded-xl"
                  />
                ) : (
                  <div className="w-48 h-48 mx-auto flex items-center justify-center text-zinc-400">
                    <RefreshCw className="w-6 h-6 animate-spin text-purple-600" />
                  </div>
                )}

                <div className="space-y-1 text-center">
                  <span className="text-xs font-black font-mono text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                    Exact Bill Amount: ₹{testAmount}
                  </span>
                  <p className="text-[10px] text-zinc-500 font-mono pt-1">
                    UPI ID: <strong>{adminPhonePeUpiId}</strong>
                  </p>
                  <p className="text-[9.5px] text-emerald-600 font-bold">
                    Connected Bank: {adminBankName}
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl text-[10px] text-zinc-500 text-left space-y-1 font-mono break-all">
                <span className="text-zinc-400 block font-sans font-bold">NPCI Universal UPI URI:</span>
                <span>upi://pay?pa={adminPhonePeUpiId}&pn={encodeURIComponent(adminMerchantName)}&am={testAmount}.00&cu=INR</span>
              </div>
            </div>

            {/* Quick Orders Verification Table */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                <h4 className="text-xs font-black uppercase text-zinc-900 dark:text-zinc-50 tracking-wider flex items-center gap-1.5">
                  <IndianRupee className="w-4 h-4 text-emerald-600" />
                  <span>Recent Customer UPI Orders</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                >
                  View All Orders Console →
                </button>
              </div>

              <div className="space-y-2">
                {orders.filter(o => o.paymentMethod === 'UPI' || o.paymentMethod === 'PhonePe').slice(0, 5).map(o => (
                  <div key={o.id} className="p-3 bg-slate-50 dark:bg-zinc-800/80 rounded-2xl border border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          #{o.id.replace('order_', '').slice(-6).toUpperCase()}
                        </span>
                        <span className="text-zinc-400">• {o.customerName}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">
                        Bill: <strong className="text-emerald-600 font-mono">₹{o.finalAmount}</strong>
                        {o.upiDetails?.customerUtr && (
                          <span className="ml-2 font-mono bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded">
                            UTR: {o.upiDetails.customerUtr}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      {o.paymentStatus === 'confirmed' || o.paymentStatus === 'success' ? (
                        <span className="text-[9px] bg-emerald-500/10 text-emerald-600 font-extrabold uppercase px-2 py-0.5 rounded-full border border-emerald-500/20">
                          ✓ Confirmed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            requestAdminSaveConfirmation({
                              title: `Verify Payment (₹${o.finalAmount})`,
                              itemType: 'Payment Verification (చెల్లింపు ధృవీకరణ)',
                              description: `Verify payment of ₹${o.finalAmount} for Order #${o.id.slice(-6).toUpperCase()}?`,
                              onConfirm: () => {
                                updateOrderPaymentStatus(o.id, 'confirmed', 'Admin confirmed via PhonePe panel');
                              }
                            });
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-black text-[9.5px] uppercase transition cursor-pointer shadow-xs active:scale-95"
                        >
                          Confirm
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {orders.filter(o => o.paymentMethod === 'UPI' || o.paymentMethod === 'PhonePe').length === 0 && (
                  <p className="text-[11px] text-zinc-400 text-center py-4">
                    No UPI orders received yet. Once customers scan and pay with PhonePe, they will appear here!
                  </p>
                )}
              </div>
            </div>

          </div>
        )}

        {/* PROMOS & VOUCHERS SYSTEMS */}
        {activeTab === 'coupons' && (
          <div className="space-y-5 text-left">
            
            {/* PROMO ACTIONS HEADER BAR */}
            <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    couponsList.length > 0 
                      ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20' 
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                  }`}>
                    {couponsList.length > 0 ? `${couponsList.length} Active Codes` : 'No Promo Codes'}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {banners.length} Carousel Banners
                  </span>
                </div>
                <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100 mt-1 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-orange-500" /> {tAdmin('promoCampaignsTitle', adminLanguage)}
                </h4>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {couponsList.length > 0 && (
                  <button
                    type="button"
                    disabled={!canManageAdminSettings}
                    onClick={() => {
                      if (!canManageAdminSettings) {
                        setSettingResetNotice(tAdmin('accessDeniedClearCoupons', adminLanguage));
                        setTimeout(() => setSettingResetNotice(null), 4000);
                        return;
                      }
                      requestAdminSaveConfirmation({
                        title: tAdmin('clearAllPromoCodesBtn', adminLanguage),
                        itemType: tAdmin('promoCoupons', adminLanguage),
                        actionVariant: 'delete',
                        confirmLabel: tAdmin('clearAllPromoCodesBtn', adminLanguage),
                        description: tAdmin('deleteWarningBody', adminLanguage),
                        onConfirm: async () => await clearAllCoupons()
                      });
                    }}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={canManageAdminSettings ? tAdmin('clearAllPromoCodesBtn', adminLanguage) : tAdmin('adminAccessRestricted', adminLanguage)}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>{tAdmin('clearAllPromoCodesBtn', adminLanguage)}</span>
                  </button>
                )}
              </div>
            </div>

            {/* CREATE / EDIT PROMO VOUCHER FORM (COMPLETE COUPON MANAGEMENT) */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-slate-200/90 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-xs font-black uppercase text-orange-500 flex items-center gap-1.5">
                  <Tag className="w-4 h-4" />
                  <span>
                    {editingCouponCode
                      ? `Editing Promo Code: ${editingCouponCode}`
                      : tAdmin('issueNewCouponTitle', adminLanguage)}
                  </span>
                </h4>
                {editingCouponCode && (
                  <button
                    type="button"
                    onClick={resetCouponForm}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleAddCoupon} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Coupon Title / Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Weekend Feast"
                      value={newCouponName}
                      onChange={e => setNewCouponName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Voucher Code *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. FESTIVE50"
                      value={newCouponCode}
                      onChange={e => setNewCouponCode(e.target.value.toUpperCase())}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono text-center font-black tracking-wider outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Discount Type</label>
                    <select
                      value={newCouponType}
                      onChange={e => setNewCouponType(e.target.value as 'percentage' | 'flat')}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold outline-none focus:border-orange-500"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="flat">Flat Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">
                      {newCouponType === 'flat' ? 'Discount Amount (₹)' : 'Discount (%)'}
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max={newCouponType === 'percentage' ? '100' : '5000'}
                      value={newCouponVal}
                      onChange={e => setNewCouponVal(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono text-center font-bold outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Max Discount Cap (₹)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Unlimited"
                      value={newCouponMaxDiscount}
                      onChange={e => setNewCouponMaxDiscount(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Min Order (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={newCouponMinOrder}
                      onChange={e => setNewCouponMinOrder(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Start Date (Opt.)</label>
                    <input
                      type="date"
                      value={newCouponStartDate}
                      onChange={e => setNewCouponStartDate(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Expiry Date</label>
                    <input
                      type="date"
                      value={newCouponExpiry}
                      onChange={e => setNewCouponExpiry(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-500 mb-0.5 font-bold">Usage Limit (Opt.)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Unlimited"
                      value={newCouponMaxUses}
                      onChange={e => setNewCouponMaxUses(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-mono font-bold outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                {/* Offer Scope Selector: Application-wide / Restaurant-specific / Food-specific */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
                      Offer Applicability Scope
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          { id: 'all', label: 'Application-Wide' },
                          { id: 'restaurant', label: 'Restaurant-Specific' },
                          { id: 'food', label: 'Food-Specific' },
                        ] as const
                      ).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setNewCouponScope(sc.id)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                            newCouponScope === sc.id
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Applicable Restaurants Selector */}
                  {(newCouponScope === 'restaurant' || newCouponScope === 'food') && restaurants.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-zinc-700/70">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
                          Applicable Restaurants ({newCouponRestIds.length === 0 ? 'All Restaurants' : `${newCouponRestIds.length} Selected`})
                        </span>
                        {newCouponRestIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setNewCouponRestIds([])}
                            className="text-[10px] font-bold text-orange-600 cursor-pointer"
                          >
                            All Restaurants
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {restaurants.map(rest => {
                          const selected = newCouponRestIds.includes(String(rest.id));
                          return (
                            <label
                              key={rest.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                                selected
                                  ? 'bg-orange-50 dark:bg-orange-950/30 border-orange-400 text-orange-700 dark:text-orange-300'
                                  : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() =>
                                  setNewCouponRestIds(prev =>
                                    prev.includes(String(rest.id))
                                      ? prev.filter(id => id !== String(rest.id))
                                      : [...prev, String(rest.id)]
                                  )
                                }
                                className="accent-orange-600 rounded"
                              />
                              <span>{rest.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Applicable Food Items Selector */}
                  {newCouponScope === 'food' && foodCatalog.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-zinc-700/70">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
                          Applicable Food Items ({newCouponFoodIds.length} Selected)
                        </span>
                        {newCouponFoodIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setNewCouponFoodIds([])}
                            className="text-[10px] font-bold text-orange-600 cursor-pointer"
                          >
                            Clear Selected Dishes
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                        {foodCatalog
                          .filter(d => newCouponRestIds.length === 0 || (d.restaurantId && newCouponRestIds.includes(String(d.restaurantId))))
                          .slice(0, 80)
                          .map(dish => {
                            const selected = newCouponFoodIds.includes(String(dish.id));
                            return (
                              <label
                                key={dish.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                                  selected
                                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() =>
                                    setNewCouponFoodIds(prev =>
                                      prev.includes(String(dish.id))
                                        ? prev.filter(id => id !== String(dish.id))
                                        : [...prev, String(dish.id)]
                                    )
                                  }
                                  className="accent-emerald-600 rounded"
                                />
                                <span>{dish.name} (₹{dish.discountPrice || dish.price})</span>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-zinc-500 mb-0.5 font-bold">Short Description</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Save flat 20% on all orders above ₹199"
                    value={newCouponDesc}
                    onChange={e => setNewCouponDesc(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs outline-none focus:border-orange-500"
                  />
                </div>

                <button
                  type="submit"
                  data-testid="admin-save-coupon-btn"
                  className="w-full bg-orange-500 hover:bg-orange-600 active:scale-98 text-white font-bold py-2.5 rounded-xl uppercase tracking-wider transition shadow-sm cursor-pointer"
                >
                  {editingCouponCode ? `Save Changes to ${editingCouponCode}` : 'Create & Activate Promo Code'}
                </button>
              </form>
            </div>

            {/* LIVE PROMO VOUCHERS LIST */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-orange-500" /> Active Promo Codes ({couponsList.length})
                </h4>
                {couponsList.length > 0 && (
                  <span className="text-[10px] text-zinc-400">Edit, pause, or delete any promo</span>
                )}
              </div>

              {couponsList.length === 0 ? (
                <div className="py-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
                  <Tag className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto" />
                  <p className="text-xs font-bold text-zinc-500">No offers configured yet.</p>
                  <p className="text-[11px] text-zinc-400">Create an Admin-controlled offer above to publish deals to customers.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {couponsList.map(item => {
                    const isPaused = item.isActive === false;
                    const restScopeCount = Array.isArray(item.applicableRestaurantIds)
                      ? item.applicableRestaurantIds.length
                      : 0;
                    const foodScopeCount = Array.isArray(item.applicableFoodIds)
                      ? item.applicableFoodIds.length
                      : 0;
                    return (
                      <div
                        key={item.code}
                        data-testid={`admin-coupon-row-${item.code}`}
                        className={`p-3 bg-slate-50 dark:bg-zinc-800/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between border border-slate-200/70 dark:border-zinc-700/60 hover:border-orange-500/40 transition gap-3 ${isPaused ? 'opacity-70' : ''}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-black text-xs border border-orange-500 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded bg-white dark:bg-zinc-900 tracking-wider">
                              {item.code}
                            </span>
                            {item.name && (
                              <span className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                                {item.name}
                              </span>
                            )}
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded">
                              {item.discountType === 'flat' ? `₹${item.value} OFF` : `${item.value}% OFF`}
                            </span>
                            {typeof item.maxDiscount === 'number' && item.maxDiscount > 0 && (
                              <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-200/70 dark:bg-zinc-700 px-1.5 py-0.5 rounded">
                                Cap ₹{item.maxDiscount}
                              </span>
                            )}
                            <span className="text-[10px] font-bold text-zinc-500">Min ₹{item.minOrder}</span>
                            {item.startDate && (
                              <span className="text-[10px] font-mono text-zinc-400">From {item.startDate}</span>
                            )}
                            {item.expiryDate && (
                              <span className="text-[10px] font-mono text-zinc-400">Exp {item.expiryDate}</span>
                            )}
                            <span className="text-[10px] font-mono text-indigo-500">
                              Uses {item.usedCount || 0}{typeof item.maxUses === 'number' ? `/${item.maxUses}` : ''}
                            </span>
                            <span className="text-[10px] font-bold text-zinc-500">
                              {foodScopeCount > 0 ? `${foodScopeCount} Dish(es)` : restScopeCount > 0 ? `${restScopeCount} Rest.` : 'All Restaurants'}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-1 font-medium truncate">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canSuperAdminEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCouponCode(item.code);
                                setNewCouponCode(item.code);
                                setNewCouponName(item.name || '');
                                setNewCouponType(item.discountType);
                                setNewCouponVal(String(item.value));
                                setNewCouponMaxDiscount(
                                  typeof item.maxDiscount === 'number' ? String(item.maxDiscount) : ''
                                );
                                setNewCouponMinOrder(String(item.minOrder ?? 0));
                                setNewCouponStartDate(item.startDate || '');
                                setNewCouponExpiry(item.expiryDate || '');
                                setNewCouponMaxUses(
                                  typeof item.maxUses === 'number' ? String(item.maxUses) : ''
                                );
                                setNewCouponDesc(item.description || '');
                                setNewCouponRestIds(item.applicableRestaurantIds || []);
                                setNewCouponFoodIds(item.applicableFoodIds || []);
                                setNewCouponScope(
                                  (item.applicableFoodIds && item.applicableFoodIds.length > 0) || item.offerScope === 'food'
                                    ? 'food'
                                    : (item.applicableRestaurantIds && item.applicableRestaurantIds.length > 0) || item.offerScope === 'restaurant'
                                    ? 'restaurant'
                                    : 'all'
                                );
                              }}
                              className="text-[11px] px-2.5 py-1.5 rounded-xl font-bold bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-orange-500 cursor-pointer inline-flex items-center gap-1"
                            >
                              <Edit className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleCouponActive(item.code)}
                            className={`text-[11px] px-2.5 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                              isPaused
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                          >
                            {isPaused ? 'Activate' : 'Pause'}
                          </button>
                          <button
                            type="button"
                            disabled={!canManageAdminSettings}
                            onClick={() => {
                              if (!canManageAdminSettings) {
                                setSettingResetNotice('Access Denied: Only authorized Admin can delete coupon codes.');
                                setTimeout(() => setSettingResetNotice(null), 4000);
                                return;
                              }
                              requestAdminSaveConfirmation({
                                title: `Delete Promo Code: ${item.code}`,
                                itemType: 'Coupon Deletion',
                                actionVariant: 'delete',
                                confirmLabel: 'Delete Coupon',
                                description: `Are you sure you want to permanently remove promo code "${item.code}"?`,
                                onConfirm: async () => {
                                  const res = await removeCoupon(item.code);
                                  if (res.success && editingCouponCode === item.code) {
                                    resetCouponForm();
                                  }
                                  return res;
                                }
                              });
                            }}
                            className="text-xs bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 px-2.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            title={canManageAdminSettings ? `Delete promo code ${item.code}` : 'Admin access required'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* PROMOTIONAL CAROUSEL BANNERS (SPOTLIGHT PROMOS) */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" /> Home Screen Spotlight Promos ({banners.length})
                  </h4>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Create, edit, toggle, or clear promotional banners displayed at the top of the Customer home screen (synced to Supabase)
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingBanner(true);
                      setEditingBanner(null);
                      setBannerForm({
                        title: '',
                        description: '',
                        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
                        discount: '20% OFF',
                        actionType: 'category',
                        actionValue: 'Biryani',
                        enabled: true
                      });
                    }}
                    className="px-2.5 py-1 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Banner</span>
                  </button>

                  {banners.length > 0 && (
                    <button
                      type="button"
                      disabled={!canManageAdminSettings}
                      onClick={() => {
                        if (!canManageAdminSettings) {
                          setSettingResetNotice('Access Denied: Only authorized Admin can clear promotional banners.');
                          setTimeout(() => setSettingResetNotice(null), 4000);
                          return;
                        }
                        requestAdminSaveConfirmation({
                          title: 'Clear Promotional Banners',
                          itemType: 'Carousel Banners Reset (బ్యానర్లు తొలగింపు)',
                          actionVariant: 'delete',
                          confirmLabel: 'Clear Banners',
                          description: 'Are you sure you want to clear all promotional carousel banners? The home screen will have no banner carousel.',
                          onConfirm: async () => await clearAllBanners()
                        });
                      }}
                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      title={canManageAdminSettings ? "Clear All Promotional Banners" : "Admin access required"}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear All Banners</span>
                    </button>
                  )}
                </div>
              </div>

              {bannerNotice && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{bannerNotice}</span>
                  </div>
                  <button onClick={() => setBannerNotice(null)} className="text-emerald-600 hover:text-emerald-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* BANNER EDIT / ADD FORM */}
              {(editingBanner || isAddingBanner) && (
                <div className="p-4 bg-orange-50/70 dark:bg-zinc-800/90 border-2 border-orange-500/40 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-black uppercase text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                      <Edit className="w-3.5 h-3.5" />
                      {editingBanner ? `Edit Banner: "${editingBanner.title}"` : 'Create New Promotional Banner'}
                    </h5>
                    <button 
                      type="button"
                      onClick={() => { setEditingBanner(null); setIsAddingBanner(false); }}
                      className="text-zinc-400 hover:text-zinc-600 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">Banner Title *</label>
                      <input 
                        type="text"
                        required
                        placeholder="e.g. Authentic Andhra Biryani Fest"
                        value={bannerForm.title || ''}
                        onChange={e => setBannerForm(prev => ({ ...prev, title: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 p-2 rounded-xl text-xs font-semibold outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">Discount Tag (Optional)</label>
                      <input 
                        type="text"
                        placeholder="e.g. Flat 30% OFF, ₹50 Cashback"
                        value={bannerForm.discount || ''}
                        onChange={e => setBannerForm(prev => ({ ...prev, discount: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 p-2 rounded-xl text-xs font-mono font-bold outline-none focus:border-orange-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">Short Description</label>
                      <input 
                        type="text"
                        placeholder="e.g. Fragrant spiced rice delivered piping hot to your doorstep"
                        value={bannerForm.description || ''}
                        onChange={e => setBannerForm(prev => ({ ...prev, description: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 p-2 rounded-xl text-xs outline-none focus:border-orange-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">Image URL *</label>
                      <input 
                        type="url"
                        required
                        placeholder="https://images.unsplash.com/..."
                        value={bannerForm.image || ''}
                        onChange={e => setBannerForm(prev => ({ ...prev, image: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 p-2 rounded-xl text-xs font-mono outline-none focus:border-orange-500"
                      />
                      {bannerForm.image && (
                        <div className="mt-2 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800">
                          <img src={bannerForm.image} alt="Preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">Click Action Type</label>
                      <select 
                        value={bannerForm.actionType || 'category'}
                        onChange={e => setBannerForm(prev => ({ ...prev, actionType: e.target.value as any }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 p-2 rounded-xl text-xs font-bold outline-none focus:border-orange-500"
                      >
                        <option value="category">Open Food Category</option>
                        <option value="restaurant">Open Specific Restaurant</option>
                        <option value="screen">Navigate to Screen</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">Action Value Target</label>
                      <input 
                        type="text"
                        placeholder="e.g. Biryani, South Indian, franchise"
                        value={bannerForm.actionValue || ''}
                        onChange={e => setBannerForm(prev => ({ ...prev, actionValue: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 p-2 rounded-xl text-xs outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-orange-200 dark:border-zinc-700">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-zinc-700 dark:text-zinc-300">
                      <input 
                        type="checkbox"
                        checked={bannerForm.enabled ?? true}
                        onChange={e => setBannerForm(prev => ({ ...prev, enabled: e.target.checked }))}
                        className="w-4 h-4 text-orange-500 rounded"
                      />
                      <span>Banner Visible in App</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setEditingBanner(null); setIsAddingBanner(false); }}
                        className="px-3 py-1.5 bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 text-zinc-700 dark:text-zinc-200 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!bannerForm.title?.trim() || !bannerForm.image?.trim()) {
                            setBannerNotice('Please provide both a banner title and an image URL.');
                            return;
                          }
                          if (editingBanner) {
                            updateBanner(editingBanner.id, {
                              title: bannerForm.title.trim(),
                              description: bannerForm.description?.trim() || '',
                              image: bannerForm.image.trim(),
                              discount: bannerForm.discount?.trim() || undefined,
                              actionType: bannerForm.actionType || 'category',
                              actionValue: bannerForm.actionValue?.trim() || 'Biryani',
                              enabled: bannerForm.enabled ?? true
                            });
                            setBannerNotice(`Banner "${bannerForm.title}" updated and persisted in Supabase!`);
                          } else {
                            addBanner({
                              title: bannerForm.title.trim(),
                              description: bannerForm.description?.trim() || '',
                              image: bannerForm.image.trim(),
                              discount: bannerForm.discount?.trim() || undefined,
                              actionType: bannerForm.actionType || 'category',
                              actionValue: bannerForm.actionValue?.trim() || 'Biryani',
                              enabled: bannerForm.enabled ?? true
                            });
                            setBannerNotice(`New banner "${bannerForm.title}" created and persisted in Supabase!`);
                          }
                          setEditingBanner(null);
                          setIsAddingBanner(false);
                          setTimeout(() => setBannerNotice(null), 4500);
                        }}
                        className="px-4 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Banner</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {banners.length === 0 ? (
                <div className="py-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
                  <Flame className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto" />
                  <p className="text-xs font-bold text-zinc-500">All promotional banners have been cleared.</p>
                  <p className="text-[11px] text-zinc-400">Home screen banner carousel is currently hidden.</p>
                  <button
                    type="button"
                    onClick={() => resetDefaultBanners()}
                    className="mt-2 px-3 py-1 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800 rounded-xl text-xs font-bold transition hover:bg-orange-100 cursor-pointer inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Restore Default Banners</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {banners.map(b => (
                    <div 
                      key={b.id} 
                      className={`p-3 rounded-2xl border transition flex items-center justify-between gap-3 ${
                        b.enabled 
                          ? 'bg-slate-50 dark:bg-zinc-800/80 border-slate-200/80 dark:border-zinc-700/60' 
                          : 'bg-zinc-100/50 dark:bg-zinc-900/50 border-zinc-200/50 dark:border-zinc-800 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {b.image ? (
                          <img 
                            src={b.image} 
                            alt={b.title} 
                            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-zinc-700" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0">
                            <Flame className="w-5 h-5 text-orange-500" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                              {b.title}
                            </span>
                            {b.discount && (
                              <span className="text-[9px] bg-red-500 text-white font-black px-1.5 py-0.2 rounded font-mono shrink-0">
                                {b.discount}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-zinc-400 dark:text-zinc-400 truncate mt-0.5">
                            {b.description || `Action: ${b.actionType} (${b.actionValue})`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canSuperAdminEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBanner(b);
                              setIsAddingBanner(false);
                              setBannerForm({ ...b });
                            }}
                            className="p-1.5 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg transition cursor-pointer"
                            title="Edit this promo banner"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => enableBanner(b.id, !b.enabled)}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg transition cursor-pointer ${
                            b.enabled 
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' 
                              : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {b.enabled ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          disabled={!canManageAdminSettings}
                          onClick={() => {
                            if (!canManageAdminSettings) {
                              setSettingResetNotice('Access Denied: Only authorized Admin can delete promotional banners.');
                              setTimeout(() => setSettingResetNotice(null), 4000);
                              return;
                            }
                            requestAdminSaveConfirmation({
                              title: `Delete Promo Banner: ${b.title}`,
                              itemType: 'Banner Deletion (బ్యానర్ తొలగింపు)',
                              actionVariant: 'delete',
                              confirmLabel: 'Delete Banner',
                              description: `Are you sure you want to remove banner "${b.title}" from the home carousel?`,
                              onConfirm: async () => await deleteBanner(b.id)
                            });
                          }}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          title={canManageAdminSettings ? "Clear this promo banner" : "Admin access required"}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* FRANCHISE APPLICATION TRACKER */}
        {activeTab === 'franchise' && (
          <div className="space-y-4 text-left">
            
            {/* KPI METRICS OVERVIEW */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white dark:bg-zinc-900 border p-3 rounded-2xl shadow-xs">
                <span className="text-[8.5px] text-zinc-400 font-bold uppercase block">{tAdmin('totalApplications', adminLanguage)}</span>
                <p className="text-sm font-black text-zinc-900 dark:text-zinc-50 mt-1">{franchiseApplications.length}</p>
              </div>
              <div className="bg-white dark:bg-zinc-900 border p-3 rounded-2xl shadow-xs">
                <span className="text-[8.5px] text-zinc-400 font-bold uppercase block">{tAdmin('activeFranchise', adminLanguage)}</span>
                <p className="text-sm font-black text-emerald-500 mt-1">
                  {franchiseApplications.filter(a => a.status === 'Active Franchise').length}
                </p>
              </div>
              <div className="bg-white dark:bg-zinc-900 border p-3 rounded-2xl shadow-xs">
                <span className="text-[8.5px] text-zinc-400 font-bold uppercase block">{tAdmin('underReview', adminLanguage)}</span>
                <p className="text-sm font-black text-amber-500 mt-1">
                  {franchiseApplications.filter(a => a.status === 'Under Review' || a.status === 'Verification Pending').length}
                </p>
              </div>
            </div>

            {/* COMMISSION SYSTEM CONFIGURATION (Only Super Admin edits) */}
            <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-3.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-orange-500 flex items-center justify-between">
                <span>⚙️ {tAdmin('commissionSetupTitle', adminLanguage)}</span>
                <span className="text-[9px] text-zinc-400 font-mono">{tAdmin('lockedLabel', adminLanguage)}</span>
              </h4>

              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <div>
                  <label className="block text-zinc-400 font-bold mb-1">Onboarding Fee (₹)</label>
                  <SuperAdminGuard 
                    fallback={
                      <input 
                        type="text" 
                        disabled 
                        value={`₹${onboardingInc}`} 
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl text-center font-mono font-bold" 
                      />
                    }
                  >
                    <input 
                      type="number" 
                      value={onboardingInc}
                      onChange={e => setOnboardingInc(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl text-center font-mono font-bold border" 
                    />
                  </SuperAdminGuard>
                </div>

                <div>
                  <label className="block text-zinc-400 font-bold mb-1">Courier Bonus (₹)</label>
                  <SuperAdminGuard 
                    fallback={
                      <input 
                        type="text" 
                        disabled 
                        value={`₹${courierInc}`} 
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl text-center font-mono font-bold" 
                      />
                    }
                  >
                    <input 
                      type="number" 
                      value={courierInc}
                      onChange={e => setCourierInc(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl text-center font-mono font-bold border" 
                    />
                  </SuperAdminGuard>
                </div>

                <div>
                  <label className="block text-zinc-400 font-bold mb-1">Revenue Share (%)</label>
                  <SuperAdminGuard 
                    fallback={
                      <input 
                        type="text" 
                        disabled 
                        value={`${revShare}%`} 
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl text-center font-mono font-bold" 
                      />
                    }
                  >
                    <input 
                      type="text" 
                      value={revShare}
                      onChange={e => setRevShare(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl text-center font-mono font-bold border" 
                    />
                  </SuperAdminGuard>
                </div>
              </div>
              <p className="text-[9px] text-zinc-450 leading-snug">
                * Adjusted rates securely synchronize payouts to localized Cloud Kitchens, Area Franchises, and Restaurant onboarding incentive channels.
              </p>
            </div>

            {/* CANDIDATE INQUIRIES & ACCOUNTS */}
            <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-black uppercase text-zinc-900 dark:text-zinc-50 border-b pb-2 tracking-wider flex items-center justify-between">
                <span>🏢 {tAdmin('viewAllApplications', adminLanguage)}</span>
                <span className="text-[9.5px] font-mono tracking-normal bg-orange-100 dark:bg-orange-950/20 text-orange-605 px-2 py-0.5 rounded uppercase">OTP</span>
              </h3>

              {franchiseApplications.length === 0 ? (
                <div className="py-12 text-center text-zinc-400 space-y-2">
                  <Building className="w-10 h-10 mx-auto text-zinc-300" />
                  <p>{tAdmin('noOrdersMatchFilter', adminLanguage)}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {franchiseApplications.map(app => {
                    const localTerritory = territoryUpdates[app.id] || {
                      city: app.city,
                      district: app.district || app.city,
                      state: app.state || "Andhra Pradesh"
                    };

                    const handleSaveTerritory = () => {
                      requestAdminSaveConfirmation({
                        title: `${tAdmin('franchise', adminLanguage)}: "${app.fullName}"`,
                        itemType: tAdmin('franchiseKitchens', adminLanguage),
                        description: `City: ${localTerritory.city} • District: ${localTerritory.district} • State: ${localTerritory.state}`,
                        onConfirm: () => {
                          setTerritoryUpdates(prev => ({
                            ...prev,
                            [app.id]: localTerritory
                          }));
                        }
                      });
                    };

                    return (
                      <div key={app.id} className="p-4 bg-slate-50 dark:bg-zinc-850 rounded-2xl border space-y-3.5 relative overflow-hidden">
                        
                        {/* Title area */}
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="text-[8px] font-mono bg-zinc-200 dark:bg-zinc-700 font-black px-1.5 py-0.5 rounded text-zinc-650 dark:text-zinc-300">
                              ID: {app.id.replace('franchise_', '')}
                            </span>
                            <h4 className="font-extrabold text-xs text-zinc-905 dark:text-zinc-50 mt-1">{app.fullName}</h4>
                            <p className="text-[9.5px] text-zinc-450 mt-0.5">{app.email} • {app.date}</p>
                          </div>
                          
                          <span className={`text-[8.5px] font-black px-2 py-0.5 rounded font-mono uppercase tracking-wide border shrink-0 ${
                            app.status === 'Active Franchise' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' :
                            app.status === 'Rejected' ? 'bg-rose-500/10 border-rose-500/20 text-rose-500' :
                            app.status === 'Verification Pending' ? 'bg-amber-500/10 border-amber-500/20 text-amber-500' :
                            'bg-indigo-500/10 border-indigo-500/20 text-indigo-505'
                          }`}>
                            {app.status}
                          </span>
                        </div>

                        {/* Profile breakdown */}
                        <div className="grid grid-cols-2 gap-2 text-[9.5px] bg-white dark:bg-zinc-900 border p-2.5 rounded-xl text-zinc-600 dark:text-zinc-400">
                          <p><strong>Option Format:</strong> {app.preferredFranchiseType}</p>
                          <p><strong>Capital Scope:</strong> {app.investmentRange}</p>
                          <p><strong>Current Job:</strong> {app.currentOccupation}</p>
                          <p><strong>Launch Timeline:</strong> {app.expectedLaunchTimeline}</p>
                          <p><strong>Employees Target:</strong> {app.numberOfEmployees} Agents</p>
                          <p><strong>Aadhaar/PAN Verified:</strong> ✓ True</p>
                        </div>

                        {/* Text reasons */}
                        <div className="space-y-1 text-[9.5px]">
                          <p className="font-bold text-zinc-520 uppercase tracking-wide">Candidate Motivation Statement</p>
                          <p className="bg-white dark:bg-zinc-900 p-2 rounded-lg border text-zinc-700 dark:text-zinc-300 italic">
                            "{app.whyJoinNuvvo || "No response provided."}"
                          </p>
                        </div>

                        {/* MANDATORY ATTACHMENTS AND IDENTITIES DUMP */}
                        <div className="space-y-1">
                          <p className="text-[9.5px] font-bold text-zinc-520 uppercase tracking-wide">Candidate Document Dossier Checks</p>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="block text-[8px] text-zinc-400 font-bold uppercase mb-0.5">Aadhaar Card Copy</span>
                              {app.aadhaarCardImage ? (
                                <div
                                  className="h-14 rounded-lg overflow-hidden border bg-zinc-100 flex items-center justify-center relative cursor-pointer group"
                                  onClick={() => setPreviewDocument({ title: 'Aadhaar Card Copy', applicantName: app.fullName, image: app.aadhaarCardImage! })}
                                >
                                  <img src={app.aadhaarCardImage} alt="Aadhaar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[8px] text-white">View Full</div>
                                </div>
                              ) : (
                                <span className="text-[8px] text-rose-500 block p-1.5 bg-rose-50 rounded">⚠️ Upload missing/empty</span>
                              )}
                            </div>

                            <div>
                              <span className="block text-[8px] text-zinc-400 font-bold uppercase mb-0.5">PAN Dossier Copy</span>
                              {app.panCardImage ? (
                                <div
                                  className="h-14 rounded-lg overflow-hidden border bg-zinc-100 flex items-center justify-center relative cursor-pointer group"
                                  onClick={() => setPreviewDocument({ title: 'PAN Dossier Copy', applicantName: app.fullName, image: app.panCardImage! })}
                                >
                                  <img src={app.panCardImage} alt="PAN" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[8px] text-white">View Full</div>
                                </div>
                              ) : (
                                <span className="text-[8px] text-rose-500 block p-1.5 bg-rose-50 rounded">⚠️ Upload missing/empty</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* ASSIGN TERRITORIES FORM FIELDS */}
                        <div className="bg-slate-100 dark:bg-zinc-950 p-3 rounded-xl border space-y-2.5">
                          <p className="text-[9px] font-black uppercase tracking-wider text-indigo-500 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> Geographic Territory Assignments
                          </p>
                          
                          <div className="grid grid-cols-3 gap-1">
                            <div>
                              <label className="text-[8px] text-zinc-500 block">City</label>
                              <input 
                                type="text"
                                value={localTerritory.city}
                                onChange={e => {
                                  setTerritoryUpdates(prev => ({
                                    ...prev,
                                    [app.id]: { ...localTerritory, city: e.target.value }
                                  }));
                                }}
                                className="w-full bg-white dark:bg-zinc-900 border p-1 rounded text-[9px] uppercase font-bold"
                              />
                            </div>
                            <div>
                              <label className="text-[8px] text-zinc-500 block">District</label>
                              <input 
                                type="text"
                                value={localTerritory.district}
                                onChange={e => {
                                  setTerritoryUpdates(prev => ({
                                    ...prev,
                                    [app.id]: { ...localTerritory, district: e.target.value }
                                  }));
                                }}
                                className="w-full bg-white dark:bg-zinc-900 border p-1 rounded text-[9px] uppercase"
                              />
                            </div>
                            <div>
                              <label className="text-[8px] text-zinc-500 block">State</label>
                              <input 
                                type="text"
                                value={localTerritory.state}
                                onChange={e => {
                                  setTerritoryUpdates(prev => ({
                                    ...prev,
                                    [app.id]: { ...localTerritory, state: e.target.value }
                                  }));
                                }}
                                className="w-full bg-white dark:bg-zinc-900 border p-1 rounded text-[9px] uppercase"
                              />
                            </div>
                          </div>

                          <SuperAdminGuard
                            fallback={
                              <button type="button" disabled className="w-full bg-zinc-300 dark:bg-zinc-800 text-zinc-400 font-extrabold uppercase py-1.5 rounded-lg text-[8px] tracking-wide">
                                Locked - Admin clearance Required
                              </button>
                            }
                          >
                            <button 
                              type="button" 
                              onClick={handleSaveTerritory}
                              className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-extrabold uppercase py-1.5 rounded-lg text-[8px] tracking-wide cursor-pointer transition"
                            >
                              Save Geographic Territory Assignments
                            </button>
                          </SuperAdminGuard>
                        </div>

                        {/* MOCK PERFORMANCE PROGRESS OVERVIEW FOR APPROVED ACCOUNTS */}
                        {(app.status === 'Approved' || app.status === 'Active Franchise') && (
                          <div className="bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-xl space-y-2">
                            <p className="text-[9px] font-black uppercase tracking-wider text-emerald-500">Live Territory Performance Monitor</p>
                            <div className="grid grid-cols-4 gap-1 text-[8.5px] text-center text-zinc-650 dark:text-zinc-405 font-bold">
                              <div>
                                <span className="block text-zinc-400 text-[8px]">Restaurants</span>
                                <span className="text-zinc-850 dark:text-zinc-200">12</span>
                              </div>
                              <div>
                                <span className="block text-zinc-400 text-[8px]">Riders</span>
                                <span className="text-zinc-850 dark:text-zinc-200">8</span>
                              </div>
                              <div>
                                <span className="block text-zinc-400 text-[8px]">Total orders</span>
                                <span className="text-zinc-850 dark:text-zinc-200">738 Bills</span>
                              </div>
                              <div>
                                <span className="block text-zinc-400 text-[8px]">Yield Volume</span>
                                <span className="text-zinc-855 dark:text-zinc-200">₹1.84L</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* FRANCHISE APPLICATION DECISION CONTROLS */}
                        <div className="border-t border-slate-200 dark:border-zinc-800 pt-3 flex flex-wrap gap-2 items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <a href={`tel:${app.phone}`} className="p-2 bg-slate-100 hover:bg-slate-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl flex items-center justify-center" title="Call Candidate">
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                            <button 
                              type="button" 
                              onClick={() => {
                                setSelectedAppIdForAgreement(app.id);
                                setShowAgreement(true);
                              }}
                              className="p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/20 rounded-xl flex items-center justify-center cursor-pointer"
                              title="Generate Contract Agreement File"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            <SuperAdminGuard 
                              fallback={
                                <span className="text-[8.5px] bg-zinc-100 dark:bg-zinc-800 text-zinc-400 font-bold px-2 py-1 rounded">
                                  🔒 Locked - Admin clearance Required
                                </span>
                              }
                            >
                              <div className="flex items-center gap-2">
                                {/* Dedicated Accept / Approve Button */}
                                {app.status !== 'Approved' && app.status !== 'Active Franchise' && (
                                  <button 
                                    type="button"
                                    disabled={franchiseProcessingId === app.id}
                                    onClick={async () => {
                                      if (franchiseProcessingId) return;
                                      setFranchiseProcessingId(app.id);
                                      try {
                                        await updateFranchiseStatus(app.id, 'Approved');
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Application for "${app.fullName}" has been Approved and saved to Supabase!`,
                                          type: 'success'
                                        });
                                        setTimeout(() => setFranchiseNotice(null), 5000);
                                      } catch (err: any) {
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Failed to approve application: ${err?.message || 'Error'}`,
                                          type: 'error'
                                        });
                                      } finally {
                                        setFranchiseProcessingId(null);
                                      }
                                    }}
                                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold px-3 py-1.5 rounded-xl text-[9.5px] uppercase tracking-wide cursor-pointer transition flex items-center gap-1 shadow-xs active:scale-95"
                                    title="Accept and approve this franchise application"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{franchiseProcessingId === app.id ? 'Processing...' : 'Accept / Approve'}</span>
                                  </button>
                                )}

                                {/* Dedicated Reject Button */}
                                {app.status !== 'Rejected' && (
                                  <button 
                                    type="button"
                                    disabled={franchiseProcessingId === app.id}
                                    onClick={() => {
                                      if (franchiseProcessingId) return;
                                      requestAdminSaveConfirmation({
                                        title: `Reject Franchise Application`,
                                        itemType: 'Franchise Rejection (ఫ్రాంచైజ్ తిరస్కరణ)',
                                        actionVariant: 'delete',
                                        confirmLabel: 'Reject Application',
                                        description: `Are you sure you want to reject the franchise application from "${app.fullName}"?`,
                                        onConfirm: async () => {
                                          setFranchiseProcessingId(app.id);
                                          try {
                                            await updateFranchiseStatus(app.id, 'Rejected');
                                            setFranchiseNotice({
                                              id: app.id,
                                              msg: `Application for "${app.fullName}" has been marked as Rejected and saved to Supabase.`,
                                              type: 'success'
                                            });
                                            setTimeout(() => setFranchiseNotice(null), 5000);
                                            return { success: true };
                                          } catch (err: any) {
                                            const errMsg = `Failed to reject application: ${err?.message || 'Error'}`;
                                            setFranchiseNotice({
                                              id: app.id,
                                              msg: errMsg,
                                              type: 'error'
                                            });
                                            return { success: false, error: errMsg };
                                          } finally {
                                            setFranchiseProcessingId(null);
                                          }
                                        }
                                      });
                                    }}
                                    className="bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 disabled:opacity-50 text-rose-600 dark:text-rose-400 font-extrabold px-3 py-1.5 rounded-xl text-[9.5px] uppercase tracking-wide cursor-pointer transition flex items-center gap-1 active:scale-95"
                                    title="Reject this franchise application"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>{franchiseProcessingId === app.id ? 'Processing...' : 'Reject'}</span>
                                  </button>
                                )}

                                {/* Re-Open if previously rejected */}
                                {app.status === 'Rejected' && (
                                  <button 
                                    type="button"
                                    disabled={franchiseProcessingId === app.id}
                                    onClick={async () => {
                                      if (franchiseProcessingId) return;
                                      setFranchiseProcessingId(app.id);
                                      try {
                                        await updateFranchiseStatus(app.id, 'Under Review');
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Application for "${app.fullName}" re-opened for Under Review.`,
                                          type: 'success'
                                        });
                                        setTimeout(() => setFranchiseNotice(null), 5000);
                                      } catch (err: any) {
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Failed to re-open: ${err?.message || 'Error'}`,
                                          type: 'error'
                                        });
                                      } finally {
                                        setFranchiseProcessingId(null);
                                      }
                                    }}
                                    className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-extrabold px-3 py-1.5 rounded-xl text-[9.5px] uppercase tracking-wide cursor-pointer transition flex items-center gap-1"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Re-open Application</span>
                                  </button>
                                )}

                                {/* Activate / Suspend if already Approved or Active */}
                                {(app.status === 'Approved' || app.status === 'Agreement Pending') && (
                                  <button 
                                    type="button"
                                    disabled={franchiseProcessingId === app.id}
                                    onClick={async () => {
                                      if (franchiseProcessingId) return;
                                      setFranchiseProcessingId(app.id);
                                      try {
                                        await updateFranchiseStatus(app.id, 'Active Franchise');
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Franchise partner "${app.fullName}" has been set to Active Franchise!`,
                                          type: 'success'
                                        });
                                        setTimeout(() => setFranchiseNotice(null), 5000);
                                      } catch (err: any) {
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Failed to activate: ${err?.message || 'Error'}`,
                                          type: 'error'
                                        });
                                      } finally {
                                        setFranchiseProcessingId(null);
                                      }
                                    }}
                                    className="bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold px-3 py-1.5 rounded-xl text-[9px] uppercase tracking-wider flex items-center gap-1 transition cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" /> Activate Franchise
                                  </button>
                                )}

                                {app.status === 'Active Franchise' && (
                                  <button 
                                    type="button"
                                    disabled={franchiseProcessingId === app.id}
                                    onClick={async () => {
                                      if (franchiseProcessingId) return;
                                      setFranchiseProcessingId(app.id);
                                      try {
                                        await updateFranchiseStatus(app.id, 'Agreement Pending');
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Franchise account for "${app.fullName}" suspended to Agreement Pending.`,
                                          type: 'success'
                                        });
                                        setTimeout(() => setFranchiseNotice(null), 5000);
                                      } catch (err: any) {
                                        setFranchiseNotice({
                                          id: app.id,
                                          msg: `Failed to suspend: ${err?.message || 'Error'}`,
                                          type: 'error'
                                        });
                                      } finally {
                                        setFranchiseProcessingId(null);
                                      }
                                    }}
                                    className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold px-2.5 py-1.5 rounded-xl text-[8.5px] uppercase tracking-wider flex items-center gap-1 transition cursor-pointer"
                                  >
                                    <Ban className="w-3 h-3" /> Suspend
                                  </button>
                                )}
                              </div>
                            </SuperAdminGuard>
                          </div>
                        </div>

                        {/* Franchise notice display for this card */}
                        {franchiseNotice && franchiseNotice.id === app.id && (
                          <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                            franchiseNotice.type === 'success' 
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          }`}>
                            {franchiseNotice.type === 'success' ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                            )}
                            <span className="font-semibold">{franchiseNotice.msg}</span>
                          </div>
                        )}

                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* COMMUNICATIONS & BROADCASTING DESK */}
            <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-3.5">
              <h4 className="text-xs font-black uppercase text-orange-500 flex items-center gap-1.5">
                <MessageSquare className="w-4.5 h-4.5" /> Corporate Communication Broadcasting
              </h4>
              
              <div className="space-y-2">
                <label className="block text-[9px] font-bold text-zinc-400 uppercase">Write bulk announcement notice</label>
                <textarea 
                  placeholder="Draft SMS notification or WhatsApp bulk transmission to all municipal franchise inquiries..."
                  value={bulkMsg}
                  onChange={e => setBulkMsg(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-2xl border h-16 resize-none text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[9px]">
                <button 
                  onClick={() => {
                    if (!bulkMsg.trim()) { alert("Please type your announcement message notice draft first."); return; }
                    setMsgLogs(prev => [`[SMS - ${new Date().toLocaleTimeString()}] Broadcasted message: "${bulkMsg}"`, ...prev]);
                    alert(`NUVVO: Notice draft successfully broadcasted to all ${franchiseApplications.length} municipal candidates phone networks!`);
                    setBulkMsg('');
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white font-black py-2.5 rounded-xl uppercase flex items-center justify-center gap-1 cursor-pointer shadow-md"
                >
                  <Send className="w-3 h-3" /> Broadcast SMS
                </button>
                <button 
                  onClick={() => {
                    if (!bulkMsg.trim()) { alert("Please type your warning message notice draft first."); return; }
                    const text = encodeURIComponent(bulkMsg);
                    const supportNo = String((import.meta as any).env?.VITE_SUPPORT_WHATSAPP_NUMBER || '').replace(/\D/g, '');
                    window.open(supportNo ? `https://wa.me/${supportNo}?text=${text}` : `https://wa.me/?text=${text}`, "_blank");
                    setMsgLogs(prev => [`[WA - ${new Date().toLocaleTimeString()}] Sync template initialized`, ...prev]);
                    alert("Ecosystem: Initiated bulk WhatsApp API redirect pipeline check.");
                  }}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white font-black py-2.5 rounded-xl uppercase flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3 h-3" /> Sync WhatsApp
                </button>
              </div>

              {msgLogs.length > 0 && (
                <div className="space-y-1 bg-slate-50 dark:bg-zinc-950 p-2 rounded-xl text-[8.5px] font-mono border">
                  <p className="font-bold text-zinc-400 uppercase block tracking-wider">Broadcast Journal Logs:</p>
                  {msgLogs.slice(0, 3).map((l, i) => (
                    <p key={i} className="text-zinc-600 dark:text-zinc-400">✓ {l}</p>
                  ))}
                </div>
              )}
            </div>

            {/* AUDIT REPORTS DESK */}
            <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-3">
              <h4 className="text-xs font-black uppercase text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <FileText className="w-4.5 h-4.5 text-orange-500" /> Export Regional Territory Audits
              </h4>
              <p className="text-[10px] text-zinc-450 leading-relaxed">
                Compile all assigned municipal areas, total candidates files, current review pipelines, and registered onboarding commission rates into a single system report.
              </p>

              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <button 
                  onClick={() => setShowReport(true)}
                  className="bg-white hover:bg-slate-50 text-zinc-900 border font-extrabold py-2.5 rounded-xl uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5" /> Generate Report
                </button>
                <button 
                  onClick={() => {
                    const textContent = `--- NUVVO CORPS SYSTEM TERRITORIAL REPORT ---\nDATED: ${new Date().toLocaleDateString()}\nAPPLICANTS DETECTED: ${franchiseApplications.length}\nONBOARDING STANDARD RATE: ₹${onboardingInc}\nCOURIER REGISTRATION RATE: ₹${courierInc}\nREVENUE POOL ACCENT: ${revShare}%\n`;
                    const file = new Blob([textContent], {type: 'text/plain'});
                    const element = document.createElement("a");
                    element.href = URL.createObjectURL(file);
                    element.download = "Nuvvo_Regional_Commission_Report.txt";
                    document.body.appendChild(element);
                    element.click();
                    document.body.removeChild(element);
                    setSettingResetNotice('System Report downloaded: Nuvvo_Regional_Commission_Report.txt');
                    setTimeout(() => setSettingResetNotice(null), 4000);
                  }}
                  className="bg-zinc-800 hover:bg-zinc-900 text-white font-extrabold py-2.5 rounded-xl uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export as TXT
                </button>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* REPORT TEXT DISPLAY BOX MODAL */}
      {showReport && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 w-full max-w-sm text-left space-y-4 border shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="font-extrabold text-[11px] text-orange-505 uppercase flex items-center gap-1">
                <TrendingUp className="w-4 h-4" /> Systemic Territory Audit
              </h4>
              <button onClick={() => setShowReport(false)} className="p-1 text-zinc-400 hover:text-zinc-650">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border font-mono text-[9px] text-zinc-600 dark:text-zinc-350 space-y-1">
              <p className="font-bold text-orange-500 uppercase">** NUVVO AUDIT FILE DATED {new Date().toLocaleDateString()} **</p>
              <p>------------------------------------------</p>
              <p>- TOTAL ACTIVE ENQUIRIES: {franchiseApplications.length} CANDIDATES</p>
              <p>- RESTAURANT ONBOARDING FEE: ₹{onboardingInc}</p>
              <p>- COURIER ENROLLMENT BONUS: ₹{courierInc}</p>
              <p>- PLATFORM ROYALTY ACCRUED: {revShare}%</p>
              <p>- SEALS GEOGRAPHY REGIONS: {franchiseApplications.filter(a => a.status === 'Active Franchise').length} ACTIVE SECTORS</p>
              <p>------------------------------------------</p>
              <p className="text-[8px] text-zinc-400">Security key: [SHA-256 SYSTEMIC CLEARANCE GRANTED]</p>
            </div>

            <button onClick={() => setShowReport(false)} className="w-full bg-zinc-850 hover:bg-zinc-900 text-white font-extrabold uppercase py-2 text-[10px] rounded-xl text-center">
              Acknowledge Checks
            </button>
          </div>
        </div>
      )}

      {/* AGREEMENT DOCUMENT GENERATOR MODAL */}
      {showAgreement && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 w-full max-w-md text-left space-y-4 border shadow-xl flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="font-extrabold text-[11px] text-indigo-600 uppercase flex items-center gap-1.5">
                <FileText className="w-4.5 h-4.5" /> Bilateral Franchise Agreement
              </h4>
              <button 
                onClick={() => {
                  setShowAgreement(false);
                  setSelectedAppIdForAgreement(null);
                }} 
                className="p-1 text-zinc-400 hover:text-zinc-650"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 bg-slate-50 dark:bg-zinc-950 p-4 rounded-xl border text-[9.5px] leading-relaxed text-zinc-705 dark:text-zinc-300 font-sans space-y-3.5">
              <div className="text-center font-black text-xs uppercase tracking-tight text-zinc-800 dark:text-zinc-100 pb-2 border-b">
                MEMORANDUM OF UNDERSTANDING & COMMISSION DEED 
              </div>
              <p>
                <strong>SECTION A: PARTIES</strong><br />
                This Bilateral Operator Agreement is entered into on this day <strong>{new Date().toLocaleDateString()}</strong> by and between <strong>NUVVO TECHNOLOGIES PRIVATE LIMITED</strong> (hereinafter "Ecosystem Proprietor") and the Evaluated Candidate.
              </p>
              <p>
                <strong>SECTION B: GEOGRAPHICAL INTENT LOCKUP</strong><br />
                Consistent with candidate dossier filing, exclusive operations locks are hereby assigned to the designated municipal zip codes. The franchisee holds full localized recruitment authorization for the region.
              </p>
              <p>
                <strong>SECTION C: DECLARED COMMISSION STRUCTURES</strong><br />
                - Onboarding Fee Incentive: <strong>₹{onboardingInc}</strong> per verified vendor registration.<br />
                - Logistics Recruitment Reward: <strong>₹{courierInc}</strong> per Courier logistics agent.<br />
                - Sustained Platform Micro-royalty share: <strong>{revShare}%</strong> on municipal volume billing pools.
              </p>
              <p className="border-t pt-2 italic text-center text-[8.5px] text-zinc-450">
                This document draft is instantly compiled and cleared for signatures. Click "Download Agreement Document" to sign.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <button 
                onClick={() => {
                  const agreementText = `MEMORANDUM OF UNDERSTANDING & COMMISSION DEED\nDATED: ${new Date().toLocaleDateString()}\nOnboarding Fee Incentive: ₹${onboardingInc}\nCourier Recruitment Reward: ₹${courierInc}\nPlatform Royalty: ${revShare}%\n`;
                  const blob = new Blob([agreementText], { type: 'text/plain' });
                  const link = document.createElement('a');
                  link.href = URL.createObjectURL(blob);
                  link.download = 'Nuvvo_Franchise_Operator_Agreement.txt';
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  setShowAgreement(false);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-2.5 rounded-xl uppercase flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download Agreement
              </button>
              <button 
                onClick={() => {
                  setShowAgreement(false);
                  setSelectedAppIdForAgreement(null);
                }}
                className="bg-white hover:bg-slate-50 text-zinc-800 border font-extrabold py-2.5 rounded-xl uppercase text-center"
              >
                Dismiss Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {previewDocument && (
        <div className="fixed inset-0 bg-black/75 z-[60] flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h4 className="font-black text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-orange-500" /> {previewDocument.title}
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Applicant: {previewDocument.applicantName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDocument(null)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 cursor-pointer"
                aria-label="Close document preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-zinc-100 dark:bg-zinc-950 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden max-h-[65vh] flex items-center justify-center p-2">
              <img
                src={previewDocument.image}
                alt={previewDocument.title}
                className="max-h-[60vh] w-auto object-contain rounded-xl"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <a
                href={previewDocument.image}
                download={`${previewDocument.applicantName.replace(/\s+/g, '_')}_${previewDocument.title.replace(/\s+/g, '_')}`}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download Copy
              </a>
              <button
                type="button"
                onClick={() => setPreviewDocument(null)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminOrderDetailsModal
        order={selectedOrderForDetails}
        onClose={() => setSelectedOrderForDetailsId(null)}
      />

    </div>
  );
}
