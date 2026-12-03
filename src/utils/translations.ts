/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppLanguage } from '../types';

export interface TranslationDictionary {
  welcome: string;
  secureGateway: string;
  enterMobile: string;
  mobilePlaceholder: string;
  getOtp: string;
  otpSentTo: string;
  enterOtp: string;
  autoDetecting: string;
  verifyOtp: string;
  resendOtp: string;
  resendIn: string;
  createProfile: string;
  profileSubtitle: string;
  fullName: string;
  fullNamePlaceholder: string;
  emailAddress: string;
  emailPlaceholder: string;
  selectLanguage: string;
  primaryDeliverySetup: string;
  flatNo: string;
  landmark: string;
  areaStreet: string;
  city: string;
  saveAndStart: string;
  chooseRole: string;
  customer: string;
  deliveryPartner: string;
  franchise: string;
  referralTitle: string;
  referralSubtitle: string;
  referralBalance: string;
  storeCredits: string;
  convertPoints: string;
  yourInviteCode: string;
  haveReferralCode: string;
  applyCode: string;
  copied: string;
  adminReferralControl: string;
  referrerReward: string;
  refereeReward: string;
  resetAllPoints: string;
  resetUserPoints: string;
  saveReferralRules: string;
  onlyAdminAccess: string;
  changeName: string;
  changeEmail: string;
  phone: string;
  deliveryAddress: string;
  saveProfileDetails: string;
  home: string;
  delivery: string;
  cart: string;
  orders: string;
  settings: string;
}

export const translations: Record<AppLanguage, TranslationDictionary> = {
  en: {
    welcome: 'Welcome to NUVVO',
    secureGateway: 'SECURE GATEWAY ACCESS',
    enterMobile: 'Enter Mobile Number',
    mobilePlaceholder: '10-digit mobile number',
    getOtp: 'Get OTP Verification Code',
    otpSentTo: 'Verification code sent to',
    enterOtp: 'Enter 4-Digit Security OTP',
    autoDetecting: 'Auto-detecting SMS verification token...',
    verifyOtp: 'Verify OTP & Continue',
    resendOtp: 'Resend OTP Code',
    resendIn: 'Resend code in',
    createProfile: 'Create Customer Profile',
    profileSubtitle: 'Configure your profile details & default delivery location.',
    fullName: 'Full Name',
    fullNamePlaceholder: 'e.g. Ramesh Babu',
    emailAddress: 'Email Address',
    emailPlaceholder: 'e.g. ramesh@nuvvo.cloud',
    selectLanguage: 'Choose Preferred App Language',
    primaryDeliverySetup: 'Primary Delivery Location Setup',
    flatNo: 'Flat / Block / Door No.',
    landmark: 'Landmark (Optional)',
    areaStreet: 'Area / Street Address',
    city: 'City / Town',
    saveAndStart: 'Create Profile & Explore Food',
    chooseRole: 'Account Type',
    customer: 'Customer',
    deliveryPartner: 'Delivery Partner',
    franchise: 'Franchise Partner',
    referralTitle: 'Referral Rewards Program',
    referralSubtitle: 'Invite friends and earn points',
    referralBalance: 'Referral Wallet Balance',
    storeCredits: 'Store Credits',
    convertPoints: 'Convert to Points',
    yourInviteCode: 'Your Unique Invite Code',
    haveReferralCode: 'Have a Referral Code?',
    applyCode: 'Apply',
    copied: 'Copied!',
    adminReferralControl: 'Admin Referral Points Control Desk',
    referrerReward: 'Referrer Bonus Points',
    refereeReward: 'New User Sign-Up Bonus',
    resetAllPoints: 'Reset All Users Referral Points',
    resetUserPoints: 'Reset Customer Referral Points',
    saveReferralRules: 'Save Referral Points Rules',
    onlyAdminAccess: 'Only Super Admin / Admin has authority to change or reset referral points.',
    changeName: 'Change Name',
    changeEmail: 'Change Email',
    phone: 'Phone',
    deliveryAddress: 'Delivery Address',
    saveProfileDetails: 'Save Details',
    home: 'Home',
    delivery: 'Delivery',
    cart: 'Cart',
    orders: 'Orders',
    settings: 'Settings'
  },
  te: {
    welcome: 'నువ్వో (NUVVO) కి స్వాగతం',
    secureGateway: 'సురక్షిత లాగిన్ పోర్టల్',
    enterMobile: 'మీ మొబైల్ నంబర్ నమోదు చేయండి',
    mobilePlaceholder: '10 అంకెల మొబైల్ నంబర్',
    getOtp: 'OTP వెరిఫికేషన్ కోడ్ పొందండి',
    otpSentTo: 'వెరిఫికేషన్ కోడ్ పంపబడింది:',
    enterOtp: '4-అంకెల OTP కోడ్ నమోదు చేయండి',
    autoDetecting: 'SMS ద్వారా OTP ఆటో-డిటెక్ట్ అవుతోంది...',
    verifyOtp: 'OTP ధృవీకరించి కొనసాగండి',
    resendOtp: 'మరలా OTP పంపండి',
    resendIn: 'మరలా పంపడానికి సమయం:',
    createProfile: 'కస్టమర్ ప్రొఫైల్ వివరాలు',
    profileSubtitle: 'మీ పేరు, ఈమెయిల్ మరియు డెలివరీ అడ్రస్ నమోదు చేయండి.',
    fullName: 'కస్టమర్ పూర్తి పేరు',
    fullNamePlaceholder: 'ఉదా: రమేష్ బాబు',
    emailAddress: 'ఈమెయిల్ అడ్రస్',
    emailPlaceholder: 'ఉదా: ramesh@nuvvo.cloud',
    selectLanguage: 'యాప్ భాషను ఎంచుకోండి (Language)',
    primaryDeliverySetup: 'ప్రధాన డెలివరీ అడ్రస్ వివరాలు',
    flatNo: 'ఫ్లాట్ / డోర్ నంబర్',
    landmark: 'గుర్తు (Landmark - ఐచ్ఛికం)',
    areaStreet: 'ప్రాంతం / వీధి పేరు (Area / Street)',
    city: 'నగరం / పట్టణం (City)',
    saveAndStart: 'ప్రొఫైల్ సేవ్ చేసి ప్రారంభించండి',
    chooseRole: 'ఖాతా రకం ఎంచుకోండి',
    customer: 'కస్టమర్ (Customer)',
    deliveryPartner: 'డెలివరీ బాయ్ (Partner)',
    franchise: 'ఫ్రాంచైజ్ (Franchise)',
    referralTitle: 'రెఫరల్ రివార్డ్స్ ప్రోగ్రామ్',
    referralSubtitle: 'స్నేహితులను ఆహ్వానించి పాయింట్స్ సంపాదించండి',
    referralBalance: 'రెఫరల్ వాలెట్ బ్యాలెన్స్',
    storeCredits: 'స్టోర్ క్రెడిట్స్',
    convertPoints: 'పాయింట్స్‌గా మార్చండి',
    yourInviteCode: 'మీ ప్రత్యేక ఇన్వైట్ కోడ్',
    haveReferralCode: 'రెఫరల్ కోడ్ ఉందా?',
    applyCode: 'వర్తింపజేయండి (Apply)',
    copied: 'కాపీ చేయబడింది!',
    adminReferralControl: 'అడ్మిన్ రెఫరల్ పాయింట్స్ కంట్రోల్ డెస్క్',
    referrerReward: 'రెఫరల్ బోనస్ పాయింట్లు',
    refereeReward: 'కొత్త యూజర్ బోనస్ పాయింట్లు',
    resetAllPoints: 'అందరి రెఫరల్ పాయింట్లు రీసెట్ చేయండి',
    resetUserPoints: 'కస్టమర్ పాయింట్లు రీసెట్ చేయండి',
    saveReferralRules: 'పాయింట్స్ రూల్స్ సేవ్ చేయండి',
    onlyAdminAccess: 'రెఫరల్ పాయింట్లు మార్చడానికి లేదా రీసెట్ చేయడానికి అడ్మిన్‌కి మాత్రమే అధికారం ఉంది.',
    changeName: 'పేరు మార్చండి',
    changeEmail: 'ఈమెయిల్ మార్చండి',
    phone: 'ఫోన్ నంబర్',
    deliveryAddress: 'డెలివరీ అడ్రస్',
    saveProfileDetails: 'వివరాలు సేవ్ చేయండి',
    home: 'హోమ్',
    delivery: 'డెలివరీ',
    cart: 'కార్ట్',
    orders: 'ఆర్డర్లు',
    settings: 'సెట్టింగులు'
  },
  hi: {
    welcome: 'नुव्वो (NUVVO) में आपका स्वागत है',
    secureGateway: 'सुरक्षित प्रवेश पोर्टल',
    enterMobile: 'अपना मोबाइल नंबर दर्ज करें',
    mobilePlaceholder: '10 अंकों का मोबाइल नंबर',
    getOtp: 'OTP सत्यापन कोड प्राप्त करें',
    otpSentTo: 'सत्यापन कोड भेजा गया:',
    enterOtp: '4-अंकीय OTP कोड दर्ज करें',
    autoDetecting: 'SMS द्वारा OTP अपने आप खोजा जा रहा है...',
    verifyOtp: 'सत्यापित करें और आगे बढ़ें',
    resendOtp: 'OTP पुनः भेजें',
    resendIn: 'पुनः भेजने का समय:',
    createProfile: 'ग्राहक प्रोफ़ाइल बनाएं',
    profileSubtitle: 'अपनी प्रोफ़ाइल और डिलीवरी पता विवरण भरें।',
    fullName: 'पूरा नाम',
    fullNamePlaceholder: 'उदा. रमेश बाबू',
    emailAddress: 'ईमेल पता',
    emailPlaceholder: 'उदा. ramesh@nuvvo.cloud',
    selectLanguage: 'पसंदीदा भाषा चुनें (Language)',
    primaryDeliverySetup: 'मुख्य डिलीवरी पता सेटअप',
    flatNo: 'फ़्लैट / मकान संख्या',
    landmark: 'लैंडमार्क (वैकल्पिक)',
    areaStreet: 'क्षेत्र / गली का नाम',
    city: 'शहर / कस्बा',
    saveAndStart: 'प्रोफ़ाइल सहेजें और शुरू करें',
    chooseRole: 'खाता प्रकार चुनें',
    customer: 'ग्राहक (Customer)',
    deliveryPartner: 'डिलीवरी पार्टनर (Rider)',
    franchise: 'फ्रेंचाइजी पार्टनर',
    referralTitle: 'रेफरल पुरस्कार कार्यक्रम',
    referralSubtitle: 'दोस्तों को आमंत्रित करें और अंक अर्जित करें',
    referralBalance: 'रेफरल वॉलेट बैलेंस',
    storeCredits: 'स्टोर क्रेडिट्स',
    convertPoints: 'अंकों में बदलें',
    yourInviteCode: 'आपका अनूठा आमंत्रण कोड',
    haveReferralCode: 'क्या आपके पास रेफरल कोड है?',
    applyCode: 'लागू करें',
    copied: 'कॉपी हो गया!',
    adminReferralControl: 'व्यवस्थापक रेफरल नियंत्रण डेस्क',
    referrerReward: 'रेफरर बोनस अंक',
    refereeReward: 'नए उपयोगकर्ता साइन-अप अंक',
    resetAllPoints: 'सभी उपयोगकर्ताओं के रेफरल अंक रीसेट करें',
    resetUserPoints: 'ग्राहक रेफरल अंक रीसेट करें',
    saveReferralRules: 'रेफरल नियम सहेजें',
    onlyAdminAccess: 'रेफरल अंकों को बदलने या रीसेट करने का अधिकार केवल एडमिन के पास है।',
    changeName: 'नाम बदलें',
    changeEmail: 'ईमेल बदलें',
    phone: 'फ़ोन नंबर',
    deliveryAddress: 'डिलीवरी पता',
    saveProfileDetails: 'विवरण सहेजें',
    home: 'होम',
    delivery: 'डिलीवरी',
    cart: 'कार्ट',
    orders: 'ऑर्डर',
    settings: 'सेटिंग्स'
  }
};

export function t(key: string, lang: AppLanguage = 'en'): string {
  const dict = translations[lang] || translations.en;
  return (dict as any)?.[key] || (translations.en as any)?.[key] || key;
}

