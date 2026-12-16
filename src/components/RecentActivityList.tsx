import { memo, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { List, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import type { Session } from '../context/UserContext';
import {
  M3_SPRING,
  M3_TAP,
  m3CardVariants,
  m3ListItemVariants,
} from '../lib/motion';

interface RecentActivityListProps {
  sessions: Session[];
  showHours: boolean;
  onDeleteSession: (id: string) => void;
}

const RecentActivityList = memo(function RecentActivityList({
  sessions,
  showHours,
  onDeleteSession,
}: RecentActivityListProps) {
  const recentSessions = useMemo(() => (sessions ? sessions.slice(0, 10) : []), [sessions]);

  return (
    <motion.div
      custom={4}
      variants={m3CardVariants}
      initial="initial"
      animate="animate"
      className="bg-white dark:bg-[#1e1e1e] rounded-2xl p-6 shadow-lg border border-gray-200 dark:border-zinc-800 space-y-4"
    >
      <div className="flex items-center space-x-2 text-gray-900 dark:text-white mb-4">
        <List className="w-5 h-5 text-primary" />
        <h2 className="text-lg font-semibold">Recent Activity</h2>
      </div>
      {recentSessions.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-zinc-400 text-center py-4">
          No sessions logged yet.
        </p>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false} mode="popLayout">
            {recentSessions.map((session) => (
              <motion.div
                key={session.id}
                layout="position"
                variants={m3ListItemVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="flex items-center justify-between p-4 bg-gray-100 dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800"
              >
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white">
                    {session.manualDate
                      ? format(new Date(session.manualDate + 'T12:00:00'), 'MMM d, yyyy')
                      : format(new Date(session.startTime), 'MMM d, yyyy')}
                  </p>
                  <div className="flex items-center space-x-3 text-xs text-gray-500 dark:text-zinc-400 mt-1">
                    {showHours && (
                      <span>{Number((session.durationMs / (1000 * 60 * 60)).toFixed(1))} hrs</span>
                    )}
                    <span>{session.studies} studies</span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <motion.button
                    whileTap={M3_TAP}
                    transition={M3_SPRING.press}
                    onClick={() => onDeleteSession(session.id)}
                    className="p-2 rounded-full text-gray-500 dark:text-zinc-400 hover:text-danger hover:bg-red-500/10 m3-pressable"
                    title="Delete Session"
                    aria-label="Delete Session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
});

export default RecentActivityList;
