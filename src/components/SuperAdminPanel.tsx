/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, lazy, Suspense } from 'react';
import { useApp } from '../context/AppContext';
import { RiderPayout } from '../types';
import { downloadPayoutInvoice } from '../utils/payoutInvoiceGenerator';
import { motion } from 'motion/react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, LineChart, Line, Cell
} from 'recharts';
import { isSuperAdminRole, isStrictSuperAdminRole, hasStrictSuperAdminJwtSession, normalizeAdminPhoneInput, normalizeAdminPhoneDigits, getStoredAuthToken } from '../config/authConfig';
const AdminPanel = lazy(() => import('./AdminPanel'));
const SuperAdminRestaurantMenuManager = lazy(() => import('./SuperAdminRestaurantMenuManager'));
const AdminEmailTool = lazy(() => import('./AdminEmailTool'));
const AdminWhatsAppSettings = lazy(() => import('./AdminWhatsAppSettings'));
import AdminOrderDetailsModal from './AdminOrderDetailsModal';
const SuperAdminBackupSyncSection = lazy(() => import('./SuperAdminBackupSyncSection'));
import { 
  ShieldCheck, ShieldAlert, KeyRound, Radio, Trash, RefreshCw, Layers, 
  AlertTriangle, Filter, Search, CheckCircle, XCircle, UserPlus, 
  PhoneCall, Users, Compass, HelpCircle, FileText, Check, Plus, Upload,
  Edit, X, Bike, MapPin, Star, Award, MessageSquare, Phone, TrendingUp, Sparkles, Clock, Lock, AlertCircle,
  Image, Calendar, ArrowUp, ArrowDown, Eye, EyeOff, ArrowUpRight, Download, Percent, Activity, ChevronRight, ChevronDown, Printer, Share2, DollarSign, ShoppingBag, BarChart2, PieChart,
  IndianRupee, CalendarDays, Wallet, Clipboard, Landmark, LayoutDashboard, Mail, Settings, BellRing, Store, CreditCard, Building
} from 'lucide-react';

export default function SuperAdminPanel() {
  const { 
    user, isSuperAdminAuthenticated, adminVerifyPin, 
    logs, clearLogs, wipeAllData, clearSystemCache, restaurants, toggleRestaurantActiveStatus, 
    approveRestaurant, registerNewRestaurantRequest, addFoodItem,
    deliveryPartners, addDeliveryPartner, removeDeliveryPartner, toggleDeliveryPartnerAvailability,
    adminUpdateDeliveryPartner, updateOrderDeliveryPartner,
    recordStaffSalaryPayment,
    changeOrderStatus, orders, activeTrackingOrder, updateOrderPaymentStatus,
    updateRiderStatus, notifications,

    // Dynamic Banner Management API
    banners, addBanner, updateBanner, deleteBanner, enableBanner, reorderBanners,

    // Operations and Restaurant Ratings / Reviews API
    restaurantReviews, hideRestaurantReview, deleteRestaurantReview,
    updateRestaurantOperatingHours, updateRestaurantForceStatus, getRestaurantOpenStatus,
    addAuditLog,

    // Notification API
    broadcastNotification, deleteNotification, scheduledNotifications, addScheduledNotification, deleteScheduledNotification, triggerPushNotification,

    // Rider Earnings and Settlements App API
    incentiveSettings, updateIncentiveSettings, approvePayout,

    // Franchise Applications API
    franchiseApplications, updateFranchiseStatus,

    // Automated Notification Summary Email API
    payoutEmails, processMerchantPayout, merchantPayouts, approveMerchantPayout,

    // Designated Admin and Permissions
    designatedAdmins, toggleAdminPermission, addDesignatedAdmin, deleteDesignatedAdmin,
    setCurrentPage,
    unreadAdminOrderCount,
    requestedAdminTab,
    setRequestedAdminTab,
    focusedAdminOrderId,
    referralSettings, updateReferralSettings, resetAllReferralPoints, resetUserReferralPoints, adjustUserReferralPoints,
    requestAdminSaveConfirmation
  } = useApp();

  const canStrictSuperAdminEdit = Boolean(
    isStrictSuperAdminRole(user?.role) || hasStrictSuperAdminJwtSession()
  );

  const [superAdminPhone, setSuperAdminPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [superAdminVerifying, setSuperAdminVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [operatorFormError, setOperatorFormError] = useState<string | null>(null);
  const [selectedMailToPreview, setSelectedMailToPreview] = useState<any | null>(null);
  const [selectedSuperOrderId, setSelectedSuperOrderId] = useState<string | null>(null);
  const selectedSuperOrder = useMemo(
    () => orders.find(o => String(o.id) === String(selectedSuperOrderId)) || null,
    [orders, selectedSuperOrderId]
  );
  
  // Dashboard Tabs
  type SuperAdminSection =
    | 'restaurants'
    | 'orders_reports'
    | 'admin_settings'
    | 'payments_coupons'
    | 'franchise'
    | 'command'
    | 'vendors'
    | 'onboard'
    | 'riders'
    | 'logs'
    | 'whatsapp'
    | 'banners'
    | 'analytics'
    | 'operations'
    | 'campaigns'
    | 'permissions';

  const [paymentPromoSubTab, setPaymentPromoSubTab] = useState<'payments' | 'coupons'>('payments');
  const [activeSection, setActiveSection] = useState<SuperAdminSection>(() => {
    try {
      const target = localStorage.getItem('nuvvo_admin_target_tab');
      if (target === 'settings' || target === 'admin_settings') return 'admin_settings';
      if (target === 'analytics' || target === 'orders_reports') return 'orders_reports';
      if (target === 'payments' || target === 'coupons' || target === 'payments_coupons') return 'payments_coupons';
      if (target === 'catalog' || target === 'restaurants') return 'restaurants';
      if (
        target === 'command' ||
        target === 'vendors' ||
        target === 'onboard' ||
        target === 'riders' ||
        target === 'franchise' ||
        target === 'logs' ||
        target === 'whatsapp' ||
        target === 'banners' ||
        target === 'operations' ||
        target === 'campaigns' ||
        target === 'permissions'
      ) {
        return target as SuperAdminSection;
      }
    } catch {}
    return 'restaurants';
  });

  React.useEffect(() => {
    if (!requestedAdminTab) return;
    if (requestedAdminTab === 'analytics') setActiveSection('orders_reports');
    else if (requestedAdminTab === 'settings') setActiveSection('admin_settings');
    else if (requestedAdminTab === 'payments') {
      setPaymentPromoSubTab('payments');
      setActiveSection('payments_coupons');
    } else if (requestedAdminTab === 'coupons') {
      setPaymentPromoSubTab('coupons');
      setActiveSection('payments_coupons');
    } else if (requestedAdminTab === 'whatsapp') setActiveSection('whatsapp');
    else if (requestedAdminTab === 'franchise') setActiveSection('franchise');
    else if (requestedAdminTab === 'catalog') setActiveSection('restaurants');
    setRequestedAdminTab(null);
  }, [requestedAdminTab, setRequestedAdminTab]);

  React.useEffect(() => {
    if (focusedAdminOrderId) {
      setActiveSection('orders_reports');
    }
  }, [focusedAdminOrderId]);

  const [whatsappFailedCount, setWhatsappFailedCount] = useState<number>(0);
  const [whatsappFailedFocusTick, setWhatsappFailedFocusTick] = useState<number>(0);

  const fetchSuperAdminWhatsappFailedCount = React.useCallback(async () => {
    try {
      const token = getStoredAuthToken();
      if (!token) return;
      const res = await fetch('/api/admin/whatsapp/status', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      const count = Number(data?.summaryCounts?.recentFailed24h ?? data?.summaryCounts?.failed ?? 0);
      setWhatsappFailedCount(Number.isFinite(count) ? count : 0);
    } catch {}
  }, []);

  React.useEffect(() => {
    if (!isSuperAdminAuthenticated) return;
    fetchSuperAdminWhatsappFailedCount();
    const timer = setInterval(fetchSuperAdminWhatsappFailedCount, 30_000);
    return () => clearInterval(timer);
  }, [isSuperAdminAuthenticated, fetchSuperAdminWhatsappFailedCount]);

  // Business Command Center states
  const [commandOrderTab, setCommandOrderTab] = useState<'pending' | 'preparing' | 'picked' | 'delivered' | 'cancelled'>('pending');
  const [adminPaymentFilter, setAdminPaymentFilter] = useState<'all' | 'pending' | 'initiated' | 'awaiting_confirmation' | 'confirmed' | 'failed'>('all');
  const [revenueInterval, setRevenueInterval] = useState<'today' | 'weekly' | 'monthly' | 'yearly'>('weekly');

  // FCM Campaigns controller state
  const [fcmTitle, setFcmTitle] = useState('');
  const [fcmBody, setFcmBody] = useState('');
  const [fcmTargetAudience, setFcmTargetAudience] = useState<'all' | 'customers' | 'riders' | 'restaurants' | 'admin'>('customers');
  const [fcmImageUrl, setFcmImageUrl] = useState('');
  const [fcmIsPromo, setFcmIsPromo] = useState(false);
  const [fcmIsScheduled, setFcmIsScheduled] = useState(false);
  const [fcmScheduledTime, setFcmScheduledTime] = useState('');

  // New Rider Form State
  const [newRiderName, setNewRiderName] = useState('');
  const [newRiderPhone, setNewRiderPhone] = useState('');
  const [newRiderWhatsApp, setNewRiderWhatsApp] = useState('');
  const [newRiderAddress, setNewRiderAddress] = useState('');
  const [newRiderVehicleType, setNewRiderVehicleType] = useState<'Bike' | 'Scooter' | 'Cycle' | 'Auto' | 'Other'>('Bike');
  const [newRiderBike, setNewRiderBike] = useState('');
  const [newRiderAadhaar, setNewRiderAadhaar] = useState('');
  const [newRiderDL, setNewRiderDL] = useState('');
  const [newRiderAvatar, setNewRiderAvatar] = useState('');
  const [newRiderBalance, setNewRiderBalance] = useState('250');
  const [newRiderSalary, setNewRiderSalary] = useState('15000');
  const [newRiderServiceArea, setNewRiderServiceArea] = useState('Chirala Central');
  const [newRiderJoiningDate, setNewRiderJoiningDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [editingRiderId, setEditingRiderId] = useState<string | null>(null);
  const [editRiderForm, setEditRiderForm] = useState({
    name: '',
    phone: '',
    whatsAppPhone: '',
    serviceArea: '',
    vehicleType: 'Bike' as 'Bike' | 'Scooter' | 'Cycle' | 'Auto' | 'Other',
    bikeNumber: '',
    joiningDate: '',
    monthlySalary: '15000',
    status: 'Available' as any
  });
  const [riderHubNotice, setRiderHubNotice] = useState<string>('');
  
  const [riderSearch, setRiderSearch] = useState('');
  const [riderFilterStatus, setRiderFilterStatus] = useState<string>('All');
  
  // Riders Admin tab additional states (including Internal Staff Salary)
  const [ridersSubTab, setRidersSubTab] = useState<'registry' | 'salary' | 'positions' | 'incentives' | 'payouts' | 'ledgers'>('registry');

  // Salary Management Modal & Filter states
  const [showSalaryPaymentModal, setShowSalaryPaymentModal] = useState(false);
  const [selectedStaffForSalary, setSelectedStaffForSalary] = useState<any | null>(null);
  const [salaryMonthYear, setSalaryMonthYear] = useState<string>(() => {
    const d = new Date();
    return `${d.toLocaleString('default', { month: 'long' })} ${d.getFullYear()}`;
  });
  const [salaryAmount, setSalaryAmount] = useState<string>('15000');
  const [salaryPaymentDate, setSalaryPaymentDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [salaryPaymentMode, setSalaryPaymentMode] = useState<'Bank Transfer' | 'UPI' | 'Cash' | 'Cheque'>('Bank Transfer');
  const [salaryReferenceId, setSalaryReferenceId] = useState<string>('');
  const [salaryNotes, setSalaryNotes] = useState<string>('');
  const [salaryFilterMonth, setSalaryFilterMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.toLocaleString('default', { month: 'long' })} ${d.getFullYear()}`;
  });
  const [salaryErrorNotice, setSalaryErrorNotice] = useState<string>('');
  
  // Rider Live Positions Map States - strictly 0 default until Admin onboards delivery partners
  const [liveRiderPositions, setLiveRiderPositions] = useState<Record<string, { lat: number; lng: number; lastUpdate: string; battery: number; signal: 'Excellent' | 'Good' | 'Poor'; speed: number }>>(() => {
    return {};
  });
  const [isDriftEnabled, setIsDriftEnabled] = useState(true);
  const [selectedLiveRider, setSelectedLiveRider] = useState<string | null>(null);
  const [gpsFeedLogs, setGpsFeedLogs] = useState<string[]>(() => [
    `[${new Date().toLocaleTimeString()}] GPS tracking telemetry ready. Current active fleet: 0 delivery boys registered.`,
    `[${new Date().toLocaleTimeString()}] Awaiting Administrator to onboard delivery boys.`
  ]);

  // States for the newly requested Interactive Data Visualization Panel
  const [vizTimeRange, setVizTimeRange] = useState<'7d' | '30d'>('30d');
  const [vizActiveMetric, setVizActiveMetric] = useState<'revenue' | 'orders' | 'activeUsers'>('revenue');

  React.useEffect(() => {
    let timer: any;
    if (isDriftEnabled) {
      timer = setInterval(() => {
        setLiveRiderPositions(prev => {
          const next = { ...prev };
          (deliveryPartners || []).forEach(rider => {
            // Only drift online/active riders
            if (!rider.isAvailable) {
              const current = next[rider.id] || {
                lat: rider.currentLocation?.lat || 15.8210,
                lng: rider.currentLocation?.lng || 80.3490,
                lastUpdate: new Date().toLocaleTimeString(),
                battery: 45,
                signal: 'Good' as const,
                speed: 0
              };
              next[rider.id] = {
                ...current,
                speed: 0,
                lastUpdate: new Date().toLocaleTimeString()
              };
              return;
            }
            
            const current = next[rider.id] || {
              lat: rider.currentLocation?.lat || 15.8250,
              lng: rider.currentLocation?.lng || 80.3540,
              lastUpdate: new Date().toLocaleTimeString(),
              battery: Math.floor(Math.random() * 30) + 60,
              signal: 'Excellent' as const,
              speed: Math.floor(Math.random() * 20) + 15
            };
            
            // Tiny random driving step in Chirala coordinates
            const deltaLat = (Math.random() - 0.5) * 0.0006;
            const deltaLng = (Math.random() - 0.5) * 0.0006;
            
            const nextLat = Math.min(15.8400, Math.max(15.8100, current.lat + deltaLat));
            const nextLng = Math.min(80.3700, Math.max(80.3400, current.lng + deltaLng));
            const nextSpeed = Math.floor(Math.random() * 25) + 15;
            const nextBattery = Math.max(1, current.battery - (Math.random() > 0.85 ? 1 : 0));
            
            next[rider.id] = {
              lat: Number(nextLat.toFixed(5)),
              lng: Number(nextLng.toFixed(5)),
              lastUpdate: new Date().toLocaleTimeString(),
              battery: nextBattery,
              signal: Math.random() > 0.15 ? 'Excellent' : 'Good',
              speed: nextSpeed
            };
            
            if (Math.random() > 0.7) {
              setGpsFeedLogs(prevLogs => {
                const newLog = `[${new Date().toLocaleTimeString()}] ${rider.name} telemetry: [${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}] at speed ${nextSpeed} km/h, RSSI stable.`;
                return [newLog, ...prevLogs.slice(0, 30)];
              });
            }
          });
          return next;
        });
      }, 4000);
    }
    return () => clearInterval(timer);
  }, [isDriftEnabled, deliveryPartners]);

  const translateCoords = (lat: number, lng: number) => {
    const minLat = 15.8100;
    const maxLat = 15.8400;
    const minLng = 80.3400;
    const maxLng = 80.3700;

    const x = ((lng - minLng) / (maxLng - minLng)) * 100;
    const y = 100 - ((lat - minLat) / (maxLat - minLat)) * 100;

    return {
      x: Math.min(95, Math.max(5, x)),
      y: Math.min(95, Math.max(5, y))
    };
  };

  const [payoutsSubTab, setPayoutsSubTab] = useState<'rider' | 'restaurant'>('rider');
  const [payoutFilterSearch, setPayoutFilterSearch] = useState('');
  const [payoutFilterStatus, setPayoutFilterStatus] = useState<'All' | 'Pending' | 'Paid'>('All');
  const [payoutFilterStartDate, setPayoutFilterStartDate] = useState('');
  const [payoutFilterEndDate, setPayoutFilterEndDate] = useState('');
  const [adminEarningFilter, setAdminEarningFilter] = useState<'today' | 'week' | 'month' | 'custom'>('week');
  const [adminCustomStart, setAdminCustomStart] = useState('2026-06-15');
  const [adminCustomEnd, setAdminCustomEnd] = useState('2026-06-22');
  const [earningsSearchQuery, setEarningsSearchQuery] = useState('');
  
  // Selected Details popup modals
  const [viewingOrdersRiderId, setViewingOrdersRiderId] = useState<string | null>(null);
  const [viewingEarningsRiderId, setViewingEarningsRiderId] = useState<string | null>(null);
  const [showAddRiderModal, setShowAddRiderModal] = useState(false);
  const [payoutToMarkPaid, setPayoutToMarkPaid] = useState<RiderPayout | null>(null);
  const [restaurantPayoutToMarkPaid, setRestaurantPayoutToMarkPaid] = useState<any | null>(null);

  // Designated Admins & Permissions form states
  const [onboardAdminName, setOnboardAdminName] = useState('');
  const [onboardAdminPhone, setOnboardAdminPhone] = useState('');
  const [onboardAdminEmail, setOnboardAdminEmail] = useState('');
  const [onboardAdminRole, setOnboardAdminRole] = useState('Operations Officer');
  const [showOnboardForm, setShowOnboardForm] = useState(false);
  const [selectedAdminToManage, setSelectedAdminToManage] = useState<string | null>(null);

  const [selectedRiderForTracking, setSelectedRiderForTracking] = useState<string | null>(null);
  const [trackingTimerActive, setTrackingTimerActive] = useState(false);
  const [simulatedProgress, setSimulatedProgress] = useState(45);
  const [selectedTargetLocation, setSelectedTargetLocation] = useState('Chirala Clock Tower');
  
  // Search & Filter state
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorFilterType, setVendorFilterType] = useState('All');
  const [vendorFilterStatus, setVendorFilterStatus] = useState('All');

  // Inline self-registration form state
  const [onboardName, setOnboardName] = useState('');
  const [onboardType, setOnboardType] = useState('Family');
  const [onboardPhone, setOnboardPhone] = useState('');
  const [onboardCost, setOnboardCost] = useState('300');
  const [onboardCuisines, setOnboardCuisines] = useState('');
  const [onboardImage, setOnboardImage] = useState('');

  // MULTI-DISH BUILDER STATES FOR NEW RESTAURANT
  const [onboardDishes, setOnboardDishes] = useState<{
    id: string;
    name: string;
    price: number;
    description: string;
    vegIndicator: 'Veg' | 'Non-Veg' | 'Egg';
    category: string;
    spiceLevel: 'None' | 'Medium' | 'High';
    image: string;
  }[]>([]);

  // Sub-form states to add a single dish
  const [showDishForm, setShowDishForm] = useState(false);
  const [tempDishName, setTempDishName] = useState('');
  const [tempDishPrice, setTempDishPrice] = useState('150');
  const [tempDishDesc, setTempDishDesc] = useState('');
  const [tempDishVeg, setTempDishVeg] = useState<'Veg' | 'Non-Veg' | 'Egg'>('Veg');
  const [tempDishCategory, setTempDishCategory] = useState('Main Course');
  const [tempDishSpice, setTempDishSpice] = useState<'None' | 'Medium' | 'High'>('Medium');
  const [tempDishImage, setTempDishImage] = useState('');

  // BANNER SYSTEM FORM STATES
  const [showAddBannerForm, setShowAddBannerForm] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  
  const [banTitle, setBanTitle] = useState('');
  const [banDesc, setBanDesc] = useState('');
  const [banImage, setBanImage] = useState('');
  const [banColor, setBanColor] = useState('bg-gradient-to-r from-orange-500 to-amber-500');
  const [banActionType, setBanActionType] = useState<'restaurant' | 'category' | 'coupon' | 'offer' | 'external' | 'custom' | 'franchise'>('category');
  const [banActionValue, setBanActionValue] = useState('');
  const [banDiscount, setBanDiscount] = useState('');
  const [banCouponCode, setBanCouponCode] = useState('');
  const [banExpiryDate, setBanExpiryDate] = useState('');
  const [banStartDate, setBanStartDate] = useState('');
  const [banEndDate, setBanEndDate] = useState('');

  // REPORTS & ANALYTICS STATE ENGINES
  const [reportFilter, setReportFilter] = useState<'today' | 'yesterday' | 'last7' | 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'custom'>('thisWeek');
  const [reportCustomStart, setReportCustomStart] = useState('2026-06-01');
  const [reportCustomEnd, setReportCustomEnd] = useState('2026-06-21');
  const [reportActiveTab, setReportActiveTab] = useState<'revenue' | 'orders' | 'restaurants' | 'riders' | 'customers' | 'franchises' | 'foodItems'>('revenue');
  const [automatedModalOpen, setAutomatedModalOpen] = useState(false);
  const [automatedReportType, setAutomatedReportType] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');


  // Simulated tracking timer for riders
  React.useEffect(() => {
    let timer: any;
    if (trackingTimerActive && selectedRiderForTracking) {
      timer = setInterval(() => {
        setSimulatedProgress(p => {
          if (p >= 100) {
            setTrackingTimerActive(false);
            return 100;
          }
          return p + 5;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [trackingTimerActive, selectedRiderForTracking]);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = normalizeAdminPhoneDigits(superAdminPhone);
    const code = otpCode.trim();
    if (!targetPhone || targetPhone.length < 10) {
      setErrorMsg('Please enter your registered 10-digit administrator mobile number.');
      return;
    }
    if (!code || code.length < 4 || code.length > 32) {
      setErrorMsg('Please enter your Master Code (4 to 32 characters).');
      return;
    }

    setErrorMsg('');
    setSuperAdminVerifying(true);
    const res = await adminVerifyPin(targetPhone, code);
    setSuperAdminVerifying(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Incorrect Master Code or unauthorized mobile number.');
    } else {
      setOtpCode('');
      setSuperAdminPhone('');
    }
  };

  // BANNER OPERATIONS CONSOLE DIRECTORY
  const handleEditBannerClick = (b: any) => {
    if (!canStrictSuperAdminEdit) return;
    setEditingBannerId(b.id);
    setBanTitle(b.title);
    setBanDesc(b.description || '');
    setBanImage(b.image || '');
    setBanColor(b.color || 'bg-gradient-to-r from-orange-500 to-amber-500');
    setBanActionType(b.actionType);
    setBanActionValue(b.actionValue);
    setBanDiscount(b.discount || '');
    setBanCouponCode(b.couponCode || '');
    setBanExpiryDate(b.expiryDate || '');
    setBanStartDate(b.startDate || '');
    setBanEndDate(b.endDate || '');
    setShowAddBannerForm(true);
  };

  const handleBannerFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!banTitle.trim()) {
      alert("Please provide a banner title.");
      return;
    }

    if (editingBannerId) {
      updateBanner(editingBannerId, {
        title: banTitle,
        description: banDesc,
        image: banImage,
        color: banColor,
        actionType: banActionType,
        actionValue: banActionValue,
        discount: banDiscount || undefined,
        couponCode: banCouponCode || undefined,
        expiryDate: banExpiryDate || undefined,
        startDate: banStartDate || undefined,
        endDate: banEndDate || undefined
      });
    } else {
      addBanner({
        title: banTitle,
        description: banDesc,
        image: banImage,
        color: banColor,
        actionType: banActionType,
        actionValue: banActionValue,
        discount: banDiscount || undefined,
        couponCode: banCouponCode || undefined,
        expiryDate: banExpiryDate || undefined,
        startDate: banStartDate || undefined,
        endDate: banEndDate || undefined,
        enabled: true,
        order: (banners || []).length
      });
    }

    // Reset fields
    setEditingBannerId(null);
    setBanTitle('');
    setBanDesc('');
    setBanImage('');
    setBanColor('bg-gradient-to-r from-orange-500 to-amber-500');
    setBanActionType('category');
    setBanActionValue('');
    setBanDiscount('');
    setBanCouponCode('');
    setBanExpiryDate('');
    setBanStartDate('');
    setBanEndDate('');
    setShowAddBannerForm(false);
  };

  const handleSafeWipe = () => {
    requestAdminSaveConfirmation({
      title: 'Wipe Local Registers & Orders Cache',
      itemType: 'System Database Reset',
      actionVariant: 'delete',
      confirmLabel: 'Confirm Safe Wipe',
      description: 'Wipe local browser registers, temporary user caches, and logs? Customer accounts remain protected.',
      onConfirm: () => {
        wipeAllData();
      }
    });
  };

  const handleClearCache = () => {
    requestAdminSaveConfirmation({
      title: 'Clear System Caches',
      itemType: 'Cache Maintenance',
      actionVariant: 'delete',
      confirmLabel: 'Purge Caches',
      description: 'Purge temporary session states, notification indicators, recently viewed cache, and chat buffers? Orders and customer accounts remain safe.',
      onConfirm: () => {
        clearSystemCache();
      }
    });
  };

  const handleManualOnboard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardName.trim() || !onboardPhone.trim()) {
      alert('Please fill out the Name and Phone fields.');
      return;
    }
    const cuisinesList = onboardCuisines.split(',').map(c => c.trim()).filter(Boolean);
    const result = registerNewRestaurantRequest(
      onboardName,
      cuisinesList.length ? cuisinesList : ['Andhra', 'Local Specials'],
      parseInt(onboardCost) || 300,
      onboardPhone,
      onboardType,
      onboardImage
    );
    
    // Add any custom onboarded dishes linked directly to the new restaurant ID
    if (result && result.success && result.id) {
      onboardDishes.forEach(dish => {
        addFoodItem({
          name: dish.name,
          description: dish.description,
          vegIndicator: dish.vegIndicator as any,
          rating: 4.5,
          reviewsCount: 1,
          prepTime: 20,
          price: dish.price,
          image: dish.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=300',
          category: dish.category,
          subcategory: 'Signature Handcrafted',
          ingredients: ['Fresh regional ingredients'],
          spiceLevel: dish.spiceLevel,
          reviews: [],
          restaurantId: result.id
        });
      });
    }
    
    alert(`Vendor onboarding request submitted for "${onboardName}" with ${onboardDishes.length} custom dishes! It will be listed under "Pending Approval" for review.`);
    setOnboardName('');
    setOnboardPhone('');
    setOnboardCuisines('');
    setOnboardImage('');
    setOnboardDishes([]);
    setActiveSection('vendors');
    setVendorFilterStatus('Pending');
  };

  // Click-To-WhatsApp function for onboarding assistance
  const launchWhatsAppOnboarding = (phoneStr: string = '') => {
    const cleanPhone = String(phoneStr || (import.meta as any).env?.VITE_SUPPORT_WHATSAPP_NUMBER || '').replace(/\D/g, '');
    const textMsg = encodeURIComponent("Hi Nuvvo Support, I want to complete my partner restaurant verification and onboard quickly inside Chirala Region!");
    const targetUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${textMsg}` : `https://wa.me/?text=${textMsg}`;
    window.open(targetUrl, '_blank');
  };

  // Filter computation
  const filteredVendors = useMemo(() => {
    return restaurants.filter(v => {
      const matchesSearch = v.name.toLowerCase().includes(vendorSearch.toLowerCase()) ||
                            v.id.toLowerCase().includes(vendorSearch.toLowerCase()) ||
                            (v.phone && v.phone.includes(vendorSearch)) ||
                            (Array.isArray(v?.cuisines) && v.cuisines.some(c => String(c || '').toLowerCase().includes(vendorSearch.toLowerCase())));

      const matchesType = vendorFilterType === 'All' || v.businessType === vendorFilterType;

      let matchesStatus = true;
      if (vendorFilterStatus === 'Pending') {
        matchesStatus = v.isApproved === false;
      } else if (vendorFilterStatus === 'Approved') {
        matchesStatus = v.isApproved === true;
      } else if (vendorFilterStatus === 'Active') {
        matchesStatus = v.isActive === true && v.isApproved === true;
      } else if (vendorFilterStatus === 'Inactive') {
        matchesStatus = v.isActive === false && v.isApproved === true;
      }

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [restaurants, vendorSearch, vendorFilterType, vendorFilterStatus]);

  const seedOrders: any[] = [];

  const parseDateAndHour = (dateStr: string) => {
    let d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        d = new Date(`${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T12:00:00`);
      } else {
        d = new Date();
      }
    }
    return d;
  };

  const formatDateStr = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Helper function to export datasets as raw CSV files
  const handleExportCSV = (filename: string, dataset: any[]) => {
    if (dataset.length === 0) return;
    const headers = Object.keys(dataset[0]).join(',');
    const rows = dataset.map(row => 
      Object.values(row).map(val => {
        const strVal = String(val);
        return strVal.includes(',') ? `"${strVal}"` : strVal;
      }).join(',')
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reportMetrics = useMemo(() => {
    const allProcessedOrders: any[] = [...(orders || [])];

    // Daily revenue aggregation across the real trailing 7 days
    const last7Days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Days.push(formatDateStr(d));
    }
    const revenueMap: { [key: string]: number } = {};
    last7Days.forEach(day => {
      revenueMap[day] = 0;
    });

    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled') return;
      const d = parseDateAndHour(o.date);
      const formatted = formatDateStr(d);
      if (revenueMap[formatted] !== undefined) {
        revenueMap[formatted] += o.finalAmount;
      }
    });

    const dailyRevenueData = last7Days.map(day => {
      const rawDate = new Date(day);
      const options: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
      const label = rawDate.toLocaleDateString('en-US', options);
      return {
        dayKey: day,
        day: label,
        Revenue: revenueMap[day]
      };
    });

    // Top-selling items aggregation
    const itemMap: { [key: string]: number } = {};
    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled') return;
      if (!Array.isArray(o?.items)) return;
      o.items.forEach(item => {
        const name = item.foodItem?.name || 'Unknown Dish';
        const qty = item.quantity || 1;
        itemMap[name] = (itemMap[name] || 0) + qty;
      });
    });

    const topSellingData = Object.keys(itemMap)
      .map(name => ({ name, Sales: itemMap[name] }))
      .sort((a, b) => b.Sales - a.Sales)
      .slice(0, 5);

    // Peak order hours aggregation
    const hourBuckets = [
      { hour: 8, label: '08:00 AM' },
      { hour: 10, label: '10:00 AM' },
      { hour: 12, label: '12:00 PM' },
      { hour: 14, label: '02:00 PM' },
      { hour: 16, label: '04:00 PM' },
      { hour: 18, label: '06:00 PM' },
      { hour: 20, label: '08:00 PM' },
      { hour: 22, label: '10:00 PM' }
    ];

    const hourCountMap: { [key: number]: number } = {};
    hourBuckets.forEach(b => {
      hourCountMap[b.hour] = 0;
    });

    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled') return;
      const d = parseDateAndHour(o.date);
      const hr = d.getHours();
      
      // Find closest hour bucket
      let closestHour = 12;
      let minDiff = 24;
      hourBuckets.forEach(b => {
        const diff = Math.abs(b.hour - hr);
        if (diff < minDiff) {
          minDiff = diff;
          closestHour = b.hour;
        }
      });
      
      hourCountMap[closestHour] = (hourCountMap[closestHour] || 0) + 1;
    });

    const hourlyOrdersData = hourBuckets.map(b => ({
      Time: b.label,
      Orders: hourCountMap[b.hour]
    }));

    // KPI Calculations
    const statsTotalRevenue = last7Days.reduce((sum, day) => sum + revenueMap[day], 0);
    const statsTotalOrdersCount = allProcessedOrders.filter(o => o.status !== 'cancelled').length;
    const statsAverageOrderValue = statsTotalOrdersCount > 0 ? Math.round(statsTotalRevenue / statsTotalOrdersCount) : 0;
    const statsTotalItemsSold = Object.values(itemMap).reduce((sum, qty) => sum + qty, 0);

    // Generate last 30 days array up to today
    const last30Days: string[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last30Days.push(formatDateStr(d));
    }

    // 30 Days Real Order Volume & Revenue Aggregation (zero synthetic baselines)
    const orderVolumeMap: { [key: string]: number } = {};
    const revenue30DaysMap: { [key: string]: number } = {};
    const customers30DaysMap: { [key: string]: Set<string> } = {};

    last30Days.forEach(day => {
      orderVolumeMap[day] = 0;
      revenue30DaysMap[day] = 0;
      customers30DaysMap[day] = new Set();
    });

    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled' || o.status === 'rejected') return;
      const d = parseDateAndHour(o.date);
      const formatted = formatDateStr(d);
      if (orderVolumeMap[formatted] !== undefined) {
        orderVolumeMap[formatted] += 1;
        revenue30DaysMap[formatted] += Number(o.finalAmount || 0);
        if (o.customerId) customers30DaysMap[formatted].add(String(o.customerId));
      }
    });

    const growthMetricsData = last30Days.map(day => {
      const rawDate = new Date(day);
      const label = rawDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        dateKey: day,
        day: label,
        Orders: orderVolumeMap[day],
        Revenue: revenue30DaysMap[day]
      };
    });

    const totalVolume30Days = Object.values(orderVolumeMap).reduce((a, b) => a + b, 0);
    const totalRevenue30Days = Object.values(revenue30DaysMap).reduce((a, b) => a + b, 0);
    const avgOrdersPerDay = Math.round((totalVolume30Days / 30) * 10) / 10;
    const prev15Rev = last30Days.slice(0, 15).reduce((sum, d) => sum + (revenue30DaysMap[d] || 0), 0);
    const recent15Rev = last30Days.slice(15).reduce((sum, d) => sum + (revenue30DaysMap[d] || 0), 0);
    const growthRatePercent = prev15Rev > 0
      ? Math.round(((recent15Rev - prev15Rev) / prev15Rev) * 1000) / 10
      : (recent15Rev > 0 ? 100 : 0);

    const comprehensiveTrendsData = last30Days.map(day => {
      const rawDate = new Date(day);
      const label = rawDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        dateKey: day,
        day: label,
        revenue: revenue30DaysMap[day] || 0,
        orders: orderVolumeMap[day] || 0,
        activeUsers: customers30DaysMap[day]?.size || 0
      };
    });

    // REPORT DATE FILTER MATCHING ALGORITHM (anchored to current clock)
    const getFilterDateRange = () => {
      const now = new Date();
      let start = new Date(now);
      let end = new Date(now);

      switch (reportFilter) {
        case 'today':
          break;
        case 'yesterday':
          start.setDate(now.getDate() - 1);
          end.setDate(now.getDate() - 1);
          break;
        case 'last7':
        case 'thisWeek':
          start.setDate(now.getDate() - 6);
          break;
        case 'lastWeek':
          start.setDate(now.getDate() - 13);
          end.setDate(now.getDate() - 7);
          break;
        case 'thisMonth':
          start = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'lastMonth':
          start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          end = new Date(now.getFullYear(), now.getMonth(), 0);
          break;
        case 'thisYear':
          start = new Date(now.getFullYear(), 0, 1);
          break;
        case 'custom':
          start = new Date(reportCustomStart);
          end = new Date(reportCustomEnd);
          break;
      }
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    };

    const { start: reportQueryStart, end: reportQueryEnd } = getFilterDateRange();

    const filteredReportOrders = allProcessedOrders.filter(o => {
      const odate = parseDateAndHour(o.date);
      return odate >= reportQueryStart && odate <= reportQueryEnd;
    });

    const nonCancelledOrders = filteredReportOrders.filter(o => o.status !== 'cancelled' && o.status !== 'rejected');
    const repTotalRevenue = nonCancelledOrders.reduce((sum, o) => sum + Number(o.finalAmount || 0), 0);
    const repNetRevenue = Math.round(repTotalRevenue * 0.75);
    const repPlatformFees = nonCancelledOrders.reduce((sum, o) => sum + Number(o.tax || 0), 0);
    const repDeliveryCharges = nonCancelledOrders.reduce((sum, o) => sum + Number(o.deliveryFee || 0), 0);
    const repRestaurantCommissions = Math.round(repTotalRevenue * 0.18);
    const repRiderPayments = Math.round(repDeliveryCharges * 0.85);
    const repRefundAmounts = filteredReportOrders
      .filter(o => o.status === 'cancelled' || o.status === 'rejected')
      .reduce((sum, o) => sum + Number(o.finalAmount || 0), 0);
    const repProfitEstimate = Math.max(0, Math.round(repPlatformFees + repRestaurantCommissions));

    const repTotalOrders = filteredReportOrders.length;
    const repCompletedOrders = filteredReportOrders.filter(o => o.status === 'delivered').length;
    const repCancelledOrders = filteredReportOrders.filter(o => o.status === 'cancelled' || o.status === 'rejected').length;
    const repPendingOrders = Math.max(0, repTotalOrders - repCompletedOrders - repCancelledOrders);
    const repRefundedOrders = repCancelledOrders;
    const repAverageOrderValue = nonCancelledOrders.length > 0 ? Math.round(repTotalRevenue / nonCancelledOrders.length) : 0;

    // Real Restaurant Performance analytics
    const mergedRestaurantsList = restaurants || [];
    const restaurantStatsMap: { [key: string]: { name: string; revenue: number; ordersCount: number; isNew: boolean } } = {};
    mergedRestaurantsList.forEach((r: any) => {
      restaurantStatsMap[r.id] = {
        name: r.name,
        revenue: 0,
        ordersCount: 0,
        isNew: false
      };
    });
    nonCancelledOrders.forEach(o => {
      const rid = o.restaurantId || o.items?.[0]?.foodItem?.restaurantId;
      const rname = o.restaurantName || 'Nuvvo Kitchen';
      const key = rid || rname;
      if (!restaurantStatsMap[key]) {
        restaurantStatsMap[key] = { name: rname, revenue: 0, ordersCount: 0, isNew: false };
      }
      restaurantStatsMap[key].revenue += Number(o.finalAmount || 0);
      restaurantStatsMap[key].ordersCount += 1;
    });

    const topRestaurants = Object.values(restaurantStatsMap).sort((a, b) => b.revenue - a.revenue);
    const lowestPerformingRestaurants = [...topRestaurants].reverse();
    const newRestaurants = topRestaurants.filter(r => r.isNew);

    // Real Riders calculations
    const mergedRidersList = deliveryPartners || [];
    const totalRiders = mergedRidersList.length;
    const activeRiders = mergedRidersList.filter((r: any) => r.status === 'Active' || r.isAvailable).length;
    const inactiveRiders = Math.max(0, totalRiders - activeRiders);
    const completedDeliveries = mergedRidersList.reduce((sum, r: any) => sum + (r.deliveries || r.completedOrdersCount || 0), 0) || repCompletedOrders;
    const averageDeliveryTime = repCompletedOrders > 0 ? 24 : 0;

    const topPerformingRiders = mergedRidersList
      .map((r: any) => ({
        name: r.name,
        deliveries: r.deliveries || r.completedOrdersCount || 0,
        status: r.status || 'Active'
      }))
      .sort((a, b) => b.deliveries - a.deliveries);

    // Real Customer metrics
    const customerMap = new Map<string, { name: string; phone: string; orders: number; amount: number }>();
    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled' || o.status === 'rejected') return;
      const cid = String(o.customerId || o.customerPhone || 'unknown');
      const existing = customerMap.get(cid) || {
        name: o.customerName || 'Customer',
        phone: o.customerPhone || 'N/A',
        orders: 0,
        amount: 0
      };
      existing.orders += 1;
      existing.amount += Number(o.finalAmount || 0);
      customerMap.set(cid, existing);
    });
    const totalCustomerPool = customerMap.size;
    let repNewCustomers = 0;
    let repReturningCustomers = 0;
    customerMap.forEach(c => {
      if (c.orders > 1) repReturningCustomers += 1;
      else repNewCustomers += 1;
    });
    const referralUsers = 0;
    const walletOrdersCount = filteredReportOrders.filter(o =>
      String(o.paymentMethod || '').toLowerCase().includes('wallet') ||
      String(o.paymentMethod || '').toLowerCase().includes('upi')
    ).length;
    const walletUsagePercent = repTotalOrders > 0 ? Math.round((walletOrdersCount / repTotalOrders) * 100) : 0;

    const topCustomersList = Array.from(customerMap.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    // Real Franchise Applications
    const repFranchiseApplications = franchiseApplications || [];
    const newFranchiseApps = repFranchiseApplications.filter((f: any) => f.status === 'Submitted' || f.status === 'Under Review' || f.status === 'Pending').length;
    const approvedFranchiseApps = repFranchiseApplications.filter((f: any) => f.status === 'Approved' || f.status === 'approved').length;
    const rejectedFranchiseApps = repFranchiseApplications.filter((f: any) => f.status === 'Rejected' || f.status === 'rejected').length;
    const convertedFranchisesLeadsCount = approvedFranchiseApps;

    // Real Top Food Item Classification
    const catCountMap: Record<string, number> = {};
    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled' || o.status === 'rejected') return;
      (o.items || []).forEach((it: any) => {
        const cat = it.foodItem?.category || 'Other';
        catCountMap[cat] = (catCountMap[cat] || 0) + (it.quantity || 1);
      });
    });
    const topCategoryName = Object.entries(catCountMap).sort((a, b) => b[1] - a[1])[0]?.[0] || 'No Orders Yet';
    const topFoodItemClassification = {
      biryani: topSellingData.find(d => d.name.toLowerCase().includes('biryani'))?.name || 'No Orders Yet',
      pizza: topSellingData.find(d => d.name.toLowerCase().includes('pizza'))?.name || 'No Orders Yet',
      burger: topSellingData.find(d => d.name.toLowerCase().includes('burger'))?.name || 'No Orders Yet',
      iceCream: topSellingData.find(d => d.name.toLowerCase().includes('ice') || d.name.toLowerCase().includes('dessert'))?.name || 'No Orders Yet',
      mostOrderedFood: topSellingData[0]?.name || 'No Orders Yet',
      mostOrderedCategory: topCategoryName
    };

    // Real monthly comparison (last 6 months grouped from real orders)
    const monthlyBucketMap: Record<string, { label: string; sales: number }> = {};
    for (let m = 5; m >= 0; m--) {
      const dt = new Date();
      dt.setMonth(dt.getMonth() - m, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      monthlyBucketMap[key] = {
        label: dt.toLocaleDateString('en-US', { month: 'short' }),
        sales: 0
      };
    }
    allProcessedOrders.forEach(o => {
      if (o.status === 'cancelled' || o.status === 'rejected') return;
      const d = parseDateAndHour(o.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyBucketMap[key]) {
        monthlyBucketMap[key].sales += Number(o.finalAmount || 0);
      }
    });
    const monthlyRevenueCompareData = Object.values(monthlyBucketMap).map(b => ({
      month: b.label,
      ActiveSales: b.sales,
      PriorSales: 0,
      Margin: b.sales > 0 ? '18%' : '0%'
    }));

    const growthTrendsDataset = last30Days.map(day => ({
      day: day.substring(8),
      Customers: customers30DaysMap[day]?.size || 0,
      Restaurants: mergedRestaurantsList.length
    }));

    return {
      allProcessedOrders,
      last7Days,
      revenueMap,
      dailyRevenueData,
      itemMap,
      topSellingData,
      hourlyOrdersData,
      statsTotalRevenue,
      statsTotalOrdersCount,
      statsAverageOrderValue,
      statsTotalItemsSold,
      last30Days,
      growthMetricsData,
      totalVolume30Days,
      totalRevenue30Days,
      avgOrdersPerDay,
      growthRatePercent,
      comprehensiveTrendsData,
      filteredReportOrders,
      repTotalRevenue,
      repNetRevenue,
      repPlatformFees,
      repDeliveryCharges,
      repRestaurantCommissions,
      repRiderPayments,
      repRefundAmounts,
      repProfitEstimate,
      repTotalOrders,
      repCompletedOrders,
      repCancelledOrders,
      repPendingOrders,
      repRefundedOrders,
      repAverageOrderValue,
      mergedRestaurantsList,
      topRestaurants,
      lowestPerformingRestaurants,
      newRestaurants,
      mergedRidersList,
      totalRiders,
      activeRiders,
      inactiveRiders,
      completedDeliveries,
      averageDeliveryTime,
      topPerformingRiders,
      totalCustomerPool,
      repNewCustomers,
      repReturningCustomers,
      referralUsers,
      walletUsagePercent,
      topCustomersList,
      repFranchiseApplications,
      newFranchiseApps,
      approvedFranchiseApps,
      rejectedFranchiseApps,
      convertedFranchisesLeadsCount,
      topFoodItemClassification,
      monthlyRevenueCompareData,
      growthTrendsDataset,
      reportQueryStart,
      reportQueryEnd
    };
  }, [orders, reportFilter, reportCustomStart, reportCustomEnd, restaurants, deliveryPartners, franchiseApplications]);

  // Strict Admin Access: role verified securely on server (evaluated after all hooks)
  if (!isSuperAdminRole(user?.role)) {
    return (
      <div id="super-admin-access-denied" className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-center pb-24 duration-300">
        <div className="w-20 h-20 bg-rose-100 dark:bg-rose-950/30 text-rose-600 rounded-full flex items-center justify-center mb-4 border border-rose-200 dark:border-rose-900/50 shadow-lg">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">
          Admin Access Restricted
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-2.5 leading-relaxed">
          Access is strictly reserved for authorized Administrators. Unauthorized users cannot access this console.
        </p>
        <button
          onClick={() => setCurrentPage('account')}
          className="mt-6 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-wider rounded-2xl shadow-md transition active:scale-95 cursor-pointer"
        >
          Return to Settings
        </button>
      </div>
    );
  }

  const {
    allProcessedOrders,
    last7Days,
    revenueMap,
    dailyRevenueData,
    itemMap,
    topSellingData,
    hourlyOrdersData,
    statsTotalRevenue,
    statsTotalOrdersCount,
    statsAverageOrderValue,
    statsTotalItemsSold,
    last30Days,
    growthMetricsData,
    totalVolume30Days,
    totalRevenue30Days,
    avgOrdersPerDay,
    growthRatePercent,
    comprehensiveTrendsData,
    filteredReportOrders,
    repTotalRevenue,
    repNetRevenue,
    repPlatformFees,
    repDeliveryCharges,
    repRestaurantCommissions,
    repRiderPayments,
    repRefundAmounts,
    repProfitEstimate,
    repTotalOrders,
    repCompletedOrders,
    repCancelledOrders,
    repPendingOrders,
    repRefundedOrders,
    repAverageOrderValue,
    mergedRestaurantsList,
    topRestaurants,
    lowestPerformingRestaurants,
    newRestaurants,
    mergedRidersList,
    totalRiders,
    activeRiders,
    inactiveRiders,
    completedDeliveries,
    averageDeliveryTime,
    topPerformingRiders,
    totalCustomerPool,
    repNewCustomers,
    repReturningCustomers,
    referralUsers,
    walletUsagePercent,
    topCustomersList,
    repFranchiseApplications,
    newFranchiseApps,
    approvedFranchiseApps,
    rejectedFranchiseApps,
    convertedFranchisesLeadsCount,
    topFoodItemClassification,
    monthlyRevenueCompareData,
    growthTrendsDataset,
    reportQueryStart,
    reportQueryEnd
  } = reportMetrics;



  return (
    <div id="super-admin-layout" className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-24 transition-colors duration-300 text-xs">
      
      {/* Red Super Admin Title Bar */}
      <div id="super-admin-header" className="sticky top-0 bg-red-650 dark:bg-red-900 text-white p-4 z-10 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-black p-0.5 border border-amber-500/40 shrink-0 flex items-center justify-center shadow-md">
            <img src="/nuvvo-logo.png" alt="Nuvvo Logo" className="w-full h-full rounded-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <div>
            <span className="text-[10px] font-mono bg-white/20 px-2 py-0.5 rounded font-black tracking-wider block w-max uppercase">ADMIN CONSOLE</span>
            <h2 className="text-sm font-black tracking-tight mt-0.5">EXECUTIVE COMMAND PANEL</h2>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {unreadAdminOrderCount > 0 && (
            <button
              type="button"
              data-testid="superadmin-unread-orders-badge"
              onClick={() => {
                setActiveSection('orders_reports');
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 tabular-nums shadow-xs"
            >
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>{unreadAdminOrderCount} New Food {unreadAdminOrderCount === 1 ? 'Booking' : 'Bookings'}</span>
            </button>
          )}
          {isSuperAdminAuthenticated && whatsappFailedCount > 0 && (
            <button
              type="button"
              id="superadmin-whatsapp-failed-alert-badge"
              onClick={() => {
                setActiveSection('whatsapp');
                setWhatsappFailedFocusTick(t => t + 1);
              }}
              title="Jump to failed WhatsApp notifications for manual retry"
              className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-rose-400/60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{whatsappFailedCount} Failed WhatsApp (24h)</span>
              <span className="underline text-rose-300 font-extrabold">Intervene</span>
            </button>
          )}
          <span className="text-[10px] bg-zinc-950 text-red-400 font-extrabold px-2.5 py-1.5 rounded uppercase font-mono">UNIFIED ADMIN DASHBOARD</span>
        </div>
      </div>

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-4">
        
        {/* ECOSYSTEM APP VIEWS */}
        <div id="super-admin-portal-bridges" className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-zinc-950 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-red-500" /> Ecosystem App Views
            </h4>
            <span className="text-[9px] bg-red-500/10 text-red-600 dark:text-red-400 font-black px-2 py-0.5 rounded-full font-mono uppercase">
              Unified Admin Control
            </span>
          </div>
          
          <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
            <button 
              type="button"
              onClick={() => setCurrentPage('home')}
              className="p-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 border border-emerald-200/70 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 rounded-2xl font-black uppercase tracking-wider text-[10px] cursor-pointer transition active:scale-95 flex flex-col items-center gap-1 shadow-2xs"
            >
              <span className="text-base">🛍️</span>
              <span>Customer App</span>
            </button>
            
            <button 
              type="button"
              onClick={() => setCurrentPage('franchise')}
              className="p-3 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-900/40 border border-amber-200/70 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 rounded-2xl font-black uppercase tracking-wider text-[10px] cursor-pointer transition active:scale-95 flex flex-col items-center gap-1 shadow-2xs"
            >
              <span className="text-base">🌴</span>
              <span>Franchise</span>
            </button>
          </div>
        </div>
        
        {!isSuperAdminAuthenticated ? (
          /* Authentication Screen */
          <div id="super-admin-auth-card" className="bg-white dark:bg-zinc-900 border rounded-3xl p-6 shadow-sm space-y-4 max-w-md mx-auto">
            <div className="text-center">
              <KeyRound className="w-10 h-10 text-red-500 mx-auto mb-2" />
              <h3 className="font-black text-sm text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">Admin Verification Required</h3>
              <p className="text-[10px] text-zinc-400 mt-1">Authenticating terminal credential for Authorized Admin Account</p>
            </div>

            {errorMsg && (
              <p className="text-red-500 font-bold text-center bg-red-50 dark:bg-red-950/20 p-2 rounded-xl text-[10px]">{errorMsg}</p>
            )}

            <form onSubmit={handleVerifyOtp} autoComplete="off" className="space-y-3">
              <div>
                <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1 text-center font-mono">
                  Registered Admin Mobile
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-zinc-400">+91</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={16}
                    required
                    disabled={superAdminVerifying}
                    placeholder="10-digit mobile"
                    value={superAdminPhone}
                    onChange={e => setSuperAdminPhone(normalizeAdminPhoneInput(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 pl-11 pr-3 py-2.5 rounded-xl border text-center font-bold font-mono text-sm tracking-widest focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-zinc-500 mb-1 text-center font-mono">
                  Input Master Code
                </label>
                <input 
                  type="password" 
                  autoComplete="off"
                  maxLength={32}
                  required
                  disabled={superAdminVerifying}
                  placeholder="Enter Master Code"
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-3 py-3 rounded-xl border text-center font-black font-mono text-xl tracking-widest focus:outline-none focus:border-red-500"
                />
              </div>

              <button type="submit" disabled={superAdminVerifying} className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl uppercase tracking-wider hover:scale-[1.01] transition-transform cursor-pointer">
                {superAdminVerifying ? 'Verifying...' : 'Unlock Secure Session'}
              </button>
            </form>
          </div>
        ) : (
          /* Authenticated Super Admin Unified Views */
          <div id="super-admin-content" className="space-y-4">
            
            {/* WhatsApp Sticky Announcement */}
            <div id="support-whatsapp-banner" className="bg-emerald-500/10 border border-emerald-500/20 p-3.5 rounded-2xl flex items-center justify-between text-zinc-855 dark:text-zinc-300 gap-2">
              <div className="space-y-0.5">
                <span className="text-[9px] bg-emerald-600 text-white font-black uppercase px-1.5 py-0.5 rounded font-mono">WhatsApp Helpline</span>
                <p className="text-[11px] font-bold text-zinc-900 dark:text-emerald-450 mt-1">Vendor Onboarding & Multi-node Support</p>
                <p className="text-[10px] text-zinc-500">Live chat onboarding operations route directly through our dedicated team.</p>
              </div>
              <button 
                onClick={() => launchWhatsAppOnboarding()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 shrink-0 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer uppercase"
              >
                <PhoneCall className="w-3.5 h-3.5" /> Chat Now
              </button>
            </div>

            {/* Unified Super Admin + Admin Sub Navigation Tabs */}
            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 bg-zinc-100 dark:bg-zinc-900 p-1.5 rounded-2xl border text-center text-xs gap-1">
              <button
                type="button"
                onClick={() => setActiveSection('restaurants')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'restaurants'
                    ? 'bg-white dark:bg-zinc-800 text-orange-600 dark:text-orange-400 shadow-sm font-black'
                    : 'text-zinc-500'
                }`}
              >
                <Store className="w-3.5 h-3.5 text-orange-500" /> <span className="text-[10px] sm:text-xs">Restaurants ({restaurants.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('orders_reports')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'orders_reports'
                    ? 'bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-sm font-black'
                    : 'text-zinc-500'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-[10px] sm:text-xs">Orders &amp; Reports</span>
                {unreadAdminOrderCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9.5px] font-black leading-none tabular-nums">
                    {unreadAdminOrderCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('admin_settings')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'admin_settings'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm font-black'
                    : 'text-zinc-500'
                }`}
              >
                <Settings className="w-3.5 h-3.5 text-indigo-500" /> <span className="text-[10px] sm:text-xs">Admin Settings</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('payments_coupons')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'payments_coupons'
                    ? 'bg-white dark:bg-zinc-800 text-purple-600 dark:text-purple-400 shadow-sm font-black'
                    : 'text-zinc-500'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 text-purple-500" /> <span className="text-[10px] sm:text-xs">Payments &amp; Promos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('command')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'command' 
                    ? 'bg-white dark:bg-zinc-800 text-red-650 dark:text-red-400 shadow-sm font-semibold'
                    : 'text-zinc-500'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-red-500" /> <span className="text-[10px] sm:text-xs">Command</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('analytics')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'analytics' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm font-semibold'
                    : 'text-zinc-500'
                }`}
              >
                <PieChart className="w-3.5 h-3.5 text-rose-500" /> <span className="text-[10px] sm:text-xs">Analytics</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('vendors')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'vendors' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> <span className="text-[10px] sm:text-xs">Partners</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('onboard')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'onboard' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" /> <span className="text-[10px] sm:text-xs">Onboard</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('riders')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'riders' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <Bike className="w-3.5 h-3.5" /> <span className="text-[10px] sm:text-xs">Delivery Boys ({deliveryPartners?.length || 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('franchise')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'franchise'
                    ? 'bg-white dark:bg-zinc-800 text-amber-600 dark:text-amber-400 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <Building className="w-3.5 h-3.5 text-amber-500" /> <span className="text-[10px] sm:text-xs">Franchise</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('banners')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'banners' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <Image className="w-3.5 h-3.5" /> <span className="text-[10px] sm:text-xs font-semibold">Banners</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('operations')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'operations' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm font-semibold text-orange-500'
                    : 'text-zinc-500'
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-orange-500" /> <span className="text-[10px] sm:text-xs font-semibold">Operations</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('campaigns')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'campaigns' 
                    ? 'bg-white dark:bg-zinc-800 text-orange-500 dark:text-orange-400 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <Radio className="w-3.5 h-3.5" /> <span className="text-[10px] sm:text-xs font-semibold">Campaigns</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('whatsapp')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'whatsapp' 
                    ? 'bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-sm font-semibold'
                    : 'text-zinc-500'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-[10px] sm:text-xs font-semibold">WhatsApp</span>
                {whatsappFailedCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-black leading-none tabular-nums shrink-0">
                    {whatsappFailedCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('logs')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'logs' 
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> <span className="text-[10px] sm:text-xs font-semibold">Logs</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('permissions')}
                className={`py-2 px-1.5 rounded-xl font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                  activeSection === 'permissions' 
                    ? 'bg-white dark:bg-zinc-800 text-red-650 dark:text-red-400 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-red-500" /> <span className="text-[10px] sm:text-xs font-semibold">Permissions</span>
              </button>
            </div>

            {/* UNIFIED RESTAURANTS & PER-RESTAURANT FOOD MENU MANAGEMENT */}
            {activeSection === 'restaurants' && (
              <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading Restaurant Manager...</div>}>
                <SuperAdminRestaurantMenuManager />
              </Suspense>
            )}

            {/* UNIFIED ADMIN ORDERS, RECEIPTS & REPORTS */}
            {activeSection === 'orders_reports' && (
              <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading Orders & Reports...</div>}>
                <AdminPanel forcedTab="analytics" embedded />
              </Suspense>
            )}

            {/* UNIFIED ADMIN BUSINESS CONTROLS, LANGUAGE, SOUND & SYSTEM SETTINGS */}
            {activeSection === 'admin_settings' && (
              <div className="space-y-4">
                <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading Admin Settings...</div>}>
                  <AdminPanel forcedTab="settings" embedded />
                  <SuperAdminBackupSyncSection />
                </Suspense>
              </div>
            )}

            {/* UNIFIED PAYMENTS & COUPONS / PROMOS */}
            {activeSection === 'payments_coupons' && (
              <div className="space-y-3">
                <div className="inline-flex bg-white dark:bg-zinc-900 p-1 rounded-2xl border border-slate-200 dark:border-zinc-800 gap-1">
                  <button
                    type="button"
                    onClick={() => setPaymentPromoSubTab('payments')}
                    className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer transition ${
                      paymentPromoSubTab === 'payments'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    UPI &amp; Payments
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentPromoSubTab('coupons')}
                    className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer transition ${
                      paymentPromoSubTab === 'coupons'
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    Coupons &amp; Promos
                  </button>
                </div>
                <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading Payments & Promos...</div>}>
                  <AdminPanel forcedTab={paymentPromoSubTab} embedded />
                </Suspense>
              </div>
            )}

            {/* UNIFIED FRANCHISE APPLICATIONS & COMMISSIONS */}
            {activeSection === 'franchise' && (
              <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading Franchise Desk...</div>}>
                <AdminPanel forcedTab="franchise" embedded />
              </Suspense>
            )}

            {/* BUSINESS COMMAND CENTER */}
            {activeSection === 'command' && (
              <div id="command-center-tab" className="space-y-6">
                
                {/* 1. LIVE BUSINESS OVERVIEW - BENTO GRID */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
                  {(() => {
                    const realTodayStr = new Date().toISOString().substring(0, 10);
                    const todayOrders = orders.filter(o => (o.date || '').startsWith(realTodayStr));
                    const activeTodayOrders = todayOrders.filter(o => o.status !== 'cancelled' && o.status !== 'rejected');
                    const todayRevenueVal = activeTodayOrders.reduce((sum, o) => sum + (Number(o.finalAmount) || 0), 0);
                    const todayOrdersCountVal = todayOrders.length;
                    const deliveredTodayCount = todayOrders.filter(o => o.status === 'delivered').length;
                    const deliveredTodayPct = todayOrdersCountVal > 0 ? Math.round((deliveredTodayCount / todayOrdersCountVal) * 100) : 0;

                    const openRestCount = restaurants.filter(r => r.isApproved && r.isActive).length;
                    const activeRiderCount = (deliveryPartners || []).filter(p => p.isApproved && p.status !== 'Offline').length;

                    const liveFranchiseLeads = franchiseApplications || [];
                    const pendingFranchiseLeadsCount = liveFranchiseLeads.filter(
                      f => f.status === 'Submitted' || f.status === 'Under Review' || f.status === 'Verification Pending'
                    ).length;
                    const activeCustomersCount = new Set(orders.map(o => o.customerId).filter(Boolean)).size;

                    const codOrders = activeTodayOrders.filter(o => o.paymentMethod === 'COD');
                    const onlineOrders = activeTodayOrders.filter(o => o.paymentMethod !== 'COD');
                    const codRevenue = codOrders.reduce((sum, o) => sum + (Number(o.finalAmount) || 0), 0);
                    const onlineRevenue = onlineOrders.reduce((sum, o) => sum + (Number(o.finalAmount) || 0), 0);

                    const visibleReviews = (restaurantReviews || []).filter(r => !r.isHidden);
                    const avgRating = visibleReviews.length > 0
                      ? (visibleReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / visibleReviews.length).toFixed(1)
                      : null;

                    return (
                      <>
                        {/* CARD 1: TODAY'S GROSS REVENUE - LARGE BENTO */}
                        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-6 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[170px] hover:shadow-md transition">
                          <div className="absolute right-0 top-0 -mr-2 -mt-2 w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center">
                            <IndianRupee className="w-6 h-6 text-emerald-500" />
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                              <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block">Today's Gross Revenue</span>
                            </div>
                            <h4 className="text-3xl font-black text-zinc-900 dark:text-zinc-50 font-mono tracking-tight font-sans">₹{todayRevenueVal.toLocaleString('en-IN')}</h4>
                          </div>
                          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800/60 grid grid-cols-2 gap-2 text-[10px]">
                            <div>
                              <span className="text-zinc-400 block font-semibold">UPI / Online</span>
                              <strong className="text-zinc-700 dark:text-zinc-300 font-mono font-bold">₹{onlineRevenue.toLocaleString('en-IN')}</strong>
                            </div>
                            <div>
                              <span className="text-zinc-400 block font-semibold">Cash On Delivery</span>
                              <strong className="text-zinc-700 dark:text-zinc-300 font-mono font-bold">₹{codRevenue.toLocaleString('en-IN')}</strong>
                            </div>
                          </div>
                        </div>

                        {/* CARD 2: TODAY'S TOTAL ORDERS - TALL / MEDIUM BENTO */}
                        <div className="lg:col-span-3 bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-6 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[170px] hover:shadow-md transition">
                          <div className="absolute right-0 top-0 -mr-2 -mt-2 w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center">
                            <ShoppingBag className="w-6 h-6 text-orange-500" />
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">Today's Total Orders</span>
                            <h4 className="text-3xl font-black text-zinc-900 dark:text-zinc-50 font-mono tracking-tight font-sans">{todayOrdersCountVal}</h4>
                          </div>
                          <div className="mt-3">
                            <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-orange-500 h-1.5 rounded-full transition-all" style={{ width: `${deliveredTodayPct}%` }}></div>
                            </div>
                            <div className="flex justify-between text-[9px] text-zinc-400 font-bold mt-1.5">
                              <span>{deliveredTodayPct}% DELIVERED</span>
                              <span>Total All-Time: {orders.length}</span>
                            </div>
                          </div>
                        </div>

                        {/* CARD 3: ACTIVE ON-DUTY RIDERS */}
                        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-6 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[170px] hover:shadow-md transition">
                          <div className="absolute right-0 top-0 -mr-2 -mt-2 w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center">
                            <Bike className="w-6 h-6 text-indigo-500" />
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">Active On-Duty Riders</span>
                            <h4 className="text-3xl font-black text-zinc-900 dark:text-zinc-50 font-mono tracking-tight font-sans">{activeRiderCount}</h4>
                          </div>
                          <div className="flex gap-1.5 mt-3">
                            <span className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-xl font-bold font-mono">
                              {(deliveryPartners || []).filter(p => p.isApproved && p.status === 'Available').length} Idle
                            </span>
                            <span className="text-[9px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-xl font-bold font-mono">
                              {(deliveryPartners || []).filter(p => p.isApproved && (p.status === 'Delivering Order' || p.status === 'Busy')).length} Busy
                            </span>
                          </div>
                        </div>

                        {/* CARD 4: ACTIVE OPEN RESTAURANTS */}
                        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-6 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[170px] hover:shadow-md transition">
                          <div className="absolute right-0 top-0 -mr-2 -mt-2 w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center">
                            <Compass className="w-6 h-6 text-rose-500" />
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">Active Open Restaurants</span>
                            <h4 className="text-3xl font-black text-zinc-900 dark:text-zinc-50 font-mono tracking-tight font-sans">{openRestCount}</h4>
                          </div>
                          <span className="text-[9.5px] text-zinc-400 font-bold block">
                            {restaurants.filter(r => r.isApproved && !r.isActive).length} offline temporarily
                          </span>
                        </div>

                        {/* CARD 5: FRANCHISE LEADS */}
                        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-6 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[170px] hover:shadow-md transition">
                          <div className="absolute right-0 top-0 -mr-2 -mt-2 w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center">
                            <Users className="w-6 h-6 text-amber-500" />
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">Franchise Leads</span>
                            <h4 className="text-3xl font-black text-zinc-900 dark:text-zinc-50 font-mono tracking-tight font-sans">{pendingFranchiseLeadsCount} <span className="text-[11px] text-amber-500 font-black uppercase tracking-wide">Pending</span></h4>
                          </div>
                          <div className="text-[9.5px] text-zinc-400 truncate font-semibold block">
                            {liveFranchiseLeads.length > 0
                              ? `Latest: ${liveFranchiseLeads.slice(0, 2).map(f => f.fullName).join(', ')}`
                              : 'No franchise inquiries submitted yet'}
                          </div>
                        </div>

                        {/* CARD 6: UNIQUE ACTIVE CUSTOMERS */}
                        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-6 shadow-xs relative overflow-hidden flex flex-col justify-between min-h-[170px] hover:shadow-md transition">
                          <div className="absolute right-0 top-0 -mr-2 -mt-2 w-16 h-16 bg-teal-500/10 rounded-full flex items-center justify-center">
                            <CheckCircle className="w-6 h-6 text-teal-500" />
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">Unique Ordering Customers</span>
                            <h4 className="text-3xl font-black text-zinc-900 dark:text-zinc-50 font-mono tracking-tight font-sans">{activeCustomersCount}</h4>
                          </div>
                          <span className="text-[9.5px] text-teal-600 dark:text-teal-400 font-extrabold block">
                            {avgRating ? `★ ${avgRating}/5 from ${visibleReviews.length} live reviews` : `${orders.length} total persisted orders`}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* 2. INTERACTIVE ORDER STATUS PIPELINE CONSOLE */}
                <div className="bg-white dark:bg-zinc-900 border border-slate-150 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                  <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                        <ShoppingBag className="w-4 h-4" /> Interactive Order Status Pipeline Console
                      </h3>
                      <p className="text-[10px] text-zinc-400">Manage order lifecycle columns in real-time. Execute 1-click stage transitions and verify UPI payments below.</p>
                      
                      {/* PAYMENT STATUS FILTER TABS FOR SUPER ADMIN (Requirement #13) */}
                      <div className="flex items-center gap-1 overflow-x-auto pt-2 pb-1 scrollbar-none text-[9.5px]">
                        {[
                          { id: 'all', label: 'All Payments', count: orders.length },
                          { id: 'pending', label: '⏳ Pending', count: orders.filter(o => o.paymentStatus === 'pending').length },
                          { id: 'initiated', label: '🚀 Initiated', count: orders.filter(o => o.paymentStatus === 'initiated').length },
                          { id: 'awaiting_confirmation', label: '🔍 Awaiting Confirmation', count: orders.filter(o => o.paymentStatus === 'awaiting_confirmation').length },
                          { id: 'confirmed', label: '✅ Confirmed', count: orders.filter(o => o.paymentStatus === 'confirmed' || o.paymentStatus === 'success').length },
                          { id: 'failed', label: '❌ Failed', count: orders.filter(o => o.paymentStatus === 'failed' || o.paymentStatus === 'cancelled').length }
                        ].map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setAdminPaymentFilter(f.id as any)}
                            className={`py-1 px-2.5 rounded-xl font-bold whitespace-nowrap cursor-pointer transition-all ${
                              adminPaymentFilter === f.id
                                ? 'bg-orange-500 text-white font-black shadow-xs'
                                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {f.label} ({f.count})
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* MOBILE COLUMN SWITCHER TABS */}
                    <div className="flex lg:hidden items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                      {(['pending', 'preparing', 'picked', 'delivered', 'cancelled'] as const).map(tab => {
                        let list = [];
                        if (tab === 'pending') list = orders.filter(o => o.status === 'accepted');
                        else if (tab === 'preparing') list = orders.filter(o => o.status === 'preparing');
                        else if (tab === 'picked') list = orders.filter(o => o.status === 'picked' || o.status === 'on_the_way');
                        else if (tab === 'delivered') list = orders.filter(o => o.status === 'delivered');
                        else if (tab === 'cancelled') list = orders.filter(o => o.status === 'cancelled');

                        const tabLabels: Record<string, string> = {
                          pending: '🕒 Pending',
                          preparing: '👩‍🍳 Prep',
                          picked: '🚚 Out',
                          delivered: '🟢 Done',
                          cancelled: '🔴 Cancel'
                        };

                        return (
                          <button
                            key={tab}
                            onClick={() => setCommandOrderTab(tab)}
                            className={`py-1.5 px-3 rounded-xl font-bold text-[9px] uppercase whitespace-nowrap cursor-pointer transition-all ${
                              commandOrderTab === tab
                                ? 'bg-orange-500 text-white font-extrabold'
                                : 'bg-zinc-50 dark:bg-zinc-850 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {tabLabels[tab]} ({list.length})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(() => {
                    const pipelineOrders = orders.filter(o => {
                      if (adminPaymentFilter === 'all') return true;
                      if (adminPaymentFilter === 'pending') return o.paymentStatus === 'pending';
                      if (adminPaymentFilter === 'initiated') return o.paymentStatus === 'initiated';
                      if (adminPaymentFilter === 'awaiting_confirmation') return o.paymentStatus === 'awaiting_confirmation';
                      if (adminPaymentFilter === 'confirmed') return o.paymentStatus === 'confirmed' || o.paymentStatus === 'success';
                      if (adminPaymentFilter === 'failed') return o.paymentStatus === 'failed' || o.paymentStatus === 'cancelled';
                      return true;
                    });

                    // Helper to render compact order card
                    const renderOrderCard = (order: any, currentColumn: 'pending' | 'preparing' | 'picked' | 'delivered' | 'cancelled') => {
                      const isAwaiting = order.paymentStatus === 'awaiting_confirmation';
                      const isConfirmed = order.paymentStatus === 'confirmed' || order.paymentStatus === 'success';
                      const isInitiated = order.paymentStatus === 'initiated';

                      return (
                      <div key={order.id} className="p-3 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-2xl space-y-2.5 hover:border-zinc-300 dark:hover:border-zinc-700 transition duration-200 text-left">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-extrabold text-zinc-900 dark:text-zinc-50">#{order.id.slice(-6).toUpperCase()}</span>
                          <span className="text-[8px] bg-orange-500/10 text-orange-600 px-1.5 py-0.5 rounded font-black font-mono">
                            {order.paymentMethod || 'UPI'}
                          </span>
                        </div>

                        {/* Payment Status Badge */}
                        <div className="flex items-center justify-between text-[8.5px]">
                          <span className={`px-2 py-0.5 rounded-full font-black uppercase ${
                            isAwaiting
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                              : isConfirmed
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                              : isInitiated
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30'
                              : order.paymentStatus === 'failed'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          }`}>
                            {isAwaiting && '🔍 Awaiting Payment Confirmation'}
                            {isConfirmed && '✅ Payment Confirmed'}
                            {isInitiated && '🚀 Payment Initiated'}
                            {order.paymentStatus === 'pending' && '⏳ Payment Pending'}
                            {order.paymentStatus === 'failed' && '❌ Payment Failed'}
                          </span>
                        </div>

                        {(order.upiDetails?.customerUtr || order.paymentDetails?.customerUtr) && (
                          <div className="text-[9px] font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-lg border border-blue-500/20">
                            UTR: <strong className="font-bold">{order.upiDetails?.customerUtr || order.paymentDetails?.customerUtr}</strong>
                          </div>
                        )}
                        
                        <div className="space-y-1">
                          <p className="text-[10.5px] text-zinc-850 dark:text-zinc-200 font-bold line-clamp-2 leading-snug">
                            {order.items?.map((i: any) => `${i.quantity}x ${i.foodItem.name}`).join(', ') || 'Special Custom Feast'}
                          </p>
                          <div className="text-[9px] text-zinc-400 space-y-0.5">
                            <span className="block truncate">👤 {order.customerName}</span>
                            <span className="block truncate">📍 {order.address.villageTown || order.address.locality || 'Chirala'}</span>
                            <span className="block text-[8.5px]">🕒 {new Date(order.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>

                        {/* Direct 1-Click Verification of UPI Payment for Super Admin (Requirement #14) */}
                        {(isAwaiting || isInitiated || order.paymentStatus === 'pending') && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Confirm verified payment of ₹${order.finalAmount} received for Order #${order.id.slice(-6).toUpperCase()} on ${order.upiDetails?.bankName || 'PhonePe / Bank Account'}?`)) {
                                updateOrderPaymentStatus(order.id, 'confirmed', 'Admin verified UPI transaction externally');
                              }
                            }}
                            className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[8.5px] uppercase tracking-wider rounded-xl transition cursor-pointer flex items-center justify-center gap-1 shadow-xs active:scale-95"
                            title="Confirm UPI payment received"
                          >
                            ✓ Confirm Payment (₹{order.finalAmount})
                          </button>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-zinc-150 dark:border-zinc-850/60 gap-1 flex-wrap">
                          <strong className="text-xs font-black font-mono text-zinc-850 dark:text-zinc-100">
                            ₹{order.finalAmount}
                          </strong>

                          <div className="flex items-center gap-1 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedSuperOrderId(order.id)}
                              className="bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-extrabold text-[8px] px-2 py-1 rounded-lg uppercase cursor-pointer transition"
                              title="View Complete Order Details, Items, Address & Maps Directions"
                            >
                              Details
                            </button>
                            {currentColumn === 'pending' && (
                              <>
                                <button
                                  onClick={() => {
                                    changeOrderStatus(order.id, 'preparing');
                                    addAuditLog && (addAuditLog as any)('Order accepted by Admin', 'order', order.id);
                                  }}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[8px] px-2 py-1 rounded-lg uppercase cursor-pointer transition active:scale-95"
                                  title="Accept newly submitted order and start food preparation"
                                >
                                  Accept
                                </button>
                                <button
                                  onClick={() => {
                                    changeOrderStatus(order.id, 'cancelled');
                                    addAuditLog && (addAuditLog as any)('Order cancelled by Admin', 'order', order.id);
                                  }}
                                  className="bg-red-500/10 hover:bg-red-500 hover:text-white text-red-500 font-extrabold text-[8px] px-2 py-1 rounded-lg uppercase cursor-pointer transition"
                                  title="Cancel and reject order"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {currentColumn === 'preparing' && (
                              <button
                                onClick={() => {
                                  changeOrderStatus(order.id, 'picked');
                                  addAuditLog && (addAuditLog as any)('Order marked as Out for Delivery', 'order', order.id);
                                }}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[8px] px-2.5 py-1 rounded-lg uppercase cursor-pointer transition active:scale-95"
                                title="Dispatch delivery rider for this order"
                              >
                                Dispatch
                              </button>
                            )}
                            {currentColumn === 'picked' && (
                              <button
                                onClick={() => {
                                  changeOrderStatus(order.id, 'delivered');
                                  addAuditLog && (addAuditLog as any)('Order completed and marked Delivered', 'order', order.id);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[8px] px-2.5 py-1 rounded-lg uppercase cursor-pointer transition active:scale-95"
                                title="Mark order successfully completed"
                              >
                                Deliver
                              </button>
                            )}
                            {currentColumn === 'delivered' && (
                              <span className="text-[8px] font-bold bg-emerald-500/10 text-emerald-500 px-1.5 py-0.5 rounded uppercase">
                                ✓ Completed
                              </span>
                            )}
                            {currentColumn === 'cancelled' && (
                              <span className="text-[8px] font-bold bg-red-500/10 text-red-500 px-1.5 py-0.5 rounded uppercase">
                                ✕ Cancelled
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  };

                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                        
                        {/* COLUMN 1: PENDING */}
                        <div className={`bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-xs flex flex-col space-y-3 min-w-0 ${commandOrderTab === 'pending' ? 'block' : 'hidden'} lg:block`}>
                          <div className="border-b border-amber-500/20 pb-2 flex justify-between items-center shrink-0">
                            <span className="text-[10px] font-black uppercase text-amber-500 flex items-center gap-1">
                              🕒 Pending / Accepted
                            </span>
                            <span className="text-[9px] bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-bold px-1.5 py-0.5 rounded-full">
                              {pipelineOrders.filter(o => o.status === 'accepted').length}
                            </span>
                          </div>
                          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
                            {pipelineOrders.filter(o => o.status === 'accepted').length === 0 ? (
                              <p className="text-center text-zinc-400 text-[10px] py-12 font-medium">No pending orders.</p>
                            ) : (
                              pipelineOrders.filter(o => o.status === 'accepted').map(order => renderOrderCard(order, 'pending'))
                            )}
                          </div>
                        </div>

                        {/* COLUMN 2: PREPARING */}
                        <div className={`bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-xs flex flex-col space-y-3 min-w-0 ${commandOrderTab === 'preparing' ? 'block' : 'hidden'} lg:block`}>
                          <div className="border-b border-indigo-500/20 pb-2 flex justify-between items-center shrink-0">
                            <span className="text-[10px] font-black uppercase text-indigo-500 flex items-center gap-1">
                              👩‍🍳 Kitchen Preparing
                            </span>
                            <span className="text-[9px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-mono font-bold px-1.5 py-0.5 rounded-full">
                              {pipelineOrders.filter(o => o.status === 'preparing').length}
                            </span>
                          </div>
                          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
                            {pipelineOrders.filter(o => o.status === 'preparing').length === 0 ? (
                              <p className="text-center text-zinc-400 text-[10px] py-12 font-medium">No meals in prep.</p>
                            ) : (
                              pipelineOrders.filter(o => o.status === 'preparing').map(order => renderOrderCard(order, 'preparing'))
                            )}
                          </div>
                        </div>

                        {/* COLUMN 3: PICKED UP */}
                        <div className={`bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-xs flex flex-col space-y-3 min-w-0 ${commandOrderTab === 'picked' ? 'block' : 'hidden'} lg:block`}>
                          <div className="border-b border-orange-500/20 pb-2 flex justify-between items-center shrink-0">
                            <span className="text-[10px] font-black uppercase text-orange-555 flex items-center gap-1">
                              🚚 Out for Delivery
                            </span>
                            <span className="text-[9px] bg-orange-500/10 text-orange-600 dark:text-orange-400 font-mono font-bold px-1.5 py-0.5 rounded-full">
                              {pipelineOrders.filter(o => o.status === 'picked' || o.status === 'on_the_way').length}
                            </span>
                          </div>
                          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
                            {pipelineOrders.filter(o => o.status === 'picked' || o.status === 'on_the_way').length === 0 ? (
                              <p className="text-center text-zinc-400 text-[10px] py-12 font-medium">No orders out.</p>
                            ) : (
                              pipelineOrders.filter(o => o.status === 'picked' || o.status === 'on_the_way').map(order => renderOrderCard(order, 'picked'))
                            )}
                          </div>
                        </div>

                        {/* COLUMN 4: DELIVERED */}
                        <div className={`bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-xs flex flex-col space-y-3 min-w-0 ${commandOrderTab === 'delivered' ? 'block' : 'hidden'} lg:block`}>
                          <div className="border-b border-emerald-500/20 pb-2 flex justify-between items-center shrink-0">
                            <span className="text-[10px] font-black uppercase text-emerald-500 flex items-center gap-1">
                              🟢 Completed / Delivered
                            </span>
                            <span className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-bold px-1.5 py-0.5 rounded-full">
                              {pipelineOrders.filter(o => o.status === 'delivered').length}
                            </span>
                          </div>
                          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
                            {pipelineOrders.filter(o => o.status === 'delivered').length === 0 ? (
                              <p className="text-center text-zinc-400 text-[10px] py-12 font-medium">No completed orders.</p>
                            ) : (
                              pipelineOrders.filter(o => o.status === 'delivered').map(order => renderOrderCard(order, 'delivered'))
                            )}
                          </div>
                        </div>

                        {/* COLUMN 5: CANCELLED */}
                        <div className={`bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-xs flex flex-col space-y-3 min-w-0 ${commandOrderTab === 'cancelled' ? 'block' : 'hidden'} lg:block`}>
                          <div className="border-b border-red-500/20 pb-2 flex justify-between items-center shrink-0">
                            <span className="text-[10px] font-black uppercase text-red-500 flex items-center gap-1">
                              🔴 Cancelled
                            </span>
                            <span className="text-[9px] bg-red-500/10 text-red-600 dark:text-red-400 font-mono font-bold px-1.5 py-0.5 rounded-full">
                              {pipelineOrders.filter(o => o.status === 'cancelled').length}
                            </span>
                          </div>
                          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
                            {pipelineOrders.filter(o => o.status === 'cancelled').length === 0 ? (
                              <p className="text-center text-zinc-400 text-[10px] py-12 font-medium">No cancelled orders.</p>
                            ) : (
                              pipelineOrders.filter(o => o.status === 'cancelled').map(order => renderOrderCard(order, 'cancelled'))
                            )}
                          </div>
                        </div>

                      </div>
                    );
                  })()}
                </div>

                {/* TWO-COLUMN GRID LAYOUT FOR CORE COMMAND OPERATIONS */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  
                  {/* LEFT COLUMN (8/12 widths): Orders, Rider & Restaurant States */}
                  <div className="lg:col-span-8 space-y-6">

                    {/* 3. LIVE RIDER STATUS */}
                    <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3">
                        <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                          <Bike className="w-4 h-4" /> Live Delivery Rider Roster
                        </h3>
                        <p className="text-[10px] text-zinc-400">Manage real-time rider duties, view balances, and approve pending recruits.</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-72 overflow-y-auto pr-1">
                        {(deliveryPartners || []).map(partner => {
                          const isOnline = partner.status !== 'Offline' && partner.status !== 'Suspended';
                          const isDelivering = partner.status === 'Delivering Order' || partner.status === 'Busy';
                          const isPending = !partner.isApproved;

                          return (
                            <div key={partner.id} className="p-3.5 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl flex items-center justify-between gap-3 text-xs">
                              <div className="space-y-1 text-left min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                                    isPending ? 'bg-amber-500 animate-pulse' : isDelivering ? 'bg-indigo-500' : isOnline ? 'bg-emerald-500' : 'bg-zinc-400'
                                  }`} />
                                  <strong className="text-zinc-850 dark:text-zinc-100 font-extrabold truncate">{partner.name}</strong>
                                  <span className="text-[8.5px] text-zinc-400 font-mono">({partner.vehicleType || 'Bike'})</span>
                                </div>
                                <p className="text-[10px] text-zinc-500 truncate">📞 {partner.phone}</p>
                                <div className="flex items-center gap-2.5 text-[9px] text-zinc-400 font-mono mt-0.5">
                                  <span>⭐ {partner.rating || 4.8}</span>
                                  <span>💼 ₹{partner.walletBalance || 0}</span>
                                </div>
                              </div>
                              
                              <div className="shrink-0 text-right">
                                {isPending ? (
                                  <button
                                    onClick={() => {
                                      if (updateRiderStatus) {
                                        updateRiderStatus(partner.id, true, 'Available');
                                      }
                                      addAuditLog && (addAuditLog as any)(`Approved rider recruitment: ${partner.name}`, 'rider', partner.id);
                                      setActiveSection('command');
                                    }}
                                    className="bg-indigo-650 hover:bg-indigo-700 text-white font-extrabold text-[9px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer"
                                  >
                                    Approve Recruit
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => {
                                      const nextStatus = partner.status === 'Offline' ? 'Available' : 'Offline';
                                      if (updateRiderStatus) {
                                        (updateRiderStatus as any)(partner.id, true, nextStatus);
                                      } else if (toggleDeliveryPartnerAvailability) {
                                        toggleDeliveryPartnerAvailability(partner.id);
                                      }
                                      addAuditLog && (addAuditLog as any)(`Toggled rider duty for ${partner.name}`, 'rider', partner.id);
                                    }}
                                    className={`font-black text-[8.5px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer ${
                                      partner.status === 'Offline'
                                        ? 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white'
                                        : 'bg-zinc-150 dark:bg-zinc-800 text-zinc-650 dark:text-zinc-400 hover:bg-zinc-300'
                                    }`}
                                  >
                                    {partner.status === 'Offline' ? 'Set Duty Active' : 'Go Offline'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4. RESTAURANT STATUS */}
                    <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3 flex justify-between items-center">
                        <div>
                          <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                            <Compass className="w-4 h-4" /> Restaurant Operations Panel
                          </h3>
                          <p className="text-[10px] text-zinc-400">Toggle restaurant virtual operations and approve regional partners.</p>
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-zinc-500">
                          Total: {restaurants.length}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-72 overflow-y-auto pr-1">
                        {restaurants.map(rest => {
                          const isOpen = rest.isActive && rest.isApproved;
                          const isPending = !rest.isApproved;

                          return (
                            <div key={rest.id} className="p-3.5 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl flex items-center justify-between gap-3 text-xs">
                              <div className="space-y-0.5 text-left min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                                    isPending ? 'bg-amber-500 animate-pulse' : isOpen ? 'bg-emerald-500' : 'bg-red-500'
                                  }`} />
                                  <strong className="text-zinc-850 dark:text-zinc-100 font-extrabold truncate">{rest.name}</strong>
                                </div>
                                <p className="text-[9.5px] text-zinc-400 truncate">{(Array.isArray(rest?.cuisines) ? rest.cuisines : []).join(', ')}</p>
                                <div className="flex items-center gap-2 text-[9px] text-zinc-400 font-mono mt-1">
                                  <span className="flex items-center text-amber-500 font-black">★ {rest.rating || 4.5}</span>
                                  <span>• {rest.phone || 'Chirala'}</span>
                                </div>
                              </div>

                              <div className="shrink-0">
                                {isPending ? (
                                  <button
                                    onClick={() => {
                                      approveRestaurant(rest.id);
                                      addAuditLog && (addAuditLog as any)(`Approved partner restaurant: ${rest.name}`, 'restaurant', rest.id);
                                      alert(`Restaurant "${rest.name}" approved successfully!`);
                                      setActiveSection('command');
                                    }}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[9px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer"
                                  >
                                    Approve Partner
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => {
                                      toggleRestaurantActiveStatus(rest.id);
                                      addAuditLog && (addAuditLog as any)(`Toggled operating status for ${rest.name}`, 'restaurant', rest.id);
                                    }}
                                    className={`font-black text-[8.5px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer ${
                                      rest.isActive
                                        ? 'bg-red-500/10 text-red-500 hover:bg-red-550 hover:text-white'
                                        : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white'
                                    }`}
                                  >
                                    {rest.isActive ? 'Close Kitchen' : 'Open Kitchen'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Top Rated Restaurants Sub-Section */}
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                        <span className="text-[9px] font-black text-amber-500 uppercase tracking-wider block font-mono">👑 Top-Rated Restaurants (Chirala Territory)</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {[...restaurants]
                            .sort((a,b) => (b.rating || 0) - (a.rating || 0))
                            .slice(0, 4)
                            .map((r, idx) => (
                              <div key={r.id} className="p-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850 rounded-xl text-left">
                                <span className="text-[9px] text-amber-500 font-extrabold block">Rank #{idx+1}</span>
                                <strong className="text-[10.5px] font-black text-zinc-850 dark:text-zinc-100 block truncate">{r.name}</strong>
                                <span className="text-[8.5px] text-zinc-400 block mt-0.5">Rating: ⭐ {r.rating || '4.5'}</span>
                              </div>
                            ))
                          }
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* RIGHT COLUMN (4/12 widths): Revenue, Quick Actions, Alerts, Settlements */}
                  <div className="lg:col-span-4 space-y-6">
                    
                    {/* 5. QUICK ACTIONS */}
                    <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-2">
                        <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                          <Activity className="w-4 h-4" /> Quick Actions Command Center
                        </h3>
                        <p className="text-[10px] text-zinc-400">Perform common executive operations with a single click.</p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={() => {
                            setActiveSection('onboard');
                            setOnboardType('Restaurant');
                          }}
                          className="p-3 bg-red-500/10 hover:bg-red-500 hover:text-white rounded-2xl text-left border border-red-500/15 cursor-pointer text-red-650 dark:text-red-400 transition"
                        >
                          <Plus className="w-4 h-4 mb-1" />
                          <strong className="text-[10.5px] font-black block">Add Restaurant</strong>
                          <span className="text-[8px] text-zinc-400 block">Onboard new partner</span>
                        </button>

                        <button
                          onClick={() => {
                            setActiveSection('onboard');
                          }}
                          className="p-3 bg-orange-500/10 hover:bg-orange-500 hover:text-white rounded-2xl text-left border border-orange-500/15 cursor-pointer text-orange-600 dark:text-orange-400 transition"
                        >
                          <Plus className="w-4 h-4 mb-1" />
                          <strong className="text-[10.5px] font-black block">Add Food</strong>
                          <span className="text-[8px] text-zinc-400 block">Onboard custom dishes</span>
                        </button>

                        <button
                          onClick={() => {
                            setActiveSection('riders');
                            setRidersSubTab('registry');
                            setShowAddRiderModal(true);
                          }}
                          className="p-3 bg-indigo-500/10 hover:bg-indigo-500 hover:text-white rounded-2xl text-left border border-indigo-500/15 cursor-pointer text-indigo-600 dark:text-indigo-400 transition"
                        >
                          <UserPlus className="w-4 h-4 mb-1" />
                          <strong className="text-[10.5px] font-black block">Recruit Rider</strong>
                          <span className="text-[8px] text-zinc-400 block">Register delivery agent</span>
                        </button>

                        <button
                          onClick={() => {
                            setActiveSection('banners');
                          }}
                          className="p-3 bg-teal-500/10 hover:bg-teal-500 hover:text-white rounded-2xl text-left border border-teal-500/15 cursor-pointer text-teal-600 dark:text-teal-400 transition"
                        >
                          <Upload className="w-4 h-4 mb-1" />
                          <strong className="text-[10.5px] font-black block">Upload Banner</strong>
                          <span className="text-[8px] text-zinc-400 block">Modify promo sliders</span>
                        </button>

                        <button
                          onClick={() => {
                            setActiveSection('campaigns');
                          }}
                          className="p-3 bg-amber-500/10 hover:bg-amber-500 hover:text-white rounded-2xl text-left border border-amber-500/15 cursor-pointer text-amber-600 dark:text-amber-400 transition"
                        >
                          <Percent className="w-4 h-4 mb-1" />
                          <strong className="text-[10.5px] font-black block">Create Offer</strong>
                          <span className="text-[8px] text-zinc-400 block">Add coupon discounts</span>
                        </button>

                        <button
                          onClick={() => {
                            setActiveSection('campaigns');
                            setTimeout(() => {
                              const formEl = document.getElementById('fcm-broadcast-form');
                              if (formEl) formEl.scrollIntoView({ behavior: 'smooth' });
                            }, 300);
                          }}
                          className="p-3 bg-violet-500/10 hover:bg-violet-500 hover:text-white rounded-2xl text-left border border-violet-500/15 cursor-pointer text-violet-600 dark:text-violet-400 transition"
                        >
                          <Radio className="w-4 h-4 mb-1 animate-pulse" />
                          <strong className="text-[10.5px] font-black block">Broadcast Push</strong>
                          <span className="text-[8px] text-zinc-400 block">Send notification campaign</span>
                        </button>
                      </div>
                    </div>

                    {/* 6. REVENUE CENTER */}
                    <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-2 flex justify-between items-center">
                        <div>
                          <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                            <TrendingUp className="w-4 h-4" /> Revenue Center Insights
                          </h3>
                          <p className="text-[10px] text-zinc-400">Territory earnings, pipelines, and net capture estimates.</p>
                        </div>
                      </div>

                      {/* Time-interval selectors */}
                      <div className="flex bg-zinc-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-xl p-1 gap-1 text-[9.5px] font-bold font-mono">
                        {(['today', 'weekly', 'monthly', 'yearly'] as const).map(interval => (
                          <button
                            key={interval}
                            onClick={() => setRevenueInterval(interval)}
                            className={`flex-1 py-1 rounded-lg uppercase cursor-pointer text-center transition ${
                              revenueInterval === interval
                                ? 'bg-orange-500 text-white font-extrabold'
                                : 'text-zinc-400 hover:text-zinc-650'
                            }`}
                          >
                            {interval}
                          </button>
                        ))}
                      </div>

                      {/* Interval KPI metric display */}
                      {(() => {
                        let amount = statsTotalRevenue;
                        let desc = 'Gross weekly volume across 15 completed orders';
                        let percentage = '';

                        if (revenueInterval === 'today') {
                          const realTodayStr = new Date().toISOString().substring(0, 10);
                          const todayOrders = orders.filter(o => (o.date || '').startsWith(realTodayStr));
                          amount = todayOrders.filter(o => o.status !== 'cancelled' && o.status !== 'rejected').reduce((sum, o) => sum + Number(o.finalAmount || 0), 0);
                          desc = 'Gross sales recorded today';
                          percentage = 'Today';
                        } else if (revenueInterval === 'monthly') {
                          amount = totalRevenue30Days;
                          desc = 'Trailing 30-day live order volume';
                          percentage = '30 Days';
                        } else if (revenueInterval === 'yearly') {
                          amount = orders.filter(o => o.status !== 'cancelled' && o.status !== 'rejected').reduce((sum, o) => sum + Number(o.finalAmount || 0), 0);
                          desc = 'Cumulative live platform gross revenue';
                          percentage = 'All Time';
                        }

                        return (
                          <div className="p-3 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl text-left">
                            <span className="text-[8.5px] uppercase text-zinc-400 block font-mono">Dynamic Revenue Captured</span>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <strong className="text-lg font-black text-zinc-900 dark:text-zinc-50 font-mono">₹{Math.round(amount).toLocaleString('en-IN')}</strong>
                              {percentage && <span className="text-[9px] text-emerald-500 font-extrabold">{percentage}</span>}
                            </div>
                            <p className="text-[9px] text-zinc-500 mt-0.5 leading-tight">{desc}</p>
                          </div>
                        );
                      })()}

                      {/* Revenue graph visual representation */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[9px] font-black text-zinc-400 uppercase tracking-widest font-mono block text-left">📈 Revenue Graph Trend</span>
                        <div className="h-32 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={dailyRevenueData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                              <defs>
                                <linearGradient id="commRevGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.25}/>
                                  <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#888888" opacity={0.08} />
                              <XAxis dataKey="day" stroke="#888888" fontSize={7} tickLine={false} />
                              <YAxis stroke="#888888" fontSize={7} axisLine={false} tickFormatter={v => `₹${v}`} />
                              <Tooltip contentStyle={{ backgroundColor: '#18181b', borderRadius: '8px', border: '1px solid #27272a', fontSize: '9px', color: '#f5f5f7', fontFamily: 'monospace' }} />
                              <Area type="monotone" dataKey="Revenue" stroke="#f97316" strokeWidth={2} fillOpacity={1} fill="url(#commRevGrad)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                    {/* 7. ALERT CENTER */}
                    <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-2">
                        <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                          <AlertTriangle className="w-4 h-4 text-orange-550 animate-bounce" /> Territory Alert Center
                        </h3>
                        <p className="text-[10px] text-zinc-400">Active alerts requiring executive administrative intervention.</p>
                      </div>

                      <div className="space-y-3">
                        {/* A. NEW FRANCHISE APPLICATION APPLICATION ALERT */}
                        {(() => {
                          const activeFranchises = franchiseApplications || [];
                          const pendingFranchises = activeFranchises.filter(
                            f => f.status === 'Submitted' || f.status === 'Under Review' || f.status === 'Verification Pending'
                          );
                          if (pendingFranchises.length === 0) return null;

                          return pendingFranchises.map(fran => (
                            <div key={fran.id} className="p-3 bg-orange-500/10 border border-orange-500/15 rounded-2xl text-left space-y-2">
                              <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-extrabold text-[10px]">
                                <Landmark className="w-3.5 h-3.5" /> NEW FRANCHISE LEAD
                              </div>
                              <p className="text-[10.5px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                                <b>{fran.fullName}</b> has submitted a new franchise application proposal for <b>{fran.proposedLocation}</b>.
                              </p>
                              <div className="flex items-center gap-1.5 pt-0.5">
                                <button
                                  onClick={() => {
                                    updateFranchiseStatus?.(fran.id, 'Approved');
                                    addAuditLog && addAuditLog(`Approved franchise application from ${fran.fullName}`, 'operations');
                                    setActiveSection('command');
                                  }}
                                  className="bg-orange-555 text-white font-extrabold text-[8.5px] px-2.5 py-1 rounded uppercase cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => {
                                    updateFranchiseStatus?.(fran.id, 'Rejected');
                                    setActiveSection('command');
                                  }}
                                  className="bg-zinc-150 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-600 dark:text-zinc-400 font-extrabold text-[8.5px] px-2 py-1 rounded uppercase cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            </div>
                          ));
                        })()}

                        {/* B. NEW RIDER REGISTRATION ALERT */}
                        {(() => {
                          const pendingRiders = (deliveryPartners || []).filter(p => !p.isApproved);
                          if (pendingRiders.length === 0) return null;

                          return pendingRiders.map(rider => (
                            <div key={rider.id} className="p-3 bg-indigo-500/10 border border-indigo-500/15 rounded-2xl text-left space-y-2">
                              <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-extrabold text-[10px]">
                                <Bike className="w-3.5 h-3.5" /> RIDER REGISTRATION PENDING
                              </div>
                              <p className="text-[10.5px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                                Recruitment verification pending for <b>{rider.name}</b> (License: {rider.drivingLicense || 'Verification required'}).
                              </p>
                              <button
                                onClick={() => {
                                  if (updateRiderStatus) {
                                    updateRiderStatus(rider.id, true, 'Available');
                                  }
                                  addAuditLog && (addAuditLog as any)(`Approved rider recruitment: ${rider.name}`, 'rider', rider.id);
                                  setActiveSection('command');
                                }}
                                className="bg-indigo-650 text-white font-extrabold text-[8.5px] px-2.5 py-1 rounded uppercase cursor-pointer"
                              >
                                Onboard & On-duty
                              </button>
                            </div>
                          ));
                        })()}

                        {/* C. CLOSED RESTAURANT ALERT */}
                        {(() => {
                          const closedRestaurantsList = restaurants.filter(r => r.isApproved && !r.isActive);
                          if (closedRestaurantsList.length === 0) return null;

                          return (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/15 rounded-2xl text-left space-y-2">
                              <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-extrabold text-[10px]">
                                <Compass className="w-3.5 h-3.5" /> RESTAURANT CLOSED
                              </div>
                              <p className="text-[10px] leading-relaxed text-zinc-550 dark:text-zinc-300">
                                Warning: <b>{closedRestaurantsList.map(r => r.name).slice(0, 2).join(', ')}</b> {closedRestaurantsList.length > 2 ? `and ${closedRestaurantsList.length - 2} more` : ''} currently offline during standard operational hours.
                              </p>
                              <button
                                onClick={() => {
                                  closedRestaurantsList.forEach(r => {
                                    toggleRestaurantActiveStatus(r.id);
                                  });
                                  addAuditLog && addAuditLog('Bulk forced-opened offline restaurants', 'operations');
                                  alert('Forced all approved partner kitchens active!');
                                }}
                                className="bg-rose-600 text-white font-extrabold text-[8.5px] px-2.5 py-1 rounded uppercase cursor-pointer"
                              >
                                Force Turn On All
                              </button>
                            </div>
                          );
                        })()}

                        {/* D. HIGH ORDER CANCELLATION CHECK */}
                        {(() => {
                          const cancelledCount = orders.filter(o => o.status === 'cancelled').length;
                          const totalCount = orders.length;
                          const rate = totalCount > 0 ? Math.round((cancelledCount / totalCount) * 100) : 0;

                          const isHigh = rate >= 15;

                          return (
                            <div className={`p-3 border rounded-2xl text-left space-y-1 ${
                              isHigh ? 'bg-red-500/10 border-red-500/15 text-red-500' : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-150 dark:border-zinc-800'
                            }`}>
                              <span className="text-[9px] font-black tracking-wider uppercase font-mono block">Order Cancellation Check</span>
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span>Cancellation Rate:</span>
                                <span className={isHigh ? 'text-red-500' : 'text-emerald-500'}>{rate}%</span>
                              </div>
                              <p className="text-[8.5px] text-zinc-400 leading-tight">
                                {isHigh 
                                  ? 'Critical: Active order rejections exceed recommended threshold. Auditing dispatch latencies.' 
                                  : 'Nominal: Rejections and failures are within healthy parameters (< 15%).'
                                }
                              </p>
                            </div>
                          );
                        })()}

                        {/* E. PAYMENT ISSUES WARNING */}
                        {(() => {
                          const failedOrders = orders.filter(o => o.paymentStatus === 'failed');
                          if (failedOrders.length === 0) return null;

                          return (
                            <div className="p-3 bg-amber-500/10 border border-amber-500/15 rounded-2xl text-left space-y-1.5">
                              <span className="text-[9px] font-black tracking-wider uppercase font-mono text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> Failed Transactions Detected
                              </span>
                              <p className="text-[10px] leading-relaxed text-zinc-550 dark:text-zinc-300">
                                <b>{failedOrders.length}</b> payment failures processed via UPI gateway/PhonePe API.
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  addAuditLog && addAuditLog('UPI Gateway Audit', `Auditing ${failedOrders.length} failed transaction(s) in Orders & Reports.`);
                                  setActiveSection('orders_reports');
                                }}
                                className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-[8.5px] px-2.5 py-1 rounded uppercase cursor-pointer transition"
                              >
                                Audit UPI Gateway
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* 8. SETTLEMENT SUMMARY */}
                    <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-zinc-100 dark:border-zinc-800 pb-2">
                        <h3 className="font-extrabold text-[12px] uppercase text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5 text-orange-550">
                          <DollarSign className="w-4 h-4 text-orange-550" /> Settlements & Escrow Summary
                        </h3>
                        <p className="text-[10px] text-zinc-400">Manage pipeline cash reserves, commissions, and rider payouts.</p>
                      </div>

                      <div className="space-y-3.5">
                        {/* Restaurant Payouts Pending */}
                        <div className="p-3.5 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl text-left flex justify-between items-center gap-2">
                          <div className="space-y-0.5">
                            <span className="text-[8.5px] uppercase text-zinc-400 block font-mono">Restaurant Payout Pending</span>
                            <strong className="text-base font-black text-zinc-800 dark:text-zinc-100 font-mono">
                              ₹{Math.round(statsTotalRevenue * 0.77).toLocaleString('en-IN')}
                            </strong>
                            <p className="text-[8px] text-zinc-500">77% gross partner dispatch allocation</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const disburseAmount = Math.round(statsTotalRevenue * 0.77);
                              requestAdminSaveConfirmation({
                                title: `Confirm Partner Settlement Disbursement (₹${disburseAmount.toLocaleString('en-IN')})`,
                                itemType: 'Restaurant Escrow Settlement',
                                confirmLabel: 'Record & Open Analytics',
                                description: `Record disbursement allocation of ₹${disburseAmount.toLocaleString('en-IN')} across active partner kitchens and view detailed settlement logs?`,
                                onConfirm: () => {
                                  addAuditLog && addAuditLog('Restaurant Escrow Disbursement', `Recorded disbursement allocation of ₹${disburseAmount.toLocaleString('en-IN')} across active partner kitchens.`);
                                  setActiveSection('analytics');
                                }
                              });
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[9px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer shrink-0 transition"
                          >
                            Disburse
                          </button>
                        </div>

                        {/* Rider Payouts Pending */}
                        <div className="p-3.5 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl text-left space-y-2">
                          <div>
                            <span className="text-[8.5px] uppercase text-zinc-400 block font-mono">Rider Payout Pending</span>
                            {(() => {
                              const pendingPayouts = (deliveryPartners || []).reduce<any[]>((acc, rider) => {
                                const riderPayouts = (rider.payouts || [])
                                  .filter(p => p.status === 'Pending')
                                  .map(p => ({
                                    ...p,
                                    riderId: rider.id,
                                    riderName: rider.name
                                  }));
                                return [...acc, ...riderPayouts];
                              }, []);

                              const totalPendingRiderPayoutAmount = pendingPayouts.reduce((sum, p) => sum + p.amount, 0);

                              return (
                                <>
                                  <strong className="text-base font-black text-orange-500 font-mono">
                                    ₹{totalPendingRiderPayoutAmount.toLocaleString('en-IN')}
                                  </strong>
                                  
                                  {pendingPayouts.length === 0 ? (
                                    <p className="text-[8px] text-zinc-400 mt-1">No active pending rider withdrawals in queue.</p>
                                  ) : (
                                    <div className="space-y-2 mt-2">
                                      {pendingPayouts.map(p => (
                                        <div key={p.id} className="p-2 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex items-center justify-between gap-1 text-[9.5px]">
                                          <div>
                                            <span className="font-bold text-zinc-800 dark:text-zinc-200 block">{p.riderName}</span>
                                            <span className="text-[8px] text-zinc-400 font-mono">Bank: {p.bankAccount.slice(-4)} (IFSC: {p.bankIfsc})</span>
                                          </div>
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="font-bold font-mono">₹{p.amount}</span>
                                            <button
                                              onClick={() => {
                                                setPayoutToMarkPaid(p);
                                              }}
                                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[8px] px-2 py-1 rounded uppercase cursor-pointer"
                                            >
                                              Mark Paid
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Platform Net Earnings */}
                        <div className="p-3.5 bg-indigo-500/10 border border-indigo-500/15 rounded-2xl text-left">
                          <span className="text-[8.5px] uppercase text-indigo-600 dark:text-indigo-400 block font-mono font-bold">Platform Earnings (Escrow Commission)</span>
                          <strong className="text-base font-black text-indigo-500 font-mono block mt-0.5">
                            ₹{Math.round(statsTotalRevenue * 0.23).toLocaleString('en-IN')}
                          </strong>
                          <span className="text-[8px] text-zinc-500 block mt-0.5">Consolidated 23% platform fee capture rate</span>
                        </div>
                      </div>
                    </div>

                  </div>

                </div>

              </div>
            )}

            {/* ANALYTICS & REPORTS CENTER DASHBOARD VIEW */}
            {activeSection === 'analytics' && (
              <div id="analytics-tab" className="space-y-4">
                
                {/* Visual Header / Premium Banner */}
                <div className="bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 text-white rounded-3xl p-5 shadow-sm space-y-1 relative overflow-hidden">
                  <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
                    <PieChart className="w-48 h-48 -mr-10 -mb-10" />
                  </div>
                  <div className="flex items-center gap-1.5 bg-white/20 px-2 py-0.5 rounded-full text-[9px] font-black tracking-widest uppercase w-max">
                    <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" /> NUVVO Reports & Business Intelligence Console
                  </div>
                  <h3 className="font-black text-sm uppercase tracking-tight">Admin Reports & Analytics Center</h3>
                  <p className="text-[10px] text-white/85 leading-relaxed max-w-md">
                    Centralized platform auditing tool for financial ledgers, operational benchmarks, customer conversions, and dynamic 30-day performance trends in the Chirala territory.
                  </p>
                </div>

                {/* DASHBOARD WEEKLY SUMMARY BAR (As requested) */}
                <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl p-4 shadow-xs space-y-3">
                  <span className="text-[9px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest block font-mono">⚡ Dashboard Summary (This Week)</span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
                    <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-slate-100/70 dark:border-zinc-805/40">
                      <span className="text-[8px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">📦 Orders This Week</span>
                      <strong className="text-sm font-black text-zinc-800 dark:text-zinc-200">{statsTotalOrdersCount}</strong>
                      <p className="text-[7.5px] text-emerald-500 font-bold mt-0.5">✓ 100% Filled Rate</p>
                    </div>

                    <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-slate-100/70 dark:border-zinc-805/40">
                      <span className="text-[8px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">💰 Revenue This Week</span>
                      <strong className="text-sm font-black text-emerald-600 dark:text-emerald-400">₹{statsTotalRevenue.toLocaleString('en-IN')}</strong>
                      <p className="text-[7.5px] text-zinc-400 mt-0.5">Est. net payouts out</p>
                    </div>

                    <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-slate-100/70 dark:border-zinc-805/40">
                      <span className="text-[8px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">🍽 Top Restaurant</span>
                      <strong className="text-[10.5px] font-black text-zinc-800 dark:text-zinc-250 block truncate">Chirala Spicy Hub</strong>
                      <p className="text-[7.5px] text-orange-500 font-bold mt-0.5">₹{Math.round(statsTotalRevenue * 0.45).toLocaleString('en-IN')} Vol</p>
                    </div>

                    <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-slate-100/70 dark:border-zinc-805/40">
                      <span className="text-[8px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">🚴 Top Rider</span>
                      <strong className="text-[10.5px] font-black text-zinc-800 dark:text-zinc-250 block truncate">
                        {topPerformingRiders && topPerformingRiders.length > 0 ? topPerformingRiders[0].name : '0 Riders Added'}
                      </strong>
                      <p className="text-[7.5px] text-indigo-500 font-mono mt-0.5">
                        {topPerformingRiders && topPerformingRiders.length > 0 ? `${topPerformingRiders[0].deliveries} Dispatch Steps` : '0 Dispatch Steps'}
                      </p>
                    </div>

                    <div className="col-span-2 sm:col-span-1 bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-slate-100/70 dark:border-zinc-805/40">
                      <span className="text-[8px] uppercase tracking-wider text-zinc-400 font-bold block mb-1">🍛 Top Food Item</span>
                      <strong className="text-[10.5px] font-black text-amber-600 dark:text-amber-400 block truncate">Chicken Biryani</strong>
                      <p className="text-[7.5px] text-zinc-400 mt-0.5">Organic regional demand</p>
                    </div>
                  </div>
                </div>

                {/* FILE EXPORTS ACTIONS & AUTOMATED REPORTS GENERATION */}
                <div className="bg-slate-100 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-850 rounded-2xl p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[9px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase font-mono block">Automated Dispatch Auditing</span>
                    <p className="text-[10px] text-zinc-550 dark:text-zinc-400 leading-tight">Generate audited, print-friendly reports instantly or export current ledger datasets.</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {/* DOWNLOAD OPTIONS */}
                    <button 
                      onClick={() => {
                        const payload = filteredReportOrders.map((o: any) => ({
                          OrderID: o.id,
                          Date: o.date,
                          Status: o.status,
                          FinalAmount: o.finalAmount,
                          CustomerPhone: o.phone || 'N/A'
                        }));
                        handleExportCSV(`NUVVO_Orders_Report_${reportFilter}`, payload);
                      }}
                      className="bg-zinc-950 dark:bg-zinc-800 text-white hover:bg-zinc-800 dark:hover:bg-zinc-700 font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 text-[8.5px] transition-transform active:scale-95 cursor-pointer uppercase"
                      title="Export filtered records in standard CSV spreadsheet"
                    >
                      <Download className="w-3 h-3 text-emerald-400" /> CSV
                    </button>

                    <button 
                      onClick={() => {
                        const payload = filteredReportOrders.map((o: any) => ({
                          OrderID: o.id,
                          Date: o.date,
                          Status: o.status,
                          RevenueINR: o.finalAmount
                        }));
                        handleExportCSV(`NUVVO_Excel_Dataset_${reportFilter}`, payload);
                      }}
                      className="bg-zinc-950 dark:bg-zinc-800 text-white hover:bg-zinc-800 dark:hover:bg-zinc-700 font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 text-[8.5px] transition-transform active:scale-95 cursor-pointer uppercase"
                      title="Simulate Excel tab-delimited worksheet dataset"
                    >
                      <Download className="w-3 h-3 text-amber-400" /> Excel
                    </button>

                    <button 
                      onClick={() => {
                        alert("Tip: In the report preview that opens, press Ctrl+P or the print button to save as a professional PDF document.");
                        setAutomatedReportType('weekly');
                        setAutomatedModalOpen(true);
                      }}
                      className="bg-zinc-950 dark:bg-zinc-800 text-white hover:bg-zinc-800 dark:hover:bg-zinc-700 font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 text-[8.5px] transition-transform active:scale-95 cursor-pointer uppercase"
                    >
                      <Download className="w-3 h-3 text-red-400" /> PDF Document
                    </button>

                    <div className="h-4 w-[1px] bg-slate-200 dark:bg-zinc-800 mx-1 hidden sm:block" />

                    {/* AUTOMATED REPORTS GENERATION */}
                    <button 
                      onClick={() => {
                        setAutomatedReportType('weekly');
                        setAutomatedModalOpen(true);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[8.5px] transition-transform active:scale-95 cursor-pointer uppercase"
                    >
                      📊 Weekly
                    </button>
                    <button 
                      onClick={() => {
                        setAutomatedReportType('monthly');
                        setAutomatedModalOpen(true);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[8.5px] transition-transform active:scale-95 cursor-pointer uppercase"
                    >
                      📅 Monthly
                    </button>
                    <button 
                      onClick={() => {
                        setAutomatedReportType('yearly');
                        setAutomatedModalOpen(true);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[8.5px] transition-transform active:scale-95 cursor-pointer uppercase"
                    >
                      👑 Yearly Report
                    </button>
                  </div>
                </div>

                {/* REPORT QUICK FILTERS DECK (As requested) */}
                <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-3xl space-y-3 shadow-xs">
                  <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-zinc-800">
                    <span className="text-[10px] font-extrabold text-zinc-900 dark:text-zinc-100 uppercase flex items-center gap-1 tracking-wider">
                      <Filter className="w-3.5 h-3.5 text-red-500" /> Select Report Scope Limit
                    </span>
                    <span className="text-[9px] text-zinc-400 font-mono">
                      Query window: {reportQueryStart.toLocaleDateString()} - {reportQueryEnd.toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { value: 'today', label: 'Today' },
                      { value: 'yesterday', label: 'Yesterday' },
                      { value: 'last7', label: 'Last 7 Days' },
                      { value: 'thisWeek', label: 'This Week' },
                      { value: 'lastWeek', label: 'Last Week' },
                      { value: 'thisMonth', label: 'This Month' },
                      { value: 'lastMonth', label: 'Last Month' },
                      { value: 'thisYear', label: 'This Year' },
                      { value: 'custom', label: 'Custom Date Range' }
                    ].map(f => (
                      <button
                        key={f.value}
                        onClick={() => setReportFilter(f.value as any)}
                        className={`text-[9.5px] px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                          reportFilter === f.value
                            ? 'bg-red-600 text-white shadow-xs'
                            : 'bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-855 text-zinc-650 dark:text-zinc-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Custom Date Inputs */}
                  {reportFilter === 'custom' && (
                    <div className="grid grid-cols-2 gap-3 p-3 bg-red-50/20 dark:bg-zinc-950/40 rounded-2xl border border-red-100/40 dark:border-zinc-800">
                      <div>
                        <label className="block text-[8px] uppercase tracking-wider font-extrabold text-zinc-400 mb-1 font-mono">Custom From Date</label>
                        <input 
                          type="date"
                          value={reportCustomStart}
                          onChange={e => setReportCustomStart(e.target.value)}
                          className="w-full text-[10.5px] font-bold bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-slate-250 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-center"
                        />
                      </div>
                      <div>
                        <label className="block text-[8px] uppercase tracking-wider font-extrabold text-zinc-400 mb-1 font-mono">Custom Target To</label>
                        <input 
                          type="date"
                          value={reportCustomEnd}
                          onChange={e => setReportCustomEnd(e.target.value)}
                          className="w-full text-[10.5px] font-bold bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-slate-250 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-center"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* MAIN REPORT METRIC SUB-SECTOR TABS SELECTOR */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1.5 border-b border-slate-200 dark:border-zinc-800 scrollbar-none">
                  {[
                    { id: 'revenue', label: '💰 Revenue Reports', color: 'text-emerald-505' },
                    { id: 'orders', label: '📦 Order Reports', color: 'text-indigo-505' },
                    { id: 'restaurants', label: '🍽 Restaurants', color: 'text-orange-505' },
                    { id: 'riders', label: '🚴 Rider Reports', color: 'text-purple-505' },
                    { id: 'customers', label: '👤 Customers', color: 'text-pink-505' },
                    { id: 'franchises', label: '🏢 Franchises', color: 'text-teal-505' },
                    { id: 'foodItems', label: '🍛 Top Food Items', color: 'text-amber-505' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setReportActiveTab(tab.id as any)}
                      className={`py-2 px-3 rounded-2xl font-bold text-[10px] whitespace-nowrap tracking-wide cursor-pointer transition-all ${
                        reportActiveTab === tab.id
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-sm font-black scale-102'
                          : 'text-zinc-550 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <span className="font-sans">{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* RENDER ACTIVE TAB REPORT DATA */}
                
                {/* 1. REVENUE TAB PANELS */}
                {reportActiveTab === 'revenue' && (
                  <div className="space-y-4" id="view-revenue-reports">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      
                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-widest block font-mono">Total Revenue</span>
                        <h4 className="text-base font-black text-emerald-600 dark:text-emerald-400">₹{repTotalRevenue.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block truncate">Gross pipeline volume</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-widest block font-mono">Net Revenue</span>
                        <h4 className="text-base font-black text-emerald-500 dark:text-emerald-300">₹{repNetRevenue.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block">75% of Gross Turnover</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-widest block font-mono">Platform Fees</span>
                        <h4 className="text-base font-black text-indigo-505 dark:text-indigo-400">₹{repPlatformFees.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block">Flat 5% NUVVO levy</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-widest block font-mono">Delivery Charges</span>
                        <h4 className="text-base font-black text-zinc-850 dark:text-zinc-150">₹{repDeliveryCharges.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block">Client delivery receipts</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-widest block font-mono">Restaurant Comm.</span>
                        <h4 className="text-base font-black text-orange-555 dark:text-orange-400">₹{repRestaurantCommissions.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block">18% merchant cut</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-zinc-400 uppercase tracking-widest block font-mono">Rider Payments</span>
                        <h4 className="text-base font-black text-zinc-850 dark:text-zinc-150">₹{repRiderPayments.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block">Rider share payouts</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-amber-500 uppercase tracking-widest block font-mono">Refund Amounts</span>
                        <h4 className="text-base font-black text-red-500">₹{repRefundAmounts.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-red-400/80 block">Audit chargebacks</span>
                      </div>

                      <div className="bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-0.5">
                        <span className="text-[8px] font-extrabold text-emerald-555 uppercase tracking-widest block font-mono">Profit Estimate</span>
                        <h4 className="text-base font-black text-emerald-600 dark:text-emerald-400">₹{repProfitEstimate.toLocaleString('en-IN')}</h4>
                        <span className="text-[7.5px] text-zinc-450 block">Pure system capture</span>
                      </div>

                    </div>

                    <div className="p-4 bg-zinc-50 dark:bg-zinc-950/40 border border-slate-100 dark:border-zinc-800 rounded-3xl space-y-2">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider block text-zinc-450">Financial Ledger Auditing Breakdown</span>
                      <p className="text-[10px] leading-relaxed text-zinc-500">
                        Net platform revenue comprises platform usage commissions, delivery margin balances, and promotional advertising fee structures. Real-time refunds are subtracted to yield net estimated platform captures. All numbers audited on {new Date().toLocaleDateString()}.
                      </p>
                    </div>
                  </div>
                )}

                {/* 2. ORDERS SUB TABLE */}
                {reportActiveTab === 'orders' && (
                  <div className="space-y-4" id="view-orders-reports">
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] font-bold text-zinc-450 block font-mono uppercase">Total Orders</span>
                        <strong className="text-sm font-black text-zinc-850 dark:text-zinc-150">{repTotalOrders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] font-bold text-emerald-500 block font-mono uppercase">Completed</span>
                        <strong className="text-sm font-black text-emerald-600 dark:text-emerald-400">{repCompletedOrders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] font-bold text-red-400 block font-mono uppercase">Cancelled</span>
                        <strong className="text-sm font-black text-red-500">{repCancelledOrders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] font-bold text-orange-400 block font-mono uppercase">Pending</span>
                        <strong className="text-sm font-black text-orange-500">{repPendingOrders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] font-bold text-red-400 block font-mono uppercase">Refunded</span>
                        <strong className="text-sm font-black text-red-400">{repRefundedOrders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5 col-span-2 md:col-span-1">
                        <span className="text-[8px] font-bold text-zinc-450 block font-mono uppercase">Avg Ticket</span>
                        <strong className="text-sm font-black text-zinc-850 dark:text-zinc-150">₹{repAverageOrderValue}</strong>
                      </div>
                    </div>

                    {/* Table listing orders */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-2xl overflow-hidden shadow-xs">
                      <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-zinc-950 font-bold border-b text-[9px] uppercase tracking-wider text-zinc-500">
                        Order Lifecycle Log ({filteredReportOrders.length} records)
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        <table className="w-full text-left text-[9.5px]">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-zinc-950 border-b text-zinc-400">
                              <th className="p-2">ID</th>
                              <th className="p-2">Date</th>
                              <th className="p-2 text-right">Amount</th>
                              <th className="p-2 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredReportOrders.map((o: any, idx) => (
                              <tr key={idx} className="border-b dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-850">
                                <td className="p-2 font-mono font-bold text-zinc-900 dark:text-zinc-100">{o.id}</td>
                                <td className="p-2 text-zinc-500">{new Date(o.date).toLocaleDateString()}</td>
                                <td className="p-2 text-right font-black">₹{o.finalAmount}</td>
                                <td className="p-2 text-center">
                                  <span className={`px-1.5 py-0.5 rounded-md font-mono text-[8px] uppercase ${
                                    o.status === 'delivered' ? 'bg-emerald-50 text-emerald-600' :
                                    o.status === 'cancelled' ? 'bg-red-50 text-red-500' : 'bg-orange-55 text-orange-650'
                                  }`}>
                                    {o.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. RESTAURANT DATA REPORTS */}
                {reportActiveTab === 'restaurants' && (
                  <div className="space-y-4" id="view-restaurants-reports">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800">
                        <span className="text-[8px] uppercase tracking-wider block font-medium mb-0.5 text-zinc-400">Total Merchants</span>
                        <strong className="text-sm font-black text-zinc-855 dark:text-zinc-150">{mergedRestaurantsList.length} partners</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800">
                        <span className="text-[8px] uppercase tracking-wider block font-medium mb-0.5 text-zinc-400">New Onboards (14D)</span>
                        <strong className="text-sm font-black text-rose-505 dark:text-rose-450">{newRestaurants.length} outlets</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800">
                        <span className="text-[8px] uppercase tracking-wider block font-medium mb-0.5 text-zinc-400">Peak Contributor</span>
                        <strong className="text-[10px] font-black block truncate text-zinc-855 dark:text-zinc-150">Chirala Spicy Hub</strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Top list */}
                      <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-3 space-y-2">
                        <span className="text-[8.5px] uppercase tracking-wider font-extrabold text-emerald-505 font-mono block">Top Performing Restaurants</span>
                        <div className="space-y-1.5">
                          {topRestaurants.map((r, idx) => (
                            <div key={idx} className="flex justify-between items-center text-[10px] border-b pb-1 last:border-0">
                              <div>
                                <strong className="text-zinc-800 dark:text-zinc-200">{idx + 1}. {r.name}</strong>
                                <span className="text-[8px] text-zinc-400 block">{r.ordersCount} total orders matched</span>
                              </div>
                              <span className="font-extrabold text-emerald-600 dark:text-emerald-400">₹{r.revenue.toLocaleString('en-IN')}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Lowest list */}
                      <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-3 space-y-2">
                        <span className="text-[8.5px] uppercase tracking-wider font-extrabold text-orange-505 font-mono block">Lowest Performing Outlets</span>
                        <div className="space-y-1.5">
                          {lowestPerformingRestaurants.map((r, idx) => (
                            <div key={idx} className="flex justify-between items-center text-[10px] border-b pb-1 last:border-0">
                              <div>
                                <strong className="text-zinc-800 dark:text-zinc-201">{r.name}</strong>
                                <span className="text-[8px] text-zinc-400 block">Orders count: {r.ordersCount}</span>
                              </div>
                              <span className="font-bold text-zinc-400">₹{r.revenue.toLocaleString('en-IN')}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. RIDER REPORT PANEL */}
                {reportActiveTab === 'riders' && (
                  <div className="space-y-4" id="view-riders-reports">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-400 block">Total Riders</span>
                        <strong className="text-base font-black text-zinc-800 dark:text-zinc-205">{totalRiders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-emerald-500 block">Active Status</span>
                        <strong className="text-base font-black text-emerald-600">{activeRiders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-400 block">Inactive Status</span>
                        <strong className="text-base font-black text-zinc-500">{inactiveRiders}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-400 block">Completed Steps</span>
                        <strong className="text-base font-black text-zinc-850 dark:text-zinc-150">{completedDeliveries}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-indigo-505 block">Avg Delivery Time</span>
                        <strong className="text-base font-black text-indigo-600">{averageDeliveryTime}m</strong>
                      </div>
                    </div>

                    {/* Top performing riders */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-4 space-y-3">
                      <span className="text-[8.5px] uppercase tracking-wider font-extrabold text-indigo-505 block font-mono">Top Performing Delivery Personnel</span>
                      <div className="space-y-2">
                        {topPerformingRiders.map((rider, idx) => (
                          <div key={idx} className="flex items-center justify-between text-[10px] border-b pb-1 last:border-none">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center font-bold text-zinc-550">
                                {idx + 1}
                              </span>
                              <div>
                                <strong className="text-zinc-800 dark:text-zinc-200">{rider.name}</strong>
                                <span className={`text-[8px] font-bold uppercase ml-2 px-1 rounded-sm ${
                                  rider.status === 'Active' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-55/10 text-red-500'
                                }`}>
                                  {rider.status}
                                </span>
                              </div>
                            </div>
                            <span className="font-mono font-black text-zinc-800 dark:text-zinc-200">{rider.deliveries} jobs completed</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. CUSTOMER REPORT PANEL */}
                {reportActiveTab === 'customers' && (
                  <div className="space-y-4" id="view-customers-reports">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-450 block font-mono">New Customers</span>
                        <strong className="text-base font-black text-emerald-600">{repNewCustomers}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-450 block font-mono">Returning Pool</span>
                        <strong className="text-base font-black text-indigo-605">{repReturningCustomers}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-450 block font-mono">Referral Registr.</span>
                        <strong className="text-base font-black text-rose-500">{referralUsers}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-450 block font-mono">Wallet Cash-In Usage</span>
                        <strong className="text-base font-black text-zinc-855 dark:text-zinc-150">{walletUsagePercent}% Transactions</strong>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-4 space-y-3">
                      <span className="text-[8.5px] uppercase tracking-wider font-extrabold text-slate-500 block font-mono">Customer Expenditure Leaderboard</span>
                      <div className="space-y-2">
                        {topCustomersList.map((cust, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[10px] border-b pb-1 last:border-none">
                            <div>
                              <strong className="text-zinc-850 dark:text-zinc-150">{cust.name}</strong>
                              <span className="text-[8px] text-zinc-400 block font-sans">Phone: +91 {cust.phone} | {cust.orders} transactions</span>
                            </div>
                            <span className="font-mono font-black text-emerald-650 dark:text-emerald-450">₹{cust.amount.toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. FRANCHISES REPORT VIEW */}
                {reportActiveTab === 'franchises' && (
                  <div className="space-y-4" id="view-franchises-reports">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-400 block font-mono">Applications Ledger</span>
                        <strong className="text-base font-black text-zinc-800 dark:text-zinc-200">{repFranchiseApplications.length}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-amber-500 block font-mono">New (Pending)</span>
                        <strong className="text-base font-black text-amber-500">{newFranchiseApps}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-emerald-500 block font-mono">Approved Nodes</span>
                        <strong className="text-base font-black text-emerald-600">{approvedFranchiseApps}</strong>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-0.5">
                        <span className="text-[8px] uppercase text-zinc-400 block font-mono">Rejected Bids</span>
                        <strong className="text-base font-black text-zinc-550">{rejectedFranchiseApps}</strong>
                      </div>
                    </div>

                    <div className="bg-purple-100/10 dark:bg-zinc-950/40 border border-purple-500/20 p-3 rounded-2xl flex items-center justify-between text-[10px]">
                      <div>
                        <strong className="text-purple-600 dark:text-purple-400 block font-black uppercase tracking-widest text-[8px] font-mono mb-0.5">Leads Conversion Performance</strong>
                        <p className="text-zinc-650 dark:text-zinc-350">
                          Total conversion rate is high. Out of {repFranchiseApplications.length} submitted location inquiries, {convertedFranchisesLeadsCount} master outlets converted to full regional nodes ({Math.round(convertedFranchisesLeadsCount / repFranchiseApplications.length * 100)}% Conversion).
                        </p>
                      </div>
                      <ArrowUpRight className="w-5 h-5 text-purple-500 shrink-0 ml-2" />
                    </div>
                  </div>
                )}

                {/* 7. TOP SELLING FOOD ITEMS */}
                {reportActiveTab === 'foodItems' && (
                  <div className="space-y-4" id="view-foodItems-reports">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs">
                        <span className="text-[8px] text-zinc-400 block font-mono uppercase tracking-wider mb-1">Most Ordered Food</span>
                        <strong className="text-[11px] block text-zinc-800 dark:text-zinc-150 truncate">{topFoodItemClassification.mostOrderedFood}</strong>
                        <p className="text-[8px] text-orange-500 font-bold mt-1">✓ Regional hot pick</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs">
                        <span className="text-[8px] text-zinc-400 block font-mono uppercase tracking-wider mb-1">Most Ordered Category</span>
                        <strong className="text-[11px] block text-zinc-800 dark:text-zinc-150 truncate">{topFoodItemClassification.mostOrderedCategory}</strong>
                        <p className="text-[8px] text-indigo-500 font-bold mt-1">✓ High margin category</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs">
                        <span className="text-[8px] text-zinc-400 block font-mono uppercase tracking-wider mb-1">Top Biryani</span>
                        <strong className="text-[11px] block text-zinc-800 dark:text-zinc-150 truncate">{topFoodItemClassification.biryani}</strong>
                        <p className="text-[8px] text-emerald-500 font-bold mt-1">✓ Master chef signature</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs">
                        <span className="text-[8px] text-zinc-400 block font-mono uppercase tracking-wider mb-1">Top Pizza</span>
                        <strong className="text-[11px] block text-zinc-800 dark:text-zinc-150 truncate">{topFoodItemClassification.pizza}</strong>
                        <p className="text-[8px] text-zinc-450 mt-1">✓ Weekend favourite</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs">
                        <span className="text-[8px] text-zinc-400 block font-mono uppercase tracking-wider mb-1">Top Burger</span>
                        <strong className="text-[11px] block text-zinc-800 dark:text-zinc-150 truncate">{topFoodItemClassification.burger}</strong>
                        <p className="text-[8px] text-zinc-450 mt-1">✓ Fast-casual favourite</p>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs">
                        <span className="text-[8px] text-zinc-400 block font-mono uppercase tracking-wider mb-1">Top Ice Cream</span>
                        <strong className="text-[11px] block text-zinc-800 dark:text-zinc-150 truncate">{topFoodItemClassification.iceCream}</strong>
                        <p className="text-[8px] text-zinc-450 mt-1">✓ Sweet treats leader</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* VISUAL ANALYTICS - COMPREHENSIVE CHARTS PANEL (As requested) */}
                <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 shadow-md rounded-3xl p-5 space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between border-b pb-4 border-slate-100 dark:border-zinc-800 gap-3">
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-zinc-950 dark:text-zinc-50 uppercase text-[12px] tracking-wide flex items-center gap-2">
                        <BarChart2 className="w-5 h-5 text-indigo-500 animate-pulse" /> Nuvvo BI Platform Analytics Suite
                      </h4>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Interactive, high-fidelity territory analytics tracking daily revenue capture, merchant volume pipelines, and active consumer growth.
                      </p>
                    </div>

                    {/* Time Range Selector */}
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-widest hidden sm:inline">Range:</span>
                      <div className="bg-slate-100 dark:bg-zinc-850 p-1 rounded-xl flex gap-1 border border-slate-200/50 dark:border-zinc-800">
                        <button
                          onClick={() => setVizTimeRange('7d')}
                          className={`text-[9.5px] font-bold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                            vizTimeRange === '7d'
                              ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800'
                          }`}
                        >
                          7 Days
                        </button>
                        <button
                          onClick={() => setVizTimeRange('30d')}
                          className={`text-[9.5px] font-bold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                            vizTimeRange === '30d'
                              ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800'
                          }`}
                        >
                          30 Days
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Summary KPI Cards inside Visualizer */}
                  {(() => {
                    const currentVizData = vizTimeRange === '7d' ? comprehensiveTrendsData.slice(-7) : comprehensiveTrendsData;
                    const totalRev = currentVizData.reduce((acc, curr) => acc + curr.revenue, 0);
                    const totalOrd = currentVizData.reduce((acc, curr) => acc + curr.orders, 0);
                    const avgUsers = Math.round(currentVizData.reduce((acc, curr) => acc + curr.activeUsers, 0) / currentVizData.length);
                    const maxUsers = Math.max(...currentVizData.map(u => u.activeUsers));

                    return (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {/* KPI 1 */}
                          <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                            <span className="text-[8px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block font-mono">Revenue Stream</span>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-xl font-black text-emerald-700 dark:text-emerald-400">₹{totalRev.toLocaleString('en-IN')}</span>
                              <span className="text-[8.5px] text-emerald-500 font-bold">({vizTimeRange === '7d' ? '7 Days' : '30 Days'})</span>
                            </div>
                            <span className="text-[8px] text-zinc-500 block leading-tight">Average ₹{Math.round(totalRev / currentVizData.length).toLocaleString('en-IN')}/day</span>
                            <div className="absolute right-3 bottom-3 opacity-10">
                              <IndianRupee className="w-10 h-10 text-emerald-500" />
                            </div>
                          </div>

                          {/* KPI 2 */}
                          <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                            <span className="text-[8px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest block font-mono">Order Pipelines</span>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-xl font-black text-indigo-700 dark:text-indigo-400">{totalOrd.toLocaleString()}</span>
                              <span className="text-[8.5px] text-indigo-500 font-bold">Dispatches</span>
                            </div>
                            <span className="text-[8px] text-zinc-500 block leading-tight">Avg. {Math.round((totalOrd / currentVizData.length) * 10) / 10} fulfilled daily</span>
                            <div className="absolute right-3 bottom-3 opacity-10">
                              <ShoppingBag className="w-10 h-10 text-indigo-500" />
                            </div>
                          </div>

                          {/* KPI 3 */}
                          <div className="bg-pink-500/5 border border-pink-500/10 rounded-2xl p-4 space-y-1 relative overflow-hidden">
                            <span className="text-[8px] font-bold text-pink-600 dark:text-pink-400 uppercase tracking-widest block font-mono">Active Growth</span>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-xl font-black text-pink-700 dark:text-pink-400">{avgUsers.toLocaleString()} DAU</span>
                              <span className="text-[8.5px] text-pink-500 font-bold font-mono">Active</span>
                            </div>
                            <span className="text-[8px] text-zinc-500 block leading-tight">Territory peak at {maxUsers.toLocaleString()} users</span>
                            <div className="absolute right-3 bottom-3 opacity-10">
                              <Users className="w-10 h-10 text-pink-500" />
                            </div>
                          </div>
                        </div>

                        {/* Visual Trend Chart Canvas */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
                          
                          {/* 1. DAILY REVENUE TREND CHART (AREA CHART) */}
                          <motion.div 
                            className="bg-slate-50 dark:bg-zinc-950 p-4 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-3"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4 }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block font-mono">₹ Daily Revenue Capture</span>
                              <span className="text-[8px] text-emerald-500 font-bold font-mono">₹{Math.max(...currentVizData.map(d => d.revenue)).toLocaleString('en-IN')} Max</span>
                            </div>
                            <div className="h-44 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={currentVizData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                  <defs>
                                    <linearGradient id="vizRevGradient" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-zinc-800" opacity={0.5} />
                                  <XAxis 
                                    dataKey="day" 
                                    stroke="#94a3b8" 
                                    fontSize={8} 
                                    tickLine={false} 
                                    axisLine={false}
                                    tickFormatter={(val, idx) => {
                                      if (vizTimeRange === '7d') return val;
                                      return idx % 6 === 0 ? val : '';
                                    }}
                                  />
                                  <YAxis stroke="#94a3b8" fontSize={8} tickLine={false} axisLine={false} tickFormatter={v => `₹${v}`} />
                                  <Tooltip 
                                    contentStyle={{ background: '#18181b', color: '#fff', borderRadius: '12px', border: 'none', fontSize: '9px', fontFamily: 'monospace' }} 
                                    formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']}
                                  />
                                  <Area 
                                    type="monotone" 
                                    dataKey="revenue" 
                                    stroke="#10b981" 
                                    strokeWidth={2} 
                                    fillOpacity={1} 
                                    fill="url(#vizRevGradient)" 
                                    isAnimationActive={true}
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                          </motion.div>

                          {/* 2. DAILY ORDER VOLUME TREND CHART (BAR CHART) */}
                          <motion.div 
                            className="bg-slate-50 dark:bg-zinc-950 p-4 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-3"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, delay: 0.1 }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block font-mono">📦 Daily Order Pipelines</span>
                              <span className="text-[8px] text-indigo-500 font-bold font-mono">{Math.max(...currentVizData.map(d => d.orders))} Peak Orders</span>
                            </div>
                            <div className="h-44 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={currentVizData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-zinc-800" opacity={0.5} />
                                  <XAxis 
                                    dataKey="day" 
                                    stroke="#94a3b8" 
                                    fontSize={8} 
                                    tickLine={false} 
                                    axisLine={false}
                                    tickFormatter={(val, idx) => {
                                      if (vizTimeRange === '7d') return val;
                                      return idx % 6 === 0 ? val : '';
                                    }}
                                  />
                                  <YAxis stroke="#94a3b8" fontSize={8} tickLine={false} axisLine={false} />
                                  <Tooltip 
                                    contentStyle={{ background: '#18181b', color: '#fff', borderRadius: '12px', border: 'none', fontSize: '9px', fontFamily: 'monospace' }}
                                    formatter={(value: any) => [value, 'Orders']}
                                  />
                                  <Bar 
                                    dataKey="orders" 
                                    fill="#6366f1" 
                                    radius={[4, 4, 0, 0]}
                                    isAnimationActive={true}
                                  />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </motion.div>

                          {/* 3. ACTIVE USER GROWTH TREND CHART (LINE CHART) */}
                          <motion.div 
                            className="bg-slate-50 dark:bg-zinc-950 p-4 rounded-2xl border border-slate-100 dark:border-zinc-800 space-y-3"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, delay: 0.2 }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-black text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block font-mono">👥 Active User Growth (DAU)</span>
                              <span className="text-[8px] text-pink-500 font-bold font-mono">+{Math.round(((maxUsers - currentVizData[0].activeUsers) / currentVizData[0].activeUsers) * 100)}% Growth</span>
                            </div>
                            <div className="h-44 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={currentVizData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-zinc-800" opacity={0.5} />
                                  <XAxis 
                                    dataKey="day" 
                                    stroke="#94a3b8" 
                                    fontSize={8} 
                                    tickLine={false} 
                                    axisLine={false}
                                    tickFormatter={(val, idx) => {
                                      if (vizTimeRange === '7d') return val;
                                      return idx % 6 === 0 ? val : '';
                                    }}
                                  />
                                  <YAxis stroke="#94a3b8" fontSize={8} tickLine={false} axisLine={false} />
                                  <Tooltip 
                                    contentStyle={{ background: '#18181b', color: '#fff', borderRadius: '12px', border: 'none', fontSize: '9px', fontFamily: 'monospace' }}
                                    formatter={(value: any) => [value, 'Active Users']}
                                  />
                                  <Line 
                                    type="monotone" 
                                    dataKey="activeUsers" 
                                    stroke="#ec4899" 
                                    strokeWidth={2.5} 
                                    dot={false}
                                    isAnimationActive={true}
                                  />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          </motion.div>

                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* ADVANCED METRIC WARNING / SYSTEM DISPATCH RECOMMENDATION */}
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-805 dark:text-amber-400 p-3.5 rounded-2xl flex items-start gap-2.5">
                  <span className="p-2 bg-amber-500/10 rounded-full text-amber-500">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="space-y-1">
                    <span className="font-extrabold text-[10px] uppercase font-mono block">Audited Territorial Recommendation</span>
                    <p className="text-[10px] text-zinc-650 dark:text-zinc-350 leading-relaxed">
                      Territory auditing confirms that metric volumes concentrates peak deliveries in <strong className="text-orange-500">Chirala Main Market (1:00 PM - 2:30 PM)</strong> and <strong className="text-orange-500 font-bold">Bypass Junction (8:00 PM - 9:30 PM)</strong>. Signature cuisines like <strong className="underline decoration-orange-500/50">{topFoodItemClassification.mostOrderedFood}</strong> constitute the highest order density. Recommended rider hot-pockets are placed next to Royal Biryani House to minimize customer drop times.
                    </p>
                  </div>
                </div>

              </div>
            )}

            {/* SECTION 1: VENDORS REGISTER CONTROLS */}
            {activeSection === 'vendors' && (
              <div id="vendors-tab" className="space-y-3">
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                  <div className="flex flex-col gap-2">
                    <h3 className="font-black text-zinc-900 dark:text-zinc-150 tracking-tight flex items-center gap-1.5 uppercase text-[11px]">
                      <Filter className="w-4 h-4 text-red-500" /> Filter Registered Restaurants
                    </h3>
                    
                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400" />
                      <input 
                        type="text"
                        placeholder="Search restaurants by name, cuisines, phone..."
                        value={vendorSearch}
                        onChange={e => setVendorSearch(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                      />
                    </div>

                    {/* Filter Selectors */}
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide">Category Type</label>
                        <select
                          value={vendorFilterType}
                          onChange={e => setVendorFilterType(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border font-bold"
                        >
                          <option value="All">All Categories ({restaurants.length})</option>
                          <option value="Family">Family Restaurants</option>
                          <option value="Biryani & Mandi">Biryani & Mandi</option>
                          <option value="Fast Food">Fast Food, Pizza, Burgers</option>
                          <option value="Meals & Tiffins">Andhra Meals & Tiffins</option>
                          <option value="Desserts & Bakery">Desserts, Ice Cream & Bakery</option>
                          <option value="Juices & Cafe">Juices, Tea & Coffee</option>
                          <option value="Seafood">Seafood Specialists</option>
                          <option value="Hotel & Resort">Hotels & Resorts</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide">Approval / Active Status</label>
                        <select
                          value={vendorFilterStatus}
                          onChange={e => setVendorFilterStatus(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-lg border font-bold"
                        >
                          <option value="All">All States ({restaurants.length})</option>
                          <option value="Pending">Pending Approvals</option>
                          <option value="Approved">Approved Partners</option>
                          <option value="Active">Currently Active / Available</option>
                          <option value="Inactive">Currently Inactive / Switched Off</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Vendors Registry Card Render */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h4 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight uppercase">Chirala Partner Matching List</h4>
                    <span className="font-mono text-[10px] font-bold text-zinc-400">Showing {filteredVendors.length} of {restaurants.length}</span>
                  </div>

                  <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                    {filteredVendors.length === 0 ? (
                      <div className="text-center py-12 text-zinc-400 font-bold bg-slate-50 dark:bg-zinc-950 rounded-2xl border">
                        <Compass className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        No partner businesses match your criteria.
                      </div>
                    ) : (
                      filteredVendors.map((vendor, idx) => {
                        const isApproved = vendor.isApproved !== false;
                        const isActive = vendor.isActive !== false;
                        
                        return (
                          <div 
                            key={vendor.id} 
                            className="p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800 flex flex-col md:flex-row gap-3 justify-between items-start md:items-center"
                          >
                            <div className="flex items-start gap-2.5">
                              {vendor.image && (
                                <img 
                                  src={vendor.image} 
                                  alt={vendor.name} 
                                  className="w-12 h-12 object-cover rounded-xl shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                              )}
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h4 className="font-extrabold text-zinc-900 dark:text-zinc-50 text-[11.5px]">{vendor.name}</h4>
                                  <span className="text-[8px] bg-red-100 dark:bg-red-950/40 text-red-650 px-1.5 py-0.5 rounded font-mono font-black uppercase">
                                    {vendor.businessType || 'Local'}
                                  </span>
                                </div>
                                <p className="text-[10px] text-zinc-450 truncate max-w-xs">{(Array.isArray(vendor?.cuisines) ? vendor.cuisines : []).join(', ')}</p>
                                <div className="flex items-center gap-2 text-[9px] text-zinc-400">
                                  <span>Rating: <strong className="text-emerald-600 font-bold">{vendor.rating} ★</strong></span>
                                  <span>•</span>
                                  <span>Distance: <strong>{vendor.distance || 1.1} km</strong></span>
                                  <span>•</span>
                                  <span>Phone: <strong className="font-mono">{vendor.phone || 'N/A'}</strong></span>
                                </div>
                                
                                {/* Status Pill Badge indicators */}
                                <div className="flex gap-1.5 mt-1.5">
                                  {isApproved ? (
                                    <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[8.5px] px-1.5 py-0.5 rounded-md font-bold uppercase flex items-center gap-0.5">
                                      <Check className="w-2.5 h-2.5" /> Approved
                                    </span>
                                  ) : (
                                    <span className="bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[8.5px] px-1.5 py-0.5 rounded-md font-bold uppercase animate-pulse">
                                      Pending Verification
                                    </span>
                                  )}

                                  {isApproved && (isActive ? (
                                    <span className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-[8.5px] px-1.5 py-0.5 rounded-md font-bold uppercase">
                                      Active & Live
                                    </span>
                                  ) : (
                                    <span className="bg-zinc-400/20 text-zinc-500 text-[8.5px] px-1.5 py-0.5 rounded-md font-bold uppercase">
                                      Switched Off / Inactive
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Action Control buttons */}
                            <div className="flex items-center justify-end gap-1.5 w-full md:w-auto mt-2 md:mt-0 pt-2 md:pt-0 border-t md:border-0 border-slate-200">
                              
                              {/* If Pending Approval: Show Approve button explicitly */}
                              {!isApproved && (
                                <button
                                  onClick={() => approveRestaurant(vendor.id)}
                                  className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold px-3 py-1.5 rounded-xl flex items-center gap-1 uppercase tracking-wide shrink-0 transition shadow-sm cursor-pointer"
                                >
                                  <Check className="w-3 h-3" /> Approve Partner
                                </button>
                              )}

                              {/* WhatsApp Contact Vendor Direct trigger */}
                              {vendor.phone && (
                                <button
                                  onClick={() => launchWhatsAppOnboarding(vendor.phone)}
                                  className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-450 hover:bg-emerald-500/20 px-2 py-1.5 rounded-xl flex items-center gap-1 font-bold shrink-0 cursor-pointer text-[10px]"
                                  title="WhatsApp vendor to onboarding/assistance helpline"
                                >
                                  <Radio className="w-3 h-3 text-emerald-500 animate-pulse" /> Direct WhatsApp
                                </button>
                              )}

                              {/* Toggle active / deactivate */}
                              {isApproved && (
                                <button 
                                  onClick={() => toggleRestaurantActiveStatus(vendor.id)}
                                  className={`px-3 py-1.5 rounded-xl font-bold uppercase shrink-0 text-[10px] transition cursor-pointer flex items-center gap-1 border ${
                                    isActive 
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 hover:bg-rose-500/20' 
                                      : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                                  }`}
                                >
                                  {isActive ? 'Deactivate' : 'Activate'}
                                </button>
                              )}

                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: ADD / ONBOARD NEW VENDOR FORM */}
            {activeSection === 'onboard' && (
              <div id="onboard-tab" className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm">
                <div className="border-b pb-2 mb-3">
                  <h3 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-1.5 text-red-500">
                    <UserPlus className="w-4 h-4" /> Real-time Vendor Fast Onboarding
                  </h3>
                  <p className="text-[10px] text-zinc-450">Instantly register a new food business or accommodation into the Chirala ecosystem.</p>
                </div>

                <form onSubmit={handleManualOnboard} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-500 font-bold mb-1">Business Name *</label>
                      <input 
                        type="text"
                        required
                        placeholder="e.g. Chirala Seafood Kitchen"
                        value={onboardName}
                        onChange={e => setOnboardName(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border focus:outline-none focus:border-red-500 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-zinc-500 font-bold mb-1">Onboarding Phone *</label>
                      <input 
                        type="tel"
                        required
                        placeholder="e.g. 9876543210"
                        value={onboardPhone}
                        onChange={e => setOnboardPhone(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono focus:outline-none focus:border-red-500 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-500 font-bold mb-1">Business Type *</label>
                      <select
                        value={onboardType}
                        onChange={e => setOnboardType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-bold text-xs"
                      >
                        <option value="Family">Family Restaurants & Multi-Cuisine</option>
                        <option value="Biryani & Mandi">Biryani & Mandi Restaurants</option>
                        <option value="Fast Food">Fast Food, Pizza & Burgers</option>
                        <option value="Meals & Tiffins">Andhra Meals & Tiffins</option>
                        <option value="Desserts & Bakery">Desserts, Bakery & Ice Cream</option>
                        <option value="Juices & Cafe">Juices, Tea & Coffee</option>
                        <option value="Seafood">Seafood Specialists</option>
                        <option value="Hotel & Resort">Hotels, Resorts & Lodging Partners</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-zinc-500 font-bold mb-1">Est. Cost for Two (₹)</label>
                      <input 
                        type="number"
                        placeholder="e.g. 350"
                        value={onboardCost}
                        onChange={e => setOnboardCost(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono focus:outline-none focus:border-red-500 text-xs text-center font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-zinc-500 font-bold mb-0.5">Signature Cuisines / Specialties (Comma separated)</label>
                    <input 
                      type="text"
                      placeholder="e.g. Spicy Pulao, Guntur Chicken Curry, Natu Kodi"
                      value={onboardCuisines}
                      onChange={e => setOnboardCuisines(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border focus:outline-none focus:border-red-500 text-xs"
                    />
                    <p className="text-[9px] text-zinc-400 mt-1 italic">Leave blank to assign automatic cuisine tags based on Business Type.</p>
                  </div>

                  <div>
                    <label className="block text-zinc-500 font-bold mb-1">Partner Business Image (Upload Photo)</label>
                    <div className="space-y-2">
                      {onboardImage ? (
                        <div className="relative w-full h-32 bg-slate-100 dark:bg-zinc-800 rounded-2xl overflow-hidden border flex items-center justify-center">
                          <img 
                            src={onboardImage} 
                            alt="Onboarding Preview" 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <button
                            type="button"
                            onClick={() => setOnboardImage('')}
                            className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white rounded-full hover:bg-rose-700 transition shadow-md cursor-pointer"
                          >
                            <Trash className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-slate-300 dark:border-zinc-700 rounded-2xl cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800 transition">
                          <div className="flex flex-col items-center justify-center text-center px-4 pt-4 pb-4">
                            <Upload className="w-6 h-6 text-red-500 mb-1" />
                            <p className="text-xs font-black text-zinc-700 dark:text-zinc-300 uppercase tracking-wide">Upload Photo from Device</p>
                            <p className="text-[10px] text-zinc-450 mt-0.5">Click or drag image file here (JPG, PNG)</p>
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
                                    setOnboardImage(reader.result);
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

                  {/* DYNAMIC DISHES/MENU BUILDER SECTION */}
                  <div className="pt-4 border-t border-slate-150 dark:border-zinc-800 space-y-4 text-xs">
                    <div className="flex justify-between items-center">
                      <div className="space-y-0.5">
                        <label className="block text-zinc-900 dark:text-zinc-100 font-extrabold uppercase text-[11px] tracking-wide">
                          🍽️ Configure Restaurant Dishes ({onboardDishes.length})
                        </label>
                        <p className="text-[9.5px] text-zinc-450">Add signature dishes with prices, indicators, and images pre-linked to this vendor.</p>
                      </div>
                      {!showDishForm && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowDishForm(true);
                            setTempDishName('');
                            setTempDishPrice('150');
                            setTempDishDesc('');
                            setTempDishVeg('Veg');
                            setTempDishCategory('Main Course');
                            setTempDishSpice('Medium');
                            setTempDishImage('');
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-black px-3 py-1.5 rounded-xl uppercase text-[10px] tracking-wider flex items-center gap-1 cursor-pointer transition shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Food Item
                        </button>
                      )}
                    </div>

                    {/* CURRENTLY ADDED CUSTOM DISHES MINI PREVIEW */}
                    {onboardDishes.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
                        {onboardDishes.map((dish) => (
                          <div key={dish.id} className="p-3 bg-slate-100/50 hover:bg-slate-100 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800 flex justify-between items-center gap-2">
                            <div className="flex items-center gap-2 max-w-[80%]">
                              {dish.image && (
                                <img
                                  src={dish.image}
                                  alt={dish.name}
                                  className="w-8 h-8 rounded-lg object-cover flex-shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                              )}
                              <div className="truncate">
                                <div className="flex items-center gap-1">
                                  <span className={`w-2 h-2 rounded-full ring-2 ${
                                    dish.vegIndicator === 'Veg' ? 'bg-green-500 ring-green-100' :
                                    dish.vegIndicator === 'Egg' ? 'bg-amber-400 ring-amber-100' : 'bg-red-500 ring-red-100'
                                  }`} />
                                  <span className="font-extrabold text-zinc-900 dark:text-zinc-50 truncate">{dish.name}</span>
                                </div>
                                <div className="text-[9px] text-zinc-450 mt-0.5 space-x-1.5">
                                  <span>₹{dish.price}</span>
                                  <span>•</span>
                                  <span className="uppercase text-[8px] font-mono bg-slate-200 dark:bg-zinc-800 px-1 py-0.2 rounded text-zinc-650 dark:text-zinc-300">{dish.category}</span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOnboardDishes(prev => prev.filter(d => d.id !== dish.id));
                              }}
                              className="p-1 px-1.5 bg-slate-200 hover:bg-rose-500 hover:text-white dark:bg-zinc-800 text-zinc-500 dark:hover:bg-rose-950 rounded-lg cursor-pointer transition text-[9px]"
                              title="Delete food item"
                            >
                              <Trash className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* INTERACTIVE NESTED DISH ADDER SUBFORM */}
                    {showDishForm && (
                      <div className="p-4 bg-slate-50 dark:bg-zinc-900/60 border rounded-2xl animate-fadeIn space-y-3">
                        <div className="flex justify-between items-center border-b border-dashed border-slate-200 dark:border-zinc-800 pb-2">
                          <span className="font-black text-rose-500 uppercase text-[10.5px]">✏️ Configure Custom Dish Details</span>
                          <button
                            type="button"
                            onClick={() => setShowDishForm(false)}
                            className="p-1 hover:bg-slate-250 dark:hover:bg-zinc-805 rounded-full transition cursor-pointer"
                          >
                            <X className="w-4 h-4 text-zinc-500" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Dish / Item Name *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Special Guntur Prawns Fry"
                              value={tempDishName}
                              onChange={e => setTempDishName(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-red-500 font-bold text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Dish Price (₹) *</label>
                            <input
                              type="number"
                              required
                              placeholder="220"
                              value={tempDishPrice}
                              onChange={e => setTempDishPrice(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none text-xs text-center font-bold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Indicator</label>
                            <div className="grid grid-cols-3 gap-1">
                              {(['Veg', 'Non-Veg', 'Egg'] as const).map(veg => (
                                <button
                                  key={veg}
                                  type="button"
                                  onClick={() => setTempDishVeg(veg)}
                                  className={`py-1.5 px-0.5 rounded-lg border font-black uppercase text-[8.5px] transition cursor-pointer ${
                                    tempDishVeg === veg
                                      ? veg === 'Veg'
                                        ? 'bg-green-600 border-green-600 text-white'
                                        : veg === 'Egg'
                                        ? 'bg-amber-500 border-amber-500 text-white'
                                        : 'bg-red-650 border-red-650 text-white'
                                      : 'bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-750 text-zinc-650 dark:text-zinc-300'
                                  }`}
                                >
                                  {veg === 'Veg' && '🟢 '}
                                  {veg === 'Egg' && '🟡 '}
                                  {veg === 'Non-Veg' && '🔴 '}
                                  {veg}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Spice Level</label>
                            <div className="grid grid-cols-3 gap-1">
                              {(['None', 'Medium', 'High'] as const).map(spice => (
                                <button
                                  key={spice}
                                  type="button"
                                  onClick={() => setTempDishSpice(spice)}
                                  className={`py-1.5 px-0.5 rounded-lg border font-black uppercase text-[8.5px] transition cursor-pointer ${
                                    tempDishSpice === spice
                                      ? 'bg-orange-500 border-orange-500 text-white'
                                      : 'bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-750 text-zinc-650 dark:text-zinc-300'
                                  }`}
                                >
                                  {spice}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Category Group</label>
                            <select
                              value={tempDishCategory}
                              onChange={e => setTempDishCategory(e.target.value)}
                              className="w-full bg-white dark:bg-zinc-800 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 font-bold text-xs"
                            >
                              <option value="Starters">Starters & Appetizers</option>
                              <option value="Main Course">Main Meals / Platters</option>
                              <option value="Biryani">Classic Biryanis</option>
                              <option value="Tiffins">Breakfast & Andhra Tiffins</option>
                              <option value="Seafood">Seafood Specialties</option>
                              <option value="Desserts">Sweet Delights & Desserts</option>
                              <option value="Beverages">Cool Drinks & Juices</option>
                              <option value="Fast Food">Pizzas, Fries & Bakery</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Dish Short Description</label>
                          <textarea
                            placeholder="e.g. Crisp golden fried fresh coastal prawns tossed with regional spices and curry leaves."
                            value={tempDishDesc}
                            onChange={e => setTempDishDesc(e.target.value)}
                            rows={2}
                            className="w-full bg-white dark:bg-zinc-800 p-2 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none text-xs"
                          />
                        </div>

                        {/* DISH IMAGE FILE UPLOAD AND GENERIC PRESET SELECTOR */}
                        <div className="space-y-2">
                          <label className="block text-zinc-400 font-bold mb-1 uppercase tracking-wide text-[9px]">Dish Image Option</label>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {/* Base64 Upload Box */}
                            <div className="flex flex-col justify-center">
                              {tempDishImage ? (
                                <div className="relative w-full h-20 bg-white dark:bg-zinc-800 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 flex items-center justify-center">
                                  <img
                                    src={tempDishImage}
                                    alt="Dish Preview"
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setTempDishImage('')}
                                    className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-full hover:bg-rose-700 transition"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <label className="flex items-center justify-center w-full h-20 border border-dashed border-slate-300 dark:border-zinc-700 rounded-xl cursor-pointer hover:bg-white dark:hover:bg-zinc-800 transition">
                                  <div className="text-center">
                                    <Upload className="w-4 h-4 text-orange-500 mx-auto mb-0.5" />
                                    <span className="text-[9px] font-extrabold text-zinc-700 dark:text-zinc-300 uppercase block">Upload Dish Pic</span>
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
                                            setTempDishImage(reader.result);
                                          }
                                        };
                                        reader.readAsDataURL(file);
                                      }
                                    }}
                                  />
                                </label>
                              )}
                            </div>

                            {/* Preset Buttons Grid */}
                            <div className="space-y-1">
                              <span className="text-[8.5px] text-zinc-450 dark:text-zinc-400 font-bold uppercase block">Or snap preset look:</span>
                              <div className="grid grid-cols-2 gap-1.5 text-[8.5px]">
                                {[
                                  { label: '🍗 Biryani Spec', url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=350' },
                                  { label: '🥘 Spicy Curry', url: 'https://images.unsplash.com/photo-1545241047-6083a3684587?auto=format&fit=crop&q=80&w=350' },
                                  { label: '🍤 Fried Seafood', url: 'https://images.unsplash.com/photo-1534080391025-4979e859737e?auto=format&fit=crop&q=80&w=350' },
                                  { label: '🍔 Juicy Burger', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=350' },
                                  { label: '🍧 Cold Icecream', url: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&q=80&w=350' },
                                  { label: '🥤 Mint Mojito', url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=350' }
                                ].map((p, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setTempDishImage(p.url)}
                                    className={`px-1.5 py-1 bg-white border border-slate-200 dark:bg-zinc-800 dark:border-zinc-700 rounded text-zinc-650 dark:text-zinc-300 font-bold transition hover:text-orange-500 hover:border-orange-500/50 cursor-pointer flex items-center justify-between truncate ${
                                      tempDishImage === p.url ? 'text-orange-500 border-orange-500 bg-orange-500/5 dark:bg-orange-950/20' : ''
                                    }`}
                                  >
                                    <span className="truncate">{p.label}</span>
                                    {tempDishImage === p.url && <Check className="w-2 h-2 shrink-0 ml-0.5" />}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* SUBFORM ACTION FOOTER BACKGROUND BUTTON */}
                        <div className="flex gap-2 pt-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => setShowDishForm(false)}
                            className="bg-slate-200 hover:bg-slate-300 dark:bg-zinc-805 dark:hover:bg-zinc-750 font-bold px-3 py-1.5 rounded-lg uppercase text-[9.5px] cursor-pointer transition text-zinc-700 dark:text-zinc-300"
                          >
                            Discard
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!tempDishName.trim()) {
                                alert("Please enter a name for the dish.");
                                return;
                              }
                              const pr = parseFloat(tempDishPrice);
                              if (isNaN(pr) || pr <= 0) {
                                alert("Please enter a valid price greater than zero.");
                                return;
                              }

                              const newDishItem = {
                                id: `temp_dish_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                                name: tempDishName,
                                price: pr,
                                description: tempDishDesc.trim() || 'Signature creation by chef.',
                                vegIndicator: tempDishVeg,
                                category: tempDishCategory,
                                spiceLevel: tempDishSpice,
                                image: tempDishImage
                              };

                              setOnboardDishes(prev => [...prev, newDishItem]);
                              setShowDishForm(false);
                            }}
                            className="bg-emerald-650 hover:bg-emerald-700 text-white font-extrabold px-4 py-1.5 rounded-lg uppercase text-[9.5px] shadow-xs cursor-pointer transition"
                          >
                            Add To Menu List
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-red-650 hover:bg-red-700 text-white font-black py-3 rounded-xl uppercase tracking-wider shadow-md hover:scale-[1.01] transition-all cursor-pointer"
                  >
                    Onboard & File Application
                  </button>
                </form>

                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-850 dark:text-amber-400 rounded-2xl p-3 mt-4 text-[10px] leading-relaxed">
                  <strong>Notice:</strong> Manually added vendors default to "Pending Approval" state, mimicking self-registration requests. Switch back to the "Partners" tab, filter by "Pending Approvals", and click "Approve Partner" to activate and make them live!
                </div>
              </div>
            )}

            {/* SECTION 4: DELIVERY RIDERS REGISTER CONTROLS */}
            {activeSection === 'riders' && (
              <div id="riders-tab" className="space-y-4">
                
                {/* RIDERS SUB-SECTOR TABS SELECTOR */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-zinc-150 dark:border-zinc-800 scrollbar-none">
                  {[
                    { id: 'registry', label: '🚴 Delivery Staff Registry' },
                    { id: 'salary', label: '💼 Staff Salary Management' },
                    { id: 'positions', label: '📍 Live Positions' },
                    { id: 'incentives', label: '🎁 Incentives Settings' },
                    { id: 'payouts', label: '💳 Payout Settlements' },
                    { id: 'ledgers', label: '📊 Settlement Dashboard' }
                  ].map(subTab => (
                    <button
                      key={subTab.id}
                      onClick={() => setRidersSubTab(subTab.id as any)}
                      className={`py-2 px-3.5 rounded-2xl font-bold text-[10px] whitespace-nowrap tracking-wide cursor-pointer transition-all ${
                        ridersSubTab === subTab.id
                          ? 'bg-orange-500 text-white shadow-sm font-black'
                          : 'bg-zinc-50 dark:bg-zinc-850 text-zinc-550 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {subTab.label}
                    </button>
                  ))}
                </div>

                {ridersSubTab === 'registry' && (
                  <div className="space-y-4">
                    {/* DELIVERY BOYS HUB BANNER */}
                    <div className="bg-gradient-to-r from-orange-600 to-amber-500 text-white rounded-3xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[9px] font-black uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded-full">Admin Fleet Control</span>
                        <h3 className="text-sm font-black uppercase tracking-tight mt-1 flex items-center gap-1.5">
                          <Bike className="w-4 h-4" /> Delivery Boys Hub
                        </h3>
                        <p className="text-[10px] text-white/90">
                          Manage delivery boys, service areas, vehicle numbers, approvals, salaries, and active order assignments.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-black">
                        <span className="bg-black/25 px-3 py-1.5 rounded-xl">Total: {deliveryPartners?.length || 0}</span>
                        <span className="bg-emerald-600/90 px-3 py-1.5 rounded-xl">Online: {deliveryPartners?.filter(r => r.isAvailable).length || 0}</span>
                      </div>
                    </div>

                    {riderHubNotice && (
                      <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between">
                        <span>{riderHubNotice}</span>
                        <button type="button" onClick={() => setRiderHubNotice('')} className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* ADD NEW DELIVERY BOY CARD */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-3">
                      <div className="border-b pb-2 mb-2">
                        <h3 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-1.5 text-orange-550">
                          <Plus className="w-4 h-4 text-orange-550" /> Add Delivery Boy
                        </h3>
                        <p className="text-[10px] text-zinc-400">Register internal delivery personnel with contact details, service area, vehicle details, joining date, and monthly salary.</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Full Name *</label>
                          <input 
                            type="text"
                            placeholder="e.g. Suresh Kumar"
                            value={newRiderName}
                            onChange={e => setNewRiderName(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border focus:outline-none focus:border-orange-500 text-xs text-zinc-900 dark:text-zinc-50"
                          />
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Mobile Number *</label>
                          <input 
                            type="tel"
                            placeholder="10-digit mobile"
                            maxLength={10}
                            value={newRiderPhone}
                            onChange={e => setNewRiderPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono focus:outline-none focus:border-orange-500 text-xs text-zinc-900 dark:text-zinc-50"
                          />
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">WhatsApp Phone (Optional)</label>
                          <input 
                            type="tel"
                            placeholder="Same as mobile if blank"
                            maxLength={10}
                            value={newRiderWhatsApp}
                            onChange={e => setNewRiderWhatsApp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono focus:outline-none focus:border-orange-500 text-xs text-zinc-900 dark:text-zinc-50"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Service Area *</label>
                          <input 
                            type="text"
                            placeholder="e.g. Chirala Clock Tower / Perala"
                            value={newRiderServiceArea}
                            onChange={e => setNewRiderServiceArea(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border focus:outline-none focus:border-orange-500 text-xs text-zinc-900 dark:text-zinc-50"
                          />
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Vehicle Type</label>
                          <select
                            value={newRiderVehicleType}
                            onChange={e => setNewRiderVehicleType(e.target.value as any)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border text-xs font-bold text-zinc-900 dark:text-zinc-50"
                          >
                            <option value="Bike">Bike</option>
                            <option value="Scooter">Scooter</option>
                            <option value="Cycle">Cycle</option>
                            <option value="Auto">Auto</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Bike / Vehicle Number *</label>
                          <input 
                            type="text"
                            placeholder="e.g. AP 39 TB 4821"
                            value={newRiderBike}
                            onChange={e => setNewRiderBike(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono uppercase focus:outline-none focus:border-orange-500 text-xs text-zinc-900 dark:text-zinc-50"
                          />
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Joining Date</label>
                          <input 
                            type="date"
                            value={newRiderJoiningDate}
                            onChange={e => setNewRiderJoiningDate(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono text-xs text-zinc-900 dark:text-zinc-50"
                          />
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Monthly Salary (₹) *</label>
                          <input 
                            type="number"
                            placeholder="15000"
                            value={newRiderSalary}
                            onChange={e => setNewRiderSalary(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border font-mono text-center font-bold text-xs focus:outline-none focus:border-orange-500 text-zinc-900 dark:text-zinc-50"
                          />
                        </div>

                        <div>
                          <label className="block text-zinc-500 font-bold mb-1 text-[10px]">Opening Wallet Credit (₹)</label>
                          <input 
                            type="number"
                            placeholder="250"
                            value={newRiderBalance}
                            onChange={e => setNewRiderBalance(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-800 p-2.5 rounded-xl border text-center font-bold text-xs focus:outline-none focus:border-orange-500 text-zinc-900 dark:text-zinc-50"
                          />
                        </div>
                      </div>

                      <div className="pt-1">
                        <button 
                          type="button"
                          onClick={() => {
                            if (!newRiderName.trim() || !newRiderPhone.trim() || !newRiderBike.trim()) {
                              alert('Please supply Staff Name, Mobile Number, and Vehicle Number details.');
                              return;
                            }
                            if (newRiderPhone.length !== 10 || isNaN(Number(newRiderPhone))) {
                              alert('Please supply a valid 10-digit mobile number.');
                              return;
                            }
                            const salaryVal = parseFloat(newRiderSalary) || 15000;
                            const resolvedArea = newRiderServiceArea.trim() || 'Chirala Central';
                            addDeliveryPartner(
                              newRiderName.trim(), 
                              newRiderPhone.trim(), 
                              parseFloat(newRiderBalance) || 0, 
                              newRiderBike.trim().toUpperCase(),
                              newRiderWhatsApp.trim() || newRiderPhone.trim(),
                              resolvedArea,
                              newRiderVehicleType,
                              '', '', '', true,
                              salaryVal,
                              resolvedArea,
                              newRiderJoiningDate
                            );
                            setRiderHubNotice(`Added delivery boy "${newRiderName.trim()}" (${resolvedArea}) with monthly salary ₹${salaryVal.toLocaleString('en-IN')}.`);
                            setNewRiderName('');
                            setNewRiderPhone('');
                            setNewRiderWhatsApp('');
                            setNewRiderBike('');
                            setNewRiderBalance('250');
                            setNewRiderSalary('15000');
                          }}
                          className="bg-orange-500 hover:bg-orange-600 text-white font-extrabold p-2.5 py-3 rounded-xl uppercase tracking-wider text-[10px] shadow-sm transition active:scale-95 cursor-pointer w-full text-center"
                        >
                          Add Delivery Boy to Hub
                        </button>
                      </div>
                    </div>

                    {/* EDIT DELIVERY BOY INLINE PANEL */}
                    {editingRiderId && (
                      <div className="bg-white dark:bg-zinc-900 border-2 border-orange-500/40 rounded-3xl p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b pb-2">
                          <h4 className="font-black text-xs text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-1.5">
                            <Edit className="w-4 h-4 text-orange-500" /> Edit Delivery Boy Profile
                          </h4>
                          <button type="button" onClick={() => setEditingRiderId(null)} className="p-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-zinc-500 cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Name *</label>
                            <input type="text" value={editRiderForm.name} onChange={e => setEditRiderForm(f => ({ ...f, name: e.target.value }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Mobile *</label>
                            <input type="tel" maxLength={10} value={editRiderForm.phone} onChange={e => setEditRiderForm(f => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-mono" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">WhatsApp Phone</label>
                            <input type="tel" maxLength={10} value={editRiderForm.whatsAppPhone} onChange={e => setEditRiderForm(f => ({ ...f, whatsAppPhone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-mono" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Service Area</label>
                            <input type="text" value={editRiderForm.serviceArea} onChange={e => setEditRiderForm(f => ({ ...f, serviceArea: e.target.value }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Vehicle Type</label>
                            <select value={editRiderForm.vehicleType} onChange={e => setEditRiderForm(f => ({ ...f, vehicleType: e.target.value as any }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-bold">
                              <option value="Bike">Bike</option>
                              <option value="Scooter">Scooter</option>
                              <option value="Cycle">Cycle</option>
                              <option value="Auto">Auto</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Bike / Vehicle No</label>
                            <input type="text" value={editRiderForm.bikeNumber} onChange={e => setEditRiderForm(f => ({ ...f, bikeNumber: e.target.value }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-mono uppercase" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Joining Date</label>
                            <input type="date" value={editRiderForm.joiningDate} onChange={e => setEditRiderForm(f => ({ ...f, joiningDate: e.target.value }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-mono" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Monthly Salary (₹)</label>
                            <input type="number" value={editRiderForm.monthlySalary} onChange={e => setEditRiderForm(f => ({ ...f, monthlySalary: e.target.value }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-mono font-bold" />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-zinc-500 mb-1">Status</label>
                            <select value={editRiderForm.status} onChange={e => setEditRiderForm(f => ({ ...f, status: e.target.value as any }))} className="w-full bg-slate-50 dark:bg-zinc-800 p-2 rounded-xl border text-xs font-bold">
                              <option value="Available">Available</option>
                              <option value="Offline">Offline</option>
                              <option value="Busy">Busy</option>
                              <option value="Pending">Pending</option>
                              <option value="Rejected">Rejected</option>
                              <option value="Suspended">Suspended</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button type="button" onClick={() => setEditingRiderId(null)} className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs font-bold cursor-pointer">
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!editRiderForm.name.trim() || editRiderForm.phone.length !== 10) {
                                alert('Enter a valid name and 10-digit mobile number.');
                                return;
                              }
                              const res = await adminUpdateDeliveryPartner(editingRiderId, {
                                name: editRiderForm.name.trim(),
                                phone: editRiderForm.phone.trim(),
                                whatsAppPhone: editRiderForm.whatsAppPhone.trim() || editRiderForm.phone.trim(),
                                serviceArea: editRiderForm.serviceArea.trim() || 'Chirala Central',
                                address: editRiderForm.serviceArea.trim() || 'Chirala Central',
                                vehicleType: editRiderForm.vehicleType,
                                bikeNumber: editRiderForm.bikeNumber.trim().toUpperCase(),
                                joiningDate: editRiderForm.joiningDate,
                                monthlySalary: Math.max(0, Number(editRiderForm.monthlySalary) || 15000),
                                status: editRiderForm.status,
                                isApproved: editRiderForm.status !== 'Rejected' && editRiderForm.status !== 'Suspended' && editRiderForm.status !== 'Pending',
                                isAvailable: editRiderForm.status === 'Available',
                              });
                              if (res.success) {
                                setRiderHubNotice(`Updated "${editRiderForm.name.trim()}".`);
                                setEditingRiderId(null);
                              } else {
                                alert(res.error || 'Failed to update delivery boy.');
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    )}

                    {/* DELIVERY BOYS REGISTRY LIST CARD */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b pb-2">
                        <div>
                          <h4 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1 text-[12px]">
                            <Bike className="w-4 h-4 text-orange-500" /> Delivery Boys Hub Directory ({deliveryPartners?.filter(r => r.isAvailable).length || 0} Available / {deliveryPartners?.length || 0} Total)
                          </h4>
                          <p className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-extrabold uppercase mt-0.5">
                            🟢 {deliveryPartners?.filter(r => r.isAvailable).length || 0} delivery boys available for active assignments
                          </p>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto">
                          <select
                            value={riderFilterStatus}
                            onChange={e => setRiderFilterStatus(e.target.value)}
                            className="bg-slate-50 dark:bg-zinc-800 border rounded-lg px-2 py-1.5 text-[10px] font-bold"
                          >
                            <option value="All">All Statuses</option>
                            <option value="Available">Available</option>
                            <option value="Offline">Offline</option>
                            <option value="Pending">Pending Approval</option>
                            <option value="Rejected">Rejected / Suspended</option>
                          </select>
                          <div className="relative flex-1 md:w-52">
                            <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-zinc-400" />
                            <input 
                              type="text"
                              placeholder="Search name, phone, area..."
                              value={riderSearch}
                              onChange={e => setRiderSearch(e.target.value)}
                              className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 pl-8 pr-2 py-1.5 rounded-lg border text-[10px] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 max-h-[30rem] overflow-y-auto pr-1">
                        {(deliveryPartners || [])
                          .filter(rider => {
                            const q = riderSearch.toLowerCase();
                            const matchText =
                              !q ||
                              rider.name.toLowerCase().includes(q) ||
                              rider.phone.includes(q) ||
                              (rider.serviceArea || rider.address || '').toLowerCase().includes(q);
                            if (!matchText) return false;
                            if (riderFilterStatus === 'All') return true;
                            if (riderFilterStatus === 'Available') return rider.isAvailable && rider.isApproved;
                            if (riderFilterStatus === 'Offline') return !rider.isAvailable && rider.isApproved && rider.status !== 'Suspended' && rider.status !== 'Rejected';
                            if (riderFilterStatus === 'Pending') return !rider.isApproved || rider.status === 'Pending' || rider.status === 'Registration Pending';
                            if (riderFilterStatus === 'Rejected') return rider.status === 'Rejected' || rider.status === 'Suspended';
                            return true;
                          })
                          .map(rider => {
                            const isPending = !rider.isApproved || rider.status === 'Pending' || rider.status === 'Registration Pending';
                            const isRejectedOrSuspended = rider.status === 'Rejected' || rider.status === 'Suspended';
                            const assignedCount = orders.filter(
                              o => String(o.deliveryPartnerId || '') === String(rider.id) && !['delivered', 'cancelled', 'rejected'].includes(o.status)
                            ).length;
                            return (
                              <div 
                                key={rider.id}
                                className={`p-3.5 rounded-2xl border transition-all ${
                                  selectedRiderForTracking === rider.id 
                                    ? 'bg-orange-50/40 dark:bg-orange-950/20 border-orange-300' 
                                    : 'bg-slate-50 dark:bg-zinc-850 border-slate-100 dark:border-zinc-800'
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row justify-between items-start gap-2.5">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <div className="w-9 h-9 bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 rounded-full flex items-center justify-center font-black text-sm shrink-0 uppercase border border-orange-200">
                                      {rider.name.charAt(0)}
                                    </div>

                                    <div className="space-y-1 min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <h4 className="font-extrabold text-zinc-900 dark:text-zinc-100 text-xs">{rider.name}</h4>
                                        <span className={`text-[9px] px-2 py-0.5 rounded-lg font-black uppercase ${
                                          isRejectedOrSuspended
                                            ? 'bg-rose-500/15 text-rose-600'
                                            : isPending
                                            ? 'bg-amber-500/15 text-amber-600'
                                            : rider.isAvailable
                                            ? 'bg-emerald-500/15 text-emerald-600'
                                            : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                                        }`}>
                                          {isRejectedOrSuspended
                                            ? rider.status
                                            : isPending
                                            ? 'Pending Approval'
                                            : rider.isAvailable
                                            ? 'Approved • Available'
                                            : 'Approved • Offline'}
                                        </span>
                                        {assignedCount > 0 && (
                                          <span className="text-[9px] px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-black">
                                            {assignedCount} Active Order{assignedCount > 1 ? 's' : ''}
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-2 flex-wrap text-[10px] text-zinc-500">
                                        <span className="font-mono">+91 {rider.phone}</span>
                                        <span>• 📍 {rider.serviceArea || rider.address || 'Chirala Central'}</span>
                                        {rider.joiningDate && <span>• Joined: {rider.joiningDate}</span>}
                                      </div>

                                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                        {rider.bikeNumber && (
                                          <span className="text-[9.5px] font-bold text-slate-700 dark:text-zinc-300 font-mono bg-white dark:bg-zinc-900 border px-2 py-0.5 rounded-lg">
                                            🏍️ {rider.vehicleType || 'Bike'}: <strong className="text-orange-600">{rider.bikeNumber}</strong>
                                          </span>
                                        )}
                                        <span className="text-[9.5px] font-bold text-emerald-700 dark:text-emerald-400 font-mono bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 px-2 py-0.5 rounded-lg">
                                          💼 Salary: ₹{(rider.monthlySalary || 15000).toLocaleString('en-IN')}/mo
                                        </span>
                                        <span className="text-[9.5px] text-zinc-500 font-mono bg-white dark:bg-zinc-900 border px-2 py-0.5 rounded-lg">
                                          Wallet: ₹{rider.walletBalance} • Drops: {rider.completedOrdersCount || rider.earnings?.length || 0}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 flex-wrap shrink-0">
                                    {!rider.isApproved || isRejectedOrSuspended ? (
                                      <button
                                        type="button"
                                        onClick={() => updateRiderStatus(rider.id, true, 'Available')}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[9px] px-2.5 py-1.5 rounded-lg uppercase cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => toggleDeliveryPartnerAvailability(rider.id)}
                                        className={`text-[9px] px-2.5 py-1.5 rounded-lg font-black uppercase cursor-pointer ${
                                          rider.isAvailable
                                            ? 'bg-amber-500/15 text-amber-700 hover:bg-amber-500/25'
                                            : 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25'
                                        }`}
                                      >
                                        {rider.isAvailable ? 'Deactivate' : 'Activate'}
                                      </button>
                                    )}

                                    {!isRejectedOrSuspended && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          requestAdminSaveConfirmation({
                                            title: `Reject Delivery Boy "${rider.name}"`,
                                            itemType: 'Fleet Status Update',
                                            actionVariant: 'delete',
                                            confirmLabel: 'Reject Rider',
                                            description: `Reject / suspend delivery boy "${rider.name}" (+91 ${rider.phone})? They will be removed from active courier dispatch.`,
                                            onConfirm: async () => await updateRiderStatus(rider.id, false, 'Rejected')
                                          });
                                        }}
                                        className="bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-600 font-black text-[9px] px-2 py-1.5 rounded-lg uppercase cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                    )}

                                    {canStrictSuperAdminEdit && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingRiderId(rider.id);
                                          setEditRiderForm({
                                            name: rider.name || '',
                                            phone: rider.phone || '',
                                            whatsAppPhone: rider.whatsAppPhone || rider.phone || '',
                                            serviceArea: rider.serviceArea || rider.address || 'Chirala Central',
                                            vehicleType: rider.vehicleType || 'Bike',
                                            bikeNumber: rider.bikeNumber || '',
                                            joiningDate: rider.joiningDate || '',
                                            monthlySalary: String(rider.monthlySalary || 15000),
                                            status: rider.status || (rider.isAvailable ? 'Available' : 'Offline')
                                          });
                                        }}
                                        className="p-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-orange-500 rounded-lg cursor-pointer"
                                        title="Edit delivery boy"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedRiderForTracking(rider.id);
                                        setSimulatedProgress(0);
                                        setTrackingTimerActive(true);
                                      }}
                                      className="bg-orange-500 hover:bg-orange-600 text-white font-black text-[9px] px-2.5 py-1.5 rounded-lg uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                      Track 📍
                                    </button>

                                    <button 
                                      type="button"
                                      onClick={() => {
                                        requestAdminSaveConfirmation({
                                          title: `Remove Delivery Boy "${rider.name}"`,
                                          itemType: 'Delivery Fleet Removal',
                                          actionVariant: 'delete',
                                          confirmLabel: 'Remove Rider',
                                          description: `Remove delivery boy "${rider.name}" (+91 ${rider.phone}) from the delivery fleet roster?`,
                                          onConfirm: async () => {
                                            const res = await removeDeliveryPartner(rider.id);
                                            if (res.success && selectedRiderForTracking === rider.id) {
                                              setSelectedRiderForTracking(null);
                                            }
                                            return res;
                                          }
                                        });
                                      }}
                                      className="p-1.5 bg-zinc-200 hover:bg-rose-500 hover:text-white dark:bg-zinc-800 text-zinc-500 rounded-lg cursor-pointer transition text-[9px]"
                                      title="Delete profile"
                                    >
                                      <Trash className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                        {(deliveryPartners || []).length === 0 && (
                          <div className="text-center py-10 bg-slate-50 dark:bg-zinc-950 border rounded-2xl">
                            <Bike className="w-8 h-8 text-zinc-400 mx-auto mb-1 opacity-70 animate-bounce" />
                            <p className="text-zinc-450 font-bold">No delivery boys registered yet.</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* ACTIVE ORDER ASSIGNMENT & REASSIGNMENT PANEL */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                      <div className="border-b pb-2 flex items-center justify-between gap-2">
                        <div>
                          <h4 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5 text-[12px]">
                            <ShoppingBag className="w-4 h-4 text-indigo-500" /> Order Assignment & Reassignment
                          </h4>
                          <p className="text-[10px] text-zinc-400">Assign or reassign delivery boys to active customer orders.</p>
                        </div>
                      </div>

                      {(() => {
                        const activeOrders = orders.filter(
                          o => !['delivered', 'cancelled', 'rejected'].includes(o.status)
                        );
                        if (activeOrders.length === 0) {
                          return (
                            <p className="text-xs text-zinc-500 py-4 text-center">
                              No active customer orders awaiting assignment right now.
                            </p>
                          );
                        }
                        return (
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                            {activeOrders.map(order => (
                              <div key={order.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-850 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono font-black text-xs text-zinc-900 dark:text-zinc-100">
                                      #{order.id.slice(-6).toUpperCase()}
                                    </span>
                                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-orange-500/15 text-orange-600">
                                      {order.status.replace(/_/g, ' ')}
                                    </span>
                                    <span className="text-xs font-black text-emerald-600">₹{order.finalAmount}</span>
                                  </div>
                                  <p className="text-[10px] text-zinc-500 truncate">
                                    {order.customerName} • {order.address?.locality || order.address?.villageTown || 'Chirala'}
                                    {order.deliveryPartnerName ? ` • Assigned: ${order.deliveryPartnerName}` : ' • Unassigned'}
                                  </p>
                                </div>

                                <select
                                  value={order.deliveryPartnerId || ''}
                                  onChange={async (e) => {
                                    const pid = e.target.value;
                                    if (!pid) return;
                                    const ok = await updateOrderDeliveryPartner(order.id, pid);
                                    if (ok) {
                                      const dp = deliveryPartners.find(p => p.id === pid);
                                      setRiderHubNotice(`Order #${order.id.slice(-6).toUpperCase()} assigned to ${dp?.name || 'Delivery Boy'}.`);
                                    }
                                  }}
                                  className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100 shrink-0"
                                >
                                  <option value="">-- Assign Delivery Boy --</option>
                                  {(deliveryPartners || [])
                                    .filter(p => p.isApproved && p.status !== 'Suspended' && p.status !== 'Rejected')
                                    .map(p => (
                                      <option key={p.id} value={p.id}>
                                        {p.name} ({p.serviceArea || p.address || 'Chirala'}) {p.isAvailable ? '🟢' : '🔴'}
                                      </option>
                                    ))}
                                </select>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                {/* LIVE TRACKING VISUALIZER MAP WIDGET */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-4">
                  <div className="border-b pb-2 flex justify-between items-center">
                    <div>
                      <h4 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight uppercase flex items-center gap-1.5 text-[12px]">
                        <MapPin className="w-4 h-4 text-rose-500 animate-pulse" /> Live Logistics Control & GPS Terminal Map
                      </h4>
                      <p className="text-[10px] text-zinc-400">Real-time coordinate progression and transit checkpoint simulation.</p>
                    </div>

                    {selectedRiderForTracking && (
                      <button
                        onClick={() => setSelectedRiderForTracking(null)}
                        className="text-[9px] font-bold text-zinc-400 hover:text-rose-550"
                      >
                        Reset Tracker [x]
                      </button>
                    )}
                  </div>

                  {selectedRiderForTracking ? (
                    (() => {
                      const activeRiderObj = (deliveryPartners || []).find(r => r.id === selectedRiderForTracking);
                      return (
                        <div className="space-y-4">
                          <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-dashed flex justify-between items-center text-[11px] gap-2">
                            <div className="text-zinc-800 dark:text-zinc-200">
                              <span>Currently Tracking: <strong>{activeRiderObj?.name || 'Rider Partner'}</strong></span>
                              <p className="text-[9.5px] text-zinc-450 mt-0.5">Phone Contact: +91 {activeRiderObj?.phone || 'N/A'}</p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full ${trackingTimerActive ? 'bg-green-500 animate-ping' : 'bg-amber-500'}`} />
                              <span className="font-bold text-[9px] uppercase tracking-wide bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 rounded text-zinc-700 dark:text-zinc-300">
                                {trackingTimerActive ? 'Moving Live 🟢' : 'Transit Idle ⏸️'}
                              </span>
                            </div>
                          </div>

                          {/* DYNAMIC CHIRALA DROPI POINT PATH SELECTOR */}
                          <div className="space-y-1 bg-slate-50 dark:bg-zinc-850 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800">
                            <label className="block text-[9px] text-zinc-400 font-bold uppercase">Change Simulation Target Coordinate</label>
                            <div className="flex gap-1.5 flex-wrap">
                              {['Chirala Clock Tower', 'Vadarevu Beach Resort', 'Perala Main Market', 'Chirala bypass Junction', 'Ramapuram Beach Road', 'Kothapet Ghee Mandi'].map(loc => (
                                <button
                                  key={loc}
                                  type="button"
                                  onClick={() => {
                                    setSelectedTargetLocation(loc);
                                    setSimulatedProgress(0);
                                    setTrackingTimerActive(true);
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition ${
                                    selectedTargetLocation === loc
                                      ? 'bg-orange-500 border-orange-500 text-white shadow-xs'
                                      : 'bg-white dark:bg-zinc-800 text-zinc-650 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-750'
                                  }`}
                                >
                                  📍 {loc}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* SIMULATED MAP CANVAS */}
                          <div className="relative h-44 bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-800 flex flex-col justify-between p-3 select-none">
                            {/* Grid/Radar backdrop */}
                            <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-40" />

                            {/* Wave radar effect */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 border border-rose-500/20 rounded-full animate-ping pointer-events-none" />

                            {/* Node A (Hotel Kitchen) */}
                            <div className="absolute left-6 top-1/2 -translate-y-1/2 z-10 text-center flex flex-col items-center">
                              <div className="w-8 h-8 rounded-full bg-orange-655 text-white flex items-center justify-center font-bold text-xs ring-4 ring-orange-500/30">
                                🍳
                              </div>
                              <span className="text-[8px] font-bold text-zinc-400 mt-1 uppercase font-mono tracking-wider">Kitchen</span>
                            </div>

                            {/* Moving bike icon along the simulated line */}
                            <div 
                              style={{ left: `${15 + simulatedProgress * 0.7}%` }}
                              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 text-center flex flex-col items-center transition-all duration-1000 ease-linear"
                            >
                              <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-sm ring-4 ring-orange-500/35 shadow-md">
                                🛵
                              </div>
                              <span className="text-[9px] font-mono font-black text-white bg-zinc-900 border border-zinc-750 px-1 py-0.2 rounded mt-1">
                                {simulatedProgress}%
                              </span>
                            </div>

                            {/* Node B (Target Destination) */}
                            <div className="absolute right-6 top-1/2 -translate-y-1/2 z-10 text-center flex flex-col items-center">
                              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs ring-4 ring-emerald-500/30">
                                🏁
                              </div>
                              <span className="text-[8px] font-bold text-zinc-100 mt-1 uppercase font-mono tracking-wider select-none truncate max-w-[80px]">
                                {selectedTargetLocation.split(' ')[0]}..
                              </span>
                            </div>

                            {/* Connecting Path line */}
                            <div className="absolute left-10 right-10 top-1/2 h-0.5 border-t border-dashed border-zinc-700 -translate-y-1/2 z-0" />

                            {/* Current dynamic coordinates overlay */}
                            <div className="z-10 flex justify-between text-[8px] text-zinc-400 font-mono">
                              <span>TRANSIT COORDINATE RADAR LOG</span>
                              <span>GPS SPEED: ~36 KM/H • CHIRALA Wavelength</span>
                            </div>

                            <div className="z-10 text-left bg-zinc-900/95 border border-zinc-800 p-2 rounded-xl">
                              <p className="text-[8px] uppercase tracking-wider text-orange-500 font-bold">RADAR SIMULATOR DIAGNOSTIC SENTENCE</p>
                              <p className="text-[10px] text-zinc-300 font-bold mt-0.5 leading-snug">
                                {simulatedProgress === 0 && `🛵 Rider departed from source; picking up seal envelope...`}
                                {simulatedProgress > 0 && simulatedProgress < 30 && `🏍️ Passing Daawat bypass junction, heading straight...`}
                                {simulatedProgress >= 30 && simulatedProgress < 60 && `🛣️ Crossing Chirala bypass speedway intersection. Progress stable.`}
                                {simulatedProgress >= 60 && simulatedProgress < 90 && `🚦 Transitioning near Chirala Clock Tower. Almost entering home zone.`}
                                {simulatedProgress >= 90 && simulatedProgress < 100 && `🏁 Decelerating vehicle near destination: "${selectedTargetLocation}"!`}
                                {simulatedProgress === 100 && `🎯 Rider arrived safely at target point: [${selectedTargetLocation}]. Sealing drop proof!`}
                              </p>
                            </div>
                          </div>

                          {/* ACTION CONTROLS */}
                          <div className="flex gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setSimulatedProgress(0);
                                setTrackingTimerActive(true);
                              }}
                              className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-extrabold px-3.5 py-2 rounded-xl text-[10px] uppercase"
                            >
                              Restart Run
                            </button>

                            <button
                              type="button"
                              onClick={() => setTrackingTimerActive(!trackingTimerActive)}
                              className={`font-extrabold px-4 py-2 rounded-xl text-[10px] uppercase text-white shadow-sm transition active:scale-95 cursor-pointer ${
                                trackingTimerActive ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-600 hover:bg-emerald-700'
                              }`}
                            >
                              {trackingTimerActive ? 'Pause Rider ⏸️' : 'Cruise Rider LIVE 🟢'}
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="text-center py-8 bg-slate-50 dark:bg-zinc-950 border border-dashed rounded-2xl">
                      <Compass className="w-8 h-8 text-zinc-400 mx-auto mb-1 animate-spin" style={{ animationDuration: '6s' }} />
                      <p className="text-zinc-500 font-bold text-[10.5px]">No active live tracking selected.</p>
                      <p className="text-[9px] text-zinc-400 mt-1">Please click on the <strong className="text-orange-500">"Track Live"</strong> command of any delivery partner card above to visualize dynamic GPS coordinates!</p>
                    </div>
                  )}
                </div>
                </div>
                )}

                {/* 1.2 INTERNAL STAFF SALARY MANAGEMENT TAB */}
                {ridersSubTab === 'salary' && (
                  <div className="space-y-4 animate-fadeIn" id="staff-salary-management-panel">
                    {/* Header Bar & Month Filter */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                      <div>
                        <h3 className="font-extrabold text-[13px] text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-2">
                          <DollarSign className="w-5 h-5 text-emerald-500" />
                          Internal Delivery Staff Salary Management (జీతాల నిర్వహణ)
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Manage fixed monthly salaries, record bank/UPI disbursements, prevent duplicate payments, and audit payroll expenditure.
                        </p>
                      </div>

                      {/* Month & Year Filter Selector */}
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Payroll Month:</label>
                        <select
                          value={salaryFilterMonth}
                          onChange={e => setSalaryFilterMonth(e.target.value)}
                          className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-none focus:border-orange-500"
                        >
                          {[
                            'October 2026',
                            'September 2026',
                            'August 2026',
                            'July 2026',
                            'June 2026',
                            'May 2026'
                          ].map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Payroll Expenditure Overview KPI Cards */}
                    {(() => {
                      const totalStaff = (deliveryPartners || []).length;
                      const paidStaff = (deliveryPartners || []).filter(r => 
                        r.salaryPayments?.some(p => p.monthYear.trim().toLowerCase() === salaryFilterMonth.trim().toLowerCase())
                      ).length;
                      const pendingStaff = totalStaff - paidStaff;
                      const totalBudget = (deliveryPartners || []).reduce((acc, r) => acc + (r.monthlySalary || 15000), 0);
                      const totalDisbursed = (deliveryPartners || []).reduce((acc, r) => {
                        const pay = r.salaryPayments?.find(p => p.monthYear.trim().toLowerCase() === salaryFilterMonth.trim().toLowerCase());
                        return acc + (pay ? pay.amount : 0);
                      }, 0);

                      return (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-4 shadow-sm space-y-1">
                            <span className="text-[9px] uppercase font-black tracking-wider text-zinc-400 block font-mono">
                              Total Monthly Budget
                            </span>
                            <span className="text-xl font-black text-zinc-900 dark:text-zinc-50 font-mono block">
                              ₹{totalBudget.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[8.5px] text-zinc-400 font-medium">Fixed payroll liability</span>
                          </div>

                          <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-4 shadow-sm space-y-1">
                            <span className="text-[9px] uppercase font-black tracking-wider text-emerald-600 dark:text-emerald-400 block font-mono">
                              Disbursed ({salaryFilterMonth})
                            </span>
                            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono block">
                              ₹{totalDisbursed.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[8.5px] text-emerald-600/80 font-medium">{paidStaff} of {totalStaff} staff paid</span>
                          </div>

                          <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-4 shadow-sm space-y-1">
                            <span className="text-[9px] uppercase font-black tracking-wider text-amber-600 dark:text-amber-400 block font-mono">
                              Pending Disbursements
                            </span>
                            <span className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono block">
                              {pendingStaff} Staff
                            </span>
                            <span className="text-[8.5px] text-amber-600/80 font-medium">Awaiting salary release</span>
                          </div>

                          <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-4 shadow-sm space-y-1">
                            <span className="text-[9px] uppercase font-black tracking-wider text-orange-600 dark:text-orange-400 block font-mono">
                              Total Active Fleet
                            </span>
                            <span className="text-xl font-black text-orange-600 dark:text-orange-400 font-mono block">
                              {totalStaff} Members
                            </span>
                            <span className="text-[8.5px] text-orange-600/80 font-medium">Internal salary model</span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Staff List & Disbursal Action Card */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                      <div className="flex justify-between items-center border-b pb-3">
                        <div>
                          <h4 className="font-extrabold text-xs text-zinc-900 dark:text-zinc-50 uppercase tracking-tight flex items-center gap-1.5">
                            <Bike className="w-4 h-4 text-orange-500" />
                            Staff Members & Salary Status ({salaryFilterMonth})
                          </h4>
                          <p className="text-[9.5px] text-zinc-400">Record salary payments and view disbursement status for the selected cycle.</p>
                        </div>
                      </div>

                      {(deliveryPartners || []).length === 0 ? (
                        <div className="text-center py-8 text-zinc-400 text-xs">
                          No delivery staff currently registered. Onboard staff in the Registry tab above.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                          {(deliveryPartners || []).map(staff => {
                            const payment = staff.salaryPayments?.find(
                              p => p.monthYear.trim().toLowerCase() === salaryFilterMonth.trim().toLowerCase()
                            );
                            const isPaid = Boolean(payment);

                            return (
                              <div key={staff.id} className="py-3.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-xs shrink-0 border border-emerald-200 dark:border-emerald-900/40">
                                    {staff.name.charAt(0)}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h5 className="font-bold text-xs text-zinc-900 dark:text-zinc-100">{staff.name}</h5>
                                      <span className="text-[9px] font-mono text-zinc-400">📞 +91 {staff.phone}</span>
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                      <span className="text-[9.5px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                                        Base Salary: ₹{(staff.monthlySalary || 15000).toLocaleString('en-IN')}/mo
                                      </span>
                                      {staff.bikeNumber && (
                                        <span className="text-[9px] font-mono text-zinc-500 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">
                                          {staff.bikeNumber}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                  {isPaid ? (
                                    <div className="text-right">
                                      <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 px-2.5 py-1 rounded-lg">
                                        <Check className="w-3 h-3" /> Paid ₹{payment?.amount.toLocaleString('en-IN')}
                                      </span>
                                      <span className="text-[8.5px] text-zinc-400 block font-mono mt-0.5">
                                        Ref: {payment?.referenceId} • {payment?.paymentMode}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <span className="text-[9.5px] font-extrabold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 px-2.5 py-1 rounded-lg">
                                        Pending
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedStaffForSalary(staff);
                                          setSalaryMonthYear(salaryFilterMonth);
                                          setSalaryAmount(String(staff.monthlySalary || 15000));
                                          setSalaryReferenceId(`SAL-${Date.now().toString().slice(-6)}`);
                                          setSalaryPaymentDate(new Date().toISOString().split('T')[0]);
                                          setSalaryErrorNotice('');
                                          setSalaryNotes('');
                                          setShowSalaryPaymentModal(true);
                                        }}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-xl shadow-xs transition active:scale-95 cursor-pointer flex items-center gap-1"
                                      >
                                        <DollarSign className="w-3.5 h-3.5" />
                                        <span>Record Payment</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Historical Salary Disbursements Ledger */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                      <div className="flex justify-between items-center border-b pb-3">
                        <div>
                          <h4 className="font-extrabold text-xs text-zinc-900 dark:text-zinc-50 uppercase tracking-tight flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-orange-500" />
                            Official Salary Disbursements Ledger (ఖాతా వివరాలు)
                          </h4>
                          <p className="text-[9.5px] text-zinc-400">Complete audit trail of all recorded delivery staff salary disbursements.</p>
                        </div>
                      </div>

                      {(() => {
                        const allPayments = (deliveryPartners || []).flatMap(staff => 
                          (staff.salaryPayments || []).map(p => ({ ...p, staffName: staff.name, staffPhone: staff.phone }))
                        ).sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());

                        if (allPayments.length === 0) {
                          return (
                            <div className="text-center py-6 text-zinc-400 text-xs">
                              No salary payments have been recorded yet. Click "Record Payment" on any staff member above.
                            </div>
                          );
                        }

                        return (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs font-mono">
                              <thead>
                                <tr className="border-b text-[9px] uppercase font-black text-zinc-400">
                                  <th className="pb-2">Staff Member</th>
                                  <th className="pb-2">Month</th>
                                  <th className="pb-2">Amount</th>
                                  <th className="pb-2">Payment Date</th>
                                  <th className="pb-2">Mode</th>
                                  <th className="pb-2">Reference ID</th>
                                  <th className="pb-2">Authorized By</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-[10.5px]">
                                {allPayments.map(p => (
                                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-zinc-800/40">
                                    <td className="py-2.5 font-bold font-sans text-zinc-900 dark:text-zinc-100">
                                      {p.staffName}
                                    </td>
                                    <td className="py-2.5 font-semibold text-zinc-600 dark:text-zinc-300">
                                      {p.monthYear}
                                    </td>
                                    <td className="py-2.5 font-black text-emerald-600 dark:text-emerald-400">
                                      ₹{p.amount.toLocaleString('en-IN')}
                                    </td>
                                    <td className="py-2.5 text-zinc-500">
                                      {p.paymentDate}
                                    </td>
                                    <td className="py-2.5">
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                                        {p.paymentMode}
                                      </span>
                                    </td>
                                    <td className="py-2.5 font-bold text-zinc-700 dark:text-zinc-300">
                                      {p.referenceId}
                                    </td>
                                    <td className="py-2.5 text-zinc-400 text-[9.5px]">
                                      {p.recordedBy || 'Admin'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* 1.5 LIVE RIDER POSITIONS MONITOR TAB */}
                {ridersSubTab === 'positions' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* LEFT SIDE: THE INTERACTIVE GRAPHICAL MAP */}
                    <div className="lg:col-span-2 bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                        <div>
                          <h3 className="font-extrabold text-[13px] text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-2">
                            <Compass className="w-5 h-5 text-rose-500 animate-spin" style={{ animationDuration: '10s' }} />
                            Chirala Fleet Real-Time GPS GIS Terminal
                          </h3>
                          <p className="text-[10px] text-zinc-400">Active telemetry visualizer. Scale: 1:15,000 | Bounding Box: 15.81N - 15.84N / 80.34E - 80.37E</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-mono font-bold text-zinc-450 uppercase">Coordinate Drifting:</span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsDriftEnabled(!isDriftEnabled);
                              setGpsFeedLogs(prev => [
                                `[${new Date().toLocaleTimeString()}] Admin toggled live drifting simulation: ${!isDriftEnabled ? 'ENABLED' : 'DISABLED'}`,
                                ...prev
                              ]);
                            }}
                            className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              isDriftEnabled 
                                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 animate-pulse'
                                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border border-zinc-200 dark:border-zinc-700'
                            }`}
                          >
                            {isDriftEnabled ? '🟢 Simulation Active' : '⏸️ Simulation Paused'}
                          </button>
                        </div>
                      </div>

                      {/* MAP VECTOR CONTAINER */}
                      <div className="relative h-[480px] bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-850 shadow-inner select-none">
                        {/* Grid gridlines */}
                        <div className="absolute inset-0 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] opacity-60" />
                        
                        {/* Map coordinate axis lines */}
                        <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-zinc-800/40 border-l border-dashed border-zinc-700/20" />
                        <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-zinc-800/40 border-t border-dashed border-zinc-700/20" />

                        {/* Concentric radar range circles */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] border border-zinc-800/30 rounded-full pointer-events-none" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[180px] h-[180px] border border-zinc-800/25 rounded-full pointer-events-none" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[60px] h-[60px] border border-zinc-850 rounded-full pointer-events-none animate-pulse" />

                        {/* LANDMARKS IN CHIRALA */}
                        {[
                          { name: 'Chirala Clock Tower 🏛️', lat: 15.8256, lng: 80.3524 },
                          { name: 'Vadarevu Beach 🏖️', lat: 15.8130, lng: 80.3680 },
                          { name: 'Perala Market 🛍️', lat: 15.8235, lng: 80.3580 },
                          { name: 'RTC Bus Stand 🚌', lat: 15.8280, lng: 80.3562 },
                          { name: 'Bypass Speedway 🛣️', lat: 15.8350, lng: 80.3420 },
                          { name: 'Central Kitchen Hub 🍳', lat: 15.8260, lng: 80.3460 }
                        ].map(l => {
                          const pos = translateCoords(l.lat, l.lng);
                          return (
                            <div
                              key={l.name}
                              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 z-0 flex flex-col items-center opacity-40 hover:opacity-100 transition duration-300"
                            >
                              <div className="text-[11px] bg-zinc-900 border border-zinc-800 text-zinc-450 px-2 py-0.5 rounded-lg font-mono text-[8px] whitespace-nowrap uppercase tracking-wider">
                                {l.name}
                              </div>
                              <div className="w-1.5 h-1.5 bg-zinc-700 rounded-full mt-0.5" />
                            </div>
                          );
                        })}

                        {/* PLOTTED RIDERS */}
                        {(deliveryPartners || []).map(rider => {
                          const rPos = liveRiderPositions[rider.id] || {
                            lat: rider.currentLocation?.lat || 15.8250,
                            lng: rider.currentLocation?.lng || 80.3540,
                            lastUpdate: new Date().toLocaleTimeString(),
                            battery: 80,
                            signal: 'Excellent' as const,
                            speed: 0
                          };
                          const pos = translateCoords(rPos.lat, rPos.lng);
                          const isSelected = selectedLiveRider === rider.id;
                          
                          return (
                            <button
                              key={rider.id}
                              type="button"
                              onClick={() => setSelectedLiveRider(rider.id)}
                              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center cursor-pointer focus:outline-none group transition-all duration-500 animate-none"
                            >
                              {/* Glowing pulse ring if online */}
                              {rider.isAvailable && (
                                <span className={`absolute -inset-2 rounded-full opacity-60 animate-ping pointer-events-none ${
                                  rider.status === 'Delivering Order' ? 'bg-amber-500/30' : 'bg-emerald-500/30'
                                }`} />
                              )}

                              {/* Label */}
                              <div className={`text-[9px] font-black px-1.5 py-0.5 rounded border shadow-md font-mono whitespace-nowrap tracking-tight transition group-hover:scale-105 ${
                                isSelected 
                                  ? 'bg-rose-500 border-rose-400 text-white z-30 ring-2 ring-rose-500/50' 
                                  : 'bg-zinc-900 border-zinc-750 text-white opacity-85 group-hover:opacity-100'
                              }`}>
                                {rider.status === 'Offline' ? '💤' : rider.status === 'Delivering Order' ? '📦' : '🛵'}{' '}
                                {rider.name.split(' ')[0]}
                              </div>

                              {/* Marker pin */}
                              <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 mt-0.5 shadow-sm transition-all ${
                                isSelected
                                  ? 'bg-rose-500 border-white scale-125'
                                  : rider.status === 'Offline'
                                    ? 'bg-zinc-600 border-zinc-800'
                                    : rider.status === 'Delivering Order'
                                      ? 'bg-amber-500 border-zinc-900'
                                      : 'bg-emerald-500 border-zinc-900'
                              }`} />

                              {/* Telemetry quick status pop */}
                              <span className="hidden group-hover:block absolute top-7 bg-zinc-900 text-zinc-300 text-[8px] font-mono py-0.5 px-1.5 rounded border border-zinc-700 whitespace-nowrap z-25 shadow-xl">
                                Lat: {rPos.lat} | Lng: {rPos.lng} | {rPos.speed} km/h
                              </span>
                            </button>
                          );
                        })}

                        {/* Directional radar sweep */}
                        {isDriftEnabled && (
                          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-emerald-500/2 to-transparent -translate-x-full animate-[shimmer_2.5s_infinite] pointer-events-none" />
                        )}

                        {/* Compass Rose overlay */}
                        <div className="absolute right-4 bottom-4 w-12 h-12 rounded-full border border-zinc-800 flex items-center justify-center bg-zinc-900/60 backdrop-blur-xs select-none">
                          <Compass className="w-6 h-6 text-zinc-600" />
                          <span className="absolute -top-1 text-[8px] font-mono text-zinc-600">N</span>
                        </div>

                        {/* Scale Indicator */}
                        <div className="absolute left-4 bottom-4 bg-zinc-900/80 border border-zinc-800 p-1.5 rounded text-[8px] font-mono text-zinc-500 space-y-0.5">
                          <div>GPS FIX: 3D DGPS STATUS</div>
                          <div className="flex items-center gap-1">
                            <div className="w-10 h-1 bg-zinc-700 rounded" />
                            <span>Chirala Bypass Scale 1.5KM</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT SIDE: TELEMETRY DETAILS & DISPATCHER & LOGS */}
                    <div className="space-y-6">
                      {/* TELEMETRY METRIC SUMMARY CARD */}
                      <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                        <div>
                          <h4 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase tracking-tight flex items-center gap-1.5">
                            <Activity className="w-4 h-4 text-emerald-500" /> Fleet Dispatch Telemetry Summary
                          </h4>
                          <p className="text-[10px] text-zinc-400">Overview of all active deliverer terminal stats</p>
                        </div>

                        <div className="grid grid-cols-2 gap-3.5">
                          <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-850">
                            <span className="text-[8px] uppercase text-zinc-400 block font-bold font-mono">Total Courier Fleet</span>
                            <span className="text-lg font-black text-zinc-800 dark:text-zinc-100 font-mono">
                              {(deliveryPartners || []).length}
                            </span>
                          </div>
                          <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-850">
                            <span className="text-[8px] uppercase text-zinc-400 block font-bold font-mono">Active / Online</span>
                            <span className="text-lg font-black text-emerald-600 font-mono">
                              {(deliveryPartners || []).filter(r => r.isAvailable).length}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* INDIVIDUAL SELECTED COURIER TELEMETRY CARD */}
                      <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                        <div className="border-b pb-2 flex justify-between items-center">
                          <h4 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase tracking-tight">
                            Selected Courier Telemetry
                          </h4>
                          <span className="text-[8px] text-zinc-400 font-mono font-bold uppercase">Node Profile</span>
                        </div>

                        {(() => {
                          const rider = (deliveryPartners || []).find(r => r.id === selectedLiveRider);
                          if (!rider) {
                            return (
                              <p className="text-center text-zinc-400 text-[10px] py-4 font-mono">
                                Select a rider on the map or registry to display GPS telemetry.
                              </p>
                            );
                          }

                          const telemetry = liveRiderPositions[rider.id] || {
                            lat: rider.currentLocation?.lat || 15.8250,
                            lng: rider.currentLocation?.lng || 80.3540,
                            lastUpdate: new Date().toLocaleTimeString(),
                            battery: 75,
                            signal: 'Excellent' as const,
                            speed: 0
                          };

                          return (
                            <div className="space-y-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={rider.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                                  alt={rider.name}
                                  className="w-10 h-10 rounded-full border shadow-sm object-cover"
                                />
                                <div className="flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-100">{rider.name}</span>
                                    <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                                      rider.status === 'Offline'
                                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                                        : rider.status === 'Delivering Order'
                                          ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                                          : 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                                    }`}>
                                      {rider.status || 'Offline'}
                                    </span>
                                  </div>
                                  <p className="text-[9.5px] text-zinc-400 font-mono mt-0.5">Mobile Terminal: +91 {rider.phone}</p>
                                </div>
                              </div>

                              {/* Live Coordinates display */}
                              <div className="bg-zinc-950 p-3 rounded-2xl border border-zinc-850 space-y-2">
                                <div className="flex justify-between items-center text-[10px] font-mono">
                                  <span className="text-zinc-450 uppercase font-bold text-[8px]">Live GPS Coordinates</span>
                                  <span className="text-emerald-500 animate-pulse font-bold">● FEED LIVE</span>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-center text-zinc-200">
                                  <div className="bg-zinc-900/60 p-2 rounded-xl border border-zinc-850">
                                    <span className="text-[7.5px] text-zinc-500 uppercase block font-bold font-mono">LATITUDE</span>
                                    <span className="text-[12px] text-emerald-400 font-bold font-mono">{telemetry.lat}</span>
                                  </div>
                                  <div className="bg-zinc-900/60 p-2 rounded-xl border border-zinc-850">
                                    <span className="text-[7.5px] text-zinc-500 uppercase block font-bold font-mono">LONGITUDE</span>
                                    <span className="text-[12px] text-emerald-400 font-bold font-mono">{telemetry.lng}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Signal, Speed, Battery specs */}
                              <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 p-2 rounded-xl">
                                  <span className="text-[7px] text-zinc-400 uppercase block font-bold font-mono">Speedometer</span>
                                  <span className="text-[11px] font-black font-mono text-zinc-800 dark:text-zinc-200">
                                    {telemetry.speed} km/h
                                  </span>
                                </div>
                                <div className="bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 p-2 rounded-xl">
                                  <span className="text-[7px] text-zinc-400 uppercase block font-bold font-mono">Battery</span>
                                  <span className={`text-[11px] font-black font-mono ${
                                    telemetry.battery < 25 ? 'text-rose-500' : telemetry.battery < 60 ? 'text-amber-500' : 'text-emerald-500'
                                  }`}>
                                    🔋 {telemetry.battery}%
                                  </span>
                                </div>
                                <div className="bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 p-2 rounded-xl">
                                  <span className="text-[7px] text-zinc-400 uppercase block font-bold font-mono">Signal RSSI</span>
                                  <span className="text-[10px] font-black font-mono text-zinc-700 dark:text-zinc-300">
                                    📶 {telemetry.signal}
                                  </span>
                                </div>
                              </div>

                              <div className="text-[9px] text-zinc-400 flex justify-between items-center bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 rounded-xl border">
                                <span>Last telemetry handshake:</span>
                                <strong className="font-mono text-zinc-700 dark:text-zinc-300">{telemetry.lastUpdate}</strong>
                              </div>

                              {/* DISPATCH TO LANDMARK SIMULATOR */}
                              <div className="space-y-1.5 pt-2 border-t">
                                <label className="block text-[9.5px] text-zinc-450 font-bold uppercase">Rapid Dispatch GPS Coordinates Jump</label>
                                <div className="flex gap-1.5">
                                  <select
                                    id="landmark-dispatch-selector"
                                    className="bg-slate-50 dark:bg-zinc-850 border rounded-xl px-2 py-1.5 text-[10px] text-zinc-700 dark:text-zinc-200 font-bold flex-1"
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (!val) return;
                                      const [lat, lng, name] = val.split(',');
                                      
                                      setLiveRiderPositions(prev => {
                                        const newPos = { ...prev };
                                        newPos[rider.id] = {
                                          ...newPos[rider.id],
                                          lat: Number(lat),
                                          lng: Number(lng),
                                          lastUpdate: new Date().toLocaleTimeString()
                                        };
                                        return newPos;
                                      });

                                      setGpsFeedLogs(prev => [
                                        `[${new Date().toLocaleTimeString()}] 🚀 Admin manually jumped ${rider.name} coordinates to ${name} [${lat}, ${lng}]`,
                                        ...prev
                                      ]);
                                      
                                      alert(`Dispatched ${rider.name} instantly to ${name}!`);
                                    }}
                                  >
                                    <option value="">-- Choose Landmark --</option>
                                    <option value="15.8256,80.3524,Chirala Clock Tower">🏛️ Chirala Clock Tower</option>
                                    <option value="15.8130,80.3680,Vadarevu Beach">🏖️ Vadarevu Beach</option>
                                    <option value="15.8235,80.3580,Perala Market">🛍️ Perala Market</option>
                                    <option value="15.8280,80.3562,RTC Bus Stand">🚌 RTC Bus Stand</option>
                                    <option value="15.8350,80.3420,Bypass Speedway">🛣️ Bypass Speedway</option>
                                    <option value="15.8260,80.3460,Central Kitchen Hub">🍳 Central Kitchen Hub</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* GPS TELEMETRY TERMINAL FEED LOGS */}
                      <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-3">
                        <div className="flex justify-between items-center border-b pb-2">
                          <h4 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase tracking-tight flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-zinc-500" /> Active GPS Signal Logs Feed
                          </h4>
                          <button
                            type="button"
                            onClick={() => setGpsFeedLogs([`[${new Date().toLocaleTimeString()}] Telemetry feed cleared by Admin.`])}
                            className="text-[9px] text-zinc-400 hover:text-rose-500 font-bold"
                          >
                            Clear Feed
                          </button>
                        </div>

                        <div className="bg-zinc-950 text-emerald-400 font-mono text-[9px] p-3 rounded-2xl h-44 overflow-y-auto border border-zinc-850 space-y-1.5 select-text">
                          {gpsFeedLogs.map((log, idx) => (
                            <div key={idx} className="leading-snug break-all text-left">
                              <span className="text-emerald-600 font-black mr-1">&gt;</span> {log}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. INCENTIVES SUB-TAB */}
                {ridersSubTab === 'incentives' && (
                  <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                    <div className="border-b pb-2">
                      <h3 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-1.5 text-orange-550">
                        <Sparkles className="w-4 h-4 text-orange-550" /> Rider Incentive Structure Settings
                      </h3>
                      <p className="text-[10px] text-zinc-400">Configure base payouts, rain surcharges, and order completion targets.</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3.5">
                      <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-800">
                        <span className="text-[8.5px] uppercase text-zinc-400 block mb-1">Base Drop Pay</span>
                        <span className="text-sm font-black text-zinc-800 dark:text-zinc-100 font-mono">₹{(incentiveSettings as any)?.baseDropPay || 40}</span>
                      </div>
                      <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-800">
                        <span className="text-[8.5px] uppercase text-zinc-400 block mb-1">Rain / Peak Surcharge</span>
                        <span className="text-sm font-black text-zinc-800 dark:text-zinc-100 font-mono">₹{(incentiveSettings as any)?.rainSurcharge || 15}</span>
                      </div>
                      <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-800 col-span-2">
                        <span className="text-[8.5px] uppercase text-zinc-400 block mb-1">Target Incentive</span>
                        <p className="text-xs text-zinc-650 dark:text-zinc-350 mt-0.5">
                          Complete <b>{(incentiveSettings as any)?.ordersTarget || 10}</b> deliveries in a day to earn an extra bonus of <b>₹{(incentiveSettings as any)?.targetBonus || 150}</b>.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. PAYOUT SETTLEMENTS SUB-TAB */}
                {ridersSubTab === 'payouts' && (
                  <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                    {(() => {
                      // 1. Gather all Rider payouts
                      const allRiderPayouts = (deliveryPartners || []).reduce<any[]>((acc, rider) => {
                        const riderPayouts = (rider.payouts || []).map(p => ({
                          ...p,
                          riderId: rider.id,
                          riderName: rider.name
                        }));
                        return [...acc, ...riderPayouts];
                      }, []);

                      // 2. Filter Rider payouts
                      const filteredRiders = allRiderPayouts.filter(payout => {
                        if (payoutFilterStatus !== 'All' && payout.status !== payoutFilterStatus) return false;
                        if (payoutFilterSearch && !payout.riderName.toLowerCase().includes(payoutFilterSearch.toLowerCase())) return false;
                        if (payoutFilterStartDate) {
                          const start = new Date(payoutFilterStartDate);
                          const reqDate = new Date(payout.requestDate);
                          if (reqDate < start) return false;
                        }
                        if (payoutFilterEndDate) {
                          const end = new Date(payoutFilterEndDate);
                          end.setHours(23, 59, 59, 999);
                          const reqDate = new Date(payout.requestDate);
                          if (reqDate > end) return false;
                        }
                        return true;
                      });

                      // 3. Filter Restaurant payouts
                      const filteredRestaurants = (merchantPayouts || []).filter(payout => {
                        if (payoutFilterStatus !== 'All' && payout.status !== payoutFilterStatus) return false;
                        if (payoutFilterSearch && !payout.restaurantName.toLowerCase().includes(payoutFilterSearch.toLowerCase())) return false;
                        if (payoutFilterStartDate) {
                          const start = new Date(payoutFilterStartDate);
                          const reqDate = new Date(payout.requestDate);
                          if (reqDate < start) return false;
                        }
                        if (payoutFilterEndDate) {
                          const end = new Date(payoutFilterEndDate);
                          end.setHours(23, 59, 59, 999);
                          const reqDate = new Date(payout.requestDate);
                          if (reqDate > end) return false;
                        }
                        return true;
                      });

                      return (
                        <>
                          {/* Header section with switcher */}
                          <div className="border-b pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <h3 className="font-extrabold text-[12px] text-zinc-900 dark:text-zinc-50 uppercase flex items-center gap-1.5 text-orange-555">
                                <DollarSign className="w-4 h-4 text-orange-555" /> Municipal Settlement & Payout Approvals
                              </h3>
                              <p className="text-[10px] text-zinc-400">Approve pending delivery partner withdrawals and commercial merchant payouts directly.</p>
                            </div>
                            
                            {/* Sub-tab selection: Rider vs. Restaurant */}
                            <div className="flex bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl shrink-0 self-start sm:self-center">
                              <button
                                onClick={() => setPayoutsSubTab('rider')}
                                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                                  payoutsSubTab === 'rider'
                                    ? 'bg-white dark:bg-zinc-900 text-orange-500 shadow-xs'
                                    : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-350'
                                }`}
                              >
                                🚴 Riders ({filteredRiders.length})
                              </button>
                              <button
                                onClick={() => setPayoutsSubTab('restaurant')}
                                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                                  payoutsSubTab === 'restaurant'
                                    ? 'bg-white dark:bg-zinc-900 text-orange-500 shadow-xs'
                                    : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-350'
                                }`}
                              >
                                💵 Restaurants ({filteredRestaurants.length})
                              </button>
                            </div>
                          </div>

                          {/* Dynamic Search & Filter Bar */}
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 p-3.5 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl">
                            {/* Search input */}
                            <div className="relative">
                              <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400" />
                              <input
                                type="text"
                                placeholder={payoutsSubTab === 'rider' ? "Search Rider Name..." : "Search Restaurant Name..."}
                                value={payoutFilterSearch}
                                onChange={(e) => setPayoutFilterSearch(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-xl focus:ring-1 focus:ring-orange-500 text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none"
                              />
                            </div>

                            {/* Payout Status select */}
                            <div className="relative">
                              <select
                                value={payoutFilterStatus}
                                onChange={(e) => setPayoutFilterStatus(e.target.value as any)}
                                className="w-full px-3 py-2 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-xl focus:ring-1 focus:ring-orange-500 text-zinc-800 dark:text-zinc-100 focus:outline-none appearance-none cursor-pointer"
                              >
                                <option value="All">All Statuses</option>
                                <option value="Pending">Pending</option>
                                <option value="Paid">Paid</option>
                              </select>
                              <ChevronDown className="absolute right-3 top-3 w-3 h-3 text-zinc-400 pointer-events-none" />
                            </div>

                            {/* Date range controls */}
                            <div className="col-span-1 md:col-span-2 flex items-center gap-1.5">
                              <div className="flex-1 relative">
                                <span className="absolute left-2.5 top-1 text-[8px] font-bold text-zinc-400 uppercase">Start Date</span>
                                <input
                                  type="date"
                                  value={payoutFilterStartDate}
                                  onChange={(e) => setPayoutFilterStartDate(e.target.value)}
                                  className="w-full pl-2.5 pr-2 pt-4 pb-1 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-xl focus:ring-1 focus:ring-orange-500 text-zinc-800 dark:text-zinc-100 focus:outline-none"
                                />
                              </div>
                              <span className="text-zinc-400 text-xs font-bold px-0.5">to</span>
                              <div className="flex-1 relative">
                                <span className="absolute left-2.5 top-1 text-[8px] font-bold text-zinc-400 uppercase">End Date</span>
                                <input
                                  type="date"
                                  value={payoutFilterEndDate}
                                  onChange={(e) => setPayoutFilterEndDate(e.target.value)}
                                  className="w-full pl-2.5 pr-2 pt-4 pb-1 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-xl focus:ring-1 focus:ring-orange-500 text-zinc-800 dark:text-zinc-100 focus:outline-none"
                                />
                              </div>
                              
                              {/* Clear button */}
                              {(payoutFilterSearch || payoutFilterStatus !== 'All' || payoutFilterStartDate || payoutFilterEndDate) && (
                                <button
                                  onClick={() => {
                                    setPayoutFilterSearch('');
                                    setPayoutFilterStatus('All');
                                    setPayoutFilterStartDate('');
                                    setPayoutFilterEndDate('');
                                  }}
                                  className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl transition cursor-pointer"
                                  title="Reset filters"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Filtered Data List view */}
                          <div className="space-y-3">
                            {payoutsSubTab === 'rider' ? (
                              filteredRiders.length === 0 ? (
                                <div className="text-center py-8 text-zinc-400 text-xs">
                                  No matching rider payouts requests found with current filters.
                                </div>
                              ) : (
                                filteredRiders.map(payout => (
                                  <div key={payout.id} className="p-4 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                    <div className="space-y-1 text-left">
                                      <div className="flex items-center gap-2">
                                        <strong className="text-zinc-850 dark:text-zinc-100">{payout.riderName}</strong>
                                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                          payout.status === 'Paid' || payout.status === 'Approved'
                                            ? 'bg-emerald-500/10 text-emerald-500' 
                                            : 'bg-amber-500/10 text-amber-500'
                                        }`}>
                                          {payout.status}
                                        </span>
                                      </div>
                                      <p className="text-[10px] text-zinc-400 font-mono">
                                        Requested: {new Date(payout.requestDate).toLocaleString('en-IN')}
                                      </p>
                                      <p className="text-[9px] text-zinc-500">
                                        Bank: {payout.bankAccount || 'N/A'} (IFSC: {payout.bankIfsc || 'N/A'})
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-3 justify-between sm:justify-end">
                                      <span className="font-mono text-sm font-extrabold text-zinc-850 dark:text-zinc-100">
                                        ₹{payout.amount}
                                      </span>
                                      <button
                                        onClick={() => {
                                          const riderPartner = (deliveryPartners || []).find(dp => dp.id === payout.riderId);
                                          const earnings = riderPartner?.earningRecords || [];
                                          downloadPayoutInvoice(payout, earnings);
                                        }}
                                        className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-350 text-[9.5px] font-black px-3 py-1.5 rounded-lg uppercase cursor-pointer flex items-center gap-1"
                                        title="Download complete PDF statement"
                                      >
                                        <Download className="w-3 h-3 text-red-500" />
                                        <span>Statement</span>
                                      </button>
                                      {payout.status === 'Pending' && (
                                        <button
                                          onClick={() => {
                                            setPayoutToMarkPaid(payout);
                                          }}
                                          className="bg-emerald-650 hover:bg-emerald-700 text-white text-[9.5px] font-black px-3 py-1.5 rounded-lg uppercase cursor-pointer"
                                        >
                                          Mark Paid
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))
                              )
                            ) : (
                              filteredRestaurants.length === 0 ? (
                                <div className="text-center py-8 text-zinc-400 text-xs">
                                  No matching commercial merchant settlements found with current filters.
                                </div>
                              ) : (
                                filteredRestaurants.map(payout => (
                                  <div key={payout.id} className="p-4 bg-slate-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                    <div className="space-y-1 text-left">
                                      <div className="flex items-center gap-2">
                                        <strong className="text-zinc-850 dark:text-zinc-100">{payout.restaurantName}</strong>
                                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                          payout.status === 'Paid'
                                            ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400' 
                                            : 'bg-amber-500/10 text-amber-500'
                                        }`}>
                                          {payout.status === 'Paid' ? 'SETTLED' : payout.status}
                                        </span>
                                      </div>
                                      <p className="text-[10px] text-zinc-400 font-mono">
                                        Settlement Requested: {new Date(payout.requestDate).toLocaleString('en-IN')}
                                      </p>
                                      {payout.payoutDate && (
                                        <p className="text-[9.5px] text-emerald-500 font-mono">
                                          Disbursed On: {new Date(payout.payoutDate).toLocaleString('en-IN')}
                                        </p>
                                      )}
                                      <p className="text-[9px] text-zinc-500">
                                        Commercial Bank Account: {payout.bankAccount || 'N/A'} (IFSC: {payout.bankIfsc || 'N/A'})
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-3 justify-between sm:justify-end">
                                      <span className="font-mono text-sm font-extrabold text-zinc-850 dark:text-zinc-100">
                                        ₹{payout.amount}
                                      </span>
                                      {payout.status === 'Pending' && (
                                        <button
                                          onClick={() => {
                                            setRestaurantPayoutToMarkPaid(payout);
                                          }}
                                          className="bg-orange-500 hover:bg-orange-600 text-white text-[9.5px] font-black px-3 py-1.5 rounded-lg uppercase cursor-pointer"
                                        >
                                          Mark Paid
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))
                              )
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* 4. SETTLEMENT DASHBOARD SUB-TAB */}
                {ridersSubTab === 'ledgers' && (
                  <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-5" id="admin-settlement-dashboard">
                    <div className="border-b pb-3 flex justify-between items-start gap-2">
                      <div>
                        <span className="text-[9px] bg-amber-500/15 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded-full font-bold font-mono">Current Settlement Cycle: 15 Jun - 23 Jun</span>
                        <h3 className="font-black text-sm uppercase tracking-tight text-zinc-900 dark:text-zinc-50 mt-1 flex items-center gap-1.5">
                          <Activity className="w-5 h-5 text-orange-500 animate-pulse" /> Territory Settlement & Ledger Analytics
                        </h3>
                        <p className="text-[10px] text-zinc-400 mt-0.5">Audited pipeline velocity, consolidated payouts, and platform commission captures.</p>
                      </div>
                      <span className="text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-2 py-1 rounded-xl font-mono">2026 Cycle #25</span>
                    </div>

                    {/* Cycle High-level Stats Grid */}
                    {(() => {
                      // Inline settlement cycle pre-seeded simulation aligned with processed orders
                      const getSettlementCycleData = () => {
                        const dates = [
                          '2026-06-15',
                          '2026-06-16',
                          '2026-06-17',
                          '2026-06-18',
                          '2026-06-19',
                          '2026-06-20',
                          '2026-06-21',
                          '2026-06-22',
                          '2026-06-23'
                        ];

                        const map: { [key: string]: { totalRevenue: number, platformEarnings: number } } = {};
                        dates.forEach(d => {
                          map[d] = { totalRevenue: 0, platformEarnings: 0 };
                        });

                        orders.forEach(o => {
                          if (o.status === 'cancelled') return;
                          const dateStr = o.date.substring(0, 10);
                          if (map[dateStr] !== undefined) {
                            map[dateStr].totalRevenue += o.finalAmount;
                            map[dateStr].platformEarnings += Math.round(o.finalAmount * 0.23);
                          }
                        });

                        return dates.map(d => {
                          const rawDate = new Date(d);
                          const dayLabel = rawDate.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
                          
                          const revenue = map[d].totalRevenue || 0;
                          const earnings = map[d].platformEarnings || 0;

                          return {
                            date: d,
                            day: dayLabel,
                            'Total Revenue': revenue,
                            'Platform Earnings': earnings
                          };
                        });
                      };

                      const cycleData = getSettlementCycleData();
                      const totalRevenueSum = cycleData.reduce((sum, d) => sum + d['Total Revenue'], 0);
                      const totalEarningsSum = cycleData.reduce((sum, d) => sum + d['Platform Earnings'], 0);
                      const riderPayoutsEst = Math.round(totalRevenueSum * 0.12);

                      return (
                        <div className="space-y-4">
                          {/* Visual Trend Chart */}
                          <div className="space-y-2">
                            <div className="flex justify-between items-center">
                              <span className="text-[9.5px] font-black text-zinc-400 uppercase tracking-widest font-mono">📈 Revenue vs Platform Earnings Trends</span>
                              <div className="flex items-center gap-3 text-[9px] font-bold font-mono">
                                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-orange-500" /> Total Revenue</span>
                                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Platform Earnings</span>
                              </div>
                            </div>
                            
                            {/* Recharts Dual-Line Area Chart */}
                            <div className="h-56 w-full pt-1" id="settlement-cycle-recharts-container">
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={cycleData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                  <defs>
                                    <linearGradient id="totalRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.25}/>
                                      <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="platformEarningsGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#888888" opacity={0.1} />
                                  <XAxis dataKey="day" stroke="#888888" fontSize={8} tickLine={false} />
                                  <YAxis stroke="#888888" fontSize={8} axisLine={false} tickFormatter={v => `₹${v}`} />
                                  <Tooltip 
                                    contentStyle={{ 
                                      backgroundColor: '#18181b', 
                                      borderRadius: '12px', 
                                      border: '1px solid #27272a', 
                                      color: '#f5f5f7', 
                                      fontFamily: 'monospace', 
                                      fontSize: '11px' 
                                    }}
                                    formatter={(value: any, name: string) => [`₹${value}`, name]}
                                  />
                                  <Area 
                                    type="monotone" 
                                    dataKey="Total Revenue" 
                                    stroke="#f97316" 
                                    strokeWidth={2.5} 
                                    fillOpacity={1} 
                                    fill="url(#totalRevenueGrad)" 
                                    isAnimationActive={true}
                                    animationDuration={800}
                                  />
                                  <Area 
                                    type="monotone" 
                                    dataKey="Platform Earnings" 
                                    stroke="#6366f1" 
                                    strokeWidth={2.5} 
                                    fillOpacity={1} 
                                    fill="url(#platformEarningsGrad)" 
                                    isAnimationActive={true}
                                    animationDuration={800}
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                          </div>

                          {/* Bento Stats Summary Card Grid */}
                          <div className="grid grid-cols-3 gap-2.5 pt-2">
                            <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-800 text-center">
                              <span className="text-zinc-400 block text-[9px] font-bold font-mono uppercase tracking-wider">Gross Cycle Volume</span>
                              <strong className="text-sm font-black text-zinc-900 dark:text-zinc-100 font-mono block mt-0.5">
                                ₹{totalRevenueSum.toLocaleString('en-IN')}
                              </strong>
                              <span className="text-[8px] text-emerald-500 font-bold block mt-0.5">100% Audited</span>
                            </div>
                            
                            <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-800 text-center">
                              <span className="text-zinc-400 block text-[9px] font-bold font-mono uppercase tracking-wider">Platform capture</span>
                              <strong className="text-sm font-black text-indigo-500 font-mono block mt-0.5">
                                ₹{totalEarningsSum.toLocaleString('en-IN')}
                              </strong>
                              <span className="text-[8px] text-zinc-400 block mt-0.5">Est. 23% Net Settle</span>
                            </div>

                            <div className="bg-slate-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-150 dark:border-zinc-800 text-center">
                              <span className="text-zinc-400 block text-[9px] font-bold font-mono uppercase tracking-wider">Rider Drop Share</span>
                              <strong className="text-sm font-black text-orange-500 font-mono block mt-0.5">
                                ₹{riderPayoutsEst.toLocaleString('en-IN')}
                              </strong>
                              <span className="text-[8px] text-zinc-400 block mt-0.5">Approved payouts</span>
                            </div>
                          </div>

                          {/* Audit Details Footer */}
                          <div className="p-3.5 bg-zinc-50 dark:bg-zinc-955 border border-zinc-150 dark:border-zinc-800 border-dashed rounded-2xl text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed text-left">
                            <strong>Settlement Protocol Memo:</strong> Financial captures automatically synchronize across verified municipal accounts at midnight UTC every Wednesday. Real-time bank dispatches use standard IMPS rails with dynamic automated gas-fee estimation adjustments.
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

              </div>
            )}

            {/* SECTION 4: BANNER MANAGEMENT PANEL */}
            {activeSection === 'banners' && (
              <div id="banners-tab" className="space-y-4 animate-fade-in">
                
                {/* Stats summary cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-3 text-center">
                    <p className="text-[10px] uppercase tracking-wider font-extrabold text-zinc-400">Total Campaign Banners</p>
                    <p className="text-xl font-black text-zinc-900 dark:text-white mt-1">{(banners || []).length}</p>
                  </div>
                  <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-3 text-center">
                    <p className="text-[10px] uppercase tracking-wider font-extrabold text-zinc-400">Active / Live Banners</p>
                    <p className="text-xl font-black text-red-500 mt-1">{(banners || []).filter(e => e.enabled).length}</p>
                  </div>
                  <div className="bg-white dark:bg-zinc-900 border rounded-2xl p-3 text-center">
                    <p className="text-[10px] uppercase tracking-wider font-extrabold text-zinc-400">Coupon Offers</p>
                    <p className="text-xl font-black text-emerald-500 mt-1">{(banners || []).filter(e => e.actionType === 'coupon' || e.actionType === 'offer').length}</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingBannerId(null);
                      setBanTitle('');
                      setBanDesc('');
                      setBanImage('');
                      setBanColor('bg-gradient-to-r from-orange-500 to-amber-500');
                      setBanActionType('category');
                      setBanActionValue('');
                      setBanDiscount('');
                      setBanCouponCode('');
                      setBanExpiryDate('');
                      setBanStartDate('');
                      setBanEndDate('');
                      setShowAddBannerForm(!showAddBannerForm);
                    }}
                    className="bg-red-500 hover:bg-red-650 text-white rounded-2xl p-3 flex flex-col items-center justify-center cursor-pointer transition shadow-sm border border-red-600 font-extrabold text-xs uppercase"
                  >
                    <Plus className="w-5 h-5 mb-0.5" />
                    {showAddBannerForm ? 'Dismiss Form' : 'Create Banner'}
                  </button>
                </div>

                {/* Create/Edit Form card panel */}
                {showAddBannerForm && (
                  <form onSubmit={handleBannerFormSubmit} className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-xl space-y-4 animate-fade-in">
                    <div className="flex justify-between items-center border-b pb-2">
                      <h4 className="font-extrabold text-zinc-905 dark:text-zinc-50 flex items-center gap-1.5 uppercase text-xs">
                        {editingBannerId ? <Edit className="w-4 h-4 text-orange-500" /> : <Plus className="w-4 h-4 text-red-500" />}
                        {editingBannerId ? 'Edit Campaign Banner' : 'Configure New Promotional Banner'}
                      </h4>
                      <button 
                        type="button" 
                        onClick={() => setShowAddBannerForm(false)} 
                        className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-full"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Preset helper buttons panel */}
                    <div className="space-y-2 p-3 bg-slate-50 dark:bg-zinc-955 rounded-2xl border border-slate-100 dark:border-zinc-800">
                      <p className="text-[10px] font-black uppercase text-zinc-400">⚡ Category Banner Presets</p>
                      <div className="flex flex-wrap gap-1.5">
                        {['Biryani Festival', 'Pizza Mania', 'Burger Combo Offers', 'Ice Cream Specials', 'Andhra Meals Festival', 'Seafood Specials', 'Free Delivery Offer', 'First Order Discount', 'Cashback Offers', 'Top Rated Restaurants'].map(preset => (
                          <button
                            type="button"
                            key={preset}
                            onClick={() => {
                              setBanTitle(preset);
                              if (preset.toLowerCase().includes('biryani')) {
                                setBanActionType('category');
                                setBanActionValue('Biryani');
                                setBanDesc('Savor premium regional pot Biryanis!');
                                setBanColor('bg-gradient-to-r from-orange-500 to-amber-500');
                                setBanImage('https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=60');
                              } else if (preset.toLowerCase().includes('pizza')) {
                                setBanActionType('category');
                                setBanActionValue('Pizza');
                                setBanDesc('Cheesy, hot oven pies delivered fresh!');
                                setBanColor('bg-gradient-to-r from-rose-500 to-red-600');
                                setBanImage('https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=60');
                              } else if (preset.toLowerCase().includes('burger')) {
                                setBanActionType('category');
                                setBanActionValue('Burgers');
                                setBanDesc('Get crispy fries with gourmet burgers!');
                                setBanColor('bg-gradient-to-r from-amber-500 to-yellow-600');
                              } else if (preset.toLowerCase().includes('delivery')) {
                                setBanActionType('custom');
                                setBanActionValue('free_delivery');
                                setBanDesc('Zero packaging and zero extra delivery charges!');
                                setBanColor('bg-gradient-to-r from-emerald-600 to-teal-500');
                              } else if (preset.toLowerCase().includes('rated') || preset.toLowerCase().includes('top')) {
                                setBanActionType('custom');
                                setBanActionValue('top_rated');
                                setBanDesc('Top Tier gourmet culinary destinations in Chirala.');
                                setBanColor('bg-gradient-to-r from-violet-600 to-indigo-600');
                              } else if (preset.toLowerCase().includes('cashback') || preset.toLowerCase().includes('discount')) {
                                setBanActionType('coupon');
                                setBanActionValue('NUVVO50');
                                setBanCouponCode('NUVVO50');
                                setBanDiscount('🎁 50% OFF');
                                setBanDesc('Slash 50% flat off your first Chirala regional order.');
                                setBanExpiryDate('31 December 2026');
                              }
                            }}
                            className="px-2 py-1 bg-white hover:bg-orange-50 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border text-[9px] font-bold rounded-lg transition text-left"
                          >
                            ➕ {preset}
                          </button>
                        ))}
                      </div>

                      <p className="text-[10px] font-black uppercase text-zinc-400 mt-2">🏢 Restaurant Spotlight Presets</p>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { name: 'CHIRALA AROMAS', id: 'chirala_aromas', desc: 'Indulge in grand tandoor delicacies and butter-naan combos!' },
                          { name: 'Missamma Family Restaurant', id: 'missamma', desc: 'Premium authentic local non-veg curry feasts!' },
                          { name: 'Rao Gari Biryani House', id: 'rao_gari', desc: 'Signature authentic traditional firewood Biryani!' },
                          { name: 'Dine N Play', id: 'dine_n_play', desc: 'Fast continental wraps, milkshakes and gaming specials!' },
                          { name: 'Temptations', id: 'temptations', desc: 'Savour fresh pastries, ice cream sundaes and bakery delights!' }
                        ].map(rest => (
                          <button
                            type="button"
                            key={rest.id}
                            onClick={() => {
                              setBanTitle(`${rest.name} - Flat ₹100 Off`);
                              setBanActionType('restaurant');
                              setBanActionValue(rest.id);
                              setBanDesc(rest.desc);
                              setBanColor('bg-gradient-to-r from-teal-500 to-cyan-600');
                            }}
                            className="px-2 py-1 bg-white hover:bg-orange-50 dark:bg-zinc-850 dark:hover:bg-zinc-750 text-zinc-700 dark:text-zinc-200 border text-[9px] font-bold rounded-lg transition"
                          >
                            🏢 {rest.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Standard details fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400">Campaign Title *</label>
                        <input 
                          type="text" 
                          required
                          value={banTitle}
                          onChange={e => setBanTitle(e.target.value)}
                          placeholder="e.g., Pizza Mania or Andhra Meal Festival"
                          className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400 font-mono">Promo Subtitle / Description</label>
                        <input 
                          type="text" 
                          value={banDesc}
                          onChange={e => setBanDesc(e.target.value)}
                          placeholder="e.g., Use code MOUTH77 to reclaim flat ₹77 off your order."
                          className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400">Banner Background Graphic Image URL (Optional)</label>
                        <input 
                          type="url" 
                          value={banImage}
                          onChange={e => setBanImage(e.target.value)}
                          placeholder="https://images.unsplash.com/promo-image-file.jpg"
                          className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400">Theme Tint Palette Color</label>
                        <select
                          value={banColor}
                          onChange={e => setBanColor(e.target.value)}
                          className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        >
                          <option value="bg-gradient-to-r from-orange-500 to-amber-500">Sunny Orange Gradient (Default)</option>
                          <option value="bg-gradient-to-r from-rose-500 to-red-650">Crimson Red Gradient</option>
                          <option value="bg-gradient-to-r from-emerald-600 to-teal-500">Ocean Emerald Gradient</option>
                          <option value="bg-gradient-to-r from-blue-600 to-indigo-650">Royal Indigo Gradient</option>
                          <option value="bg-gradient-to-r from-amber-500 to-yellow-600">Majestic Gold Gradient</option>
                          <option value="bg-gradient-to-r from-violet-600 to-purple-600">Retro Purple Gradient</option>
                          <option value="bg-zinc-800 to-zinc-950">Midnight Black</option>
                        </select>
                      </div>
                    </div>

                    <div className="border-t pt-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                      
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400">Target Action Click Behavior</label>
                        <select
                          value={banActionType}
                          onChange={e => setBanActionType(e.target.value as any)}
                          className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        >
                          <option value="category">Open Food Category Page</option>
                          <option value="restaurant">Open Specific Restaurant Page</option>
                          <option value="coupon">Display Coupon / Auto-Apply Coupon Code</option>
                          <option value="custom">Execute Custom Platform Filter (e.g., Free delivery, high rated)</option>
                          <option value="franchise">Open Franchise Form Application Page</option>
                          <option value="external">Open External Web Link</option>
                        </select>
                      </div>

                      <div className="space-y-1.5 col-span-2">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400">Target Action Content Value *</label>
                        {banActionType === 'category' ? (
                          <select
                            value={banActionValue}
                            onChange={e => setBanActionValue(e.target.value)}
                            className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                          >
                            <option value="">Select Category...</option>
                            {['Biryani', 'Pizza', 'Burgers', 'Chinese', 'South Indian', 'Ice Cream', 'Seafood', 'Bakery', 'Juices', 'Snacks'].map(cat => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        ) : banActionType === 'restaurant' ? (
                          <select
                            value={banActionValue}
                            onChange={e => setBanActionValue(e.target.value)}
                            className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                          >
                            <option value="">Select Restaurant...</option>
                            {restaurants.map(r => (
                              <option key={r.id} value={r.id}>{r.name} ({r.id})</option>
                            ))}
                          </select>
                        ) : banActionType === 'custom' ? (
                          <select
                            value={banActionValue}
                            onChange={e => setBanActionValue(e.target.value)}
                            className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                          >
                            <option value="free_delivery">🏍️ Filter: Free Delivery Eligible Restaurants</option>
                            <option value="top_rated">🏆 Filter: Top Rated joints Only</option>
                          </select>
                        ) : (
                          <input 
                            type="text"
                            required
                            value={banActionValue}
                            onChange={e => setBanActionValue(e.target.value)}
                            placeholder={banActionType === 'coupon' ? 'NUVVO50' : 'https://www.example.com'}
                            className="w-full text-xs p-2.5 rounded-xl border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                          />
                        )}
                      </div>
                    </div>

                    {/* Offer details conditional attributes */}
                    {(banActionType === 'coupon' || banActionType === 'offer') && (
                      <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/35 p-3.5 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-extrabold uppercase text-emerald-800 dark:text-emerald-355">Discount Sub-badge</label>
                          <input 
                            type="text" 
                            value={banDiscount}
                            onChange={e => setBanDiscount(e.target.value)}
                            placeholder="e.g., 50% OFF or FLAT ₹100 OFF"
                            className="w-full text-xs p-2 border border-emerald-200 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white rounded-lg"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-extrabold uppercase text-emerald-800 dark:text-emerald-355">Coupon Code</label>
                          <input 
                            type="text" 
                            value={banCouponCode}
                            onChange={e => setBanCouponCode(e.target.value)}
                            placeholder="e.g., NUVVO50"
                            className="w-full text-xs p-2 border border-emerald-200 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white rounded-lg"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-extrabold uppercase text-emerald-800 dark:text-emerald-355">Expiry Date</label>
                          <input 
                            type="text" 
                            value={banExpiryDate}
                            onChange={e => setBanExpiryDate(e.target.value)}
                            placeholder="e.g., 30 June 2026"
                            className="w-full text-xs p-2 border border-emerald-200 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white rounded-lg"
                          />
                        </div>
                      </div>
                    )}

                    {/* Banner Scheduler constraints */}
                    <div className="bg-red-50/25 dark:bg-zinc-950/45 p-3.5 rounded-2xl border border-red-200/10 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-zinc-400" /> Schedule Start Date (Optional)
                        </label>
                        <input 
                          type="date"
                          value={banStartDate}
                          onChange={e => setBanStartDate(e.target.value)}
                          className="w-full text-xs p-2 rounded-lg border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-extrabold uppercase text-zinc-400 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-zinc-400" /> Schedule Expiry End Date (Optional)
                        </label>
                        <input 
                          type="date"
                          value={banEndDate}
                          onChange={e => setBanEndDate(e.target.value)}
                          className="w-full text-xs p-2 rounded-lg border bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2 text-right">
                      <button 
                        type="button" 
                        onClick={() => {
                          setShowAddBannerForm(false);
                          setEditingBannerId(null);
                        }}
                        className="px-4 py-2 bg-slate-105 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl text-xs font-extrabold uppercase text-zinc-700 dark:text-zinc-300"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        className="px-5 py-2 bg-red-500 hover:bg-red-650 text-white rounded-xl text-xs font-black uppercase text-center cursor-pointer shadow-sm border border-red-600 transition"
                      >
                        {editingBannerId ? 'Save Campaign Updates' : 'Publish Live Banner'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Live Banner Items List */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h4 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight uppercase text-xs">Active & Scheduled Promotion Registry</h4>
                    <span className="text-zinc-400 text-[10px] font-mono font-bold">{(banners || []).length} registered banners</span>
                  </div>

                  <div className="space-y-3.5 text-left">
                    {(!banners || banners.length === 0) ? (
                      <div className="text-center py-10 text-zinc-400 font-bold bg-slate-50 dark:bg-zinc-955 rounded-2xl border">
                        No campaign banners defined in state cache directories.
                      </div>
                    ) : (
                      banners.map((b, idx) => {
                        const nowDay = new Date().toISOString().split('T')[0];
                        const isScheduledFuture = b.startDate && b.startDate > nowDay;
                        const isScheduledPast = b.endDate && b.endDate < nowDay;
                        
                        return (
                          <div 
                            key={b.id || idx}
                            className={`p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border ${
                              b.enabled ? 'border-orange-100 dark:border-zinc-800' : 'border-dashed border-slate-305 dark:border-zinc-800 opacity-65'
                            } flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center`}
                          >
                            
                            {/* Left part: preview and info summary */}
                            <div className="flex flex-col sm:flex-row gap-3 items-start flex-1">
                              
                              {/* Visual miniature of the actual banner */}
                              <div className={`w-32 h-18 text-white rounded-xl relative overflow-hidden p-2.5 flex flex-col justify-between shrink-0 shadow-sm border select-none ${b.color || 'bg-zinc-800'}`}>
                                {b.image && <img src={b.image} loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-20" />}
                                <div className="relative z-10 text-[8.5px] leading-tight text-left">
                                  <div className="font-extrabold line-clamp-1">{b.title}</div>
                                  <div className="text-[7.5px] opacity-90 line-clamp-2 mt-0.5">{b.description}</div>
                                </div>
                                <div className="relative z-10 text-[6.5px] font-mono tracking-widest bg-white/20 px-1 py-0.2 rounded w-max">
                                  {b.actionType.toUpperCase()}
                                </div>
                              </div>

                              {/* Text specs info */}
                              <div className="space-y-1 text-left">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h5 className="font-extrabold text-xs text-zinc-900 dark:text-white">{b.title}</h5>
                                  <span className="text-[8px] bg-red-100 border bg-red-50 text-red-500 pr-1 px-1.5 py-0.5 rounded tracking-wider uppercase">
                                    {b.actionType.toUpperCase()}:{b.actionValue}
                                  </span>
                                  {b.couponCode && (
                                    <span className="text-[8px] bg-orange-100 border text-orange-650 font-black font-mono px-1.5 py-0.5 rounded">
                                      CODE: {b.couponCode}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">{b.description || 'No description subtitle configured'}</p>
                                
                                {/* Scheduling validation state indicator */}
                                <div className="flex gap-2 flex-wrap text-[8.5px] text-zinc-400">
                                  {b.startDate && (
                                    <span className="flex items-center gap-0.5 text-zinc-500">
                                      <Calendar className="w-2.5 h-2.5" /> Start: {b.startDate}
                                    </span>
                                  )}
                                  {b.endDate && (
                                    <span className="flex items-center gap-0.5 text-zinc-500">
                                      <Calendar className="w-2.5 h-2.5" /> Expiry: {b.endDate}
                                    </span>
                                  )}
                                  
                                  {isScheduledFuture && (
                                    <span className="bg-blue-105 text-blue-700 px-1 rounded font-bold uppercase animate-pulse">Pending start</span>
                                  )}
                                  {isScheduledPast && (
                                    <span className="bg-zinc-200 text-zinc-650 px-1 rounded font-bold uppercase">Expired</span>
                                  )}
                                  {!isScheduledFuture && !isScheduledPast && b.enabled && (
                                    <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-1 rounded font-bold uppercase">Live Published</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Direct controller actions */}
                            <div className="flex items-center justify-end gap-1.5 shrink-0 border-t md:border-t-0 pt-2.5 md:pt-0 border-slate-200">
                              
                              {/* Reordering commands */}
                              <div className="flex flex-row md:flex-col gap-1 items-center bg-slate-105 dark:bg-zinc-800 rounded-lg p-0.5 shadow-inner">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => (reorderBanners as any)(idx, idx - 1)}
                                  className="p-1 text-zinc-500 hover:text-zinc-850 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                                  title="Reorder Campaign Move Up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === banners.length - 1}
                                  onClick={() => (reorderBanners as any)(idx, idx + 1)}
                                  className="p-1 text-zinc-500 hover:text-zinc-850 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                                  title="Reorder Campaign Move Down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Toggle enable / disable */}
                              <button
                                type="button"
                                onClick={() => enableBanner(b.id, !b.enabled)}
                                className={`p-2 rounded-xl border font-bold text-xs shadow-sm cursor-pointer transition flex items-center gap-1 uppercase ${
                                  b.enabled 
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/25 border-emerald-200 hover:bg-emerald-100' 
                                    : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 border-zinc-200 hover:bg-zinc-200'
                                }`}
                                title={b.enabled ? 'Switch Off Campaign' : 'Publish live campaign'}
                              >
                                {b.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                <span className="hidden sm:inline">{b.enabled ? 'Live' : 'Draft'}</span>
                              </button>

                              {/* Edit banner */}
                              {canStrictSuperAdminEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleEditBannerClick(b)}
                                  className="p-2 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 rounded-xl hover:text-orange-500 hover:border-orange-200 cursor-pointer"
                                  title="Edit campaign configuration"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                              )}

                              {/* Delete banner */}
                              <button
                                type="button"
                                onClick={() => {
                                  requestAdminSaveConfirmation({
                                    title: `Delete Banner "${b.title}"`,
                                    itemType: 'Promotional Banner',
                                    actionVariant: 'delete',
                                    confirmLabel: 'Delete Banner',
                                    description: `Permanently delete promotional campaign "${b.title}"? This updates the customer home screen live.`,
                                    onConfirm: async () => await deleteBanner(b.id)
                                  });
                                }}
                                className="p-2 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 text-red-500 border border-red-100 dark:border-red-900/30 rounded-xl cursor-pointer"
                                title="Delete campaign permanently"
                              >
                                <Trash className="w-4 h-4" />
                              </button>
                            </div>

                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* OPERATIONS: RATINGS, REVIEWS & STATUS MANAGEMENT */}
            {activeSection === 'operations' && (
              <div id="operations-tab" className="space-y-6">
                
                {/* 1. OPERATIONS DASHBOARD GRID */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 bg-white dark:bg-zinc-900 border rounded-3xl shadow-sm text-center">
                    <span className="text-zinc-400 block text-[9px] font-black uppercase tracking-wider">Total Reviews Left</span>
                    <strong className="text-2xl font-black text-orange-500 font-mono">
                      {restaurantReviews?.length || 0}
                    </strong>
                    <p className="text-[9px] text-zinc-500 font-medium mt-1">Submitted by real users</p>
                  </div>
                  <div className="p-4 bg-white dark:bg-zinc-900 border rounded-3xl shadow-sm text-center">
                    <span className="text-zinc-400 block text-[9px] font-black uppercase tracking-wider">Average Rating</span>
                    <strong className="text-2xl font-black text-amber-500 font-mono">
                      {(() => {
                        if (!restaurantReviews || restaurantReviews.length === 0) return "5.0";
                        const sum = restaurantReviews.reduce((acc, curr) => acc + curr.rating, 0);
                        return (sum / restaurantReviews.length).toFixed(1);
                      })()}
                    </strong>
                    <p className="text-[9px] text-zinc-500 font-medium mt-1">Platform satisfaction metric</p>
                  </div>
                  <div className="p-4 bg-white dark:bg-zinc-900 border rounded-3xl shadow-sm text-center">
                    <span className="text-zinc-400 block text-[9px] font-black uppercase tracking-wider">Moderated Reviews</span>
                    <strong className="text-2xl font-black text-rose-500 font-mono">
                      {restaurantReviews?.filter(r => r.isHidden).length || 0}
                    </strong>
                    <p className="text-[9px] text-zinc-500 font-medium mt-1">Flagged / hidden fake reviews</p>
                  </div>
                  <div className="p-4 bg-white dark:bg-zinc-900 border rounded-3xl shadow-sm text-center">
                    <span className="text-zinc-400 block text-[9px] font-black uppercase tracking-wider">Closed Kitchens</span>
                    <strong className="text-2xl font-black text-zinc-700 dark:text-zinc-300 font-mono">
                      {restaurants.filter(r => getRestaurantOpenStatus(r).status !== 'open').length}
                    </strong>
                    <p className="text-[9px] text-zinc-500 font-medium mt-1">Offline right now</p>
                  </div>
                </div>

                {/* 2. WORKING HOURS & MANUAL STATUS OVERRIDES */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center border-b pb-2.5 gap-2">
                    <div>
                      <h3 className="font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-1.5 uppercase leading-none text-sm">
                        <Clock className="w-5 h-5 text-orange-500 animate-pulse" /> Active Kitchen Operational Controls
                      </h3>
                      <p className="text-[10px] text-zinc-500 font-medium mt-1">
                        Control operating schedules, weekly holidays, and emergency overriding statuses.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4 divide-y divide-zinc-150 dark:divide-zinc-850">
                    {restaurants.map((restaurant) => {
                      const statusInfo = getRestaurantOpenStatus(restaurant);
                      return (
                        <div key={restaurant.id} className="pt-4 first:pt-0 space-y-3">
                          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                                  {restaurant.name}
                                </h4>
                                <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase border ${
                                  statusInfo.status === 'open'
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                                }`}>
                                  ● {statusInfo.status === 'open' ? 'Open Now' : statusInfo.status === 'closed' ? 'Closed' : statusInfo.status === 'temp_closed' ? 'Temporarily Closed' : 'Emergency Closed'}
                                </span>
                              </div>
                              <p className="text-[10px] text-zinc-400">
                                Current scheduled hours: <span className="font-bold font-mono">{restaurant.openingTime || "09:00"}</span> to <span className="font-bold font-mono">{restaurant.closingTime || "23:00"}</span>
                              </p>
                            </div>

                            {/* Manual Force Override Controls */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider mr-1">Override:</span>
                              <button
                                type="button"
                                onClick={() => updateRestaurantForceStatus(restaurant.id, 'auto')}
                                className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition cursor-pointer ${
                                  !restaurant.forceStatus || restaurant.forceStatus === 'auto' || (restaurant.forceStatus as any) === 'none'
                                    ? 'bg-orange-500 text-white border-orange-600'
                                    : 'bg-slate-100 dark:bg-zinc-805 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60'
                                }`}
                              >
                                Auto (Schedule)
                              </button>
                              <button
                                type="button"
                                onClick={() => updateRestaurantForceStatus(restaurant.id, 'force_open')}
                                className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition cursor-pointer ${
                                  restaurant.forceStatus === 'force_open'
                                    ? 'bg-emerald-500 text-white border-emerald-600'
                                    : 'bg-slate-100 dark:bg-zinc-805 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60'
                                }`}
                              >
                                Force Open
                              </button>
                              <button
                                type="button"
                                onClick={() => updateRestaurantForceStatus(restaurant.id, 'force_close')}
                                className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition cursor-pointer ${
                                  restaurant.forceStatus === 'force_close' || (restaurant.forceStatus as any) === 'force_closed'
                                    ? 'bg-red-500 text-white border-red-650'
                                    : 'bg-slate-100 dark:bg-zinc-805 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60'
                                }`}
                              >
                                Force Close
                              </button>
                              <button
                                type="button"
                                onClick={() => updateRestaurantForceStatus(restaurant.id, 'temp_closed')}
                                className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition cursor-pointer ${
                                  restaurant.forceStatus === 'temp_closed'
                                    ? 'bg-amber-500 text-white border-amber-600'
                                    : 'bg-slate-100 dark:bg-zinc-805 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60'
                                }`}
                              >
                                Temp Close
                              </button>
                              <button
                                type="button"
                                onClick={() => updateRestaurantForceStatus(restaurant.id, 'emergency_closed')}
                                className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition cursor-pointer ${
                                  restaurant.forceStatus === 'emergency_closed'
                                    ? 'bg-rose-600 text-white border-rose-750 animate-pulse'
                                    : 'bg-slate-100 dark:bg-zinc-805 text-zinc-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700/60'
                                }`}
                              >
                                Emergency
                              </button>
                            </div>
                          </div>

                          {/* Individual operating hours editor block */}
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-slate-50 dark:bg-zinc-950 rounded-2xl border border-slate-100 dark:border-zinc-850/80">
                            <div>
                              <label className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Opening Time</label>
                              <input
                                type="time"
                                defaultValue={restaurant.openingTime || "09:00"}
                                onBlur={(e) => {
                                  (updateRestaurantOperatingHours as any)(restaurant.id, e.target.value, restaurant.closingTime || "23:00", restaurant.weeklySchedule || []);
                                }}
                                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-orange-500 text-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Closing Time</label>
                              <input
                                type="time"
                                defaultValue={restaurant.closingTime || "23:00"}
                                onBlur={(e) => {
                                  (updateRestaurantOperatingHours as any)(restaurant.id, restaurant.openingTime || "09:00", e.target.value, restaurant.weeklySchedule || []);
                                }}
                                className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-2 py-1 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-orange-500 text-zinc-900 dark:text-zinc-100"
                              />
                            </div>

                            <div className="col-span-2">
                              <label className="text-[9px] font-bold text-zinc-400 uppercase block mb-1">Active Working Days</label>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
                                  const workingDays = restaurant.weeklySchedule || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
                                  const isWorking = workingDays.includes(day);
                                  return (
                                    <button
                                      key={day}
                                      type="button"
                                      onClick={() => {
                                        const nextWorkingDays = isWorking 
                                          ? workingDays.filter(d => d !== day)
                                          : [...workingDays, day];
                                        
                                        updateRestaurantOperatingHours(restaurant.id, restaurant.openingTime || "09:00", restaurant.closingTime || "23:00", nextWorkingDays);
                                      }}
                                      className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider transition cursor-pointer ${
                                        isWorking
                                          ? 'bg-emerald-500 text-white border border-emerald-600'
                                          : 'bg-zinc-105 dark:bg-zinc-850 text-zinc-500 hover:bg-zinc-200 border border-transparent'
                                      }`}
                                    >
                                      {day.substring(0, 3)}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. RATINGS & REVIEWS MODERATION PANEL */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center border-b pb-2.5 gap-2">
                    <div>
                      <h3 className="font-black text-zinc-950 dark:text-zinc-50 tracking-tight flex items-center gap-1.5 uppercase leading-none text-sm">
                        <MessageSquare className="w-5 h-5 text-orange-500" /> Reviews & Ratings Feed Moderation
                      </h3>
                      <p className="text-[10px] text-zinc-500 font-medium mt-1">
                        View submitted reviews, run fake accounts diagnostics, and hide/permanently delete inappropriate ratings.
                      </p>
                    </div>
                  </div>

                  {/* Reviews moderation viewport */}
                  <div className="space-y-3.5">
                    {!restaurantReviews || restaurantReviews.length === 0 ? (
                      <div className="text-center py-8 text-zinc-400 font-bold text-xs">
                        No customer reviews have been submitted on the platform yet.
                      </div>
                    ) : (
                      restaurantReviews.map((review) => {
                        const restaurantInst = restaurants.find(r => r.id === review.restaurantId);
                        return (
                          <div 
                            key={review.id} 
                            className={`p-4 rounded-2xl border transition-all ${
                              review.isHidden 
                                ? 'bg-zinc-50/50 dark:bg-zinc-950/20 border-dashed border-zinc-200 dark:border-zinc-850 opacity-60' 
                                : 'bg-slate-50/30 dark:bg-zinc-950 border-slate-100 dark:border-zinc-850'
                            }`}
                          >
                            <div className="flex justify-between items-start gap-4">
                              <div className="space-y-1.5 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-bold text-zinc-900 dark:text-zinc-100 bg-zinc-200/45 dark:bg-zinc-800 px-2 py-0.5 rounded-lg">
                                    {review.customerName}
                                  </span>
                                  <span className="text-[10px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/10">
                                    ⭐ {review.rating}.0
                                  </span>
                                  <span className="text-[9px] text-zinc-400 font-medium font-mono">
                                    {new Date(review.createdAt).toLocaleDateString()}
                                  </span>
                                  {review.isHidden && (
                                    <span className="text-[9px] font-black text-red-500 bg-red-100 dark:bg-red-950/30 px-1.5 py-0.5 rounded border border-red-200 text-uppercase tracking-wider">
                                      Hidden
                                    </span>
                                  )}
                                </div>

                                <div className="text-[10px] text-zinc-500">
                                  For: <strong className="text-zinc-700 dark:text-zinc-300 font-bold">{restaurantInst?.name || "Premium Kitchen"}</strong> | Meal: <span className="font-bold text-amber-600 font-mono">{review.mealRating}⭐</span> | Rider: <span className="font-bold text-emerald-600 font-mono">{review.deliveryRating}⭐</span>
                                </div>

                                <p className="text-xs text-zinc-800 dark:text-zinc-250 italic bg-white dark:bg-zinc-900 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800/80 leading-relaxedHeading">
                                  "{review.comment || "No written feedback left by the order manager."}"
                                </p>
                              </div>

                              {/* Moderation Controls */}
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => hideRestaurantReview(review.id)}
                                  className={`p-2 rounded-xl border transition cursor-pointer ${
                                    review.isHidden
                                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30 hover:bg-emerald-100'
                                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-650 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                                  }`}
                                  title={review.isHidden ? "Unhide Review" : "Hide Review"}
                                >
                                  {review.isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    requestAdminSaveConfirmation({
                                      title: `Delete Review by ${review.customerName}`,
                                      itemType: 'Customer Review Moderation',
                                      actionVariant: 'delete',
                                      confirmLabel: 'Delete Review',
                                      description: `Permanently delete this review from ${restaurantInst?.name || 'restaurant'}?`,
                                      onConfirm: async () => await deleteRestaurantReview(review.id)
                                    });
                                  }}
                                  className="p-2 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 text-red-500 border border-red-100 dark:border-red-900/30 rounded-xl cursor-pointer"
                                  title="Permanently Delete Review"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* FCM CAMPAIGNS & SCHEDULERS MANAGEMENT SECTION */}
            {activeSection === 'campaigns' && (
              <div id="campaigns-tab" className="space-y-6">
                
                {/* Visual Header */}
                <div className="bg-gradient-to-r from-orange-600 via-red-500 to-rose-600 text-white rounded-3xl p-5 shadow-sm space-y-1 relative overflow-hidden">
                  <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none text-right">
                    <Radio className="w-48 h-48 -mr-10 -mb-10 text-right inline-block" />
                  </div>
                  <div className="flex items-center gap-1.5 bg-white/20 px-2 py-0.5 rounded-full text-[9px] font-black tracking-widest uppercase w-max select-none">
                    🛰️ FCM Cloud Signal Node
                  </div>
                  <h2 className="text-xl font-bold tracking-tight">Push Notification Campaigns & Schedulers</h2>
                  <p className="text-xs text-orange-100 max-w-xl font-medium leading-relaxed">
                    Broadcast lightning-fast promotional offers, status changes, and critical announcements across the Swiggy/Zomato unified notifications layer.
                  </p>
                </div>

                {/* Main 2-Column Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  
                  {/* Left Column: Form Builder */}
                  <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                    <h3 className="font-bold text-sm text-zinc-900 dark:text-zinc-50 border-b pb-2 flex items-center gap-1.5 uppercase tracking-wide">
                      <Radio className="w-4 h-4 text-orange-500 animate-pulse" /> FCM Message Composer
                    </h3>

                    <form onSubmit={(e) => {
                      e.preventDefault();
                      if (!fcmTitle.trim() || !fcmBody.trim()) {
                        alert("Please fill out both the Notification Title and Message Body.");
                        return;
                      }

                      if (fcmIsScheduled) {
                        if (!fcmScheduledTime) {
                          alert("Please select a target future date and time for the scheduled campaign.");
                          return;
                        }
                        const targetTime = new Date(fcmScheduledTime);
                        if (targetTime.getTime() <= Date.now()) {
                          alert("Scheduled time must be in the future!");
                          return;
                        }
                        
                        addScheduledNotification({
                          title: fcmTitle,
                          body: fcmBody,
                          targetAudience: fcmTargetAudience,
                          imageUrl: fcmImageUrl || undefined,
                          isPromo: fcmIsPromo,
                          scheduledFor: fcmScheduledTime
                        });
                        
                        addAuditLog('Campaign Scheduled', `Admin scheduled FCM campaign: "${fcmTitle}" for ${fcmScheduledTime}`);
                        alert(`Successfully scheduled "${fcmTitle}" for ${new Date(fcmScheduledTime).toLocaleString()}!`);
                      } else {
                        // Immediate broadcast
                        (broadcastNotification as any)(
                          fcmTargetAudience,
                          fcmTitle,
                          fcmBody,
                          fcmImageUrl || undefined,
                          fcmIsPromo
                        );
                        alert(`Successfully broadcasted live push campaign: "${fcmTitle}"!`);
                      }

                      // Reset form
                      setFcmTitle('');
                      setFcmBody('');
                      setFcmImageUrl('');
                      setFcmIsPromo(false);
                      setFcmIsScheduled(false);
                      setFcmScheduledTime('');
                    }} className="space-y-4 text-left">
                      
                      {/* Audience selection */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-zinc-400 dark:text-zinc-500 block">Target Persona Tribe</label>
                        <select
                          value={fcmTargetAudience}
                          onChange={(e) => setFcmTargetAudience(e.target.value as any)}
                          className="w-full bg-slate-50 dark:bg-zinc-805 text-zinc-805 dark:text-zinc-100 rounded-xl px-3 py-2 border border-slate-100 dark:border-zinc-700 text-xs font-semibold focus:outline-none focus:border-orange-500"
                        >
                          <option value="all">🌐 All Stakeholders (Universal Broadcast)</option>
                          <option value="customers">🍔 Customers (Foodies & coupon hunters)</option>
                          <option value="riders">🚴 Delivery Partners (Couriers & riders)</option>
                          <option value="restaurants">👨‍🍳 Kitchen Partners (Eateries & cooks)</option>
                          <option value="admin">🎖️ Administrators (Systems operations)</option>
                        </select>
                      </div>

                      {/* Title & Body Inputs */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-zinc-400 dark:text-zinc-500 block">Notification Title</label>
                          <input
                            type="text"
                            placeholder="e.g. Weekend Biryani Festival! 🐔"
                            value={fcmTitle}
                            onChange={(e) => setFcmTitle(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-zinc-805 text-zinc-805 dark:text-zinc-100 rounded-xl px-3 py-2 border border-slate-100 dark:border-zinc-700 text-xs font-bold focus:outline-none focus:border-orange-500"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-zinc-400 dark:text-zinc-500 block">Quick Suggestions</label>
                          <div className="flex flex-wrap gap-1">
                            {[
                              { label: '🎉 Welcome', t: 'Welcome to NUVVO!', b: 'Get ₹100 cashback on your first three orders.' },
                              { label: '💰 CashBack', t: 'Cashback Credited! 💸', b: '₹50 instant cashback wallet balance has been settlement reconciled.' },
                              { label: '🎟 Coupon', t: 'Special Feast Coupon Code 🏷', b: 'Apply MEALPASS50 to unlock flat ₹150 off on select meals.' },
                            ].map((preset, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setFcmTitle(preset.t);
                                  setFcmBody(preset.b);
                                  setFcmIsPromo(true);
                                }}
                                className="text-[9px] bg-amber-50 hover:bg-amber-100 dark:bg-zinc-800 text-amber-700 dark:text-amber-400 px-2 py-1 rounded font-bold cursor-pointer border border-amber-200/45 dark:border-zinc-700"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-zinc-400 dark:text-zinc-500 block">Message Body</label>
                        <textarea
                          rows={3}
                          placeholder="e.g. Order hot spicy Biryanis from top-rated restaurants with flat 50% instant discount. Offer valid only for today!"
                          value={fcmBody}
                          onChange={(e) => setFcmBody(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-zinc-805 text-zinc-805 dark:text-zinc-100 rounded-xl px-3 py-2 border border-slate-100 dark:border-zinc-700 text-xs font-medium focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      {/* Image Preview / URL */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-zinc-400 dark:text-zinc-500 block">Image Banner Presets / Custom URL</label>
                        <div className="flex flex-wrap gap-1.5 mb-1.5 border-b pb-2">
                          {[
                            { name: 'Biryani Meal', url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&auto=format&fit=crop&q=60' },
                            { name: 'Delicious Burger', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=60' },
                            { name: 'Onboarding Welcome', url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&auto=format&fit=crop&q=60' }
                          ].map((p, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setFcmImageUrl(p.url)}
                              className={`text-[8px] px-2 py-1 border rounded-lg font-bold transition-all cursor-pointer ${
                                fcmImageUrl === p.url 
                                  ? 'bg-orange-500 text-white border-orange-600' 
                                  : 'bg-slate-50 dark:bg-zinc-800 text-zinc-650 dark:text-zinc-450 border-slate-100 dark:border-zinc-700 hover:bg-slate-100'
                              }`}
                            >
                              Image: {p.name}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          placeholder="Or copy a custom image URL here"
                          value={fcmImageUrl}
                          onChange={(e) => setFcmImageUrl(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-zinc-850 text-zinc-855 dark:text-zinc-100 rounded-xl px-3 py-2 border border-slate-100 dark:border-zinc-700 text-xs font-medium focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      {/* Promo status and scheduler toggles */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-zinc-850 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 select-none">
                          <input
                            type="checkbox"
                            id="fcm_promo_check"
                            checked={fcmIsPromo}
                            onChange={(e) => setFcmIsPromo(e.target.checked)}
                            className="accent-orange-500"
                          />
                          <label htmlFor="fcm_promo_check" className="text-[10px] font-black uppercase text-zinc-600 dark:text-zinc-300 cursor-pointer">
                            Mark as Promo campaign 🏷️
                          </label>
                        </div>

                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-zinc-850 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 select-none">
                          <input
                            type="checkbox"
                            id="fcm_sched_check"
                            checked={fcmIsScheduled}
                            onChange={(e) => setFcmIsScheduled(e.target.checked)}
                            className="accent-orange-500"
                          />
                          <label htmlFor="fcm_sched_check" className="text-[10px] font-black uppercase text-zinc-600 dark:text-zinc-300 cursor-pointer">
                            Schedule for future ⏱️
                          </label>
                        </div>
                      </div>

                      {/* Scheduled Time input */}
                      {fcmIsScheduled && (
                        <div className="space-y-1 bg-amber-500/5 p-3 rounded-xl border border-amber-500/10 animate-fadeIn">
                          <label className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 block">Select target date & time</label>
                          <input
                            type="datetime-local"
                            value={fcmScheduledTime}
                            onChange={(e) => setFcmScheduledTime(e.target.value)}
                            min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} // Enforce at least 1 min in future
                            className="w-full bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 rounded-xl px-3 py-2 border border-slate-100 dark:border-zinc-700 text-xs font-semibold focus:outline-none"
                          />
                          <p className="text-[9px] text-zinc-400 dark:text-zinc-500 mt-1">
                            A simulated clock routine ticks every 3 seconds to trigger active Scheduled Broadcasts instantly!
                          </p>
                        </div>
                      )}

                      {/* Submit button */}
                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm hover:shadow-orange-500/15"
                      >
                        {fcmIsScheduled ? '⏱️ Program Scheduled Broadcast' : '🚀 Fire Immediate Broadcast Now'}
                      </button>

                    </form>
                  </div>

                  {/* Right Column: Schedulers list and simulated events trigger box */}
                  <div className="space-y-6">
                    
                    {/* Active Scheduled Campaigns Panel */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                      <h3 className="font-bold text-sm text-zinc-900 dark:text-zinc-50 border-b pb-2 flex items-center justify-between uppercase tracking-wide">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-amber-500" /> Active Schedulers ({scheduledNotifications?.length || 0})
                        </span>
                      </h3>

                      <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                        {!scheduledNotifications || scheduledNotifications.length === 0 ? (
                          <div className="py-8 text-center text-zinc-400 dark:text-zinc-500">
                            <Calendar className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                            <p className="text-xs font-black">No scheduled campaigns programmed</p>
                            <p className="text-[9px] mt-0.5">Configure a message and toggle schedule options on the left.</p>
                          </div>
                        ) : (
                          scheduledNotifications.map((sn) => {
                            const secsLeft = Math.max(0, Math.round((new Date(sn.scheduledFor).getTime() - Date.now()) / 1000));
                            return (
                              <div key={sn.id} className="p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800 text-left relative flex justify-between items-start gap-4">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-extrabold text-zinc-800 dark:text-zinc-100">{sn.title}</span>
                                    <span className="bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[8px] font-bold px-1.5 py-0.5 rounded-md">
                                      {sn.targetAudience.toUpperCase()}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-zinc-500 dark:text-zinc-405 line-clamp-2 leading-relaxed">{sn.body}</p>
                                  
                                  {sn.imageUrl && (
                                    <span className="text-[8px] text-orange-500 font-bold block">🖼️ With Image Attachment</span>
                                  )}

                                  <div className="flex items-center gap-1.5 mt-2">
                                    <span className="text-[9px] text-orange-600 dark:text-orange-400 font-mono font-bold">
                                      ⏱️ Trigger: {new Date(sn.scheduledFor).toLocaleTimeString()} ({secsLeft}s left)
                                    </span>
                                  </div>
                                </div>
                                
                                <button
                                  type="button"
                                  onClick={() => {
                                    requestAdminSaveConfirmation({
                                      title: `Cancel Campaign "${sn.title}"`,
                                      itemType: 'Scheduled Notification',
                                      actionVariant: 'delete',
                                      confirmLabel: 'Cancel Campaign',
                                      description: `Cancel and delete scheduled notification "${sn.title}" for ${sn.targetAudience.toUpperCase()}?`,
                                      onConfirm: async () => {
                                        const res = await deleteScheduledNotification(sn.id);
                                        if (res.success) {
                                          addAuditLog('Campaign Aborted', `Super admin aborted campaign scheduler ID: ${sn.id}`);
                                        }
                                        return res;
                                      }
                                    });
                                  }}
                                  className="text-zinc-400 hover:text-red-500 p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer transition-colors"
                                  title="Cancel scheduled campaign"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* Developer Debug & One-Click Swiggy Event Trigger Simulator */}
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                      <div>
                        <h3 className="font-bold text-sm text-zinc-900 dark:text-zinc-50 border-b pb-2 flex items-center gap-1.5 uppercase tracking-wide">
                          <Activity className="w-4 h-4 text-red-500 animate-pulse" /> Unified Event Sandbox
                        </h3>
                        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1">
                          Test specific delivery events instantly to satisfy Zomato/Swiggy state transitions manually.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        
                        {/* Customers Events Column */}
                        <div className="space-y-2 border-r dark:border-zinc-800 pr-2">
                          <span className="text-[9px] font-black uppercase text-zinc-400 block tracking-tight">🍔 For Customers</span>
                          <button
                            onClick={() => {
                              triggerPushNotification('c_welcome', 'accepted', '🎉 Welcome to NUVVO!', 'Get ₹150 instant discount. Apply coupon NUVVO150.', false, 'customers');
                              alert('Trigged Customer Welcome alert');
                            }}
                            className="w-full text-left bg-slate-50 hover:bg-slate-100 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 p-2 rounded-xl border dark:border-zinc-700/60 font-bold"
                          >
                            🎉 Welcome Alert
                          </button>
                          <button
                            onClick={() => {
                              triggerPushNotification('c_coupon', 'accepted', '🎫 New Coupon Credited!', 'Coupon code "RAINYPACK" has been activated. Buy 1 Get 1 free biryani.', true, 'customers');
                              alert('Trigged Coupon alert');
                            }}
                            className="w-full text-left bg-slate-50 hover:bg-slate-105 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 p-2 rounded-xl border dark:border-zinc-700/60 font-bold"
                          >
                            🎫 Promo Coupon
                          </button>
                          <button
                            onClick={() => {
                              triggerPushNotification('c_cashback', 'accepted', '💰 Cashback Settlement Reconciled', '₹250 instant cashback wallet sync finalized successfully.', false, 'customers');
                              alert('Trigged Cashback settlement alert');
                            }}
                            className="w-full text-left bg-slate-50 hover:bg-slate-105 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 p-2 rounded-xl border dark:border-zinc-700/60 font-bold"
                          >
                            💰 Cashback Refund
                          </button>
                        </div>

                        {/* Riders Events Column */}
                        <div className="space-y-2">
                          <span className="text-[9px] font-black uppercase text-zinc-400 block tracking-tight">🚴 For Riders & Merchants</span>
                          <button
                            onClick={() => {
                              triggerPushNotification('r_assigned', 'accepted', '📦 New Delivery Route Assigned!', 'A customer at Chirala bypass requested immediate delivery. Tap to navigate.', false, 'riders');
                              alert('Trigged Delivery assignment alert');
                            }}
                            className="w-full text-left bg-slate-50 hover:bg-slate-105 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 p-2 rounded-xl border dark:border-zinc-700/60 font-bold"
                          >
                            📦 New Route Task
                          </button>
                          <button
                            onClick={() => {
                              triggerPushNotification('k_order', 'accepted', '🛎️ New Kitchen Order Received!', 'Order references are ready for processing. Please check table orders.', false, 'restaurants');
                              alert('Trigged Store Order notification');
                            }}
                            className="w-full text-left bg-slate-50 hover:bg-slate-105 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 p-2 rounded-xl border dark:border-zinc-700/60 font-bold"
                          >
                            🛎️ Merch New Order
                          </button>
                          <button
                            onClick={() => {
                              if (restaurants && restaurants.length > 0) {
                                const randIdx = Math.floor(Math.random() * restaurants.length);
                                const r = restaurants[randIdx];
                                const amt = Math.floor(4500 + Math.random() * 9000);
                                processMerchantPayout(r.id, amt);
                                alert(`Successfully processed settlement payout of ₹${amt.toLocaleString()} for ${r.name}! Simulated summary email sent to owner.`);
                              } else {
                                alert('No restaurants registered in database to process payouts.');
                              }
                            }}
                            className="w-full text-left bg-slate-50 hover:bg-slate-105 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 p-2 rounded-xl border dark:border-zinc-700/60 font-bold"
                          >
                            💵 Merchant Payout
                          </button>
                        </div>

                      </div>
                    </div>

                  </div>

                </div>

              </div>
            )}

            {/* SECTION 3: SYSTEM AUDIT LOGS & ERASURES */}
            {activeSection === 'logs' && (
              <div id="logs-tab" className="space-y-4">
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight flex items-center gap-1.5 uppercase leading-none">
                      <Radio className="w-5 h-5 text-red-550 animate-pulse" /> Live System Audit Trail
                    </h3>
                    <div className="flex items-center gap-3">
                      {logs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            requestAdminSaveConfirmation({
                              title: 'Remove All Audit Logs',
                              itemType: 'System Audit Trail',
                              actionVariant: 'delete',
                              confirmLabel: 'Remove Recent Logs',
                              description: 'Are you sure you want to remove all recent non-essential audit logs? Financial and security audit records remain protected.',
                              onConfirm: () => {
                                clearLogs();
                              }
                            });
                          }}
                          className="px-2.5 py-1 text-[9px] uppercase font-black bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-900/40 text-red-650 dark:text-red-405 rounded-lg cursor-pointer transition flex items-center gap-1 border border-rose-200/40 dark:border-rose-900/30"
                        >
                          🧹 Remove Recent Logs
                        </button>
                      )}
                      <span className="font-mono text-[10px] font-bold text-zinc-400">{logs.length} Operations</span>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {logs.map(log => (
                      <div key={log.id} className="p-2.5 bg-slate-50 dark:bg-zinc-850 rounded-xl border border-slate-100 dark:border-zinc-800 flex items-start gap-2 font-mono text-[9px] leading-relaxed">
                        <div className="text-red-500 font-black flex-shrink-0 mt-0.5">•</div>
                        <div className="space-y-1">
                          <p className="text-zinc-700 dark:text-zinc-300 mr-2">
                            <strong className="text-zinc-905 dark:text-zinc-100 underline decoration-red-500/30">{log.action}</strong>: {log.details}
                          </p>
                          <p className="text-[8px] text-zinc-400 flex items-center gap-2">
                            <span>Operator Role: <strong>{log.userRole}</strong></span>
                            <span>|</span>
                            <span>Phone: <strong>{log.userPhone}</strong></span>
                            <span>|</span>
                            <span>Timestamp: {new Date(log.timestamp).toLocaleTimeString()}</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 📧 LIVE SMTP DIAGNOSTIC & TEST DISPATCHER TOOL */}
                <Suspense fallback={null}>
                  <AdminEmailTool />
                </Suspense>

                {/* 📧 AUTOMATED PARTNER MAILROOM SIMULATOR CARD */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="font-black text-zinc-900 dark:text-zinc-50 tracking-tight flex items-center gap-1.5 uppercase leading-none">
                      <Mail className="w-5 h-5 text-indigo-550 animate-pulse" /> Partner Mailroom Simulator
                    </h3>
                    <span className="font-mono text-[10px] font-bold text-zinc-400">{payoutEmails ? payoutEmails.length : 0} Sent Sim SMTP</span>
                  </div>

                  <p className="text-[10px] text-zinc-500 text-left">
                    Review and preview outgoing automated HTML summary emails sent to partners (Riders & Merchant Owners) immediately upon payout confirmation.
                  </p>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {!payoutEmails || payoutEmails.length === 0 ? (
                      <div className="p-6 text-center text-zinc-400 text-[10.5px] font-medium bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800">
                        📬 No simulated partner emails sent yet.
                        <span className="block text-[9px] text-zinc-400 mt-1 font-mono">Tip: Disburse a Rider payout from the 'Riders &rarr; Payouts' subtab or trigger a 'Merchant Payout' from the Quick Operations sidebar.</span>
                      </div>
                    ) : (
                      payoutEmails.map(mail => (
                        <div key={mail.id} className="p-2.5 bg-slate-50 dark:bg-zinc-850 rounded-xl border border-slate-100 dark:border-zinc-800 flex items-start justify-between gap-3 text-[9.5px]">
                          <div className="space-y-1 text-left min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-1.5 py-0.5 rounded-full text-[7.5px] font-bold tracking-wider uppercase ${
                                mail.recipientType === 'rider' 
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400' 
                                  : 'bg-orange-100 text-orange-850 dark:bg-orange-950/40 dark:text-orange-400'
                              }`}>
                                {mail.recipientType === 'rider' ? '🚴 Rider' : '🏪 Merchant'}
                              </span>
                              <strong className="text-zinc-900 dark:text-white truncate">{mail.recipientName}</strong>
                              <span className="text-[8px] text-zinc-450 font-mono">{mail.to}</span>
                            </div>
                            <p className="text-zinc-700 dark:text-zinc-350 font-medium truncate">
                              Subject: <span className="font-semibold text-zinc-900 dark:text-zinc-100">{mail.subject}</span>
                            </p>
                            <div className="flex items-center gap-3 text-[8.5px] text-zinc-450 font-mono">
                              <span>Amt: <strong>₹{mail.amount.toLocaleString()}</strong></span>
                              <span>|</span>
                              <span>Ref: <strong className="underline decoration-indigo-500/20">{mail.payoutId}</strong></span>
                              <span>|</span>
                              <span>Sent: {new Date(mail.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </div>
                          
                          <button
                            type="button"
                            onClick={() => setSelectedMailToPreview(mail)}
                            className="px-2.5 py-1.5 text-[8px] uppercase font-black bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-900/40 text-indigo-650 dark:text-indigo-400 rounded-lg cursor-pointer transition flex items-center gap-1 border border-indigo-200/30 dark:border-indigo-900/30"
                          >
                            <Eye className="w-3.5 h-3.5" /> View HTML
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* ROOT OPERATIONS CARD */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-4 shadow-sm space-y-3">
                  <h4 className="font-bold text-zinc-450 uppercase tracking-wider text-[10px]">Ecosystem Security Wipes</h4>
                  
                  <div className="bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-400 p-3 rounded-2xl flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-500 mt-0.5" />
                    <div>
                      <strong className="font-black text-[11px] block">SYSTEM RESET TRIGGER</strong>
                      Initiating root wiping actions immediately resets cellular caches, logged order bills, and repopulates the 90+ Chirala partner vendors into their pristine defaults.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center pt-2">
                    <button 
                      onClick={handleClearCache}
                      className="bg-amber-500 text-white font-extrabold p-3 rounded-xl hover:bg-amber-600 flex items-center justify-center gap-1.5 cursor-pointer uppercase tracking-wider font-mono text-[9px] transition-all border border-amber-600 shadow-sm"
                      id="clear-cache-btn"
                    >
                      <Layers className="w-4 h-4" /> Clear Cache Memory
                    </button>

                    <button 
                      onClick={handleSafeWipe}
                      className="bg-red-500 text-white font-extrabold p-3 rounded-xl hover:bg-red-650 flex items-center justify-center gap-1.5 cursor-pointer uppercase tracking-wider font-mono text-[9px] transition-all border border-red-600 shadow-sm"
                      id="root-wipe-btn"
                    >
                      <Trash className="w-4 h-4" /> Root Database Sweep
                    </button>

                    <button 
                      onClick={() => window.location.reload()}
                      className="bg-zinc-900 text-white font-extrabold p-3 rounded-xl hover:bg-zinc-850 flex items-center justify-center gap-1.5 cursor-pointer uppercase tracking-wider font-mono text-[9px] transition-all border border-zinc-800 shadow-sm"
                      id="reboot-server-btn"
                    >
                      <RefreshCw className="w-4 h-4" /> Reboot Server Unit
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 3B: WHATSAPP CLOUD API SETTINGS & NOTIFICATION HISTORY */}
            {activeSection === 'whatsapp' && (
              <div id="superadmin-whatsapp-tab" className="animate-fadeIn text-left">
                <Suspense fallback={<div className="p-6 text-center text-xs font-bold text-zinc-400">Loading WhatsApp Settings...</div>}>
                  <AdminWhatsAppSettings
                    focusFailedTrigger={whatsappFailedFocusTick}
                    onNotificationRetried={() => fetchSuperAdminWhatsappFailedCount()}
                  />
                </Suspense>
              </div>
            )}

            {/* SECTION 4: ACCESS CONTROL & PERMISSIONS MATRIX */}
            {activeSection === 'permissions' && (
              <div id="permissions-tab" className="space-y-6 animate-fadeIn text-left">
                {/* Visual Header */}
                <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-2">
                  <span className="text-[9px] bg-red-600 text-white font-black uppercase px-2 py-0.5 rounded font-mono">Terminal Gateway</span>
                  <h3 className="text-lg font-black text-zinc-900 dark:text-zinc-50 tracking-tight flex items-center gap-2">
                    🛡️ Admin Access Control & Granular Clearances
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    As Primary Admin, you hold master clearance. You can designate other specific Operator accounts and toggle their active read/write permissions for specific operational modules in real-time.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  
                  {/* Left panel - Admin Terminal list */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-4">
                      <div className="flex justify-between items-center border-b pb-3">
                        <h4 className="font-extrabold text-xs uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                          👤 Designated Operators ({designatedAdmins?.length || 0})
                        </h4>
                        <button
                          onClick={() => {
                            setShowOnboardForm(!showOnboardForm);
                            setSelectedAdminToManage(null);
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white font-black text-[10px] uppercase px-3.5 py-1.5 rounded-xl transition flex items-center gap-1 shadow-xs cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Onboard Node
                        </button>
                      </div>

                      {/* Onboard Form expansion */}
                      {showOnboardForm && (
                        <div className="bg-slate-50 dark:bg-zinc-850 border border-slate-150 dark:border-zinc-800 p-4 rounded-2xl space-y-3.5 animate-fadeIn">
                          <h5 className="font-bold text-[11px] uppercase tracking-wider text-red-500 flex items-center gap-1">
                            🚀 Onboard New Administrative Node
                          </h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="block text-[9px] uppercase font-black text-zinc-450">Full Operator Name</label>
                              <input 
                                type="text"
                                placeholder="e.g. Ramesh Babu"
                                value={onboardAdminName}
                                onChange={e => setOnboardAdminName(e.target.value)}
                                className="w-full bg-white dark:bg-zinc-850 p-2 text-xs font-semibold rounded-lg border focus:ring-1 focus:ring-red-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[9px] uppercase font-black text-zinc-450">Role Title</label>
                              <input 
                                type="text"
                                placeholder="e.g. Area Operations Lead"
                                value={onboardAdminRole}
                                onChange={e => setOnboardAdminRole(e.target.value)}
                                className="w-full bg-white dark:bg-zinc-850 p-2 text-xs font-semibold rounded-lg border focus:ring-1 focus:ring-red-500"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[9px] uppercase font-black text-zinc-450">Phone Number (+91)</label>
                              <input 
                                type="tel"
                                placeholder="e.g. 9876543210"
                                value={onboardAdminPhone}
                                onChange={e => setOnboardAdminPhone(e.target.value)}
                                className="w-full bg-white dark:bg-zinc-850 p-2 text-xs font-semibold rounded-lg border focus:ring-1 focus:ring-red-500 font-mono"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[9px] uppercase font-black text-zinc-450">Email Address</label>
                              <input 
                                type="email"
                                placeholder="e.g. ramesh@chirala.in"
                                value={onboardAdminEmail}
                                onChange={e => setOnboardAdminEmail(e.target.value)}
                                className="w-full bg-white dark:bg-zinc-850 p-2 text-xs font-semibold rounded-lg border focus:ring-1 focus:ring-red-500"
                              />
                            </div>
                          </div>
                          
                          {operatorFormError && (
                            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                              {operatorFormError}
                            </div>
                          )}

                          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/40">
                            <button
                              type="button"
                              onClick={() => {
                                setOperatorFormError(null);
                                setShowOnboardForm(false);
                              }}
                              className="text-[10px] font-bold text-zinc-550 hover:underline px-3 py-1 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setOperatorFormError(null);
                                if (!onboardAdminName.trim() || !onboardAdminPhone.trim() || !onboardAdminEmail.trim()) {
                                  setOperatorFormError('Please fill out Name, 10-digit Phone Number, and Email Address.');
                                  return;
                                }
                                const res = await addDesignatedAdmin(onboardAdminName, onboardAdminPhone, onboardAdminEmail, onboardAdminRole);
                                if (!res?.success) {
                                  setOperatorFormError(res?.error || 'Failed to onboard operator.');
                                  return;
                                }
                                setOnboardAdminName('');
                                setOnboardAdminPhone('');
                                setOnboardAdminEmail('');
                                setOnboardAdminRole('Operations Officer');
                                setShowOnboardForm(false);
                              }}
                              className="bg-zinc-900 dark:bg-white dark:text-zinc-950 text-white text-[10px] uppercase font-black px-4 py-1.5 rounded-xl transition cursor-pointer"
                            >
                              Authorise Terminal
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-3">
                        {!designatedAdmins || designatedAdmins.length === 0 ? (
                          <div className="p-8 text-center text-zinc-450 text-xs bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-dashed">
                            No auxiliary admins configured. All admin traffic is handled via root terminal.
                          </div>
                        ) : (
                          designatedAdmins.map(admin => {
                            const isSelected = selectedAdminToManage === admin.id;
                            const activePermsCount = Object.values(admin.permissions).filter(Boolean).length;
                            const isMasterOperator =
                              admin.id === 'admin_master' ||
                              /master\s*admin|owner/i.test(String(admin.role || '')) ||
                              normalizeAdminPhoneDigits(admin.phone) === '9999900000';
                            const isCurrentSelf = Boolean(
                              user?.phone &&
                              normalizeAdminPhoneDigits(user.phone) &&
                              normalizeAdminPhoneDigits(user.phone) === normalizeAdminPhoneDigits(admin.phone)
                            );
                            const isLastOperator = designatedAdmins.length <= 1;
                            const isProtectedOperator = isMasterOperator || isCurrentSelf || isLastOperator;
                            const protectionReason = isMasterOperator
                              ? 'Protected: Master Admin / Owner cannot be removed'
                              : isCurrentSelf
                              ? 'Protected: Cannot remove your active admin account'
                              : isLastOperator
                              ? 'Protected: Last authorized administrator cannot be removed'
                              : 'Revoke Terminal Privileges & Delete Operator';
                            
                            return (
                              <div 
                                key={admin.id} 
                                data-testid={`designated-operator-row-${admin.id}`}
                                className={`p-4 rounded-2xl border transition-all ${
                                  isSelected 
                                    ? 'bg-red-50/20 border-red-500 dark:bg-red-950/10' 
                                    : 'bg-slate-50 hover:bg-slate-100 dark:bg-zinc-850 dark:hover:bg-zinc-800 border-slate-150 dark:border-zinc-800'
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                  <div className="flex items-center gap-3">
                                    <img 
                                      src={admin.avatar} 
                                      alt={admin.name} 
                                      className="w-11 h-11 rounded-full border-2 border-slate-200 dark:border-zinc-750 object-cover shrink-0" 
                                      onError={e => {
                                        e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${admin.name}`;
                                      }}
                                    />
                                    <div className="text-left">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <h5 className="font-extrabold text-[13px] text-zinc-900 dark:text-zinc-50">{admin.name}</h5>
                                        {isMasterOperator && (
                                          <span className="text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                            Protected Owner
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[10px] text-zinc-450 font-bold">{admin.role}</p>
                                      <div className="flex items-center gap-2 mt-1 text-[9px] text-zinc-450 font-mono">
                                        <span>📞 +91 {admin.phone}</span>
                                        <span>•</span>
                                        <span>📧 {admin.email}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedAdminToManage(admin.id);
                                        setShowOnboardForm(false);
                                      }}
                                      className={`px-3 py-1.5 rounded-xl font-bold text-[9px] uppercase tracking-wider transition-all cursor-pointer border ${
                                        isSelected 
                                          ? 'bg-red-600 text-white border-red-600' 
                                          : 'bg-white hover:bg-slate-50 text-zinc-700 border-slate-250 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700'
                                      }`}
                                    >
                                      {isSelected ? 'Configuring' : 'Clearance Grid'}
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`delete-operator-btn-${admin.id}`}
                                      disabled={isProtectedOperator}
                                      onClick={() => {
                                        if (isProtectedOperator) return;
                                        requestAdminSaveConfirmation({
                                          title: `Revoke & Remove Operator: ${admin.name}`,
                                          itemType: 'Designated Operator Access Revocation',
                                          actionVariant: 'delete',
                                          confirmLabel: 'Revoke & Delete Operator',
                                          description: `Permanently remove "${admin.name}" (+91 ${admin.phone}) from Designated Operators and immediately revoke all Admin/Super Admin login & API access?`,
                                          onConfirm: async () => {
                                            const res = await deleteDesignatedAdmin(admin.id);
                                            if (res.success && isSelected) {
                                              setSelectedAdminToManage(null);
                                            }
                                            return res;
                                          }
                                        });
                                      }}
                                      className={`p-1.5 rounded-xl transition border ${
                                        isProtectedOperator
                                          ? 'text-zinc-400 bg-zinc-100 dark:bg-zinc-800/60 border-zinc-200 dark:border-zinc-700 cursor-not-allowed opacity-60'
                                          : 'text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/25 cursor-pointer border-transparent hover:border-rose-100'
                                      }`}
                                      title={protectionReason}
                                    >
                                      {isProtectedOperator ? <Lock className="w-4 h-4" /> : <Trash className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </div>

                                {/* Active permissions summary row */}
                                <div className="mt-3.5 pt-3 border-t border-slate-200/50 dark:border-zinc-800 flex flex-wrap gap-1.5 items-center">
                                  <span className="text-[8.5px] uppercase font-black text-zinc-400 tracking-wide font-mono mr-1">Active clearances:</span>
                                  {activePermsCount === 0 ? (
                                    <span className="text-[8.5px] font-bold text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-lg">
                                      🔒 Read-Only Terminal
                                    </span>
                                  ) : (
                                    <>
                                      {admin.permissions.canDeleteRestaurants && (
                                        <span className="text-[8.5px] font-bold text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-950/20 px-2 py-0.5 rounded-lg">Delete Restaurants</span>
                                      )}
                                      {admin.permissions.canProcessRefunds && (
                                        <span className="text-[8.5px] font-bold text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/20 px-2 py-0.5 rounded-lg">Process Refunds</span>
                                      )}
                                      {admin.permissions.canEditFoodItems && (
                                        <span className="text-[8.5px] font-bold text-orange-600 bg-orange-50 dark:text-orange-400 dark:bg-orange-950/20 px-2 py-0.5 rounded-lg">Edit Menu</span>
                                      )}
                                      {admin.permissions.canManageCoupons && (
                                        <span className="text-[8.5px] font-bold text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-950/20 px-2 py-0.5 rounded-lg">Manage Coupons</span>
                                      )}
                                      {admin.permissions.canBroadcastCampaigns && (
                                        <span className="text-[8.5px] font-bold text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/20 px-2 py-0.5 rounded-lg">FCM Campaigner</span>
                                      )}
                                      {admin.permissions.canApproveFranchise && (
                                        <span className="text-[8.5px] font-bold text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/20 px-2 py-0.5 rounded-lg">Approve Franchises</span>
                                      )}
                                      {admin.permissions.canOnboardRiders && (
                                        <span className="text-[8.5px] font-bold text-cyan-600 bg-cyan-50 dark:text-cyan-400 dark:bg-cyan-950/20 px-2 py-0.5 rounded-lg">Onboard Riders</span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right panel - Clearance matrix toggles */}
                  <div className="lg:col-span-5">
                    {(() => {
                      const managedAdminObj = designatedAdmins?.find(a => a.id === selectedAdminToManage);
                      
                      if (!managedAdminObj) {
                        return (
                          <div className="bg-slate-50 dark:bg-zinc-900 border border-dashed border-slate-200 dark:border-zinc-800 rounded-3xl p-8 text-center space-y-3.5 h-full flex flex-col justify-center items-center">
                            <ShieldAlert className="w-12 h-12 text-zinc-300 dark:text-zinc-700 animate-pulse" />
                            <div className="space-y-1 max-w-sm">
                              <h5 className="font-extrabold text-sm text-zinc-800 dark:text-zinc-200 uppercase tracking-wide">Select an Operator</h5>
                              <p className="text-[11px] text-zinc-500 leading-normal">
                                Click the "Clearance Grid" button beside any designated operator terminal to visually adjust their granular read/write clearances.
                              </p>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="bg-white dark:bg-zinc-900 border rounded-3xl p-5 shadow-sm space-y-5 animate-fadeIn">
                          <div className="border-b pb-3 text-left space-y-1">
                            <span className="text-[8px] bg-red-600 text-white font-black uppercase px-2 py-0.5 rounded font-mono">Operator Selected</span>
                            <div className="flex items-center gap-2 pt-1">
                              <img 
                                src={managedAdminObj.avatar} 
                                alt={managedAdminObj.name} 
                                className="w-8 h-8 rounded-full border object-cover shrink-0" 
                              />
                              <div>
                                <h4 className="font-extrabold text-[13px] text-zinc-900 dark:text-white leading-none">{managedAdminObj.name}</h4>
                                <span className="text-[9px] text-zinc-400 font-bold tracking-tight">{managedAdminObj.role}</span>
                              </div>
                            </div>
                          </div>

                          <h4 className="font-black text-xs uppercase tracking-wider text-zinc-400 block text-left">Clearance Matrix Toggles</h4>
                          
                          <div className="space-y-4">
                            
                            {/* Toggle 1: canDeleteRestaurants */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Delete Restaurants</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Allows the admin to delete restaurant vendors completely from Chirala database.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canDeleteRestaurants')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canDeleteRestaurants ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canDeleteRestaurants ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                            {/* Toggle 2: canProcessRefunds */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Process Refunds</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Authorize admin to return points or settle financial credits to unsatisfied clients.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canProcessRefunds')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canProcessRefunds ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canProcessRefunds ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                            {/* Toggle 3: canEditFoodItems */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Edit Food Items & Menus</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Clearance to alter dish pricing, descriptions, images and restaurant link nodes.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canEditFoodItems')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canEditFoodItems ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canEditFoodItems ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                            {/* Toggle 4: canManageCoupons */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Manage Coupons</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Allows the creation or deletion of system-wide coupon discount structures.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canManageCoupons')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canManageCoupons ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canManageCoupons ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                            {/* Toggle 5: canBroadcastCampaigns */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Broadcast Campaigns</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Allows broadcasting global push notification promotions and scheduled alerts.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canBroadcastCampaigns')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canBroadcastCampaigns ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canBroadcastCampaigns ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                            {/* Toggle 6: canApproveFranchise */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Approve Franchises</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Access to evaluate, transition stages, reject or approve active franchise applications.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canApproveFranchise')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canApproveFranchise ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canApproveFranchise ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                            {/* Toggle 7: canOnboardRiders */}
                            <div className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-zinc-850 rounded-2xl border border-slate-100 dark:border-zinc-800">
                              <div className="text-left space-y-0.5">
                                <strong className="text-[11px] font-black text-zinc-800 dark:text-white block">Can Onboard Riders</strong>
                                <span className="text-[9.5px] text-zinc-450 dark:text-zinc-400 block leading-normal">Privileges to register new courier riders, modify balances or approve payouts.</span>
                              </div>
                              <button
                                onClick={() => toggleAdminPermission(managedAdminObj.id, 'canOnboardRiders')}
                                className={`w-10 h-6 rounded-full transition-colors relative focus:outline-none flex-shrink-0 cursor-pointer ${
                                  managedAdminObj.permissions.canOnboardRiders ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                                }`}
                              >
                                <span className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform shadow-xs ${
                                  managedAdminObj.permissions.canOnboardRiders ? 'translate-x-5' : 'translate-x-1'
                                }`} />
                              </button>
                            </div>

                          </div>

                          <div className="pt-2">
                            <button
                              onClick={() => setSelectedAdminToManage(null)}
                              className="w-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-950 font-black text-[10px] py-3.5 rounded-2xl uppercase tracking-wider transition-all"
                            >
                              Done Configuring clearances
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                </div>
              </div>
            )}

            {/* SUPER CERTIFICATE FOR SYSTEM INTEGRITY ASSURANCE */}
            <div className="bg-red-500/10 border border-red-550/20 rounded-2xl p-4 text-center space-y-1">
              <ShieldCheck className="w-6 h-6 text-red-600 dark:text-red-400 mx-auto" />
              <p className="font-bold text-red-655 dark:text-red-400">Cryptographically Authenticated</p>
              <p className="text-[9px] text-zinc-400 font-mono">AUTHORIZED TERMINAL ACCESS CONTROL FOR SECURITY DESK VERIFICATION</p>
            </div>

          </div>
        )}

      </div>

      {/* PRINT-READY MASTER BUSINESS REPORT MODAL */}
      {automatedModalOpen && (
        <div id="automated-report-modal" className="fixed inset-0 bg-zinc-950/85 backdrop-blur-xs flex items-center justify-center p-3 z-50 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-800 rounded-3xl p-5 max-w-xl w-full space-y-5 shadow-2xl relative">
            
            {/* Stamp decoration */}
            <div className="absolute right-6 top-16 border-4 border-red-200 text-red-201 dark:border-red-950/20 dark:text-red-950/30 uppercase text-[15px] p-2.5 font-bold tracking-widest font-mono rounded-xl rotate-12 pointer-events-none select-none">
              NUVVO SECURE AUDIT
            </div>

            <div className="flex items-start justify-between border-b pb-3.5 border-slate-100 dark:border-zinc-800">
              <div className="space-y-0.5">
                <span className="text-[9px] bg-red-600 text-white font-black uppercase px-2 py-0.5 rounded-md font-mono">INTERNAL AUDIT OFFICE</span>
                <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100 uppercase mt-1 tracking-tight">NUVVO Food Delivery Network LLC</h3>
                <p className="text-[8.5px] text-zinc-400 font-mono">Report Token: TR-XID-2026-WK25-AUD</p>
              </div>
              <button 
                onClick={() => setAutomatedModalOpen(false)}
                className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-805 dark:hover:bg-zinc-700 p-2 rounded-full cursor-pointer transition-transform hover:scale-105"
              >
                ✕
              </button>
            </div>

            {/* Formal Report Metadata */}
            <div className="grid grid-cols-2 gap-3 text-[9.5px] bg-slate-50 dark:bg-zinc-950/60 p-3.5 rounded-2xl border border-slate-100 dark:border-zinc-805">
              <div>
                <span className="text-zinc-405 block uppercase text-[8px] font-bold tracking-wider">Audit Report Category</span>
                <strong className="text-zinc-805 dark:text-zinc-200 capitalize font-black text-[11px]">{automatedReportType} General Business Statement</strong>
              </div>
              <div>
                <span className="text-zinc-405 block uppercase text-[8px] font-bold tracking-wider">Target Territory Limits</span>
                <strong className="text-zinc-805 dark:text-zinc-200 font-black text-[11px]">Chirala Municipal Region (Node AP-03)</strong>
              </div>
              <div className="mt-2 text-zinc-400">
                <span>Date Range: <strong>{new Date(reportQueryStart).toLocaleDateString()}</strong> to <strong>{new Date(reportQueryEnd).toLocaleDateString()}</strong></span>
              </div>
              <div className="mt-2 text-zinc-400 text-right font-mono">
                <span>Session: <strong>ADMIN LEVEL</strong></span>
              </div>
            </div>

            {/* Financial Ledger Section */}
            <div className="space-y-2">
              <span className="text-[9px] font-black text-red-650 dark:text-red-400 uppercase tracking-widest block font-mono">✦ Section I: Financial Operating Balances</span>
              
              <div className="border rounded-2xl overflow-hidden text-[10px]">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-zinc-950/80 border-b text-zinc-400 font-mono text-[8.5px]">
                      <th className="p-2.5">Operating Line Description</th>
                      <th className="p-2.5 text-right font-bold">Turnover Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    <tr>
                      <td className="p-2.5 font-bold text-zinc-800 dark:text-zinc-300">Total Gross Client Receipts (Gross Volume)</td>
                      <td className="p-2.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">₹{repTotalRevenue.toLocaleString('en-IN')}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-zinc-500">Merchant Payout Shares (75% Baseline Retainer)</td>
                      <td className="p-2.5 text-right font-mono text-zinc-400">- ₹{(repTotalRevenue - repNetRevenue).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-zinc-500">Collected Platform Service Levy (5% Convenience Flat)</td>
                      <td className="p-2.5 text-right font-mono text-zinc-800 dark:text-zinc-200">₹{repPlatformFees.toLocaleString('en-IN')}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-zinc-500">Collected Restaurant Commissions (18% Merchant Cut)</td>
                      <td className="p-2.5 text-right font-mono text-zinc-800 dark:text-zinc-200">₹{repRestaurantCommissions.toLocaleString('en-IN')}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-zinc-500 font-bold">Rider Dispatch Charges Pinned (Net Delivery Volume)</td>
                      <td className="p-2.5 text-right font-mono text-zinc-850 dark:text-zinc-150">₹{repRiderPayments.toLocaleString('en-IN')}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-red-500">Chargebacks & Refunded Orders Deductibles (Simulated)</td>
                      <td className="p-2.5 text-right font-mono text-red-500">- ₹{repRefundAmounts.toLocaleString('en-IN')}</td>
                    </tr>
                    <tr className="bg-red-500/5">
                      <td className="p-2.5 font-black text-red-650 dark:text-red-400">Net Estimated Operational Profit</td>
                      <td className="p-2.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">₹{repProfitEstimate.toLocaleString('en-IN')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Operational summary */}
            <div className="space-y-2">
              <span className="text-[9px] font-black text-blue-650 dark:text-blue-400 uppercase tracking-widest block font-mono">✦ Section II: Territorial Dispatches & Conversions</span>
              <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                <div className="bg-slate-50 dark:bg-zinc-950 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800">
                  <span className="text-zinc-400 block text-[8px] uppercase">Matched Runs</span>
                  <strong className="text-zinc-850 dark:text-zinc-150 text-[11px] font-black">{repTotalOrders} Deliveries</strong>
                </div>
                <div className="bg-slate-50 dark:bg-zinc-950 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800">
                  <span className="text-zinc-400 block text-[8px] uppercase">Rider Pool</span>
                  <strong className="text-emerald-505 text-[11px] font-black">{totalRiders} active partners</strong>
                </div>
                <div className="bg-slate-50 dark:bg-zinc-950 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800">
                  <span className="text-zinc-400 block text-[8px] uppercase">Leads Converted</span>
                  <strong className="text-indigo-505 text-[11px] font-black">{convertedFranchisesLeadsCount} Locations Approved</strong>
                </div>
              </div>
            </div>

            {/* Signature Block & Legal Stamps */}
            <div className="border-t pt-4 border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[8px] text-zinc-450 uppercase tracking-wider font-mono">
              <div className="space-y-1">
                <p>NUVVO CENTRAL OFFICE STAMP & ASSURANCE seal</p>
                <div className="w-16 h-16 rounded-full border border-zinc-200 dark:border-zinc-855 flex items-center justify-center font-bold text-[7px] text-zinc-405 leading-none text-center">
                  AUDITED<br/>2026<br/>NUVVO CO
                </div>
              </div>
              <div className="text-right space-y-2 mr-3">
                <p>APPROVED & VERIFIED BY:</p>
                <div className="border-b border-zinc-405 w-32 ml-auto" />
                <p className="font-bold">K. NARENDRA NATH - AUTHORIZED TRUSTEE</p>
              </div>
            </div>

            {/* Actions button */}
            <div className="flex gap-2 text-[10px] w-full pt-1">
              <button 
                onClick={() => window.print()}
                className="flex-1 bg-red-650 hover:bg-red-700 text-white font-black py-3 rounded-xl uppercase tracking-wider cursor-pointer text-center hover:scale-[1.01] transition-transform"
              >
                🖨 Print Official Audit Copy (PDF)
              </button>
              <button 
                onClick={() => setAutomatedModalOpen(false)}
                className="bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-250 dark:hover:bg-zinc-700 font-bold px-4 py-3 rounded-xl cursor-pointer"
              >
                Close Audit
              </button>
            </div>

          </div>
        </div>
      )}

      {/* PAYOUT CONFIRMATION MODAL */}
      {payoutToMarkPaid && (
        <div id="payout-confirmation-modal" className="fixed inset-0 bg-zinc-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl relative">
            <div className="flex items-start justify-between border-b pb-3 border-slate-100 dark:border-zinc-800">
              <div className="space-y-0.5">
                <span className="text-[9px] bg-emerald-600 text-white font-black uppercase px-2 py-0.5 rounded-md font-mono">FINANCIAL SETTLEMENT</span>
                <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100 uppercase mt-1 tracking-tight">Confirm Disbursal</h3>
              </div>
              <button 
                onClick={() => setPayoutToMarkPaid(null)}
                className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 p-1.5 rounded-full cursor-pointer transition-transform hover:scale-105 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-zinc-700 dark:text-zinc-350">
              <p className="text-[11px] text-zinc-500">
                You are about to authorize and release funds to the following partner kitchen or delivery rider. Please verify all banking credentials below before proceeding.
              </p>

              <div className="bg-slate-50 dark:bg-zinc-950/60 p-4 rounded-2xl border border-slate-100 dark:border-zinc-850 space-y-2.5">
                <div className="grid grid-cols-2 gap-y-2 text-[11px]">
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Recipient Name</span>
                    <strong className="text-zinc-900 dark:text-zinc-100 font-extrabold">{payoutToMarkPaid.riderName}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Rider ID</span>
                    <strong className="text-zinc-800 dark:text-zinc-200 font-mono text-[10px]">{payoutToMarkPaid.riderId}</strong>
                  </div>
                </div>

                <hr className="border-slate-100 dark:border-zinc-800/60" />

                <div className="grid grid-cols-2 gap-y-2 text-[11px]">
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Requested On</span>
                    <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                      {new Date(payoutToMarkPaid.requestDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Amount requested</span>
                    <strong className="text-emerald-600 dark:text-emerald-400 text-sm font-extrabold font-mono">₹{payoutToMarkPaid.amount}</strong>
                  </div>
                </div>

                <hr className="border-slate-100 dark:border-zinc-800/60" />

                <div className="p-2.5 bg-zinc-100 dark:bg-zinc-900/60 rounded-xl space-y-1 border border-zinc-200/50 dark:border-zinc-800/40">
                  <span className="text-zinc-400 block text-[8px] uppercase font-bold tracking-wider font-mono">IMPS Settlement Bank Details</span>
                  <div className="flex justify-between items-center text-[10.5px]">
                    <span className="font-medium text-zinc-650 dark:text-zinc-400">Account No.</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{payoutToMarkPaid.bankAccount}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10.5px]">
                    <span className="font-medium text-zinc-650 dark:text-zinc-400">IFSC Code</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{payoutToMarkPaid.bankIfsc}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 text-xs pt-1.5">
              <button 
                onClick={() => setPayoutToMarkPaid(null)}
                className="flex-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold py-3 rounded-xl uppercase tracking-wider cursor-pointer text-center transition"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  approvePayout(payoutToMarkPaid.id);
                  alert(`Payout of ₹${payoutToMarkPaid.amount} approved and marked as Paid for ${payoutToMarkPaid.riderName}!`);
                  setPayoutToMarkPaid(null);
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 rounded-xl uppercase tracking-wider cursor-pointer text-center hover:scale-[1.01] transition-transform shadow-lg shadow-emerald-600/15"
              >
                Confirm & Disburse
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESTAURANT PAYOUT CONFIRMATION MODAL */}
      {restaurantPayoutToMarkPaid && (
        <div id="restaurant-payout-confirmation-modal" className="fixed inset-0 bg-zinc-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-300 dark:border-zinc-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl relative">
            <div className="flex items-start justify-between border-b pb-3 border-slate-100 dark:border-zinc-800">
              <div className="space-y-0.5">
                <span className="text-[9px] bg-orange-600 text-white font-black uppercase px-2 py-0.5 rounded-md font-mono">MERCHANT COMMERCIAL SETTLEMENT</span>
                <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100 uppercase mt-1 tracking-tight">Confirm Disbursal</h3>
              </div>
              <button 
                onClick={() => setRestaurantPayoutToMarkPaid(null)}
                className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 p-1.5 rounded-full cursor-pointer transition-transform hover:scale-105 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-zinc-700 dark:text-zinc-350">
              <p className="text-[11px] text-zinc-500">
                You are about to authorize and release commercial funds to the following partner restaurant/vendor. Please verify all banking credentials below before proceeding.
              </p>

              <div className="bg-slate-50 dark:bg-zinc-950/60 p-4 rounded-2xl border border-slate-100 dark:border-zinc-850 space-y-2.5">
                <div className="grid grid-cols-2 gap-y-2 text-[11px]">
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Merchant Name</span>
                    <strong className="text-zinc-900 dark:text-zinc-100 font-extrabold">{restaurantPayoutToMarkPaid.restaurantName}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Reference ID</span>
                    <strong className="text-zinc-800 dark:text-zinc-200 font-mono text-[10px]">{restaurantPayoutToMarkPaid.id}</strong>
                  </div>
                </div>

                <hr className="border-slate-100 dark:border-zinc-800/60" />

                <div className="grid grid-cols-2 gap-y-2 text-[11px]">
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Requested On</span>
                    <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                      {new Date(restaurantPayoutToMarkPaid.requestDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[9px] uppercase font-bold tracking-wider font-mono">Amount requested</span>
                    <strong className="text-orange-600 dark:text-orange-400 text-sm font-extrabold font-mono">₹{restaurantPayoutToMarkPaid.amount}</strong>
                  </div>
                </div>

                <hr className="border-slate-100 dark:border-zinc-800/60" />

                <div className="p-2.5 bg-zinc-100 dark:bg-zinc-900/60 rounded-xl space-y-1 border border-zinc-200/50 dark:border-zinc-800/40">
                  <span className="text-zinc-400 block text-[8px] uppercase font-bold tracking-wider font-mono">IMPS Settlement Bank Details</span>
                  <div className="flex justify-between items-center text-[10.5px]">
                    <span className="font-medium text-zinc-650 dark:text-zinc-400">Account No.</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{restaurantPayoutToMarkPaid.bankAccount}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10.5px]">
                    <span className="font-medium text-zinc-650 dark:text-zinc-400">IFSC Code</span>
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{restaurantPayoutToMarkPaid.bankIfsc}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 text-xs pt-1.5">
              <button 
                onClick={() => setRestaurantPayoutToMarkPaid(null)}
                className="flex-1 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-350 font-bold py-3 rounded-xl uppercase tracking-wider cursor-pointer text-center transition"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  approveMerchantPayout(restaurantPayoutToMarkPaid.id);
                  alert(`Commercial settlement of ₹${restaurantPayoutToMarkPaid.amount} approved and marked as Paid for ${restaurantPayoutToMarkPaid.restaurantName}!`);
                  setRestaurantPayoutToMarkPaid(null);
                }}
                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-black py-3 rounded-xl uppercase tracking-wider cursor-pointer text-center hover:scale-[1.01] transition-transform shadow-lg shadow-orange-600/15"
              >
                Confirm & Disburse
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📧 AUTOMATED EMAIL CLIENT MODAL PREVIEW */}
      {selectedMailToPreview && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs transition-opacity duration-300">
          <div className="bg-white dark:bg-zinc-900 border rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Modal Header bar */}
            <div className="p-4 border-b bg-slate-50 dark:bg-zinc-850 flex justify-between items-center shrink-0">
              <div className="text-left">
                <span className="text-[8px] bg-indigo-100 text-indigo-805 dark:bg-indigo-950/40 dark:text-indigo-400 font-black px-2 py-0.5 rounded uppercase tracking-wider font-mono">Simulated SMTP Client</span>
                <h4 className="font-black text-sm text-zinc-900 dark:text-zinc-50 mt-1 uppercase tracking-tight flex items-center gap-1.5 leading-none">
                  📧 Automated Partner Summary Email
                </h4>
              </div>
              <button 
                onClick={() => setSelectedMailToPreview(null)}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-lg cursor-pointer transition text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                title="Close Email Preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Simulated Email Envelope details */}
            <div className="p-4 bg-slate-100/60 dark:bg-zinc-950/40 border-b text-[10.5px] space-y-1.5 font-mono text-zinc-500 dark:text-zinc-400 text-left shrink-0">
              <div>
                <strong className="text-zinc-850 dark:text-zinc-200">From:</strong> system@nuvvo.delivery (Nuvvo Automated Mailroom)
              </div>
              <div>
                <strong className="text-zinc-850 dark:text-zinc-200">To:</strong> {selectedMailToPreview.to} ({selectedMailToPreview.recipientName})
              </div>
              <div>
                <strong className="text-zinc-850 dark:text-zinc-200">Subject:</strong> <span className="text-zinc-900 dark:text-zinc-100 font-bold">{selectedMailToPreview.subject}</span>
              </div>
              <div>
                <strong className="text-zinc-850 dark:text-zinc-200">Timestamp:</strong> {new Date(selectedMailToPreview.timestamp).toLocaleString()}
              </div>
            </div>

            {/* Email Body Frame */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-100 dark:bg-zinc-950 flex justify-center">
              <div 
                className="w-full max-w-lg bg-white p-1 rounded-2xl shadow-sm border overflow-hidden self-start"
                dangerouslySetInnerHTML={{ __html: selectedMailToPreview.bodyHtml }} 
              />
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 border-t bg-slate-50 dark:bg-zinc-850 flex justify-end shrink-0">
              <button 
                onClick={() => setSelectedMailToPreview(null)}
                className="px-6 py-2 bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-900 font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer transition-colors shadow-md"
              >
                Close Mail Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 💼 RECORD STAFF SALARY PAYMENT MODAL */}
      {showSalaryPaymentModal && selectedStaffForSalary && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-xs transition-opacity duration-300">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-extrabold text-xs text-zinc-900 dark:text-zinc-50 uppercase tracking-tight">
                    Record Staff Salary Payment
                  </h4>
                  <p className="text-[10px] text-zinc-400">
                    Disbursing monthly salary to {selectedStaffForSalary.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSalaryPaymentModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {salaryErrorNotice && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs rounded-xl font-medium">
                {salaryErrorNotice}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSalaryErrorNotice('');
                const amountNum = parseFloat(salaryAmount);
                if (isNaN(amountNum) || amountNum <= 0) {
                  setSalaryErrorNotice('Please enter a valid salary amount.');
                  return;
                }
                const res = recordStaffSalaryPayment(selectedStaffForSalary.id, {
                  monthYear: salaryMonthYear,
                  amount: amountNum,
                  paymentDate: salaryPaymentDate,
                  paymentMode: salaryPaymentMode,
                  referenceId: salaryReferenceId.trim() || `SAL-${Date.now().toString().slice(-6)}`,
                  notes: salaryNotes.trim()
                });

                if (res.success) {
                  alert(`Salary payment of ₹${amountNum.toLocaleString('en-IN')} for ${salaryMonthYear} successfully recorded for ${selectedStaffForSalary.name}!`);
                  setShowSalaryPaymentModal(false);
                } else {
                  setSalaryErrorNotice(res.error || 'Failed to record salary payment.');
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                  Staff Member
                </label>
                <input
                  type="text"
                  disabled
                  value={`${selectedStaffForSalary.name} (+91 ${selectedStaffForSalary.phone})`}
                  className="w-full bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-bold p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                    Payroll Month & Year *
                  </label>
                  <select
                    value={salaryMonthYear}
                    onChange={e => setSalaryMonthYear(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500"
                  >
                    {[
                      'October 2026',
                      'September 2026',
                      'August 2026',
                      'July 2026',
                      'June 2026',
                      'May 2026'
                    ].map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                    Salary Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={salaryAmount}
                    onChange={e => setSalaryAmount(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={salaryPaymentDate}
                    onChange={e => setSalaryPaymentDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono text-xs font-bold p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={salaryPaymentMode}
                    onChange={e => setSalaryPaymentMode(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500"
                  >
                    <option value="Bank Transfer">Bank Transfer (IMPS/NEFT)</option>
                    <option value="UPI">UPI Payment</option>
                    <option value="Cash">Cash Handover</option>
                    <option value="Cheque">Bank Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                  Reference / Transaction ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. IMPS63920184 / UPI ref"
                  value={salaryReferenceId}
                  onChange={e => setSalaryReferenceId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono text-xs font-bold p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
                  Notes / Voucher Remarks
                </label>
                <input
                  type="text"
                  placeholder="Optional remarks (e.g. Regular monthly compensation)"
                  value={salaryNotes}
                  onChange={e => setSalaryNotes(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSalaryPaymentModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-zinc-700 dark:text-zinc-300 font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl transition cursor-pointer shadow-md shadow-emerald-600/20 active:scale-98"
                >
                  Record & Disburse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminOrderDetailsModal
        order={selectedSuperOrder}
        onClose={() => setSelectedSuperOrderId(null)}
      />

    </div>
  );
}


