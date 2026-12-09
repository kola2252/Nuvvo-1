import React, { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { Home as HomeIcon, ShoppingBag, Clock, User, Building } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ESSENTIAL_BOTTOM_NAV_ITEMS, normalizeAppLayoutConfig } from '../utils/appLayoutCustomizer';

export default function BottomNav() {
  const { currentPage, setCurrentPage, cart, language, publishedAppLayout } = useApp();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const syncNavHeight = () => {
      if (typeof document === 'undefined' || !navRef.current) return;
      const height = Math.round(navRef.current.getBoundingClientRect().height);
      if (height > 0) {
        document.documentElement.style.setProperty('--nuvvo-bottom-nav-height', `${height}px`);
      }
    };

    syncNavHeight();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && navRef.current) {
      ro = new ResizeObserver(syncNavHeight);
      ro.observe(navRef.current);
    }
    window.addEventListener('resize', syncNavHeight);
    return () => {
      window.removeEventListener('resize', syncNavHeight);
      if (ro) ro.disconnect();
    };
  }, []);

  const totalCartCount = Array.isArray(cart)
    ? cart.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0)
    : 0;

  const getNavLabel = (key: 'home' | 'delivery' | 'cart' | 'orders' | 'settings' | 'franchise') => {
    if (language === 'te') {
      const teMap: Record<string, string> = {
        home: 'హోమ్',
        delivery: 'డెలివరీ',
        cart: 'కార్ట్',
        orders: 'ఆర్డర్లు',
        settings: 'సెట్టింగులు',
        franchise: 'ఫ్రాంచైజ్',
      };
      return teMap[key] || key;
    }
    if (language === 'hi') {
      const hiMap: Record<string, string> = {
        home: 'होम',
        delivery: 'डिलीवरी',
        cart: 'कार्ट',
        orders: 'ऑर्डर',
        settings: 'सेटिंग्स',
        franchise: 'फ्रेंचाइजी',
      };
      return hiMap[key] || key;
    }
    const enMap: Record<string, string> = {
      home: 'Home',
      delivery: 'Delivery',
      cart: 'Cart',
      orders: 'Orders',
      settings: 'Settings',
      franchise: 'Franchise',
    };
    return enMap[key] || key;
  };

  // Active bottom navigation items ordered & filtered by published App Customizer layout
  const fullNavItems = useMemo(() => {
    type NavDef = {
      id: 'home' | 'cart' | 'orders' | 'account' | 'franchise';
      target: string;
      label: string;
      icon: typeof HomeIcon;
      badge?: number;
      title: string;
    };
    const itemById: Record<NavDef['id'], NavDef> = {
      home: {
        id: 'home',
        target: 'home',
        label: getNavLabel('home'),
        icon: HomeIcon,
        title: getNavLabel('home'),
      },
      cart: {
        id: 'cart',
        target: 'cart',
        label: getNavLabel('cart'),
        icon: ShoppingBag,
        badge: totalCartCount,
        title: getNavLabel('cart'),
      },
      orders: {
        id: 'orders',
        target: 'orders',
        label: getNavLabel('orders'),
        icon: Clock,
        title: getNavLabel('orders'),
      },
      account: {
        id: 'account',
        target: 'account',
        label: getNavLabel('settings'),
        icon: User,
        title: getNavLabel('settings'),
      },
      franchise: {
        id: 'franchise',
        target: 'franchise',
        label: getNavLabel('franchise'),
        icon: Building,
        title: getNavLabel('franchise'),
      },
    };

    const normalizedLayout = normalizeAppLayoutConfig(publishedAppLayout);
    const ordered: NavDef[] = [];
    for (const navCfg of normalizedLayout.bottomNav) {
      const def = itemById[navCfg.id];
      if (!def) continue;
      const isEssential = ESSENTIAL_BOTTOM_NAV_ITEMS.has(navCfg.id);
      if (!isEssential && navCfg.visible === false) continue;
      ordered.push(def);
    }
    return ordered.length > 0 ? ordered : [itemById.home, itemById.cart, itemById.orders, itemById.account, itemById.franchise];
  }, [publishedAppLayout, totalCartCount, language]);

  return (
    <nav
      ref={navRef}
      data-testid="permanent-bottom-nav"
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-[120] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-slate-200 dark:border-zinc-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] safe-bottom select-none"
    >
      <div className="w-full max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto px-2 sm:px-6 py-1.5 min-h-[60px] flex items-center justify-around">
        {fullNavItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            (item.id === 'home' && currentPage === 'home') ||
            (item.id === 'cart' && currentPage === 'cart') ||
            (item.id === 'orders' && (currentPage === 'orders' || currentPage === 'order-history')) ||
            (item.id === 'account' && (currentPage === 'account' || currentPage === 'settings')) ||
            (item.id === 'franchise' && currentPage === 'franchise');

          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={{ duration: 0.12 }}
              onClick={() => {
                if (item.target === 'home' && typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('nuvvo:home-tab-click'));
                }
                setCurrentPage(item.target);
              }}
              title={item.title}
              aria-label={item.title}
              aria-current={isActive ? 'page' : undefined}
              data-testid={`nav-${item.id}`}
              className={`relative flex-1 max-w-[92px] flex flex-col items-center justify-center py-1 px-1 rounded-2xl transition-colors duration-200 cursor-pointer ${
                isActive
                  ? 'text-orange-600 dark:text-orange-500 font-bold'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <motion.div
                className="relative"
                animate={{
                  y: isActive ? -1.5 : 0,
                  scale: isActive ? 1.08 : 1,
                }}
                transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              >
                <Icon className="w-5 h-5" />
                <AnimatePresence mode="popLayout">
                  {Boolean(item.badge && item.badge > 0) && (
                    <motion.span
                      key={item.badge}
                      initial={{ scale: 0.55, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                      className="absolute -top-1.5 -right-2 bg-orange-600 text-white text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center shadow-sm tabular-nums"
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
              <span className="text-[10px] mt-0.5 font-medium tracking-tight truncate max-w-[64px]">
                {item.label}
              </span>
              {isActive && (
                <motion.div
                  layoutId="bottomNavIndicator"
                  className="absolute bottom-0 w-8 h-0.5 bg-orange-600 dark:bg-orange-500 rounded-full"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
