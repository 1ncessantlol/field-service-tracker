import { memo, useEffect, useState } from 'react';
import { type ActiveTimerState } from '../hooks/useTimer';

interface LiveTimerDisplayProps {
  activeTimer: ActiveTimerState;
}

const THREE_HOURS_SECONDS = 3 * 60 * 60;

function formatSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  return `${hours.toString().padStart(2, '0')}:${minutes
    .toString()
    .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Isolated ticking readout component.
 * Owns the local 1-second setInterval while `activeTimer.isRunning` is true,
 * preventing parent screens, controls, and dashboard views from re-rendering every second.
 * Never performs any Firestore writes.
 */
const LiveTimerDisplay = memo(function LiveTimerDisplay({
  activeTimer,
}: LiveTimerDisplayProps) {
  const { isRunning, startedAt, accumulatedSeconds } = activeTimer;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Local 1-second display tick — zero Firestore writes inside the interval
  useEffect(() => {
    if (!isRunning || startedAt === null) {
      return;
    }

    const tick = () => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      const currentSeconds =
        accumulatedSeconds + Math.max(0, Math.floor((currentNow - startedAt) / 1000));

      // 3-hour idle reminder notification
      if (currentSeconds >= THREE_HOURS_SECONDS && !localStorage.getItem('fst_notified')) {
        localStorage.setItem('fst_notified', 'true');
        if (
          'Notification' in window &&
          Notification.permission === 'granted' &&
          'serviceWorker' in navigator
        ) {
          navigator.serviceWorker.ready.then((registration) => {
            registration.showNotification('Timer Still Running?', {
              body: "You have been tracking for 3 hours. Don't forget to stop the timer if you are done.",
              icon: '/favicon.svg',
            });
          });
        }
      }
    };

    const rafId = requestAnimationFrame(tick);
    const intervalId = setInterval(tick, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRunning, startedAt, accumulatedSeconds]);

  const displaySeconds =
    isRunning && startedAt !== null
      ? accumulatedSeconds + Math.max(0, Math.floor((nowMs - startedAt) / 1000))
      : Math.max(0, accumulatedSeconds);

  return (
    <div className="text-7xl font-light text-gray-900 dark:text-white tabular-nums">
      {formatSeconds(displaySeconds)}
    </div>
  );
});

export default LiveTimerDisplay;
