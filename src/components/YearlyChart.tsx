import { memo, useMemo, useState } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { BarChart as BarChartIcon } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { format } from 'date-fns';
import type { Session } from '../context/UserContext';
import { M3_SPRING, m3CardVariants } from '../lib/motion';

type YearMode = 'service' | 'calendar';

const CALENDAR_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SERVICE_MONTHS = ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];

const triggerHaptic = (pattern: number | number[]) => {
  try {
    if (
      typeof window !== 'undefined' &&
      'vibrate' in navigator &&
      typeof navigator.vibrate === 'function'
    ) {
      window.navigator.vibrate(pattern);
    }
  } catch {
    // Fail silently
  }
};

interface YearlyChartProps {
  sessions: Session[];
  yearlyGoal: number;
  theme: 'light' | 'dark';
}

const YearlyChart = memo(function YearlyChart({
  sessions,
  yearlyGoal,
  theme,
}: YearlyChartProps) {
  const [yearMode, setYearMode] = useState<YearMode>('service');

  const handleYearModeSwitch = (mode: YearMode) => {
    if (mode === yearMode) return;
    triggerHaptic(20);
    setYearMode(mode);
  };

  const { chartData, chartTotalHours, chartYearLabel, serviceYearGoal } = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonthIdx = now.getMonth(); // 0-based

    let startDate: Date;
    let endDate: Date;
    let monthOrder: string[];
    let label: string;

    if (yearMode === 'service') {
      const syStartYear = currentMonthIdx >= 8 ? currentYear : currentYear - 1;
      startDate = new Date(syStartYear, 8, 1);
      endDate = new Date(syStartYear + 1, 7, 31, 23, 59, 59, 999);
      monthOrder = SERVICE_MONTHS;
      label = `${syStartYear}/${syStartYear + 1} Service Year`;
    } else {
      startDate = new Date(currentYear, 0, 1);
      endDate = new Date(currentYear, 11, 31, 23, 59, 59, 999);
      monthOrder = CALENDAR_MONTHS;
      label = `${currentYear} Calendar Year`;
    }

    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    const monthTotals: Record<string, number> = {};
    monthOrder.forEach((m) => {
      monthTotals[m] = 0;
    });

    sessions?.forEach((s) => {
      const sessionTime = s.manualDate
        ? new Date(s.manualDate + 'T12:00:00').getTime()
        : s.startTime || 0;
      if (sessionTime < startMs || sessionTime > endMs) return;
      const d = new Date(sessionTime);
      const monthLabel = format(d, 'MMM');
      if (monthLabel in monthTotals) {
        monthTotals[monthLabel] += s.durationMs / 3600000;
      }
    });

    const data = monthOrder.map((month) => ({
      month,
      hours: Number(monthTotals[month].toFixed(1)),
    }));

    const total = Number(data.reduce((sum, d) => sum + d.hours, 0).toFixed(1));
    const syGoal = yearMode === 'service' && yearlyGoal > 0 ? yearlyGoal : 0;

    return {
      chartData: data,
      chartTotalHours: total,
      chartYearLabel: label,
      serviceYearGoal: syGoal,
    };
  }, [sessions, yearMode, yearlyGoal]);

  return (
    <motion.div
      custom={2}
      variants={m3CardVariants}
      initial="initial"
      animate="animate"
      className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 space-y-4"
    >
      {/* Header with Title */}
      <div className="flex items-center space-x-2 text-gray-900 dark:text-white">
        <BarChartIcon className="w-5 h-5 text-primary" />
        <h2 className="text-lg font-semibold">Hours Distribution</h2>
      </div>

      {/* M3 Gliding Segmented Pill Toggle */}
      <LayoutGroup id="year-mode-toggle">
        <div className="relative flex items-center bg-gray-100 dark:bg-zinc-900 rounded-full p-1 border border-gray-200 dark:border-zinc-800">
          {(['service', 'calendar'] as const).map((mode) => {
            const isSelected = yearMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleYearModeSwitch(mode)}
                className={`relative flex-1 text-xs py-2 px-3 rounded-full m3-pressable select-none ${
                  isSelected
                    ? 'text-zinc-950 font-bold'
                    : 'text-gray-500 dark:text-zinc-400 font-semibold hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="yearModeTogglePill"
                    transition={M3_SPRING.spatialFast}
                    className="absolute inset-0 rounded-full bg-primary shadow-sm"
                  />
                )}
                <span className="relative z-10">
                  {mode === 'service' ? 'Service Year' : 'Calendar Year'}
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Active Year Label */}
      <p className="text-[11px] font-medium text-gray-400 dark:text-zinc-500 tracking-wide uppercase text-center">
        {chartYearLabel}
      </p>

      {/* Bar Chart */}
      <div className="w-full h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="month"
              stroke={theme === 'dark' ? '#a1a1aa' : '#71717a'}
              fontSize={11}
              interval={0}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke={theme === 'dark' ? '#a1a1aa' : '#71717a'}
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: theme === 'dark' ? '#27272a' : '#f4f4f5' }}
              contentStyle={{
                backgroundColor: theme === 'dark' ? '#18181b' : '#ffffff',
                borderColor: theme === 'dark' ? '#27272a' : '#e4e4e7',
                borderRadius: '8px',
                color: theme === 'dark' ? '#ffffff' : '#000000',
              }}
              formatter={(value: any) => [`${value} hrs`, 'Hours']}
            />
            <Bar dataKey="hours" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Annual Summary Badge */}
      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800">
        <span className="text-xs font-semibold text-gray-600 dark:text-zinc-300">
          Total: <strong className="text-gray-900 dark:text-white ml-0.5">{chartTotalHours} hrs</strong>
        </span>
        {serviceYearGoal > 0 && (
          <span className="text-[11px] font-bold text-primary">
            {chartTotalHours} / {serviceYearGoal} hrs ({Math.round((chartTotalHours / serviceYearGoal) * 100)}%)
          </span>
        )}
      </div>
    </motion.div>
  );
});

export default YearlyChart;

