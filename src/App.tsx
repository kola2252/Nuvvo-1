/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useApp } from './context/AppContext';
import { Bell, X, WifiOff, Utensils } from 'lucide-react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import Splash from './components/Splash';
import LoadingScreen from './components/LoadingScreen';
import Home from './components/Home';
import BottomNav from './components/BottomNav';
import ErrorBoundary from './components/ErrorBoundary';
import { recordDiagnostic } from './utils/stabilityMonitor';
import { isAdminRole, isSuperAdminRole } from './config/authConfig';
import { getAccessibleText } from './utils/customerPreferences';

/**
 * Resilient lazy screen loader with bounded retries (up to 2 retries with backoff),
 * automatic recovery when internet returns, non-blocking recovery card,
 * and manual Retry WITHOUT reloading the entire application or permanently locking the route.
 */
function safeLazy<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  maxRetries = 2,
  baseDelayMs = 600
): React.ComponentType<any> {
  let CachedComponent: T | null = null;
  let activePromise: Promise<T> | null = null;

  const loadWithBackoff = async (attemptIndex = 0): Promise<T> => {
    if (CachedComponent) return CachedComponent;
    try {
      const mod = await factory();
      if (mod && mod.default) {
        CachedComponent = mod.default;
        return CachedComponent;
      }
      throw new Error('Empty screen module returned');
    } catch (err: any) {
      const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (!isOfflineNow && attemptIndex < maxRetries) {
        const backoffMs = baseDelayMs * (attemptIndex + 1);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        return loadWithBackoff(attemptIndex + 1);
      }
      throw err;
    }
  };

  const SafeLazyWrapper: React.FC<any> = (props) => {
    const [LoadedComp, setLoadedComp] = useState<T | null>(() => CachedComponent);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isRetrying, setIsRetrying] = useState<boolean>(!CachedComponent);

    const triggerLoad = useCallback(() => {
      if (CachedComponent) {
        setLoadedComp(() => CachedComponent);
        setLoadError(null);
        setIsRetrying(false);
        return;
      }

      setIsRetrying(true);
      setLoadError(null);

      if (!activePromise) {
        activePromise = loadWithBackoff(0).finally(() => {
          activePromise = null;
        });
      }

      let cancelled = false;
      activePromise
        .then((Comp) => {
          if (!cancelled) {
            setLoadedComp(() => Comp);
            setLoadError(null);
            setIsRetrying(false);
          }
        })
        .catch((err: any) => {
          const msg = err?.message ? String(err.message) : 'Network interruption while loading view';
          recordDiagnostic('SafeLazy', msg, 'warning');
          if (!cancelled) {
            setLoadError(msg);
            setIsRetrying(false);
          }
        });

      return () => {
        cancelled = true;
      };
    }, []);

    useEffect(() => {
      if (CachedComponent) {
        setLoadedComp(() => CachedComponent);
        setIsRetrying(false);
        return;
      }
      return triggerLoad();
    }, [triggerLoad]);

    // Automatically recover when internet connectivity returns without reloading the app
    useEffect(() => {
      if (!loadError || typeof window === 'undefined') return;
      const handleOnline = () => {
        triggerLoad();
      };
      window.addEventListener('online', handleOnline);
      return () => window.removeEventListener('online', handleOnline);
    }, [loadError, triggerLoad]);

    if (LoadedComp) {
      return <LoadedComp {...props} />;
    }

    if (loadError) {
      const looksLikeStaleChunk = /dynamically imported module|Loading chunk|MIME type/i.test(loadError);
      return (
        <div className="w-full max-w-md mx-auto my-8 px-4">
          <div className="bg-white dark:bg-zinc-900 border border-amber-200 dark:border-amber-900/50 rounded-3xl p-5 shadow-md text-center space-y-3">
            <div className="w-11 h-11 mx-auto bg-amber-100 dark:bg-amber-950/40 text-amber-600 rounded-2xl flex items-center justify-center">
              <WifiOff className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                Connection Refresh Required
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Temporary connection drop while loading this view. Your session, cart, orders, and form entries are safely preserved. It will recover automatically once online.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => triggerLoad()}
                disabled={isRetrying}
                className="px-4 py-2 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-xl text-xs font-extrabold transition shadow-xs cursor-pointer disabled:opacity-60"
              >
                {isRetrying ? 'Retrying...' : 'Retry View'}
              </button>
              {looksLikeStaleChunk && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Refresh App Assets
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return <LoadingScreen fullScreen={false} variant="suspense" />;
  };

  return SafeLazyWrapper;
}

// Code-split screens to optimize initial bundle and accelerate app startup
const Auth = safeLazy(() => import('./components/Auth'));
const OrderHistoryScreen = safeLazy(() => import('./components/OrderHistoryScreen'));
const FavoritesScreen = safeLazy(() => import('./components/FavoritesScreen'));
const CartScreen = safeLazy(() => import('./components/CartScreen'));
const AccountScreen = safeLazy(() => import('./components/AccountScreen'));
const FoodDetails = safeLazy(() => import('./components/FoodDetails'));
const TrackingScreen = safeLazy(() => import('./components/TrackingScreen'));
const FranchiseScreen = safeLazy(() => import('./components/FranchiseScreen'));
const SuperAdminPanel = safeLazy(() => import('./components/SuperAdminPanel'));
const MapTracking = safeLazy(() => import('./components/MapTracking'));
const DesktopSupportWidgets = safeLazy(() => import('./components/DesktopSupportWidgets'));
const AdminSaveWarningModal = safeLazy(() =>
  import('./components/AdminSaveWarningModal').then((m) => ({ default: m.AdminSaveWarningModal }))
);
const AdminSaveAlertBanner = safeLazy(() =>
  import('./components/AdminSaveWarningModal').then((m) => ({ default: m.AdminSaveAlertBanner }))
);
const AdminOrderAlertOverlay = safeLazy(() => import('./components/AdminOrderAlertOverlay'));

export default function App() {
  const { user, isPasswordRecoveryMode, currentPage, selectedFoodItem, notifications, markNotificationAsRead, setCurrentPage, isOffline, cartSuccessAnimation, isAdmin, isSuperAdmin } = useApp();
  const [activeToast, setActiveToast] = useState<any>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    if (getAccessibleText() && typeof document !== 'undefined') {
      document.documentElement.style.fontSize = '17px';
    }
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);
  
  // Fast splash screen: skip if already seen this session, else quick 650ms intro
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !sessionStorage.getItem('nuvvo_splash_seen');
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!showSplash) return;
    try {
      sessionStorage.setItem('nuvvo_splash_seen', 'true');
    } catch {}
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 650);
    return () => clearTimeout(timer);
  }, [showSplash]);

  useEffect(() => {
    if (Array.isArray(notifications) && notifications.length > 0) {
      const latest = notifications[0];
      if (!latest) return;
      const parsedTs = new Date(latest.timestamp).getTime();
      const isRecent = Number.isFinite(parsedTs) && (Date.now() - parsedTs) < 4000;
      if (!latest.read && isRecent && latest.id !== 'permission_check') {
        setActiveToast(latest);
        const timer = setTimeout(() => {
          setActiveToast(null);
        }, 4000);
        return () => clearTimeout(timer);
      }
    }
  }, [notifications]);

  // Memoize toast event handlers
  const handleToastClick = useCallback(() => {
    if (!activeToast) return;
    markNotificationAsRead(activeToast.id);
    if (activeToast.orderId) {
      setCurrentPage('orders');
    } else {
      setCurrentPage('home');
    }
    setActiveToast(null);
  }, [activeToast, markNotificationAsRead, setCurrentPage]);

  const handleToastDismiss = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveToast(null);
  }, []);

  // Memoize rendered active view so App-level toast/cart/notification updates don't cause page re-renders
  const renderedPage = useMemo(() => {
    if (!user || isPasswordRecoveryMode) {
      return <Auth />;
    }

    switch (currentPage) {
      case 'auth':
        return <Auth />;
      case 'home':
        return <Home />;
      case 'delivery':
      case 'tracking':
        return <TrackingScreen />;
      case 'orders':
      case 'order-history':
        return <OrderHistoryScreen />;
      case 'favorites':
        return <FavoritesScreen />;
      case 'cart':
        return <CartScreen />;
      case 'account':
      case 'settings':
        return <AccountScreen />;
      case 'partner':
        if ((isAdmin || isSuperAdmin) && isAdminRole(user?.role)) {
          return <SuperAdminPanel />;
        }
        return <AccountScreen />;
      case 'franchise':
        return <FranchiseScreen />;
      case 'admin':
      case 'super-admin':
        if ((isAdmin || isSuperAdmin) && isAdminRole(user?.role)) {
          return <SuperAdminPanel />;
        }
        return <AccountScreen />;
      case 'delivery-options':
        return <Home />;
      case 'map-tracking':
        return <MapTracking />;
      default:
        return <Home />;
    }
  }, [user, currentPage, isAdmin, isSuperAdmin, isPasswordRecoveryMode]);

  // Determine if we should show standard persistent bottom nav bar
  const showBottomNav = true;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative font-sans min-h-screen min-h-[100dvh] w-full bg-slate-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-300 flex flex-col">
        {showSplash ? (
          <div className="flex-1 pb-[var(--nuvvo-bottom-nav-height,68px)]">
            <Splash key="nuvvo-splash" />
          </div>
        ) : (
          <>
            {/* Google Maps Platform quota defense top banner */}
            {gmpQuotaExceeded && (
              <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-120 shadow-sm">
                <span>
                  Google Maps Platform quota reached. If you are the app owner, visit{' '}
                  <a
                    href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold text-amber-950 hover:text-amber-800"
                  >
                    maps developer site
                  </a>{' '}
                  for instructions to update your account.
                </span>
              </div>
            )}

            {/* Offline network connection status persistent banner */}
            {isOffline && (
              <motion.div
                id="offline-indicator-banner"
                initial={{ opacity: 0, y: -40 }}
                animate={{ opacity: 1, y: 0 }}
                className="sticky top-0 z-110 bg-amber-500 text-amber-950 dark:bg-amber-600 dark:text-amber-50 shadow-sm border-b border-amber-600/20 py-2.5 px-4 font-black text-[10.5px] uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <WifiOff className="w-4 h-4 animate-pulse shrink-0" />
                <span>No internet connection. Operating in cached offline mode.</span>
              </motion.div>
            )}

            {/* Real-time Toast push alert banners */}
            <AnimatePresence>
              {activeToast && (
                <motion.div
                  key={activeToast.id || 'active-toast'}
                  initial={{ opacity: 0, y: -60, scale: 0.95, x: '-50%' }}
                  animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
                  exit={{ opacity: 0, y: -36, scale: 0.95, x: '-50%' }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  onClick={handleToastClick}
                  className="fixed top-4 left-1/2 z-100 w-[92%] max-w-sm bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-orange-500/25 dark:border-orange-500/20 p-4 rounded-3xl shadow-xl shadow-zinc-950/20 flex gap-3 items-start cursor-pointer active:scale-98 transition-all"
                >
                <div className="p-2 bg-orange-500/10 text-orange-500 rounded-2xl relative shrink-0">
                  <span className="absolute -top-1 -right-1 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                  </span>
                  {activeToast.status === 'menu_update' || activeToast.foodId ? (
                    <Utensils className="w-5 h-5 text-orange-600" />
                  ) : (
                    <Bell className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest font-mono">
                      {activeToast.status === 'menu_update' || activeToast.foodId ? '⚡ Live Menu Update' : 'Real-time Order Alert'}
                    </span>
                    <button
                      onClick={handleToastDismiss}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded bg-transparent text-zinc-400 hover:text-zinc-650 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 truncate">
                    {activeToast.title}
                  </p>
                  <p className="text-[11px] text-zinc-650 dark:text-zinc-350 mt-0.5 leading-relaxed font-medium line-clamp-2">
                    {activeToast.body}
                  </p>
                  <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[10px] font-black text-orange-600 dark:text-orange-400">
                    {activeToast.status === 'menu_update' || activeToast.foodId ? (
                      <>
                        <span className="flex items-center gap-1">🍽️ Fresh In Menu</span>
                        <span>Explore Menu ➔</span>
                      </>
                    ) : (
                      <>
                        <span className="flex items-center gap-1">📍 Tap to Track Live Location</span>
                        <span>View Map ➔</span>
                      </>
                    )}
                  </div>
                </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Dynamic Viewport (Isolated per page so a section error never crashes navigation or whole app) */}
            <main className="w-full flex-1">
              <ErrorBoundary isolate sectionName="Screen View" resetKey={currentPage}>
                <Suspense fallback={<LoadingScreen fullScreen={false} variant="suspense" />}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={!user || isPasswordRecoveryMode ? 'auth-gate' : currentPage}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {renderedPage}
                    </motion.div>
                  </AnimatePresence>
                </Suspense>
              </ErrorBoundary>
            </main>

            {/* Global Product Customization overlay */}
            <AnimatePresence>
              {selectedFoodItem && (
                <ErrorBoundary isolate sectionName="Dish Details" resetKey={selectedFoodItem?.id} silentOnIsolate>
                  <Suspense fallback={null}>
                    <FoodDetails key={selectedFoodItem?.id || 'food-details'} />
                  </Suspense>
                </ErrorBoundary>
              )}
            </AnimatePresence>

            {/* Lightweight Add-To-Cart success notification - 300ms timing constraint */}
            <AnimatePresence>
              {cartSuccessAnimation && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.85, y: 25, x: '-50%' }}
                  animate={{ opacity: 1, scale: 1, y: 0, x: '-50%' }}
                  exit={{ opacity: 0, scale: 0.85, y: -20, x: '-50%' }}
                  transition={{ duration: 0.2 }}
                  className="fixed bottom-[calc(var(--nuvvo-bottom-nav-height,68px)+16px)] left-1/2 z-110 bg-emerald-500 text-white font-extrabold text-[11px] px-5 py-2.5 rounded-full shadow-lg flex items-center gap-2 select-none border border-emerald-400/20"
                >
                  <span>✔</span> Added To Cart
                </motion.div>
              )}
            </AnimatePresence>

            {/* Global Admin & Super Admin Save Warning Modal & Live Alert Banner (Admin sessions only) */}
            {user && (isAdmin || isSuperAdmin) && (
              <ErrorBoundary isolate silentOnIsolate>
                <Suspense fallback={null}>
                  <AdminSaveWarningModal />
                  <AdminSaveAlertBanner />
                  <AdminOrderAlertOverlay />
                </Suspense>
              </ErrorBoundary>
            )}
          </>
        )}
      </div>

      {/* Permanent Fixed Bottom Navigation Bar — outside animated/overflow containers */}
      {showBottomNav && <BottomNav />}

      {/* Unified bottom-right AI Chatbot & WhatsApp Customer Support dock */}
      {!showSplash && (
        <ErrorBoundary isolate silentOnIsolate>
          <Suspense fallback={null}>
            <DesktopSupportWidgets />
          </Suspense>
        </ErrorBoundary>
      )}
    </MotionConfig>
  );
}
