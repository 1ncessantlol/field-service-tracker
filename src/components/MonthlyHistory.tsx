import { memo, useEffect, useState, useCallback, useMemo, lazy, Suspense } from 'react';
import { collection, query, where, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { db } from '../firebase';
import { useUser } from '../context/UserContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Edit2, Trash2, Share } from 'lucide-react';
import type { EditableSession } from './EditSessionModal';
import {
  M3_SPRING,
  M3_TAP,
  m3CardVariants,
  m3ListItemVariants,
} from '../lib/motion';

const EditSessionModal = lazy(() => import('./EditSessionModal'));

interface Report extends EditableSession {
  status: string;
  [key: string]: any;
}

interface GroupedReports {
  [monthYear: string]: {
    records: Report[];
    totalHours: number;
  };
}

const MonthlyHistory = memo(function MonthlyHistory() {
  const { user, role } = useUser();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingSession, setEditingSession] = useState<EditableSession | null>(null);
  const [hasOpenedEditModal, setHasOpenedEditModal] = useState(false);

  const showHours = role !== 'Publisher';

  useEffect(() => {
    if (!user?.uid) {
      setReports([]);
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'sessions'), where('uid', '==', user.uid));

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetched: Report[] = [];

        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.status === 'completed') {
            fetched.push({ id: docSnap.id, ...data } as Report);
          }
        });

        fetched.sort((a, b) => b.startTime - a.startTime);
        setReports(fetched);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching reports:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const groupedReports = useMemo<GroupedReports>(() => {
    return reports.reduce((acc: GroupedReports, report) => {
      const dateObj = report.manualDate
        ? new Date(report.manualDate + 'T12:00:00')
        : new Date(report.startTime);

      const monthYear = format(dateObj, 'MMMM yyyy');

      if (!acc[monthYear]) {
        acc[monthYear] = { records: [], totalHours: 0 };
      }

      acc[monthYear].records.push(report);
      acc[monthYear].totalHours += report.durationMs / (1000 * 60 * 60);

      return acc;
    }, {});
  }, [reports]);

  const handleEditSession = useCallback((session: Report) => {
    setHasOpenedEditModal(true);
    setEditingSession(session);
  }, []);

  const handleCloseEditModal = useCallback(() => {
    setEditingSession(null);
  }, []);

  const handleDeleteSession = useCallback(async (id: string) => {
    if (
      window.confirm(
        'Are you sure you want to delete this session? This will recalculate your progress.'
      )
    ) {
      try {
        deleteDoc(doc(db, 'sessions', id)).catch((err) =>
          console.error('Error deleting session', err)
        );
      } catch (err) {
        console.error('Error deleting session', err);
        alert('Failed to delete session.');
      }
    }
  }, []);

  const handleShare = useCallback(
    async (monthYear: string, group: { totalHours: number; records: Report[] }) => {
      const totalStudies = group.records.reduce(
        (sum, record) => sum + (Number(record.studies) || 0),
        0
      );
      const name = user?.displayName || 'Unknown';

      const reportText = `Field Service Report\nName: ${name}\nStatus: ${role}\nMonth: ${monthYear}\n\nHours: ${group.totalHours.toFixed(1)}\nBible Studies: ${totalStudies}\n\n[Generated via Field Service Tracker]`;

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
    },
    [user?.displayName, role]
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const groupKeys = Object.keys(groupedReports);

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-2xl mx-auto w-full pb-8 relative">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Monthly History</h2>

      {groupKeys.length === 0 ? (
        <div className="text-center p-8 text-gray-500 dark:text-zinc-400">
          No sessions logged yet.
        </div>
      ) : (
        groupKeys.map((monthYear, index) => {
          const group = groupedReports[monthYear];
          return (
            <motion.div
              key={monthYear}
              custom={index}
              variants={m3CardVariants}
              initial="initial"
              animate="animate"
              className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden"
            >
              <div className="bg-gray-50 dark:bg-zinc-800/50 px-4 py-3 flex justify-between items-center border-b border-gray-100 dark:border-zinc-800">
                <h3 className="font-semibold text-lg text-gray-800 dark:text-gray-100">
                  {monthYear}
                </h3>
                <div className="flex items-center space-x-3">
                  <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                    {group.totalHours.toFixed(1)} hrs
                  </span>
                  <motion.button
                    whileTap={M3_TAP}
                    transition={M3_SPRING.press}
                    onClick={() => handleShare(monthYear, group)}
                    className="p-1.5 bg-gray-200 dark:bg-zinc-700 text-gray-700 dark:text-gray-200 rounded-full hover:bg-gray-300 dark:hover:bg-zinc-600 m3-pressable"
                    title="Share Report"
                  >
                    <Share className="w-4 h-4" />
                  </motion.button>
                </div>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-zinc-800/50">
                <AnimatePresence initial={false} mode="popLayout">
                  {group.records.map((report) => {
                    const dateObj = report.manualDate
                      ? new Date(report.manualDate + 'T12:00:00')
                      : new Date(report.startTime);

                    return (
                      <motion.div
                        layout="position"
                        variants={m3ListItemVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        key={report.id}
                        className="p-4 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-zinc-800/30 transition-colors"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {format(dateObj, 'MMM d, yyyy')}
                          </span>
                          <span className="text-sm text-gray-500 dark:text-zinc-400 mt-1">
                            {report.studies || 0} {report.studies === 1 ? 'study' : 'studies'}
                          </span>
                        </div>
                        <div className="flex items-center space-x-4">
                          {showHours && (
                            <div className="font-bold text-gray-900 dark:text-white">
                              {Number(report.durationMs / (1000 * 60 * 60)).toFixed(1)}h
                            </div>
                          )}
                          <div className="flex items-center space-x-1">
                            <motion.button
                              whileTap={M3_TAP}
                              transition={M3_SPRING.press}
                              onClick={() => handleEditSession(report)}
                              className="p-2 rounded-full text-gray-500 dark:text-zinc-400 hover:text-primary hover:bg-primary/10 m3-pressable"
                            >
                              <Edit2 className="w-4 h-4" />
                            </motion.button>
                            <motion.button
                              whileTap={M3_TAP}
                              transition={M3_SPRING.press}
                              onClick={() => handleDeleteSession(report.id)}
                              className="p-2 rounded-full text-gray-500 dark:text-zinc-400 hover:text-danger hover:bg-red-500/10 m3-pressable"
                            >
                              <Trash2 className="w-4 h-4" />
                            </motion.button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </motion.div>
          );
        })
      )}

      {/* Lazy-Loaded Edit Session Modal */}
      {hasOpenedEditModal && (
        <Suspense fallback={null}>
          <EditSessionModal
            key={editingSession?.id ?? 'closed'}
            session={editingSession}
            showHours={showHours}
            onClose={handleCloseEditModal}
          />
        </Suspense>
      )}
    </div>
  );
});

export default MonthlyHistory;
