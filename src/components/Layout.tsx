import { Routes, Route, Navigate, NavLink, useLocation, type NavLinkProps } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import TimerScreen from '../pages/TimerScreen';
import {
  Timer,
  LayoutDashboard,
  Settings,
  Users,
  LogOut,
  UserCircle,
  Cloud,
  CloudOff,
  RefreshCw,
  Sun,
  Moon,
  History,
  Loader2,
} from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useNetwork } from '../hooks/useNetwork';
import { useTheme } from '../context/ThemeContext';
import { useEffect, forwardRef, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { isLastDayOfMonth } from 'date-fns';
import {
  M3_EASING,
  M3_DURATION,
  M3_SPRING,
  M3_TRANSITION,
  M3_TAP,
  m3SharedAxisPageVariants,
} from '../lib/motion';

// Lazy-load non-initial route screens to shrink the initial bundle
const DashboardScreen = lazy(() => import('../pages/DashboardScreen'));
const StudentsScreen = lazy(() => import('../pages/StudentsScreen'));
const SettingsScreen = lazy(() => import('../pages/SettingsScreen'));
const MonthlyHistory = lazy(() => import('./MonthlyHistory'));

const PageFallback = () => (
  <div className="flex h-full items-center justify-center p-8">
    <Loader2 className="w-7 h-7 text-primary animate-spin" />
  </div>
);

const MotionNavLink = motion(
  forwardRef<HTMLAnchorElement, NavLinkProps>((props, ref) => (
    <NavLink ref={ref} {...props} to={props.to} />
  ))
) as any;

const NAV_ITEMS = [
  { to: '/timer', label: 'Timer', icon: Timer },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

const ROUTE_INDEX: Record<string, number> = {
  '/timer': 0,
  '/dashboard': 1,
  '/students': 2,
  '/history': 3,
  '/settings': 4,
};

const triggerHaptic = (pattern: number | number[] = 15) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Fail silently in unsupported environments or restricted contexts
  }
};