export type AdminTranslationKey =
  | 'adminAccessRestricted'
  | 'adminAccessRestrictedDesc'
  | 'returnToSettings'
  | 'microRegionAdmin'
  | 'metricControlEngine'
  | 'terminalLive'
  | 'failedWhatsappAlerts'
  | 'intervene'
  | 'newOrders'
  | 'multiRolePortalBridges'
  | 'adminChamber'
  | 'portalBridgesDesc'
  | 'customer'
  | 'partner'
  | 'franchise'
  | 'superAdmin'
  | 'tabSettings'
  | 'tabWhatsapp'
  | 'tabStats'
  | 'tabDishes'
  | 'tabDishesLocked'
  | 'tabPayments'
  | 'tabPromos'
  | 'tabFranchise'
  | 'adminLangTitle'
  | 'adminLangSubtitle'
  | 'adminLangActiveNote'
  | 'adminLangIndependentNote'
  | 'langEnglish'
  | 'langTelugu'
  | 'langHindi'
  | 'masterAdminConsole'
  | 'accessRole'
  | 'superMaster'
  | 'targetPhone'
  | 'ordersInHub'
  | 'catalogItems'
  | 'serverAuthActive'
  | 'orderAlertSoundTitle'
  | 'orderAlertSoundDesc'
  | 'enableSound'
  | 'enableSoundUnlock'
  | 'notificationSoundOn'
  | 'notificationSoundOff'
  | 'testSound'
  | 'soundEnabledFeedback'
  | 'soundBlockedFeedback'
  | 'soundTurnedOnFeedback'
  | 'soundTurnedOffFeedback'
  | 'testSoundSuccessFeedback'
  | 'changeMasterCode'
  | 'changeMasterCodeDesc'
  | 'currentMasterCode'
  | 'newMasterCode'
  | 'confirmMasterCode'
  | 'updateMasterCodeBtn'
  | 'updating'
  | 'masterCodeAllRequired'
  | 'masterCodeMismatch'
  | 'masterCodeLengthErr'
  | 'masterCodeUpdatedSuccess'
  | 'masterCodeUpdateFailed'
  | 'cloudIntegrationsTitle'
  | 'cloudIntegrationsDesc'
  | 'refreshStatus'
  | 'refreshing'
  | 'metaWhatsappApi'
  | 'configured'
  | 'credentialsPending'
  | 'openWhatsappSettings'
  | 'phonepeGateway'
  | 'adminOpsModules'
  | 'dishesAndCatalog'
  | 'editMenuPricing'
  | 'phonepeUpiGateway'
  | 'bankAccountsUpi'
  | 'promoCoupons'
  | 'discountsCashback'
  | 'franchiseKitchens'
  | 'reviewPartnerApps'
  | 'receiptManagement'
  | 'archiveRestoreReceipts'
  | 'paymentCodTitle'
  | 'paymentCodDesc'
  | 'codFlowTitle'
  | 'enabled'
  | 'disabled'
  | 'resetSetting'
  | 'codEnabledDesc'
  | 'codDisabledDesc'
  | 'phonepeUpiPayment'
  | 'dynamicStaticQr'
  | 'advancedBankQr'
  | 'configureBankVpa'
  | 'paymentsTabBtn'
  | 'checkoutInstructionsLabel'
  | 'resetInstructions'
  | 'visibleOnCheckout'
  | 'saveToSupabase'
  | 'storeOpsTitle'
  | 'storeOpsDesc'
  | 'enableCustomOps'
  | 'acceptStopTitle'
  | 'acceptStopDesc'
  | 'acceptNewOrdersOn'
  | 'acceptNewOrdersOff'
  | 'emergencyStopOrders'
  | 'baseDeliveryFee'
  | 'freeDeliveryAbove'
  | 'minOrderAmount'
  | 'deliveryRadiusKm'
  | 'baseDistanceKm'
  | 'extraFeePerKm'
  | 'estDeliveryMins'
  | 'taxGstPercent'
  | 'packagingFee'
  | 'businessHours'
  | 'supportMobile'
  | 'supportWhatsapp'
  | 'serviceableAreas'
  | 'saveOpsConfig'
  | 'opsSyncedMsg'
  | 'opsSyncFailedMsg'
  | 'supportTicketsDesk'
  | 'supportTicketsDesc'
  | 'refresh'
  | 'noSupportTickets'
  | 'dishRestGovernanceTitle'
  | 'dishRestGovernanceDesc'
  | 'superAdminActive'
  | 'superAdminOnly'
  | 'readOnlyGovernance'
  | 'dishesLabel'
  | 'restaurantsLabel'
  | 'deleteDish'
  | 'deleteRestaurant'
  | 'appMaintenanceTitle'
  | 'appMaintenanceDesc'
  | 'clearCacheTitle'
  | 'clearCacheDesc'
  | 'clearCacheNowBtn'
  | 'clearingCacheBtn'
  | 'clearCacheConfirmTitle'
  | 'clearCacheConfirmDesc'
  | 'clearCacheRunning'
  | 'appHealthCheck'
  | 'cleanApp'
  | 'optimizeApp'
  | 'storageStatus'
  | 'salesReportsTitle'
  | 'salesReportsDesc'
  | 'periodDaily'
  | 'periodWeekly'
  | 'periodMonthly'
  | 'periodAll'
  | 'dailyBusinessSummary'
  | 'totalOrders'
  | 'completed'
  | 'pendingActive'
  | 'cancelled'
  | 'totalRevenue'
  | 'deliveryCharges'
  | 'exportCsv'
  | 'exportPdf'
  | 'restaurantWiseSales'
  | 'foodItemWiseSales'
  | 'restaurantCol'
  | 'ordersCol'
  | 'deliveryCol'
  | 'revenueCol'
  | 'foodItemCol'
  | 'qtyCol'
  | 'salesCol'
  | 'noRestaurantSales'
  | 'noFoodItemSales'
  | 'territoryPerfStats'
  | 'activeStats'
  | 'statsCleared'
  | 'ordersRecorded'
  | 'seedSampleStats'
  | 'clearAllStats'
  | 'realtimeNotifHistory'
  | 'realtimeNotifDesc'
  | 'markAllRead'
  | 'clearHistory'
  | 'newFoodBooking'
  | 'unreadBadge'
  | 'noNotifAlertsYet'
  | 'territoryOrdersConsole'
  | 'territoryOrdersDesc'
  | 'totalLabel'
  | 'orderLifecycleStage'
  | 'paymentStatusLabel'
  | 'allPayments'
  | 'pendingOrderReminder'
  | 'openLatestPending'
  | 'searchOrdersPlaceholder'
  | 'clear'
  | 'lowStockAlerts'
  | 'outOfStockLabel'
  | 'lowStockLabel'
  | 'injectFoodTitle'
  | 'dishNameLabel'
  | 'priceLabel'
  | 'phonepeSetupTitle'
  | 'phonepeSetupSubtitle'
  | 'phonepeAccountDetails'
  | 'savedBadge'
  | 'enterValidUpiErr'
  | 'totalApplications'
  | 'activeFranchise'
  | 'underReview'
  | 'commissionSetupTitle'
  | 'viewAllApplications'
  | 'whatsappSettingsTitle'
  | 'whatsappSettingsSubtitle'
  | 'refreshCheckTemplates'
  | 'syncingMeta'
  | 'metaApiConfig'
  | 'adminWhatsappNumber'
  | 'adminNotifStatus'
  | 'customerNotifStatus'
  | 'templateApprovalTitle'
  | 'notifHistoryTab'
  | 'webhookDebuggerTab'
  | 'workflowEventCol'
  | 'templateNameCol'
  | 'recipientCol'
  | 'variablesCol'
  | 'metaStatusCol'
  | 'confirmDeleteDialog'
  | 'adminWarningDialog'
  | 'confirmDeleteAction'
  | 'confirmSaveRequest'
  | 'deleteWarningBody'
  | 'saveWarningBody'
  | 'targetDelete'
  | 'targetSave'
  | 'dbSyncCheckpoint'
  | 'auditStreamCheckpoint'
  | 'operatorLabel'
  | 'cancelBtn'
  | 'confirmSaveBtn'
  | 'confirmDeleteBtn'
  | 'savingLive'
  | 'deletingLive'
  | 'savedLiveBanner'
  | 'completeOrderDetailsTitle'
  | 'customerDetailsLabel'
  | 'restaurantPickupLabel'
  | 'deliveryAddressLocationLabel'
  | 'savedFoodItemsLabel'
  | 'paymentInfoLabel'
  | 'acceptOrderBtn'
  | 'rejectOrderBtn'
  | 'dispatchRiderBtn'
  | 'markDeliveredBtn'
  | 'verifyPaymentBtn'
  | 'closeBtn'
  | 'googleMapsDirectionsBtn'
  | 'catalogMgmtTitle'
  | 'catalogMgmtDesc'
  | 'seedBaselineMenu'
  | 'seeding'
  | 'addDishBtn'
  | 'filterCatalogPlaceholder'
  | 'editDishRecord'
  | 'createDishRecord'
  | 'saveChangesBtn'
  | 'createDishBtn'
  | 'noDishesFilter'
  | 'lockedLabel'
  | 'openLabel'
  | 'closedLabel'
  | 'revenueDashboardTitle'
  | 'revenueDashboardDesc'
  | 'liveSupabaseBadge'
  | 'liveRefreshBtn'
  | 'fetchingBtn'
  | 'totalLiveRevenue'
  | 'totalOrderCount'
  | 'avgOrderValue'
  | 'revenueFilterBtn'
  | 'orderCountFilterBtn'
  | 'bothFilterBtn'
  | 'last7DaysBtn'
  | 'days14Btn'
  | 'today24hBtn'
  | 'noOrdersSupabase'
  | 'seedSampleOrdersBtn'
  | 'emailToolTitle'
  | 'emailToolDesc'
  | 'smtpConnected'
  | 'actionNeededAppPass'
  | 'configureCredentialsBtn'
  | 'closeSettingsBtn'
  | 'activeTabLabel'
  | 'archivedTabLabel'
  | 'selectMultipleBtn'
  | 'cancelSelectionBtn'
  | 'searchReceiptsPlaceholder'
  | 'promoCampaignsTitle'
  | 'issueNewCouponTitle'
  | 'clearAllPromoCodesBtn'
  | 'restorePromoCodesBtn'
  | 'completeDetailsBtn'
  | 'directionsBtn'
  | 'verifyConfirmPayBtn'
  | 'markFailedBtn'
  | 'paymentConfirmedByAdmin'
  | 'clearFiltersBtn'
  | 'noOrdersMatchFilter'
  | 'paymentPendingStatus'
  | 'paymentInitiatedStatus'
  | 'awaitingConfirmationStatus'
  | 'paymentConfirmedStatus'
  | 'failedCancelledStatus'
  | 'clearStatsConfirmTitle'
  | 'clearStatsConfirmDesc'
  | 'clearStatsConfirmLabel'
  | 'clearLogsConfirmTitle'
  | 'clearLogsConfirmDesc'
  | 'removeLogsBtn'
  | 'accessDeniedClearStats'
  | 'accessDeniedClearCoupons'
  | 'accessDeniedResetSetting'
  | 'accessDeniedRemoveLogs'
  | 'phonepeBankGuaranteeTitle'
  | 'phonepeBankGuaranteeDesc'
  | 'enterValidDishNameErr';

