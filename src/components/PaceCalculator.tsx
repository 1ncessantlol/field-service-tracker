import { memo, useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import { format } from 'date-fns';

interface PaceCalculatorProps {
  monthlyGoal: number;
  currentMonthlyHours: number;
}

const PaceCalculator = memo(function PaceCalculator({
  monthlyGoal,
  currentMonthlyHours,
}: PaceCalculatorProps) {
  const { daysRemaining, currentMonthName, hoursRemaining, surplusHours, formattedPace } =
    useMemo(() => {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonthIndex = now.getMonth();
      const monthName = format(now, 'MMMM');
      const totalDaysInMonth = new Date(currentYear, currentMonthIndex + 1, 0).getDate();
      const todayDate = now.getDate();
      const remainingDays = Math.max(1, totalDaysInMonth - todayDate + 1);

      const remainingHours = Math.max(0, Number((monthlyGoal - currentMonthlyHours).toFixed(1)));
      const surplus = Number((currentMonthlyHours - monthlyGoal).toFixed(1));

      let pace = '';
      if (remainingHours > 0) {
        const dailyPaceHours = remainingHours / remainingDays;
        const totalMinutesPerDay = Math.ceil(dailyPaceHours * 60);
        const paceHours = Math.floor(totalMinutesPerDay / 60);
        const paceMins = totalMinutesPerDay % 60;

        if (paceHours > 0 && paceMins > 0) {
          pace = `${paceHours}h ${paceMins}m / day`;
        } else if (paceHours > 0) {
          pace = `${paceHours}h / day`;
        } else {
          pace = `${paceMins}m / day`;
        }
      }

      return {
        daysRemaining: remainingDays,
        currentMonthName: monthName,
        hoursRemaining: remainingHours,
        surplusHours: surplus,
        formattedPace: pace,
      };
    }, [monthlyGoal, currentMonthlyHours]);

  if (monthlyGoal <= 0) return null;

  return (
    <div
      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all ${
        hoursRemaining <= 0
          ? 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/30 text-amber-900 dark:text-amber-200'
          : 'bg-primary/10 dark:bg-primary/10 border-primary/20 text-gray-800 dark:text-zinc-200'
      }`}
    >
      {hoursRemaining <= 0 ? (
        <div className="flex items-center justify-between w-full flex-wrap gap-1">
          <span className="flex items-center space-x-1.5 font-semibold text-amber-800 dark:text-amber-200">
            <span>Monthly goal reached! 🎉</span>
          </span>
          {surplusHours > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-100 font-bold text-[11px]">
              +{surplusHours} hrs above goal
            </span>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between w-full flex-wrap gap-1">
          <div className="flex items-center space-x-1.5">
            <TrendingUp className="w-4 h-4 text-primary shrink-0" />
            <span className="text-gray-700 dark:text-zinc-300">
              Pace needed:{' '}
              <strong className="font-bold text-gray-900 dark:text-white">
                {formattedPace}
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-gray-500 dark:text-zinc-400">
            ({daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} left in {currentMonthName})
          </span>
        </div>
      )}
    </div>
  );
});

export default PaceCalculator;