function M3PageView({
  direction,
  children,
}: {
  direction: number;
  children: ReactNode;
}) {
  return (
    <motion.div
      custom={direction}
      variants={m3SharedAxisPageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="min-h-full will-change-transform"
    >
      {children}
    </motion.div>
  );
}

export default function Layout() {
  const { user, logout } = useUser();
  const { isOnline, hasPendingWrites } = useNetwork();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [navDirection, setNavDirection] = useState<number>(0);

  useEffect(() => {
    const checkEndOfMonth = () => {
      const today = new Date();
      if (isLastDayOfMonth(today)) {
        const todayStr = today.toISOString().substring(0, 10);
        const lastReminded = localStorage.getItem('fst_eom_reminder');

        if (lastReminded !== todayStr) {
          if (
            'Notification' in window &&
            Notification.permission === 'granted' &&
            'serviceWorker' in navigator
          ) {
            navigator.serviceWorker.ready.then((registration) => {
              registration.showNotification('End of Month Reminder', {
                body: 'End of Month! Do not forget to submit your field service report.',
                icon: '/favicon.svg',
              });
              localStorage.setItem('fst_eom_reminder', todayStr);
            });
          }
        }
      }
    };

    checkEndOfMonth();
  }, []);

  const handleTabSwitch = useCallback(
    (targetPath: string) => {
      if (location.pathname !== targetPath) {
        const fromIdx = ROUTE_INDEX[location.pathname] ?? 0;
        const toIdx = ROUTE_INDEX[targetPath] ?? 0;
        setNavDirection(toIdx >= fromIdx ? 1 : -1);
        triggerHaptic(15);
      }
    },
    [location.pathname]
  );

  const handleToggleTheme = useCallback(() => {
    triggerHaptic(15);
    toggleTheme();
  }, [toggleTheme]);

  return (
    <div className="relative flex flex-col h-screen h-[100dvh] overflow-hidden">
      {/* Top Floating Island Header */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: M3_DURATION.medium1, ease: M3_EASING.emphasizedDecelerate }}
        className="fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-40 mx-auto w-[92%] max-w-2xl rounded-full px-4 py-2.5 flex items-center justify-between bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl backdrop-saturate-150 border border-black/10 dark:border-white/15 shadow-[0_8px_28px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]"
      >
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-primary/15 dark:bg-primary/20 flex items-center justify-center shrink-0">
            <UserCircle className="w-5 h-5 text-amber-600 dark:text-primary" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-gray-950 dark:text-white truncate max-w-[155px] sm:max-w-[240px] leading-tight">
              {user?.displayName || user?.email || 'User'}
            </span>
            <div className="flex items-center space-x-1 mt-0.5">
              {isOnline ? (
                hasPendingWrites ? (
                  <>
                    <RefreshCw className="w-3 h-3 text-amber-600 dark:text-amber-400 animate-spin shrink-0" />
                    <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wider leading-none">
                      Syncing
                    </span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider leading-none">
                      Synced
                    </span>
                  </>
                )
              ) : (
                <>
                  <CloudOff className="w-3 h-3 text-red-600 dark:text-red-400 shrink-0" />
                  <span className="text-[10px] text-red-700 dark:text-red-400 font-bold uppercase tracking-wider leading-none">
                    Offline
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-1 shrink-0">
          <motion.button
            onClick={handleToggleTheme}
            className="p-2 rounded-full text-gray-800 dark:text-zinc-200 hover:text-amber-600 dark:hover:text-primary hover:bg-black/5 dark:hover:bg-white/10 m3-pressable relative w-9 h-9 flex items-center justify-center"
            aria-label="Toggle dark mode"
            whileTap={M3_TAP}
            transition={M3_SPRING.press}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={theme}
                initial={{ opacity: 0, rotate: -35, scale: 0.85 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 35, scale: 0.85 }}
                transition={M3_TRANSITION.effectsFast}
                className="absolute"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </motion.div>
            </AnimatePresence>
          </motion.button>
          <MotionNavLink
            to="/settings"
            onClick={() => handleTabSwitch('/settings')}
            className={({ isActive }: any) =>
              `p-2 rounded-full m3-pressable flex items-center justify-center w-9 h-9 ${
                isActive
                  ? 'bg-primary/20 text-amber-700 dark:text-primary'
                  : 'text-gray-800 dark:text-zinc-200 hover:text-amber-600 dark:hover:text-primary hover:bg-black/5 dark:hover:bg-white/10'
              }`
            }
            title="Settings"
            aria-label="Settings"
            whileTap={M3_TAP}
            transition={M3_SPRING.press}
          >
            <Settings className="w-4 h-4" />
          </MotionNavLink>
          <motion.button
            onClick={logout}
            className="p-2 rounded-full text-gray-800 dark:text-zinc-200 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 m3-pressable flex items-center justify-center w-9 h-9"
            title="Log Out"
            aria-label="Log Out"
            whileTap={M3_TAP}
            transition={M3_SPRING.press}
          >
            <LogOut className="w-4 h-4" />
          </motion.button>
        </div>
      </motion.header>

      {/* Main Content Area — scrolls smoothly behind both floating islands */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden pt-[calc(5.25rem_+_env(safe-area-inset-top))] pb-[calc(7rem_+_env(safe-area-inset-bottom))] relative">
        <AnimatePresence mode="wait" initial={false} custom={navDirection}>
          <Routes location={location} key={location.pathname}>
            <Route index element={<Navigate to="/timer" replace />} />
            <Route
              path="timer"
              element={
                <M3PageView direction={navDirection}>
                  <TimerScreen />
                </M3PageView>
              }
            />
            <Route
              path="dashboard"
              element={
                <M3PageView direction={navDirection}>
                  <Suspense fallback={<PageFallback />}>
                    <DashboardScreen />
                  </Suspense>
                </M3PageView>
              }
            />
            <Route
              path="students"
              element={
                <M3PageView direction={navDirection}>
                  <Suspense fallback={<PageFallback />}>
                    <StudentsScreen />
                  </Suspense>
                </M3PageView>
              }
            />
            <Route
              path="history"
              element={
                <M3PageView direction={navDirection}>
                  <Suspense fallback={<PageFallback />}>
                    <MonthlyHistory />
                  </Suspense>
                </M3PageView>
              }
            />
            <Route
              path="settings"
              element={
                <M3PageView direction={navDirection}>
                  <Suspense fallback={<PageFallback />}>
                    <SettingsScreen />
                  </Suspense>
                </M3PageView>
              }
            />
            <Route path="*" element={<Navigate to="/timer" replace />} />
          </Routes>
        </AnimatePresence>
      </main>

      {/* Bottom Floating Island Navigation Bar */}
      <LayoutGroup id="bottom-nav">
        <nav
          aria-label="Primary Navigation"
          className="fixed left-1/2 -translate-x-1/2 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 w-auto max-w-[92%]"
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: M3_DURATION.medium1, ease: M3_EASING.emphasizedDecelerate }}
            className="rounded-full bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl backdrop-saturate-150 border border-black/10 dark:border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] p-1.5"
          >
            <div className="flex items-center gap-0.5 sm:gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                const isActive = location.pathname === to;
                return (
                  <MotionNavLink
                    key={to}
                    to={to}
                    onClick={() => handleTabSwitch(to)}
                    whileTap={M3_TAP}
                    transition={M3_SPRING.press}
                    className={`relative flex flex-col items-center justify-center rounded-full px-2.5 sm:px-4 py-1.5 min-w-[54px] sm:min-w-[68px] transition-colors duration-150 select-none ${
                      isActive
                        ? 'text-zinc-950'
                        : 'text-gray-800 dark:text-zinc-200 hover:text-gray-950 dark:hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeBottomNavPill"
                        transition={M3_SPRING.spatialFast}
                        className="absolute inset-0 rounded-full bg-primary shadow-sm shadow-primary/35"
                      />
                    )}
                    <Icon className="relative z-10 w-5 h-5" />
                    <span
                      className={`relative z-10 text-[10px] sm:text-[11px] leading-tight mt-0.5 whitespace-nowrap ${
                        isActive ? 'font-bold' : 'font-semibold'
                      }`}
                    >
                      {label}
                    </span>
                  </MotionNavLink>
                );
              })}
            </div>
          </motion.div>
        </nav>
      </LayoutGroup>
    </div>
  );
}