export const adminTranslations: Record<AppLanguage, Record<AdminTranslationKey, string>> = {
  en: {
    adminAccessRestricted: 'Admin Access Restricted',
    adminAccessRestrictedDesc: 'The Admin Portal is strictly reserved for authorized administrators. Customers cannot access this terminal.',
    returnToSettings: 'Return to Settings',
    microRegionAdmin: 'Micro-Region Admin',
    metricControlEngine: 'METRIC CONTROL ENGINE',
    terminalLive: 'Terminal Live',
    failedWhatsappAlerts: 'Failed WhatsApp Alerts (24h)',
    intervene: 'Intervene',
    newOrders: 'New Orders',
    multiRolePortalBridges: 'Multi-Role Portal Bridges',
    adminChamber: 'Admin Chamber',
    portalBridgesDesc: 'Instantly transition your UI view into different sections of the Nuvvo Ecosystem below:',
    customer: 'Customer',
    partner: 'Partner',
    franchise: 'Franchise',
    superAdmin: 'Super Admin',
    tabSettings: 'Settings & Admin ⚙️',
    tabWhatsapp: 'WhatsApp 📲',
    tabStats: 'Stats 📊',
    tabDishes: 'Dishes 🍛',
    tabDishesLocked: 'Dishes 🔒',
    tabPayments: 'PhonePe 💳',
    tabPromos: 'Promos 🏷️',
    tabFranchise: 'Franchise 🏢',
    adminLangTitle: 'Admin Language Settings',
    adminLangSubtitle: 'Choose your Admin Panel display language. Applies instantly across menus, reports, settings & alerts.',
    adminLangActiveNote: 'Active Admin Language',
    adminLangIndependentNote: 'Saved per Admin account without changing Customer app language.',
    langEnglish: 'English',
    langTelugu: 'తెలుగు (Telugu)',
    langHindi: 'हिन्दी (Hindi)',
    masterAdminConsole: 'Nuvvo Master Admin Console',
    accessRole: 'Access Role',
    superMaster: 'Super Master',
    targetPhone: 'Target Phone',
    ordersInHub: 'Orders In Hub',
    catalogItems: 'Catalog Items',
    serverAuthActive: 'Server Authorization: Active',
    orderAlertSoundTitle: 'Real-Time Order Alert Sound',
    orderAlertSoundDesc: 'Play a notification chime for Admin/Super Admin when new food orders arrive.',
    enableSound: 'Enable Sound',
    enableSoundUnlock: 'Enable Sound (Unlock)',
    notificationSoundOn: 'Notification Sound: ON',
    notificationSoundOff: 'Notification Sound: OFF',
    testSound: 'Test Sound',
    soundEnabledFeedback: 'Sound enabled and unlocked for Admin order alerts.',
    soundBlockedFeedback: 'Audio permission still restricted by browser — tap again after interacting with page.',
    soundTurnedOnFeedback: 'Order alert sound turned ON.',
    soundTurnedOffFeedback: 'Order alert sound turned OFF.',
    testSoundSuccessFeedback: 'Test alert chime played successfully.',
    changeMasterCode: 'Change Master Code',
    changeMasterCodeDesc: 'Update the administrative Master Code (4-32 characters). Requires current Master Code verification; stored as PBKDF2-SHA512 hash on the server.',
    currentMasterCode: 'Current Master Code',
    newMasterCode: 'New Master Code',
    confirmMasterCode: 'Confirm Master Code',
    updateMasterCodeBtn: 'Change Master Code',
    updating: 'Updating...',
    masterCodeAllRequired: 'All Master Code fields are required.',
    masterCodeMismatch: 'New Master Code and Confirm Master Code do not match.',
    masterCodeLengthErr: 'New Master Code must be 4 to 32 characters in length.',
    masterCodeUpdatedSuccess: 'Master Code updated successfully! Stored strictly as a PBKDF2-SHA512 hash on the server.',
    masterCodeUpdateFailed: 'Failed to update Master Code. Verify current Master Code.',
    cloudIntegrationsTitle: 'Cloud Integrations (WhatsApp & PhonePe Gateway)',
    cloudIntegrationsDesc: 'Production server status for customer order notifications & payment processing',
    refreshStatus: 'Refresh Status',
    refreshing: 'Refreshing...',
    metaWhatsappApi: 'Meta WhatsApp Cloud API',
    configured: 'Configured',
    credentialsPending: 'Credentials Pending',
    openWhatsappSettings: 'Open WhatsApp Settings',
    phonepeGateway: 'PhonePe Payment Gateway',
    adminOpsModules: 'Admin Operations & Settings Modules',
    dishesAndCatalog: 'Dishes & Catalog',
    editMenuPricing: 'Edit menu items & pricing',
    phonepeUpiGateway: 'PhonePe UPI Gateway',
    bankAccountsUpi: 'Bank accounts & UPI ID',
    promoCoupons: 'Promo Coupons',
    discountsCashback: 'Discounts & cashback',
    franchiseKitchens: 'Franchise & Kitchens',
    reviewPartnerApps: 'Review partner applications',
    receiptManagement: 'Receipt Management',
    archiveRestoreReceipts: 'Archive or restore order receipts',
    paymentCodTitle: 'Payment Configuration & Cash on Delivery (COD)',
    paymentCodDesc: 'Manage checkout payment options • Persisted in Supabase',
    codFlowTitle: 'Cash on Delivery (COD) Checkout Flow',
    enabled: 'Enabled',
    disabled: 'Disabled',
    resetSetting: 'Reset Setting',
    codEnabledDesc: 'Customers can choose Cash on Delivery at checkout and pay the rider upon delivery.',
    codDisabledDesc: 'Cash on Delivery is hidden/disabled at checkout. Customers must pay online via UPI.',
    phonepeUpiPayment: 'PhonePe / UPI Payment',
    dynamicStaticQr: 'Dynamic & Static QR Checkout',
    advancedBankQr: 'Advanced Bank & QR Setup',
    configureBankVpa: 'Configure Bank Name, VPA, Tester',
    paymentsTabBtn: 'Payments Tab →',
    checkoutInstructionsLabel: 'Customer-Facing Checkout Payment Instructions',
    resetInstructions: 'Reset Instructions',
    visibleOnCheckout: 'Visible on Customer Checkout',
    saveToSupabase: 'Save to Supabase (app_settings)',
    storeOpsTitle: 'Store Operations, Fees & Serviceable Areas',
    storeOpsDesc: 'Chirala baseline defaults stay intact unless Custom Overrides are enabled.',
    enableCustomOps: 'Enable Custom Operations',
    acceptStopTitle: 'Accept New Orders & Emergency Stop',
    acceptStopDesc: 'Controls new checkouts immediately on client & server without affecting already-confirmed orders.',
    acceptNewOrdersOn: 'Accept New Orders: ON',
    acceptNewOrdersOff: 'Accept New Orders: OFF',
    emergencyStopOrders: 'Emergency Stop New Orders',
    baseDeliveryFee: 'Base Delivery Fee (₹)',
    freeDeliveryAbove: 'Free Delivery Above (₹)',
    minOrderAmount: 'Min Order Amount (₹)',
    deliveryRadiusKm: 'Delivery Radius (km)',
    baseDistanceKm: 'Base Distance Covered (km)',
    extraFeePerKm: 'Extra Fee per Km (₹)',
    estDeliveryMins: 'Est. Delivery Time (mins)',
    taxGstPercent: 'Tax / GST (%)',
    packagingFee: 'Packaging Fee (₹)',
    businessHours: 'Business Operating Hours',
    supportMobile: 'Customer Support Mobile',
    supportWhatsapp: 'Customer Support WhatsApp',
    serviceableAreas: 'Serviceable Areas (comma-separated)',
    saveOpsConfig: 'Save Operations Config',
    opsSyncedMsg: 'Store operations synced to backend.',
    opsSyncFailedMsg: 'Failed to sync store operations to backend. Verify your admin session.',
    supportTicketsDesk: 'Customer Support Tickets Desk',
    supportTicketsDesc: 'Review customer issues, reply directly, and resolve tickets',
    refresh: 'Refresh',
    noSupportTickets: 'No customer support tickets submitted yet.',
    dishRestGovernanceTitle: 'Admin Settings — Dish & Restaurant Deletion Governance',
    dishRestGovernanceDesc: 'Permanent deletion of dishes and partner restaurants is restricted strictly to Super Admin roles with confirmation verification.',
    superAdminActive: 'Super Admin Active',
    superAdminOnly: 'Super Admin Only',
    readOnlyGovernance: 'Read-Only Governance: Your current session role cannot delete dishes or restaurants.',
    dishesLabel: 'Dishes',
    restaurantsLabel: 'Restaurants',
    deleteDish: 'Delete Dish',
    deleteRestaurant: 'Delete Restaurant',
    appMaintenanceTitle: 'App Maintenance & Smart Recovery',
    appMaintenanceDesc: 'Safely clean temporary caches, run health checks, optimize runtime memory and inspect storage.',
    clearCacheTitle: 'Clear Cache',
    clearCacheDesc: 'Clears only temporary non-essential app caches while keeping accounts, orders, cart & settings safe.',
    clearCacheNowBtn: 'Clear Cache Now',
    clearingCacheBtn: 'Clearing Cache...',
    clearCacheConfirmTitle: 'Confirm Clear Temporary Cache',
    clearCacheConfirmDesc: 'Clear non-essential temporary caches only? Auth sessions, orders, cart, images and settings remain untouched.',
    clearCacheRunning: 'Cleaning temporary application cache entries without reloading the app...',
    appHealthCheck: 'App Health Check',
    cleanApp: 'Clean App',
    optimizeApp: 'Optimize App',
    storageStatus: 'Storage Status',
    salesReportsTitle: 'Sales & Order Reports',
    salesReportsDesc: 'Calculated directly from saved orders (archived receipts do not affect revenue or order history).',
    periodDaily: 'Daily',
    periodWeekly: 'Weekly',
    periodMonthly: 'Monthly',
    periodAll: 'All',
    dailyBusinessSummary: 'Daily Business Summary (Today)',
    totalOrders: 'Total Orders',
    completed: 'Completed',
    pendingActive: 'Pending / Active',
    cancelled: 'Cancelled',
    totalRevenue: 'Total Revenue',
    deliveryCharges: 'Delivery Charges',
    exportCsv: 'Export CSV / Excel',
    exportPdf: 'Export PDF',
    restaurantWiseSales: 'Restaurant-wise Sales',
    foodItemWiseSales: 'Food Item-wise & Popular Foods',
    restaurantCol: 'Restaurant',
    ordersCol: 'Orders',
    deliveryCol: 'Delivery',
    revenueCol: 'Revenue',
    foodItemCol: 'Food Item',
    qtyCol: 'Qty',
    salesCol: 'Sales',
    noRestaurantSales: 'No active restaurant sales in this period.',
    noFoodItemSales: 'No food item sales in this period.',
    territoryPerfStats: 'Territory Performance Stats',
    activeStats: 'Active Stats',
    statsCleared: 'Stats Cleared (₹0)',
    ordersRecorded: 'orders recorded',
    seedSampleStats: 'Seed Sample Stats',
    clearAllStats: 'Clear All Stats',
    realtimeNotifHistory: 'Real-Time Order Notification History',
    realtimeNotifDesc: 'Click any notification to open complete saved order details',
    markAllRead: 'Mark All Read',
    clearHistory: 'Clear History',
    newFoodBooking: 'New Food Booking',
    unreadBadge: 'Unread',
    noNotifAlertsYet: 'No new booking alerts recorded in this session yet.',
    territoryOrdersConsole: 'Territory Orders & Payments Console',
    territoryOrdersDesc: 'Manage orders and manually verify direct UPI transactions',
    totalLabel: 'Total',
    orderLifecycleStage: 'Order Lifecycle Stage',
    paymentStatusLabel: 'Payment Status',
    allPayments: 'All Payments',
    pendingOrderReminder: 'Pending Order Reminder',
    openLatestPending: 'Open Latest Pending',
    searchOrdersPlaceholder: 'Search orders by ID, customer name, mobile, restaurant, or dish...',
    clear: 'Clear',
    lowStockAlerts: 'Low Stock & Availability Alerts',
    outOfStockLabel: 'Out of stock',
    lowStockLabel: 'Low stock',
    injectFoodTitle: 'Add New Food Dish',
    dishNameLabel: 'Dish Name',
    priceLabel: 'Price (₹)',
    phonepeSetupTitle: 'PhonePe UPI & Bank Setup',
    phonepeSetupSubtitle: 'Connect PhonePe payment & bank account',
    phonepeAccountDetails: 'PhonePe Account Details',
    savedBadge: 'Saved!',
    enterValidUpiErr: 'Please enter a valid PhonePe UPI ID (e.g. mobile@ybl or username@axl).',
    totalApplications: 'Total applications',
    activeFranchise: 'Active franchise',
    underReview: 'Under Review',
    commissionSetupTitle: 'Localized Commission & Incentive Setup',
    viewAllApplications: 'View All Applications & Accounts',
    whatsappSettingsTitle: 'WhatsApp Notification Settings (Meta Cloud API)',
    whatsappSettingsSubtitle: 'Automatic backend order dispatch, webhook delivery tracking, and template compliance',
    refreshCheckTemplates: 'Refresh & Check Templates',
    syncingMeta: 'Syncing Meta...',
    metaApiConfig: 'Meta API Configuration',
    adminWhatsappNumber: 'Admin WhatsApp Number',
    adminNotifStatus: 'Admin Notification Status',
    customerNotifStatus: 'Customer Notification Status',
    templateApprovalTitle: 'Template Approval Status (7 Meta Utility Templates)',
    notifHistoryTab: 'Notification History',
    webhookDebuggerTab: 'Webhook Debugger',
    workflowEventCol: 'Workflow Event',
    templateNameCol: 'Template Name',
    recipientCol: 'Recipient',
    variablesCol: 'Variables',
    metaStatusCol: 'Meta Status',
    confirmDeleteDialog: 'Delete Confirmation Dialog',
    adminWarningDialog: 'Admin / Super Admin Warning',
    confirmDeleteAction: 'Confirm Delete Action',
    confirmSaveRequest: 'Confirm Save Request',
    deleteWarningBody: 'You are about to permanently remove or clear live system records. Please verify carefully before confirming deletion.',
    saveWarningBody: 'You are about to save changes to the live system. Once confirmed, changes become active immediately on server and customer apps.',
    targetDelete: 'Target Item to Delete:',
    targetSave: 'Target Item / Setting:',
    dbSyncCheckpoint: 'Direct production Supabase & Local DB synchronisation',
    auditStreamCheckpoint: 'Logged permanently into Super Admin Security Audit stream',
    operatorLabel: 'Operator',
    cancelBtn: 'Cancel',
    confirmSaveBtn: 'Confirm & Save',
    confirmDeleteBtn: 'Confirm Delete',
    savingLive: 'Saving Live...',
    deletingLive: 'Deleting...',
    savedLiveBanner: 'Admin Warning: Saved To Live Database',
    completeOrderDetailsTitle: 'Order',
    customerDetailsLabel: 'Customer Details',
    restaurantPickupLabel: 'Restaurant & Pickup',
    deliveryAddressLocationLabel: 'Complete Delivery Address & Location',
    savedFoodItemsLabel: 'Saved Food Items',
    paymentInfoLabel: 'Payment Information',
    acceptOrderBtn: 'Accept Order',
    rejectOrderBtn: 'Reject Order',
    dispatchRiderBtn: 'Dispatch Rider',
    markDeliveredBtn: 'Mark Delivered',
    verifyPaymentBtn: 'Verify Payment',
    closeBtn: 'Close',
    googleMapsDirectionsBtn: 'Google Maps Directions',
    catalogMgmtTitle: 'Catalog & Menu Management',
    catalogMgmtDesc: 'Manage live dishes, restaurants, and hotel partners in Supabase',
    seedBaselineMenu: 'Seed Baseline Menu',
    seeding: 'Seeding...',
    addDishBtn: 'Add Dish',
    filterCatalogPlaceholder: 'Filter catalog records...',
    editDishRecord: 'Edit Dish Record',
    createDishRecord: 'Create New Dish Record',
    saveChangesBtn: 'Save Changes',
    createDishBtn: 'Create Dish',
    noDishesFilter: 'No dishes match your filter.',
    lockedLabel: 'Locked',
    openLabel: 'Open',
    closedLabel: 'Closed',
    revenueDashboardTitle: 'Supabase Revenue & Orders Dashboard',
    revenueDashboardDesc: 'Real-time aggregate sales analytics and order frequency powered by D3.js visualization.',
    liveSupabaseBadge: 'Live Supabase',
    liveRefreshBtn: 'Live Refresh',
    fetchingBtn: 'Fetching...',
    totalLiveRevenue: 'Total Live Revenue',
    totalOrderCount: 'Total Order Count',
    avgOrderValue: 'Average Order Value (AOV)',
    revenueFilterBtn: 'Revenue (₹)',
    orderCountFilterBtn: 'Order Count',
    bothFilterBtn: 'Both (Dual Bar)',
    last7DaysBtn: 'Last 7 Days',
    days14Btn: '14 Days',
    today24hBtn: 'Today (24h)',
    noOrdersSupabase: 'No orders have been recorded in Supabase yet.',
    seedSampleOrdersBtn: 'Seed Sample Orders for Dashboard',
    emailToolTitle: 'Admin Receipt & Client Email Tool',
    emailToolDesc: 'Send itemized order receipts from Admin email directly to Client email',
    smtpConnected: 'SMTP Connected',
    actionNeededAppPass: 'Action Needed (App Password)',
    configureCredentialsBtn: 'Configure Credentials',
    closeSettingsBtn: 'Close Settings',
    activeTabLabel: 'Active',
    archivedTabLabel: 'Archived',
    selectMultipleBtn: 'Select Multiple',
    cancelSelectionBtn: 'Cancel Selection',
    searchReceiptsPlaceholder: 'Search receipts by Order ID, #INV code, customer, or phone...',
    promoCampaignsTitle: 'Promotional Codes & Campaigns',
    issueNewCouponTitle: 'Issue New Promo Voucher Code',
    clearAllPromoCodesBtn: 'Clear All Promo Codes',
    restorePromoCodesBtn: 'Restore Promo Codes',
    completeDetailsBtn: 'Complete Details',
    directionsBtn: 'Directions',
    verifyConfirmPayBtn: 'Verify & Confirm Payment',
    markFailedBtn: 'Mark Failed',
    paymentConfirmedByAdmin: 'Payment Confirmed by Admin',
    clearFiltersBtn: 'Clear Filters',
    noOrdersMatchFilter: 'No orders match the selected filters.',
    paymentPendingStatus: 'Payment Pending',
    paymentInitiatedStatus: 'Initiated',
    awaitingConfirmationStatus: 'Awaiting Confirmation',
    paymentConfirmedStatus: 'Payment Confirmed',
    failedCancelledStatus: 'Failed / Cancelled',
    clearStatsConfirmTitle: 'Clear Territory Statistics',
    clearStatsConfirmDesc: 'Are you sure you want to clear all territory sales stats and order history? All metrics will reset to ₹0.',
    clearStatsConfirmLabel: 'Clear Stats',
    clearLogsConfirmTitle: 'Remove Application Audit Logs',
    clearLogsConfirmDesc: 'Remove all application activity audit logs? This clears temporary in-app audit history without affecting customer orders, receipts, payments, or dishes.',
    removeLogsBtn: 'Remove Logs',
    accessDeniedClearStats: 'Access Denied: Only authorized Admin can clear territory stats.',
    accessDeniedClearCoupons: 'Access Denied: Only authorized Admin can clear promotional coupons.',
    accessDeniedResetSetting: 'Access Denied: Only authorized Admin can reset or delete settings.',
    accessDeniedRemoveLogs: 'Access Denied: Only authorized Admin can remove application audit logs.',
    phonepeBankGuaranteeTitle: 'Direct Bank Account Transfer Guarantee:',
    phonepeBankGuaranteeDesc: 'Customer QR codes automatically link with your PhonePe UPI ID and bank account entered here. The food bill amount auto-fills when scanned and settles directly to your bank account.',
    enterValidDishNameErr: 'Please enter a valid dish name.'
  },
  te: {
    adminAccessRestricted: 'అడ్మిన్ యాక్సెస్ పరిమితం చేయబడింది',
    adminAccessRestrictedDesc: 'అడ్మిన్ పోర్టల్ కేవలం అధికారం కలిగిన అడ్మిన్‌లకు మాత్రమే అందుబాటులో ఉంటుంది.',
    returnToSettings: 'సెట్టింగులకు తిరిగి వెళ్ళండి',
    microRegionAdmin: 'మైక్రో-రీజియన్ అడ్మిన్',
    metricControlEngine: 'మెట్రిక్ కంట్రోల్ ఇంజిన్',
    terminalLive: 'టర్మినల్ లైవ్',
    failedWhatsappAlerts: 'విఫలమైన WhatsApp అలర్ట్‌లు (24గం)',
    intervene: 'పరిశీలించండి',
    newOrders: 'కొత్త ఆర్డర్లు',
    multiRolePortalBridges: 'మల్టీ-రోల్ పోర్టల్ బ్రిడ్జ్‌లు',
    adminChamber: 'అడ్మిన్ ఛాంబర్',
    portalBridgesDesc: 'క్రింది విభాగాల ద్వారా ఇతర Nuvvo పోర్టల్‌లకు తక్షణమే మారండి:',
    customer: 'కస్టమర్',
    partner: 'డెలివరీ పార్ట్‌నర్',
    franchise: 'ఫ్రాంచైజ్',
    superAdmin: 'సూపర్ అడ్మిన్',
    tabSettings: 'సెట్టింగులు & అడ్మిన్ ⚙️',
    tabWhatsapp: 'WhatsApp 📲',
    tabStats: 'గణాంకాలు 📊',
    tabDishes: 'వంటకాలు 🍛',
    tabDishesLocked: 'వంటకాలు 🔒',
    tabPayments: 'PhonePe 💳',
    tabPromos: 'కూపన్లు 🏷️',
    tabFranchise: 'ఫ్రాంచైజ్ 🏢',
    adminLangTitle: 'అడ్మిన్ భాష సెట్టింగులు (Language Settings)',
    adminLangSubtitle: 'అడ్మిన్ ప్యానెల్ భాషను ఎంచుకోండి. మెనూలు, సెట్టింగులు, రిపోర్ట్‌లు మరియు అలర్ట్‌లు వెంటనే మారతాయి.',
    adminLangActiveNote: 'ప్రస్తుత అడ్మిన్ భాష',
    adminLangIndependentNote: 'ప్రతి అడ్మిన్ ఖాతాకు విడిగా సేవ్ అవుతుంది; కస్టమర్ భాషపై ప్రభావం ఉండదు.',
    langEnglish: 'English (ఇంగ్లీష్)',
    langTelugu: 'తెలుగు (Telugu)',
    langHindi: 'हिन्दी (హిందీ)',
    masterAdminConsole: 'నువ్వో మాస్టర్ అడ్మిన్ కన్సోల్',
    accessRole: 'యాక్సెస్ పాత్ర',
    superMaster: 'సూపర్ మాస్టర్',
    targetPhone: 'అడ్మిన్ ఫోన్',
    ordersInHub: 'హబ్‌లో ఆర్డర్లు',
    catalogItems: 'మెనూ వంటకాలు',
    serverAuthActive: 'సర్వర్ ఆథరైజేషన్: యాక్టివ్',
    orderAlertSoundTitle: 'రియల్-టైమ్ ఆర్డర్ అలర్ట్ సౌండ్',
    orderAlertSoundDesc: 'కొత్త ఫుడ్ ఆర్డర్ వచ్చినప్పుడు అడ్మిన్ / సూపర్ అడ్మిన్‌కు శబ్దంతో అలర్ట్ వినిపించండి.',
    enableSound: 'సౌండ్ ఆన్ చేయండి',
    enableSoundUnlock: 'సౌండ్ అనుమతి ఇవ్వండి',
    notificationSoundOn: 'నోటిఫికేషన్ సౌండ్: ON',
    notificationSoundOff: 'నోటిఫికేషన్ సౌండ్: OFF',
    testSound: 'టెస్ట్ సౌండ్',
    soundEnabledFeedback: 'అడ్మిన్ ఆర్డర్ అలర్ట్‌ల కోసం సౌండ్ యాక్టివేట్ చేయబడింది.',
    soundBlockedFeedback: 'బ్రౌజర్ ఆడియో అనుమతి నిలిపివేసింది — పేజీలో క్లిక్ చేసి మళ్లీ ప్రయత్నించండి.',
    soundTurnedOnFeedback: 'ఆర్డర్ అలర్ట్ సౌండ్ ON చేయబడింది.',
    soundTurnedOffFeedback: 'ఆర్డర్ అలర్ట్ సౌండ్ OFF చేయబడింది.',
    testSoundSuccessFeedback: 'టెస్ట్ అలర్ట్ శబ్దం విజయవంతంగా ప్లే అయింది.',
    changeMasterCode: 'మాస్టర్ కోడ్ మార్చండి',
    changeMasterCodeDesc: 'అడ్మిన్ మాస్టర్ కోడ్ (4-32 అక్షరాలు) అప్‌డేట్ చేయండి. సర్వర్‌లో సురక్షిత PBKDF2-SHA512 హ్యాష్‌గా సేవ్ అవుతుంది.',
    currentMasterCode: 'ప్రస్తుత మాస్టర్ కోడ్',
    newMasterCode: 'కొత్త మాస్టర్ కోడ్',
    confirmMasterCode: 'కొత్త మాస్టర్ కోడ్ నిర్ధారించండి',
    updateMasterCodeBtn: 'మాస్టర్ కోడ్ మార్చండి',
    updating: 'అప్‌డేట్ అవుతోంది...',
    masterCodeAllRequired: 'అన్ని మాస్టర్ కోడ్ ఫీల్డ్‌లు తప్పనిసరి.',
    masterCodeMismatch: 'కొత్త మాస్టర్ కోడ్ మరియు నిర్ధారణ కోడ్ సరిపోలలేదు.',
    masterCodeLengthErr: 'కొత్త మాస్టర్ కోడ్ 4 నుండి 32 అక్షరాల మధ్య ఉండాలి.',
    masterCodeUpdatedSuccess: 'మాస్టర్ కోడ్ విజయవంతంగా అప్‌డేట్ చేయబడింది!',
    masterCodeUpdateFailed: 'మాస్టర్ కోడ్ మార్చడం విఫలమైంది. ప్రస్తుత కోడ్‌ను తనిఖీ చేయండి.',
    cloudIntegrationsTitle: 'క్లౌడ్ ఇంటిగ్రేషన్స్ (WhatsApp & PhonePe)',
    cloudIntegrationsDesc: 'ఆర్డర్ నోటిఫికేషన్‌లు మరియు పేమెంట్ గేట్‌వే లైవ్ సర్వర్ స్థితి',
    refreshStatus: 'స్థితిని రిఫ్రెష్ చేయండి',
    refreshing: 'రిఫ్రెష్ అవుతోంది...',
    metaWhatsappApi: 'మెటా WhatsApp క్లౌడ్ API',
    configured: 'సిద్ధంగా ఉంది',
    credentialsPending: 'సెటప్ పెండింగ్',
    openWhatsappSettings: 'WhatsApp సెట్టింగులు తెరవండి',
    phonepeGateway: 'PhonePe పేమెంట్ గేట్‌వే',
    adminOpsModules: 'అడ్మిన్ ఆపరేషన్స్ & సెట్టింగుల విభాగాలు',
    dishesAndCatalog: 'వంటకాలు & కేటలాగ్',
    editMenuPricing: 'మెనూ మరియు ధరలను మార్చండి',
    phonepeUpiGateway: 'PhonePe UPI గేట్‌వే',
    bankAccountsUpi: 'బ్యాంక్ ఖాతా & UPI ID',
    promoCoupons: 'ప్రోమో కూపన్లు',
    discountsCashback: 'డిస్కౌంట్లు & క్యాష్‌బ్యాక్',
    franchiseKitchens: 'ఫ్రాంచైజ్ & కిచెన్లు',
    reviewPartnerApps: 'పార్ట్‌నర్ దరఖాస్తులు పరిశీలించండి',
    receiptManagement: 'రసీదుల నిర్వహణ',
    archiveRestoreReceipts: 'రసీదులను ఆర్కైవ్ లేదా రీస్టోర్ చేయండి',
    paymentCodTitle: 'పేమెంట్ & క్యాష్ ఆన్ డెలివరీ (COD) సెట్టింగులు',
    paymentCodDesc: 'చెకౌట్ పేమెంట్ ఆప్షన్లను నిర్వహించండి • Supabase లో సేవ్ అవుతుంది',
    codFlowTitle: 'క్యాష్ ఆన్ డెలివరీ (COD) చెకౌట్',
    enabled: 'యాక్టివ్',
    disabled: 'నిలిపివేయబడింది',
    resetSetting: 'రీసెట్ చేయి',
    codEnabledDesc: 'కస్టమర్లు క్యాష్ ఆన్ డెలివరీ ద్వారా ఆర్డర్ చేసి డెలివరీ సమయంలో చెల్లించగలరు.',
    codDisabledDesc: 'క్యాష్ ఆన్ డెలివరీ ఆపివేయబడింది. కస్టమర్లు UPI ద్వారా చెల్లించాలి.',
    phonepeUpiPayment: 'PhonePe / UPI పేమెంట్',
    dynamicStaticQr: 'డైనమిక్ & స్టాటిక్ QR చెకౌట్',
    advancedBankQr: 'బ్యాంక్ & QR సెటప్',
    configureBankVpa: 'బ్యాంక్ పేరు, VPA సెటప్ చేయండి',
    paymentsTabBtn: 'పేమెంట్స్ ట్యాబ్ →',
    checkoutInstructionsLabel: 'కస్టమర్ చెకౌట్ పేమెంట్ సూచనలు',
    resetInstructions: 'సూచనలు రీసెట్ చేయండి',
    visibleOnCheckout: 'కస్టమర్ చెకౌట్‌లో కనిపిస్తుంది',
    saveToSupabase: 'Supabase లో సేవ్ చేయండి',
    storeOpsTitle: 'స్టోర్ ఆపరేషన్స్, ఛార్జీలు & డెలివరీ ప్రాంతాలు',
    storeOpsDesc: 'కస్టమ్ ఓవర్‌రైడ్‌లు ఆన్ చేస్తేనే మార్పులు వర్తిస్తాయి.',
    enableCustomOps: 'కస్టమ్ ఆపరేషన్స్ ఆన్ చేయండి',
    acceptStopTitle: 'కొత్త ఆర్డర్ల స్వీకరణ & ఎమర్జెన్సీ స్టాప్',
    acceptStopDesc: 'కొత్త చెకౌట్‌లను తక్షణమే ఆన్/ఆఫ్ చేస్తుంది; పూర్తయిన ఆర్డర్లపై ప్రభావం ఉండదు.',
    acceptNewOrdersOn: 'కొత్త ఆర్డర్లు: ఆన్ (ON)',
    acceptNewOrdersOff: 'కొత్త ఆర్డర్లు: ఆఫ్ (OFF)',
    emergencyStopOrders: 'కొత్త ఆర్డర్లను తక్షణమే ఆపండి',
    baseDeliveryFee: 'ప్రాథమిక డెలివరీ ఛార్జీ (₹)',
    freeDeliveryAbove: 'ఉచిత డెలివరీ పరిమితి (₹)',
    minOrderAmount: 'కనీస ఆర్డర్ మొత్తం (₹)',
    deliveryRadiusKm: 'డెలివరీ దూరం (కి.మీ)',
    baseDistanceKm: 'బేస్ దూరం (కి.మీ)',
    extraFeePerKm: 'కి.మీ కు అదనపు ఛార్జీ (₹)',
    estDeliveryMins: 'అంచనా డెలివరీ సమయం (నిమిషాలు)',
    taxGstPercent: 'పన్ను / GST (%)',
    packagingFee: 'ప్యాకేజింగ్ ఫీజు (₹)',
    businessHours: 'వ్యాపార వేళలు',
    supportMobile: 'కస్టమర్ సపోర్ట్ మొబైల్',
    supportWhatsapp: 'కస్టమర్ సపోర్ట్ WhatsApp',
    serviceableAreas: 'డెలివరీ ప్రాంతాలు (కామాతో వేరు చేయండి)',
    saveOpsConfig: 'ఆపరేషన్స్ సేవ్ చేయండి',
    opsSyncedMsg: 'స్టోర్ ఆపరేషన్స్ బ్యాకెండ్‌కు సేవ్ చేయబడ్డాయి.',
    opsSyncFailedMsg: 'స్టోర్ ఆపరేషన్స్ సేవ్ చేయడం విఫలమైంది. అడ్మిన్ సెషన్ తనిఖీ చేయండి.',
    supportTicketsDesk: 'కస్టమర్ సపోర్ట్ టికెట్లు',
    supportTicketsDesc: 'కస్టమర్ సమస్యలను పరిశీలించి సమాధానం ఇవ్వండి',
    refresh: 'రిఫ్రెష్',
    noSupportTickets: 'ఇంకా కస్టమర్ సపోర్ట్ టికెట్లు లేవు.',
    dishRestGovernanceTitle: 'అడ్మిన్ సెట్టింగులు — వంటకాలు & రెస్టారెంట్ల తొలగింపు నియంత్రణ',
    dishRestGovernanceDesc: 'వంటకాలు మరియు రెస్టారెంట్ల శాశ్వత తొలగింపు కేవలం సూపర్ అడ్మిన్ ధృవీకరణతో మాత్రమే సాధ్యమవుతుంది.',
    superAdminActive: 'సూపర్ అడ్మిన్ యాక్టివ్',
    superAdminOnly: 'సూపర్ అడ్మిన్ మాత్రమే',
    readOnlyGovernance: 'రీడ్-ఓన్లీ యాక్సెస్: మీ ప్రస్తుత పాత్ర వంటకాలు లేదా రెస్టారెంట్లను తొలగించలేదు.',
    dishesLabel: 'వంటకాలు',
    restaurantsLabel: 'రెస్టారెంట్లు',
    deleteDish: 'వంటకం తొలగించు',
    deleteRestaurant: 'రెస్టారెంట్ తొలగించు',
    appMaintenanceTitle: 'యాప్ నిర్వహణ & స్మార్ట్ రికవరీ',
    appMaintenanceDesc: 'తాత్కాలిక క్యాష్ శుభ్రం చేయండి, హెల్త్ చెక్ మరియు స్టోరేజ్ స్థితిని చూడండి.',
    clearCacheTitle: 'క్యాష్ క్లియర్ చేయండి (Clear Cache)',
    clearCacheDesc: 'ఖాతాలు, ఆర్డర్లు, కార్ట్ & సెట్టింగులను సేఫ్‌గా ఉంచి తాత్కాలిక క్యాష్ మాత్రమే తొలగిస్తుంది.',
    clearCacheNowBtn: 'Clear Cache Now',
    clearingCacheBtn: 'క్యాష్ శుభ్రం అవుతోంది...',
    clearCacheConfirmTitle: 'తాత్కాలిక క్యాష్ క్లియర్ నిర్ధారించండి',
    clearCacheConfirmDesc: 'కేవలం తాత్కాలిక క్యాష్ మాత్రమే క్లియర్ చేయాలా? ఖాతాలు, ఆర్డర్లు, కార్ట్, చిత్రాలు మరియు సెట్టింగులు సురక్షితంగా ఉంటాయి.',
    clearCacheRunning: 'యాప్ రీలోడ్ కాకుండా తాత్కాలిక క్యాష్ క్లియర్ అవుతోంది...',
    appHealthCheck: 'యాప్ హెల్త్ చెక్',
    cleanApp: 'యాప్ క్లీన్ చేయి',
    optimizeApp: 'యాప్ ఆప్టిమైజ్ చేయి',
    storageStatus: 'స్టోరేజ్ స్థితి',
    salesReportsTitle: 'సేల్స్ & ఆర్డర్ రిపోర్ట్‌లు',
    salesReportsDesc: 'సేవ్ చేసిన ఆర్డర్ల ఆధారంగా లెక్కించబడుతుంది (ఆర్కైవ్ చేసిన రసీదులు ప్రభావం చూపవు).',
    periodDaily: 'రోజువారీ',
    periodWeekly: 'వారానికోసారి',
    periodMonthly: 'నెలవారీ',
    periodAll: 'అన్నీ',
    dailyBusinessSummary: 'రోజువారీ వ్యాపార సారాంశం (ఈరోజు)',
    totalOrders: 'మొత్తం ఆర్డర్లు',
    completed: 'పూర్తయినవి',
    pendingActive: 'పెండింగ్ / యాక్టివ్',
    cancelled: 'రద్దు అయినవి',
    totalRevenue: 'మొత్తం ఆదాయం',
    deliveryCharges: 'డెలివరీ ఛార్జీలు',
    exportCsv: 'CSV / Excel డౌన్‌లోడ్',
    exportPdf: 'PDF డౌన్‌లోడ్',
    restaurantWiseSales: 'రెస్టారెంట్ల వారీ అమ్మకాలు',
    foodItemWiseSales: 'వంటకాల వారీ & ప్రముఖ వంటకాలు',
    restaurantCol: 'రెస్టారెంట్',
    ordersCol: 'ఆర్డర్లు',
    deliveryCol: 'డెలివరీ',
    revenueCol: 'ఆదాయం',
    foodItemCol: 'వంటకం',
    qtyCol: 'పరిమాణం',
    salesCol: 'అమ్మకాలు',
    noRestaurantSales: 'ఈ వ్యవధిలో రెస్టారెంట్ అమ్మకాలు లేవు.',
    noFoodItemSales: 'ఈ వ్యవధిలో వంటకాల అమ్మకాలు లేవు.',
    territoryPerfStats: 'ప్రాంతీయ పనితీరు గణాంకాలు',
    activeStats: 'యాక్టివ్ గణాంకాలు',
    statsCleared: 'గణాంకాలు క్లియర్ అయ్యాయి (₹0)',
    ordersRecorded: 'ఆర్డర్లు నమోదయ్యాయి',
    seedSampleStats: 'శాంపిల్ గణాంకాలు వేయండి',
    clearAllStats: 'అన్ని గణాంకాలు క్లియర్ చేయి',
    realtimeNotifHistory: 'రియల్-టైమ్ ఆర్డర్ నోటిఫికేషన్ చరిత్ర',
    realtimeNotifDesc: 'పూర్తి ఆర్డర్ వివరాలు చూడటానికి ఏదైనా నోటిఫికేషన్‌పై క్లిక్ చేయండి',
    markAllRead: 'అన్నీ చదివినట్లు గుర్తించు',
    clearHistory: 'చరిత్ర క్లియర్ చేయి',
    newFoodBooking: 'కొత్త ఫుడ్ బుకింగ్',
    unreadBadge: 'కొత్తది',
    noNotifAlertsYet: 'ఈ సెషన్‌లో ఇంకా కొత్త బుకింగ్ అలర్ట్‌లు లేవు.',
    territoryOrdersConsole: 'ఆర్డర్లు & పేమెంట్స్ కన్సోల్',
    territoryOrdersDesc: 'ఆర్డర్లను నిర్వహించండి మరియు UPI చెల్లింపులను ధృవీకరించండి',
    totalLabel: 'మొత్తం',
    orderLifecycleStage: 'ఆర్డర్ దశ ఫిల్టర్',
    paymentStatusLabel: 'పేమెంట్ స్థితి',
    allPayments: 'అన్ని పేమెంట్స్',
    pendingOrderReminder: 'పెండింగ్ ఆర్డర్ రిమైండర్',
    openLatestPending: 'తాజా పెండింగ్ ఆర్డర్ తెరవండి',
    searchOrdersPlaceholder: 'ఆర్డర్ ID, కస్టమర్ పేరు, మొబైల్, రెస్టారెంట్ లేదా వంటకం ద్వారా వెతకండి...',
    clear: 'క్లియర్',
    lowStockAlerts: 'తక్కువ స్టాక్ & లభ్యత అలర్ట్‌లు',
    outOfStockLabel: 'స్టాక్ అయిపోయింది',
    lowStockLabel: 'తక్కువ స్టాక్',
    injectFoodTitle: 'కొత్త వంటకం జోడించండి',
    dishNameLabel: 'వంటకం పేరు',
    priceLabel: 'ధర (₹)',
    phonepeSetupTitle: 'PhonePe UPI & బ్యాంక్ సెటప్',
    phonepeSetupSubtitle: 'PhonePe పేమెంట్ & బ్యాంక్ ఖాతా అనుసంధానం',
    phonepeAccountDetails: 'PhonePe ఖాతా వివరాలు',
    savedBadge: 'సేవ్ అయింది!',
    enterValidUpiErr: 'దయచేసి సరైన PhonePe UPI ID నమోదు చేయండి.',
    totalApplications: 'మొత్తం దరఖాస్తులు',
    activeFranchise: 'యాక్టివ్ ఫ్రాంచైజ్',
    underReview: 'పరిశీలనలో ఉంది',
    commissionSetupTitle: 'కమీషన్ & ప్రోత్సాహక సెటప్',
    viewAllApplications: 'అన్ని దరఖాస్తులు & ఖాతాలు',
    whatsappSettingsTitle: 'WhatsApp నోటిఫికేషన్ సెట్టింగులు (Meta Cloud API)',
    whatsappSettingsSubtitle: 'ఆటోమేటిక్ ఆర్డర్ డిస్పాచ్, వెబ్‌హుక్ ట్రాకింగ్ మరియు టెంప్లేట్ స్థితి',
    refreshCheckTemplates: 'టెంప్లేట్లు రిఫ్రెష్ & తనిఖీ',
    syncingMeta: 'మెటా సింక్ అవుతోంది...',
    metaApiConfig: 'మెటా API సెటప్ స్థితి',
    adminWhatsappNumber: 'అడ్మిన్ WhatsApp నంబర్',
    adminNotifStatus: 'అడ్మిన్ నోటిఫికేషన్ స్థితి',
    customerNotifStatus: 'కస్టమర్ నోటిఫికేషన్ స్థితి',
    templateApprovalTitle: 'టెంప్లేట్ ఆమోద స్థితి (7 మెటా టెంప్లేట్లు)',
    notifHistoryTab: 'నోటిఫికేషన్ చరిత్ర',
    webhookDebuggerTab: 'వెబ్‌హుక్ డీబగ్గర్',
    workflowEventCol: 'ఈవెంట్',
    templateNameCol: 'టెంప్లేట్ పేరు',
    recipientCol: 'స్వీకర్త',
    variablesCol: 'ఫీల్డ్‌లు',
    metaStatusCol: 'మెటా స్థితి',
    confirmDeleteDialog: 'తొలగింపు నిర్ధారణ డైలాగ్',
    adminWarningDialog: 'అడ్మిన్ / సూపర్ అడ్మిన్ హెచ్చరిక',
    confirmDeleteAction: 'తొలగింపును నిర్ధారించండి',
    confirmSaveRequest: 'సేవ్ అభ్యర్థనను నిర్ధారించండి',
    deleteWarningBody: 'మీరు లైవ్ సిస్టమ్ రికార్డులను శాశ్వతంగా తొలగించబోతున్నారు. దయచేసి జాగ్రత్తగా తనిఖీ చేయండి.',
    saveWarningBody: 'మీరు లైవ్ సిస్టమ్‌లో మార్పులను సేవ్ చేయబోతున్నారు. నిర్ధారించిన వెంటనే ఇవి కస్టమర్లకు అందుబాటులోకి వస్తాయి.',
    targetDelete: 'తొలగించాల్సిన అంశం:',
    targetSave: 'సేవ్ చేయాల్సిన సెట్టింగ్:',
    dbSyncCheckpoint: 'ప్రొడక్షన్ Supabase & లోకల్ DB సింక్రొనైజేషన్',
    auditStreamCheckpoint: 'సూపర్ అడ్మిన్ సెక్యూరిటీ ఆడిట్ లాగ్‌లో నమోదవుతుంది',
    operatorLabel: 'నిర్వాహకుడు',
    cancelBtn: 'రద్దు చేయి',
    confirmSaveBtn: 'నిర్ధారించి సేవ్ చేయి',
    confirmDeleteBtn: 'తొలగింపును నిర్ధారించు',
    savingLive: 'లైవ్‌లో సేవ్ అవుతోంది...',
    deletingLive: 'తొలగించబడుతోంది...',
    savedLiveBanner: 'అడ్మిన్ హెచ్చరిక: లైవ్ డేటాబేస్‌లో సేవ్ అయింది',
    completeOrderDetailsTitle: 'ఆర్డర్',
    customerDetailsLabel: 'కస్టమర్ వివరాలు',
    restaurantPickupLabel: 'రెస్టారెంట్ & పికప్',
    deliveryAddressLocationLabel: 'పూర్తి డెలివరీ అడ్రస్ & లొకేషన్',
    savedFoodItemsLabel: 'ఆర్డర్ చేసిన వంటకాలు',
    paymentInfoLabel: 'పేమెంట్ వివరాలు',
    acceptOrderBtn: 'ఆర్డర్ అంగీకరించు',
    rejectOrderBtn: 'ఆర్డర్ తిరస్కరించు',
    dispatchRiderBtn: 'రైడర్‌కు పంపండి',
    markDeliveredBtn: 'డెలివరీ పూర్తయింది',
    verifyPaymentBtn: 'పేమెంట్ నిర్ధారించు',
    closeBtn: 'మూసివేయి',
    googleMapsDirectionsBtn: 'Google Maps దారి',
    catalogMgmtTitle: 'మెనూ & రెస్టారెంట్ల నిర్వహణ',
    catalogMgmtDesc: 'Supabase లో వంటకాలు, రెస్టారెంట్లు మరియు హోటల్ పార్ట్‌నర్లను నిర్వహించండి',
    seedBaselineMenu: 'బేస్‌లైన్ మెనూ వేయండి',
    seeding: 'జోడిస్తోంది...',
    addDishBtn: 'వంటకం జోడించు',
    filterCatalogPlaceholder: 'వంటకాలు లేదా రెస్టారెంట్లను వెతకండి...',
    editDishRecord: 'వంటకం వివరాలు మార్చండి',
    createDishRecord: 'కొత్త వంటకం సృష్టించండి',
    saveChangesBtn: 'మార్పులు సేవ్ చేయి',
    createDishBtn: 'వంటకం సృష్టించు',
    noDishesFilter: 'మీ శోధనకు సరిపోయే వంటకాలు లేవు.',
    lockedLabel: 'లాక్ చేయబడింది',
    openLabel: 'తెరిచి ఉంది',
    closedLabel: 'మూసివేయబడింది',
    revenueDashboardTitle: 'Supabase ఆదాయం & ఆర్డర్ల డ్యాష్‌బోర్డ్',
    revenueDashboardDesc: 'D3.js గ్రాఫ్ ద్వారా రియల్-టైమ్ అమ్మకాలు మరియు ఆర్డర్ల విశ్లేషణ.',
    liveSupabaseBadge: 'లైవ్ Supabase',
    liveRefreshBtn: 'లైవ్ రిఫ్రెష్',
    fetchingBtn: 'లోడ్ అవుతోంది...',
    totalLiveRevenue: 'మొత్తం లైవ్ ఆదాయం',
    totalOrderCount: 'మొత్తం ఆర్డర్ల సంఖ్య',
    avgOrderValue: 'సగటు ఆర్డర్ విలువ (AOV)',
    revenueFilterBtn: 'ఆదాయం (₹)',
    orderCountFilterBtn: 'ఆర్డర్ల సంఖ్య',
    bothFilterBtn: 'రెండూ (Dual Bar)',
    last7DaysBtn: 'గత 7 రోజులు',
    days14Btn: '14 రోజులు',
    today24hBtn: 'ఈరోజు (24గం)',
    noOrdersSupabase: 'Supabase లో ఇంకా ఆర్డర్లు నమోదు కాలేదు.',
    seedSampleOrdersBtn: 'శాంపిల్ ఆర్డర్లు జోడించండి',
    emailToolTitle: 'అడ్మిన్ రసీదు & క్లయింట్ ఇమెయిల్ టూల్',
    emailToolDesc: 'అడ్మిన్ ఇమెయిల్ నుండి కస్టమర్ ఇమెయిల్‌కు ఆర్డర్ రసీదులను నేరుగా పంపండి',
    smtpConnected: 'SMTP కనెక్ట్ అయింది',
    actionNeededAppPass: 'సెటప్ అవసరం (App Password)',
    configureCredentialsBtn: 'సెట్టింగులు నమోదు చేయి',
    closeSettingsBtn: 'సెట్టింగులు మూసివేయి',
    activeTabLabel: 'యాక్టివ్',
    archivedTabLabel: 'ఆర్కైవ్ చేసినవి',
    selectMultipleBtn: 'బహుళ ఎంపిక',
    cancelSelectionBtn: 'ఎంపిక రద్దు చేయి',
    searchReceiptsPlaceholder: 'ఆర్డర్ ID, #INV కోడ్, కస్టమర్ లేదా ఫోన్ ద్వారా రసీదులు వెతకండి...',
    promoCampaignsTitle: 'ప్రోమో కోడ్‌లు & ఆఫర్లు',
    issueNewCouponTitle: 'కొత్త ప్రోమో కూపన్ కోడ్ జారీ చేయండి',
    clearAllPromoCodesBtn: 'అన్ని ప్రోమో కోడ్‌లు క్లియర్ చేయి',
    restorePromoCodesBtn: 'డిఫాల్ట్ కూపన్లు పునరుద్ధరించు',
    completeDetailsBtn: 'పూర్తి వివరాలు',
    directionsBtn: 'దారి',
    verifyConfirmPayBtn: 'పేమెంట్ ధృవీకరించు',
    markFailedBtn: 'విఫలమైందని గుర్తించు',
    paymentConfirmedByAdmin: 'అడ్మిన్ పేమెంట్ ధృవీకరించారు',
    clearFiltersBtn: 'ఫిల్టర్లు క్లియర్ చేయి',
    noOrdersMatchFilter: 'ఎంచుకున్న ఫిల్టర్లకు ఆర్డర్లు లేవు.',
    paymentPendingStatus: 'పేమెంట్ పెండింగ్',
    paymentInitiatedStatus: 'ప్రారంభమైంది',
    awaitingConfirmationStatus: 'నిర్ధారణ కోసం వేచి ఉంది',
    paymentConfirmedStatus: 'పేమెంట్ నిర్ధారించబడింది',
    failedCancelledStatus: 'విఫలమైన / రద్దయినవి',
    clearStatsConfirmTitle: 'ప్రాంతీయ గణాంకాలు క్లియర్ చేయండి',
    clearStatsConfirmDesc: 'మీరు ఖచ్చితంగా అన్ని అమ్మకాల గణాంకాలు మరియు ఆర్డర్ చరిత్రను క్లియర్ చేయాలనుకుంటున్నారా? అన్నీ ₹0 కి రీసెట్ అవుతాయి.',
    clearStatsConfirmLabel: 'గణాంకాలు క్లియర్ చేయి',
    clearLogsConfirmTitle: 'యాప్ ఆడిట్ లాగ్‌లను తొలగించండి',
    clearLogsConfirmDesc: 'తాత్కాలిక ఆడిట్ లాగ్‌లను తొలగించాలా? కస్టమర్ ఆర్డర్లు, రసీదులు, చెల్లింపులు లేదా వంటకాలపై ప్రభావం ఉండదు.',
    removeLogsBtn: 'లాగ్‌లు తొలగించు',
    accessDeniedClearStats: 'అనుమతి లేదు: అధికారం కలిగిన అడ్మిన్ మాత్రమే గణాంకాలను క్లియర్ చేయగలరు.',
    accessDeniedClearCoupons: 'అనుమతి లేదు: అధికారం కలిగిన అడ్మిన్ మాత్రమే కూపన్లను క్లియర్ చేయగలరు.',
    accessDeniedResetSetting: 'అనుమతి లేదు: అధికారం కలిగిన అడ్మిన్ మాత్రమే సెట్టింగులను రీసెట్ చేయగలరు.',
    accessDeniedRemoveLogs: 'అనుమతి లేదు: అధికారం కలిగిన అడ్మిన్ మాత్రమే ఆడిట్ లాగ్‌లను తొలగించగలరు.',
    phonepeBankGuaranteeTitle: 'డైరెక్ట్ బ్యాంక్ అకౌంట్ బదిలీ గ్యారెంటీ:',
    phonepeBankGuaranteeDesc: 'మీరు ఇక్కడ నమోదు చేసిన PhonePe UPI ID మరియు బ్యాంక్ అకౌంట్‌తో కస్టమర్ల QR కోడ్ అనుసంధానించబడుతుంది. స్కాన్ చేసిన వెంటనే బిల్ అమౌంట్ ఆటోమేటిక్‌గా ఫిల్ అయి నేరుగా మీ బ్యాంక్ ఖాతాకు చేరుతుంది.',
    enterValidDishNameErr: 'దయచేసి సరైన వంటకం పేరు నమోదు చేయండి.'
  },
  hi: {
    adminAccessRestricted: 'एडमिन एक्सेस प्रतिबंधित है',
    adminAccessRestrictedDesc: 'एडमिन पोर्टल केवल अधिकृत प्रशासकों के लिए आरक्षित है। ग्राहक इस टर्मिनल का उपयोग नहीं कर सकते।',
    returnToSettings: 'सेटिंग्स पर वापस जाएं',
    microRegionAdmin: 'माइक्रो-रीजन एडमिन',
    metricControlEngine: 'मेट्रिक कंट्रोल इंजन',
    terminalLive: 'टर्मिनल लाइव',
    failedWhatsappAlerts: 'विफल WhatsApp अलर्ट (24 घंटे)',
    intervene: 'जांचें',
    newOrders: 'नए ऑर्डर',
    multiRolePortalBridges: 'मल्टी-रोल पोर्टल ब्रिज',
    adminChamber: 'एडमिन चैंबर',
    portalBridgesDesc: 'नीचे दिए गए विकल्पों से अन्य Nuvvo पोर्टल में तुरंत जाएं:',
    customer: 'ग्राहक',
    partner: 'डिलीवरी पार्टनर',
    franchise: 'फ्रेंचाइजी',
    superAdmin: 'सुपर एडमिन',
    tabSettings: 'सेटिंग्स और एडमिन ⚙️',
    tabWhatsapp: 'WhatsApp 📲',
    tabStats: 'आंकड़े 📊',
    tabDishes: 'व्यंजन 🍛',
    tabDishesLocked: 'व्यंजन 🔒',
    tabPayments: 'PhonePe 💳',
    tabPromos: 'प्रोमो 🏷️',
    tabFranchise: 'फ्रेंचाइजी 🏢',
    adminLangTitle: 'एडमिन भाषा सेटिंग्स (Language Settings)',
    adminLangSubtitle: 'एडमिन पैनल की भाषा चुनें। मेनू, सेटिंग्स, रिपोर्ट और अलर्ट तुरंत बदल जाएंगे।',
    adminLangActiveNote: 'सक्रिय एडमिन भाषा',
    adminLangIndependentNote: 'प्रत्येक एडमिन के लिए अलग से सहेजी जाती है; ग्राहक ऐप भाषा पर कोई असर नहीं होगा।',
    langEnglish: 'English (अंग्रेज़ी)',
    langTelugu: 'తెలుగు (तेलुगु)',
    langHindi: 'हिन्दी (Hindi)',
    masterAdminConsole: 'नुव्वो मास्टर एडमिन कंसोल',
    accessRole: 'एक्सेस भूमिका',
    superMaster: 'सुपर मास्टर',
    targetPhone: 'लक्ष्य फ़ोन',
    ordersInHub: 'हब में ऑर्डर',
    catalogItems: 'मेनू आइटम',
    serverAuthActive: 'सर्वर प्रमाणीकरण: सक्रिय',
    orderAlertSoundTitle: 'रियल-टाइम ऑर्डर अलर्ट ध्वनि',
    orderAlertSoundDesc: 'नया फूड ऑर्डर आने पर एडमिन / सुपर एडमिन के लिए अलर्ट घंटी बजाएं।',
    enableSound: 'ध्वनि चालू करें',
    enableSoundUnlock: 'ध्वनि अनुमति दें',
    notificationSoundOn: 'नोटिफिकेशन ध्वनि: ON',
    notificationSoundOff: 'नोटिफिकेशन ध्वनि: OFF',
    testSound: 'टेस्ट ध्वनि',
    soundEnabledFeedback: 'एडमिन ऑर्डर अलर्ट के लिए ध्वनि सक्रिय और अनलॉक हो गई है।',
    soundBlockedFeedback: 'ब्राउज़र ने ऑडियो रोका है — पेज पर क्लिक करके पुनः प्रयास करें।',
    soundTurnedOnFeedback: 'ऑर्डर अलर्ट ध्वनि चालू (ON) कर दी गई है।',
    soundTurnedOffFeedback: 'ऑर्डर अलर्ट ध्वनि बंद (OFF) कर दी गई है।',
    testSoundSuccessFeedback: 'टेस्ट अलर्ट ध्वनि सफलतापूर्वक बजी।',
    changeMasterCode: 'मास्टर कोड बदलें',
    changeMasterCodeDesc: 'एडमिन मास्टर कोड (4-32 अक्षर) अपडेट करें। सर्वर पर सुरक्षित PBKDF2-SHA512 हैश के रूप में सहेजा जाता है।',
    currentMasterCode: 'वर्तमान मास्टर कोड',
    newMasterCode: 'नया मास्टर कोड',
    confirmMasterCode: 'मास्टर कोड की पुष्टि करें',
    updateMasterCodeBtn: 'मास्टर कोड बदलें',
    updating: 'अपडेट हो रहा है...',
    masterCodeAllRequired: 'सभी मास्टर कोड फ़ील्ड आवश्यक हैं।',
    masterCodeMismatch: 'नया मास्टर कोड और पुष्टि कोड मेल नहीं खाते।',
    masterCodeLengthErr: 'नया मास्टर कोड 4 से 32 अक्षरों के बीच होना चाहिए।',
    masterCodeUpdatedSuccess: 'मास्टर कोड सफलतापूर्वक अपडेट हो गया!',
    masterCodeUpdateFailed: 'मास्टर कोड अपडेट विफल। वर्तमान कोड जांचें।',
    cloudIntegrationsTitle: 'क्लाउड इंटीग्रेशन (WhatsApp और PhonePe)',
    cloudIntegrationsDesc: 'ऑर्डर नोटिफिकेशन और पेमेंट गेटवे की लाइव सर्वर स्थिति',
    refreshStatus: 'स्थिति रिफ्रेश करें',
    refreshing: 'रिफ्रेश हो रहा है...',
    metaWhatsappApi: 'मेटा WhatsApp क्लाउड API',
    configured: 'कॉन्फ़िगर किया गया',
    credentialsPending: 'सेटअप लंबित',
    openWhatsappSettings: 'WhatsApp सेटिंग्स खोलें',
    phonepeGateway: 'PhonePe पेमेंट गेटवे',
    adminOpsModules: 'एडमिन संचालन और सेटिंग्स मॉड्यूल',
    dishesAndCatalog: 'व्यंजन और कैटलॉग',
    editMenuPricing: 'मेनू आइटम और कीमत संपादित करें',
    phonepeUpiGateway: 'PhonePe UPI गेटवे',
    bankAccountsUpi: 'बैंक खाता और UPI ID',
    promoCoupons: 'प्रोमो कूपन',
    discountsCashback: 'छूट और कैशबैक',
    franchiseKitchens: 'फ्रेंचाइजी और किचन',
    reviewPartnerApps: 'पार्टनर आवेदनों की समीक्षा करें',
    receiptManagement: 'रसीद प्रबंधन',
    archiveRestoreReceipts: 'रसीदें आर्काइव या रीस्टोर करें',
    paymentCodTitle: 'पेमेंट और कैश ऑन डिलीवरी (COD) सेटिंग्स',
    paymentCodDesc: 'चेकआउट पेमेंट विकल्प प्रबंधित करें • Supabase में सहेजा गया',
    codFlowTitle: 'कैश ऑन डिलीवरी (COD) चेकआउट',
    enabled: 'सक्रिय',
    disabled: 'बंद',
    resetSetting: 'रीसेट करें',
    codEnabledDesc: 'ग्राहक चेकआउट पर कैश ऑन डिलीवरी चुनकर डिलीवरी के समय भुगतान कर सकते हैं।',
    codDisabledDesc: 'कैश ऑन डिलीवरी बंद है। ग्राहकों को UPI से ऑनलाइन भुगतान करना होगा।',
    phonepeUpiPayment: 'PhonePe / UPI पेमेंट',
    dynamicStaticQr: 'डायनामिक और स्टैटिक QR चेकआउट',
    advancedBankQr: 'बैंक और QR सेटअप',
    configureBankVpa: 'बैंक नाम, VPA सेटअप करें',
    paymentsTabBtn: 'पेमेंट्स टैब →',
    checkoutInstructionsLabel: 'ग्राहक चेकआउट पेमेंट निर्देश',
    resetInstructions: 'निर्देश रीसेट करें',
    visibleOnCheckout: 'ग्राहक चेकआउट पर दिखाई देगा',
    saveToSupabase: 'Supabase में सहेजें',
    storeOpsTitle: 'स्टोर संचालन, शुल्क और डिलीवरी क्षेत्र',
    storeOpsDesc: 'कस्टम ओवरराइड चालू करने पर ही नए नियम लागू होंगे।',
    enableCustomOps: 'कस्टम संचालन चालू करें',
    acceptStopTitle: 'नए ऑर्डर स्वीकार और आपातकालीन रोक',
    acceptStopDesc: 'नए चेकआउट को तुरंत नियंत्रित करता है; पहले से कन्फर्म ऑर्डर प्रभावित नहीं होंगे।',
    acceptNewOrdersOn: 'नए ऑर्डर स्वीकार: ON',
    acceptNewOrdersOff: 'नए ऑर्डर स्वीकार: OFF',
    emergencyStopOrders: 'आपातकालीन नए ऑर्डर रोकें',
    baseDeliveryFee: 'बेस डिलीवरी शुल्क (₹)',
    freeDeliveryAbove: 'मुफ्त डिलीवरी सीमा (₹)',
    minOrderAmount: 'न्यूनतम ऑर्डर राशि (₹)',
    deliveryRadiusKm: 'डिलीवरी दायरा (किमी)',
    baseDistanceKm: 'बेस दूरी (किमी)',
    extraFeePerKm: 'अतिरिक्त प्रति किमी शुल्क (₹)',
    estDeliveryMins: 'अनुमानित डिलीवरी समय (मिनट)',
    taxGstPercent: 'टैक्स / GST (%)',
    packagingFee: 'पैकेजिंग शुल्क (₹)',
    businessHours: 'व्यवसाय समय',
    supportMobile: 'कस्टमर सपोर्ट मोबाइल',
    supportWhatsapp: 'कस्टमर सपोर्ट WhatsApp',
    serviceableAreas: 'डिलीवरी क्षेत्र (कॉमा से अलग करें)',
    saveOpsConfig: 'संचालन सेटिंग सहेजें',
    opsSyncedMsg: 'स्टोर संचालन बैकएंड में सहेज दिया गया।',
    opsSyncFailedMsg: 'स्टोर संचालन सहेजने में विफल। अपना एडमिन सत्र जांचें।',
    supportTicketsDesk: 'कस्टमर सपोर्ट टिकट डेस्क',
    supportTicketsDesc: 'ग्राहक समस्याओं की समीक्षा करें और उत्तर दें',
    refresh: 'रिफ्रेश',
    noSupportTickets: 'अभी तक कोई ग्राहक सहायता टिकट नहीं है।',
    dishRestGovernanceTitle: 'एडमिन सेटिंग्स — व्यंजन और रेस्तरां हटाने का नियंत्रण',
    dishRestGovernanceDesc: 'व्यंजनों और पार्टनर रेस्तरां को स्थायी रूप से हटाना केवल सुपर एडमिन सत्यापन के साथ संभव है।',
    superAdminActive: 'सुपर एडमिन सक्रिय',
    superAdminOnly: 'केवल सुपर एडमिन',
    readOnlyGovernance: 'रीड-ओनली एक्सेस: आपकी वर्तमान भूमिका व्यंजन या रेस्तरां नहीं हटा सकती।',
    dishesLabel: 'व्यंजन',
    restaurantsLabel: 'रेस्तरां',
    deleteDish: 'व्यंजन हटाएं',
    deleteRestaurant: 'रेस्तरां हटाएं',
    appMaintenanceTitle: 'ऐप रखरखाव और स्मार्ट रिकवरी',
    appMaintenanceDesc: 'अस्थायी कैश साफ करें, हेल्थ चेक चलाएं और स्टोरेज की स्थिति देखें।',
    clearCacheTitle: 'कैश साफ करें (Clear Cache)',
    clearCacheDesc: 'खाते, ऑर्डर, कार्ट और सेटिंग्स को सुरक्षित रखते हुए केवल अस्थायी कैश हटाता है।',
    clearCacheNowBtn: 'Clear Cache Now',
    clearingCacheBtn: 'कैश साफ हो रहा है...',
    clearCacheConfirmTitle: 'अस्थायी कैश सफाई की पुष्टि करें',
    clearCacheConfirmDesc: 'क्या केवल अस्थायी ऐप कैश साफ करें? लॉगिन, ऑर्डर, कार्ट, चित्र और सेटिंग्स सुरक्षित रहेंगी।',
    clearCacheRunning: 'ऐप को रीलोड किए बिना अस्थायी कैश साफ किया जा रहा है...',
    appHealthCheck: 'ऐप हेल्थ चेक',
    cleanApp: 'ऐप क्लीन करें',
    optimizeApp: 'ऐप ऑप्टिमाइज़ करें',
    storageStatus: 'स्टोरेज स्थिति',
    salesReportsTitle: 'बिक्री और ऑर्डर रिपोर्ट',
    salesReportsDesc: 'सहेजे गए ऑर्डर से सीधे गणना (आर्काइव रसीदें राजस्व को प्रभावित नहीं करतीं)।',
    periodDaily: 'दैनिक',
    periodWeekly: 'साप्ताहिक',
    periodMonthly: 'मासिक',
    periodAll: 'सभी',
    dailyBusinessSummary: 'दैनिक व्यवसाय सारांश (आज)',
    totalOrders: 'कुल ऑर्डर',
    completed: 'पूर्ण',
    pendingActive: 'लंबित / सक्रिय',
    cancelled: 'रद्द',
    totalRevenue: 'कुल राजस्व',
    deliveryCharges: 'डिलीवरी शुल्क',
    exportCsv: 'CSV / Excel डाउनलोड',
    exportPdf: 'PDF डाउनलोड',
    restaurantWiseSales: 'रेस्तरां के अनुसार बिक्री',
    foodItemWiseSales: 'व्यंजन के अनुसार और लोकप्रिय आइटम',
    restaurantCol: 'रेस्तरां',
    ordersCol: 'ऑर्डर',
    deliveryCol: 'डिलीवरी',
    revenueCol: 'राजस्व',
    foodItemCol: 'व्यंजन',
    qtyCol: 'मात्रा',
    salesCol: 'बिक्री',
    noRestaurantSales: 'इस अवधि में कोई रेस्तरां बिक्री नहीं।',
    noFoodItemSales: 'इस अवधि में कोई व्यंजन बिक्री नहीं।',
    territoryPerfStats: 'क्षेत्रीय प्रदर्शन आंकड़े',
    activeStats: 'सक्रिय आंकड़े',
    statsCleared: 'आंकड़े रीसेट (₹0)',
    ordersRecorded: 'ऑर्डर दर्ज',
    seedSampleStats: 'सैंपल आंकड़े जोड़ें',
    clearAllStats: 'सभी आंकड़े साफ करें',
    realtimeNotifHistory: 'रियल-टाइम ऑर्डर नोटिफिकेशन इतिहास',
    realtimeNotifDesc: 'पूरे ऑर्डर विवरण देखने के लिए किसी भी नोटिफिकेशन पर क्लिक करें',
    markAllRead: 'सभी पढ़ा हुआ चिह्नित करें',
    clearHistory: 'इतिहास साफ करें',
    newFoodBooking: 'नई फूड बुकिंग',
    unreadBadge: 'अपठित',
    noNotifAlertsYet: 'इस सत्र में अभी तक कोई नया बुकिंग अलर्ट नहीं आया है।',
    territoryOrdersConsole: 'ऑर्डर और पेमेंट कंसोल',
    territoryOrdersDesc: 'ऑर्डर प्रबंधित करें और UPI लेनदेन की पुष्टि करें',
    totalLabel: 'कुल',
    orderLifecycleStage: 'ऑर्डर स्थिति फ़िल्टर',
    paymentStatusLabel: 'पेमेंट स्थिति',
    allPayments: 'सभी पेमेंट',
    pendingOrderReminder: 'लंबित ऑर्डर अनुस्मारक',
    openLatestPending: 'नवीनतम लंबित ऑर्डर खोलें',
    searchOrdersPlaceholder: 'ऑर्डर ID, ग्राहक नाम, मोबाइल, रेस्तरां या व्यंजन से खोजें...',
    clear: 'साफ करें',
    lowStockAlerts: 'कम स्टॉक और उपलब्धता अलर्ट',
    outOfStockLabel: 'स्टॉक समाप्त',
    lowStockLabel: 'कम स्टॉक',
    injectFoodTitle: 'नया व्यंजन जोड़ें',
    dishNameLabel: 'व्यंजन का नाम',
    priceLabel: 'कीमत (₹)',
    phonepeSetupTitle: 'PhonePe UPI और बैंक सेटअप',
    phonepeSetupSubtitle: 'PhonePe पेमेंट और बैंक खाता जोड़ें',
    phonepeAccountDetails: 'PhonePe खाता विवरण',
    savedBadge: 'सहेजा गया!',
    enterValidUpiErr: 'कृपया एक मान्य PhonePe UPI ID दर्ज करें।',
    totalApplications: 'कुल आवेदन',
    activeFranchise: 'सक्रिय फ्रेंचाइजी',
    underReview: 'समीक्षाधीन',
    commissionSetupTitle: 'कमीशन और प्रोत्साहन सेटअप',
    viewAllApplications: 'सभी आवेदन और खाते',
    whatsappSettingsTitle: 'WhatsApp नोटिफिकेशन सेटिंग्स (Meta Cloud API)',
    whatsappSettingsSubtitle: 'स्वचालित ऑर्डर डिस्पैच, वेबहुक ट्रैकिंग और टेम्पलेट स्थिति',
    refreshCheckTemplates: 'टेम्पलेट रिफ्रेश और जांचें',
    syncingMeta: 'मेटा सिंक हो रहा है...',
    metaApiConfig: 'मेटा API कॉन्फ़िगरेशन',
    adminWhatsappNumber: 'एडमिन WhatsApp नंबर',
    adminNotifStatus: 'एडमिन नोटिफिकेशन स्थिति',
    customerNotifStatus: 'ग्राहक नोटिफिकेशन स्थिति',
    templateApprovalTitle: 'टेम्पलेट स्वीकृति स्थिति (7 मेटा टेम्पलेट)',
    notifHistoryTab: 'नोटिफिकेशन इतिहास',
    webhookDebuggerTab: 'वेबहुक डीबगर',
    workflowEventCol: 'इवेंट',
    templateNameCol: 'टेम्पलेट नाम',
    recipientCol: 'प्राप्तकर्ता',
    variablesCol: 'फ़ील्ड',
    metaStatusCol: 'मेटा स्थिति',
    confirmDeleteDialog: 'हटाने की पुष्टि संवाद',
    adminWarningDialog: 'एडमिन / सुपर एडमिन चेतावनी',
    confirmDeleteAction: 'हटाने की पुष्टि करें',
    confirmSaveRequest: 'सहेजने के अनुरोध की पुष्टि करें',
    deleteWarningBody: 'आप लाइव सिस्टम रिकॉर्ड को स्थायी रूप से हटाने जा रहे हैं। कृपया पुष्टि करने से पहले ध्यान से जांचें।',
    saveWarningBody: 'आप लाइव सिस्टम में परिवर्तन सहेजने जा रहे हैं। पुष्टि करने पर यह तुरंत सर्वर और ग्राहक ऐप पर सक्रिय हो जाएगा।',
    targetDelete: 'हटाने के लिए आइटम:',
    targetSave: 'सहेजने के लिए सेटिंग:',
    dbSyncCheckpoint: 'प्रोडक्शन Supabase और लोकल DB सिंक्रोनाइज़ेशन',
    auditStreamCheckpoint: 'सुपर एडमिन सुरक्षा ऑडिट लॉग में स्थायी रूप से दर्ज',
    operatorLabel: 'ऑपरेटर',
    cancelBtn: 'रद्द करें',
    confirmSaveBtn: 'पुष्टि करें और सहेजें',
    confirmDeleteBtn: 'हटाने की पुष्टि करें',
    savingLive: 'लाइव सहेजा जा रहा है...',
    deletingLive: 'हटाया जा रहा है...',
    savedLiveBanner: 'एडमिन चेतावनी: लाइव डेटाबेस में सहेजा गया',
    completeOrderDetailsTitle: 'ऑर्डर',
    customerDetailsLabel: 'ग्राहक विवरण',
    restaurantPickupLabel: 'रेस्तरां और पिकअप',
    deliveryAddressLocationLabel: 'पूरा डिलीवरी पता और लोकेशन',
    savedFoodItemsLabel: 'ऑर्डर किए गए व्यंजन',
    paymentInfoLabel: 'पेमेंट जानकारी',
    acceptOrderBtn: 'ऑर्डर स्वीकार करें',
    rejectOrderBtn: 'ऑर्डर अस्वीकार करें',
    dispatchRiderBtn: 'राइडर भेजें',
    markDeliveredBtn: 'डिलीवर चिह्नित करें',
    verifyPaymentBtn: 'पेमेंट सत्यापित करें',
    closeBtn: 'बंद करें',
    googleMapsDirectionsBtn: 'Google Maps दिशा',
    catalogMgmtTitle: 'कैटलॉग और मेनू प्रबंधन',
    catalogMgmtDesc: 'Supabase में लाइव व्यंजन, रेस्तरां और होटल पार्टनर प्रबंधित करें',
    seedBaselineMenu: 'बेसलाइन मेनू जोड़ें',
    seeding: 'जोड़ा जा रहा है...',
    addDishBtn: 'व्यंजन जोड़ें',
    filterCatalogPlaceholder: 'मेनू या रेस्तरां खोजें...',
    editDishRecord: 'व्यंजन विवरण संपादित करें',
    createDishRecord: 'नया व्यंजन बनाएं',
    saveChangesBtn: 'परिवर्तन सहेजें',
    createDishBtn: 'व्यंजन बनाएं',
    noDishesFilter: 'आपके फ़िल्टर से कोई व्यंजन मेल नहीं खाता।',
    lockedLabel: 'लॉक है',
    openLabel: 'खुला है',
    closedLabel: 'बंद है',
    revenueDashboardTitle: 'Supabase राजस्व और ऑर्डर डैशबोर्ड',
    revenueDashboardDesc: 'D3.js चार्ट द्वारा रियल-टाइम बिक्री विश्लेषण और ऑर्डर आवृत्ति।',
    liveSupabaseBadge: 'लाइव Supabase',
    liveRefreshBtn: 'लाइव रिफ्रेश',
    fetchingBtn: 'लोड हो रहा है...',
    totalLiveRevenue: 'कुल लाइव राजस्व',
    totalOrderCount: 'कुल ऑर्डर संख्या',
    avgOrderValue: 'औसत ऑर्डर मूल्य (AOV)',
    revenueFilterBtn: 'राजस्व (₹)',
    orderCountFilterBtn: 'ऑर्डर संख्या',
    bothFilterBtn: 'दोनों (Dual Bar)',
    last7DaysBtn: 'पिछले 7 दिन',
    days14Btn: '14 दिन',
    today24hBtn: 'आज (24 घंटे)',
    noOrdersSupabase: 'Supabase में अभी तक कोई ऑर्डर दर्ज नहीं हुआ है।',
    seedSampleOrdersBtn: 'डैशबोर्ड के लिए सैंपल ऑर्डर जोड़ें',
    emailToolTitle: 'एडमिन रसीद और क्लाइंट ईमेल टूल',
    emailToolDesc: 'एडमिन ईमेल से ग्राहक के ईमेल पर सीधे ऑर्डर रसीद भेजें',
    smtpConnected: 'SMTP कनेक्टेड',
    actionNeededAppPass: 'सेटअप आवश्यक (App Password)',
    configureCredentialsBtn: 'क्रेडेंशियल सेट करें',
    closeSettingsBtn: 'सेटिंग्स बंद करें',
    activeTabLabel: 'सक्रिय',
    archivedTabLabel: 'आर्काइव किए गए',
    selectMultipleBtn: 'एकाधिक चुनें',
    cancelSelectionBtn: 'चयन रद्द करें',
    searchReceiptsPlaceholder: 'ऑर्डर ID, #INV कोड, ग्राहक या फ़ोन से रसीद खोजें...',
    promoCampaignsTitle: 'प्रोमो कोड और अभियान',
    issueNewCouponTitle: 'नया प्रोमो वाउचर कोड जारी करें',
    clearAllPromoCodesBtn: 'सभी प्रोमो कोड साफ करें',
    restorePromoCodesBtn: 'डिफ़ॉल्ट कूपन पुनर्स्थापित करें',
    completeDetailsBtn: 'पूरा विवरण',
    directionsBtn: 'दिशा',
    verifyConfirmPayBtn: 'पेमेंट सत्यापित और कन्फर्म करें',
    markFailedBtn: 'विफल चिह्नित करें',
    paymentConfirmedByAdmin: 'एडमिन द्वारा पेमेंट सत्यापित',
    clearFiltersBtn: 'फ़िल्टर हटाएं',
    noOrdersMatchFilter: 'चयनित फ़िल्टर से कोई ऑर्डर मेल नहीं खाता।',
    paymentPendingStatus: 'पेमेंट लंबित',
    paymentInitiatedStatus: 'शुरू किया गया',
    awaitingConfirmationStatus: 'पुष्टि की प्रतीक्षा में',
    paymentConfirmedStatus: 'पेमेंट की पुष्टि हुई',
    failedCancelledStatus: 'विफल / रद्द',
    clearStatsConfirmTitle: 'क्षेत्रीय आंकड़े साफ करें',
    clearStatsConfirmDesc: 'क्या आप वाकई सभी बिक्री आंकड़े और ऑर्डर इतिहास साफ करना चाहते हैं? सभी मान ₹0 पर रीसेट हो जाएंगे।',
    clearStatsConfirmLabel: 'आंकड़े साफ करें',
    clearLogsConfirmTitle: 'एप्लिकेशन ऑडिट लॉग हटाएं',
    clearLogsConfirmDesc: 'क्या सभी अस्थायी ऑडिट लॉग हटाएं? इससे ग्राहक ऑर्डर, रसीद, पेमेंट या व्यंजन प्रभावित नहीं होंगे।',
    removeLogsBtn: 'लॉग हटाएं',
    accessDeniedClearStats: 'अनुमति अस्वीकृत: केवल अधिकृत एडमिन ही आंकड़े साफ कर सकते हैं।',
    accessDeniedClearCoupons: 'अनुमति अस्वीकृत: केवल अधिकृत एडमिन ही प्रोमो कूपन साफ कर सकते हैं।',
    accessDeniedResetSetting: 'अनुमति अस्वीकृत: केवल अधिकृत एडमिन ही सेटिंग्स रीसेट कर सकते हैं।',
    accessDeniedRemoveLogs: 'अनुमति अस्वीकृत: केवल अधिकृत एडमिन ही ऑडिट लॉग हटा सकते हैं।',
    phonepeBankGuaranteeTitle: 'डायरेक्ट बैंक अकाउंट ट्रांसफर गारंटी:',
    phonepeBankGuaranteeDesc: 'यहां दर्ज आपकी PhonePe UPI ID और बैंक खाते से ग्राहकों का QR कोड स्वचालित रूप से जुड़ जाता है। स्कैन करते ही बिल राशि स्वतः भर जाएगी और सीधे आपके बैंक खाते में आएगी।',
    enterValidDishNameErr: 'कृपया एक मान्य व्यंजन नाम दर्ज करें।'
  }
};

export function tAdmin(key: AdminTranslationKey | string, lang: AppLanguage = 'en'): string {
  const dict = adminTranslations[lang] || adminTranslations.en;
  return (dict as Record<string, string>)?.[key] || (adminTranslations.en as Record<string, string>)?.[key] || key;
}
