import { useState, useMemo, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Share2, Clock, BookOpen, Target, Trophy, Sparkles, Plus, Loader2 } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { db } from '../firebase';
import { doc, deleteDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { useTheme } from '../context/ThemeContext';
import PaceCalculator from '../components/PaceCalculator';
import RecentActivityList from '../components/RecentActivityList';
import {
  M3_DURATION,
  M3_EASING,
  M3_SPRING,
  M3_TAP,
  m3CardVariants,
} from '../lib/motion';

// Lazy-load heavy non-initial chart (recharts) and manual log modal
const YearlyChart = lazy(() => import('../components/YearlyChart'));
const LogPastSessionModal = lazy(() => import('../components/LogPastSessionModal'));

const CELEBRATION_MESSAGES = [
  'Monthly goal unlocked!',
  'Incredible consistency!',
  'Target crushed. Outstanding work!',
  'Hours secured. You killed it this month!',
  'Phenomenal effort! Keep up the great pace.',
  'Milestone achieved! Enjoy the satisfaction of a job well done.',
  'You set a goal and smashed it!',
  'Fantastic dedication this month!',
];

const ChartFallback = () => (
  <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 flex items-center justify-center h-[360px]">
    <Loader2 className="w-6 h-6 text-primary animate-spin" />
  </div>
);

export default function DashboardScreen() {
  const {
    user,
    role,
    customMonthlyGoal,
    customYearlyGoal,
    currentMonthlyHours,
    currentYearlyHours,
    monthlyStudies,
    sessions,
  } = useUser();
  const { theme } = useTheme();
  const [showPastSessionModal, setShowPastSessionModal] = useState(false);
  const [hasOpenedModal, setHasOpenedModal] = useState(false);

  // Determine goals based on role
  const { monthlyGoal, yearlyGoal, showHours, showYearly } = useMemo(() => {
    let mGoal = 0;
    let yGoal = 0;
    let sYearly = false;

    switch (role) {
      case 'Auxiliary Pioneer':
        mGoal = 30;
        break;
      case 'Regular Pioneer':
        mGoal = 50;
        yGoal = 600;
        sYearly = true;
        break;
      case 'Custom':
        mGoal = customMonthlyGoal;
        yGoal = customYearlyGoal;
        sYearly = customYearlyGoal > 0;
        break;
    }

    return {
      monthlyGoal: mGoal,
      yearlyGoal: yGoal,
      showHours: role !== 'Publisher',
      showYearly: sYearly,
    };
  }, [role, customMonthlyGoal, customYearlyGoal]);

  const monthlyPercentage =
    monthlyGoal > 0 ? Math.min((currentMonthlyHours / monthlyGoal) * 100, 100) : 0;
  const yearlyPercentage =
    yearlyGoal > 0 ? Math.min((currentYearlyHours / yearlyGoal) * 100, 100) : 0;

  const handleOpenPastSessionModal = useCallback(() => {
    setHasOpenedModal(true);
    setShowPastSessionModal(true);
  }, []);

  const handleClosePastSessionModal = useCallback(() => {
    setShowPastSessionModal(false);
  }, []);

  const handleShare = useCallback(async () => {
    const monthName = format(new Date(), 'MMMM yyyy');
    const name = user?.displayName || 'Unknown';

    const reportText = `Field Service Report\nName: ${name}\nStatus: ${role}\nMonth: ${monthName}\n\nHours: ${currentMonthlyHours}\nBible Studies: ${monthlyStudies}\n\n[Generated via Field Service Tracker]`;

    if (navigator.share) {
      try {
        await navigator.share({
          text: reportText,
        });
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          console.error('Error sharing:', err);
        }
      }
    } else {
      try {
        await navigator.clipboard.writeText(reportText);
        alert('Report copied to clipboard!');
      } catch (err) {
        console.error('Failed to copy:', err);
        alert('Failed to copy report to clipboard.');
      }
    }
  }, [user?.displayName, role, currentMonthlyHours, monthlyStudies]);

  const handleDeleteSession = useCallback(async (id: string) => {
    if (
      window.confirm(
        'Are you sure you want to delete this session? This will recalculate your progress.'
      )
    ) {
      try {
        deleteDoc(doc(db, 'sessions', id)).catch((err) =>
          console.error('Error deleting session:', err)
        );
      } catch (err) {
        console.error('Error deleting session', err);
        alert('Failed to delete session.');
      }
    }
  }, []);

  const activeMonthlyGoal = monthlyGoal > 0 ? monthlyGoal : 30;
  const isGoalReached = showHours && currentMonthlyHours >= activeMonthlyGoal;

  const celebrationMessage = useMemo(() => {
    if (!isGoalReached) return '';
    const randomIndex = Math.floor(Math.random() * CELEBRATION_MESSAGES.length);
    return CELEBRATION_MESSAGES[randomIndex];
  }, [isGoalReached]);

  return (
    <div className="p-6 space-y-8 min-h-full pb-8 max-w-2xl mx-auto w-full">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {user?.displayName ? `Welcome, ${user.displayName.split(' ')[0]}` : 'Dashboard'}
          </h1>
          <p className="text-primary font-medium mt-1">{role}</p>
        </div>
        <div className="flex space-x-3 items-center">
          <motion.button
            onClick={handleOpenPastSessionModal}
            whileTap={M3_TAP}
            transition={M3_SPRING.press}
            className="h-12 px-4 flex items-center space-x-1.5 bg-white dark:bg-[#1e1e1e] rounded-full text-xs font-semibold text-gray-900 dark:text-white hover:text-primary m3-pressable border border-gray-200 dark:border-zinc-800 shadow-sm"
            title="Log Past Session"
            aria-label="Log Past Session"
          >
            <Plus className="w-4 h-4 text-primary" />
            <span>Log Session</span>
          </motion.button>
          <motion.button
            onClick={handleShare}
            whileTap={M3_TAP}
            transition={M3_SPRING.press}
            className="w-12 h-12 flex items-center justify-center bg-white dark:bg-[#1e1e1e] rounded-full text-gray-900 dark:text-white hover:text-primary m3-pressable border border-gray-200 dark:border-zinc-800 shadow-sm"
            title="Share Report"
            aria-label="Share Report"
          >
            <Share2 className="w-5 h-5" />
          </motion.button>
        </div>
      </div>

      {/* Lazy-Loaded Log Past Session Modal (only fetched once opened) */}
      {hasOpenedModal && (
        <Suspense fallback={null}>
          <LogPastSessionModal
            isOpen={showPastSessionModal}
            onClose={handleClosePastSessionModal}
          />
        </Suspense>
      )}

      {/* Goal Reached Celebration Banner */}
      <AnimatePresence>
        {isGoalReached && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: M3_DURATION.medium1, ease: M3_EASING.emphasizedDecelerate }}
            className="relative overflow-hidden bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-500 rounded-2xl p-6 shadow-xl shadow-amber-500/20 text-white mb-8"
          >
            <div className="absolute -right-4 -top-4 opacity-20 transform rotate-12 pointer-events-none">
              <Trophy className="w-32 h-32" />
            </div>
            <div className="absolute left-1/4 top-2 opacity-30 animate-pulse pointer-events-none">
              <Sparkles className="w-8 h-8" />
            </div>
            <div className="relative z-10 flex items-center space-x-4">
              <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm shadow-sm">
                <Trophy className="w-8 h-8 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold flex items-center text-white">
                  Goal Reached!
                  <Sparkles className="w-5 h-5 ml-2 text-yellow-200 animate-pulse" />
                </h2>
                <p className="text-amber-50 font-medium text-sm mt-1">{celebrationMessage}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Monthly Progress */}
      {showHours && (
        <motion.div
          custom={0}
          variants={m3CardVariants}
          initial="initial"
          animate="animate"
          className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 space-y-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 text-gray-900 dark:text-white">
              <Target className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Monthly Goal</h2>
            </div>
            <span className="text-sm font-medium text-gray-500 dark:text-zinc-400">
              {currentMonthlyHours} / {monthlyGoal} hrs
            </span>
          </div>

          {/* GPU-Composited Progress Bar */}
          <div className="h-4 w-full bg-gray-100 dark:bg-zinc-900 rounded-full overflow-hidden">
            <div
              className="h-full w-full bg-primary origin-left transition-transform duration-500 ease-[var(--m3-ease-emphasized)] will-change-transform"
              style={{ transform: `scaleX(${monthlyPercentage / 100})` }}
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-zinc-400 text-right">
            {Math.max(Number((monthlyGoal - currentMonthlyHours).toFixed(1)), 0)} hours remaining
          </p>

          {/* Memoized Dynamic Pace Calculator Badge */}
          <PaceCalculator
            monthlyGoal={monthlyGoal}
            currentMonthlyHours={currentMonthlyHours}
          />
        </motion.div>
      )}

      {/* Yearly Progress */}
      {showHours && showYearly && (
        <motion.div
          custom={1}
          variants={m3CardVariants}
          initial="initial"
          animate="animate"
          className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 space-y-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 text-gray-900 dark:text-white">
              <Clock className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Yearly Goal</h2>
            </div>
            <span className="text-sm font-medium text-gray-500 dark:text-zinc-400">
              {currentYearlyHours} / {yearlyGoal} hrs
            </span>
          </div>

          {/* GPU-Composited Progress Bar */}
          <div className="h-4 w-full bg-gray-100 dark:bg-zinc-900 rounded-full overflow-hidden">
            <div
              className="h-full w-full bg-primary origin-left transition-transform duration-500 ease-[var(--m3-ease-emphasized)] will-change-transform"
              style={{ transform: `scaleX(${yearlyPercentage / 100})` }}
            />
          </div>
        </motion.div>
      )}

      {/* Lazy-Loaded & Memoized Analytics Chart */}
      {showHours && (
        <Suspense fallback={<ChartFallback />}>
          <YearlyChart sessions={sessions} yearlyGoal={yearlyGoal} theme={theme} />
        </Suspense>
      )}

      {/* Stats Grid */}
      <motion.div
        custom={3}
        variants={m3CardVariants}
        initial="initial"
        animate="animate"
        className={`grid gap-4 ${showHours ? 'grid-cols-2' : 'grid-cols-1'}`}
      >
        {showHours && (
          <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 flex flex-col items-center justify-center text-center">
            <Clock className="w-8 h-8 text-primary mb-3" />
            <span className="text-3xl font-bold text-gray-900 dark:text-white">
              {currentMonthlyHours}
            </span>
            <span className="text-xs text-gray-500 dark:text-zinc-400 mt-1 uppercase tracking-wider">
              Hours
            </span>
          </div>
        )}
        <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 flex flex-col items-center justify-center text-center">
          <BookOpen className="w-8 h-8 text-primary mb-3" />
          <span className="text-3xl font-bold text-gray-900 dark:text-white">
            {monthlyStudies}
          </span>
          <span className="text-xs text-gray-500 dark:text-zinc-400 mt-1 uppercase tracking-wider">
            Studies
          </span>
        </div>
      </motion.div>

      {/* Memoized Recent Activity List */}
      <RecentActivityList
        sessions={sessions}
        showHours={showHours}
        onDeleteSession={handleDeleteSession}
      />
    </div>
  );
}
