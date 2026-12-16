import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2 } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  M3_SPRING,
  M3_TAP,
  m3DialogVariants,
  m3ScrimVariants,
} from '../lib/motion';

export interface EditableSession {
  id: string;
  durationMs: number;
  startTime: number;
  manualDate?: string;
  studies?: number;
}

interface EditSessionModalProps {
  session: EditableSession | null;
  showHours: boolean;
  onClose: () => void;
}

function getInitialValues(session: EditableSession | null) {
  if (!session) {
    return {
      date: new Date().toISOString().substring(0, 10),
      hours: '',
      minutes: '',
      studies: '0',
    };
  }
  const d = new Date(session.startTime);
  const date = session.manualDate || d.toISOString().substring(0, 10);
  const totalMins = Math.floor(session.durationMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return {
    date,
    hours: hrs > 0 ? hrs.toString() : '',
    minutes: mins > 0 ? mins.toString() : '',
    studies: session.studies && session.studies > 0 ? session.studies.toString() : '0',
  };
}

export default function EditSessionModal({
  session,
  showHours,
  onClose,
}: EditSessionModalProps) {
  const initial = getInitialValues(session);
  const [manualDate, setManualDate] = useState(initial.date);
  const [manualHours, setManualHours] = useState(initial.hours);
  const [manualMinutes, setManualMinutes] = useState(initial.minutes);
  const [manualStudies, setManualStudies] = useState(initial.studies);
  const [isLogging, setIsLogging] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    const hrs = parseInt(manualHours, 10) || 0;
    const mins = parseInt(manualMinutes, 10) || 0;
    const stds = parseInt(manualStudies, 10) || 0;

    if (hrs === 0 && mins === 0 && stds === 0) {
      alert('Please enter at least some time or studies.');
      return;
    }

    const durationMs = hrs * 60 * 60 * 1000 + mins * 60 * 1000;
    const monthYear = manualDate.substring(0, 7);
    const startTime = new Date(`${manualDate}T12:00:00`).getTime();

    setIsLogging(true);
    try {
      // Fire-and-forget update so offline persistence stays instant without hanging
      updateDoc(doc(db, 'sessions', session.id), {
        durationMs,
        studies: stds,
        monthYear,
        manualDate,
        startTime,
      }).catch((err) => {
        console.error('Error updating session:', err);
      });
      onClose();
    } catch (err) {
      console.error('Error updating session:', err);
      alert('Failed to save entry.');
    } finally {
      setIsLogging(false);
    }
  };

  const modalContent = (
    <AnimatePresence>
      {session && (
        <motion.div
          variants={m3ScrimVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 dark:bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            variants={m3DialogVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-gray-200 dark:border-zinc-800 will-change-transform"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Edit Time</h2>
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white"
              >
                <X className="w-6 h-6" />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm text-gray-500 dark:text-zinc-400 mb-1 block">Date</label>
                <input
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                  required
                />
              </div>

              {showHours && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-gray-500 dark:text-zinc-400 mb-1 block">Hours</label>
                    <input
                      type="number"
                      min="0"
                      value={manualHours}
                      onChange={(e) => setManualHours(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-500 dark:text-zinc-400 mb-1 block">Minutes</label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={manualMinutes}
                      onChange={(e) => setManualMinutes(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                      placeholder="0"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-sm text-gray-500 dark:text-zinc-400 mb-1 block">Bible Studies</label>
                <input
                  type="number"
                  min="0"
                  value={manualStudies}
                  onChange={(e) => setManualStudies(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <motion.button
                type="submit"
                disabled={isLogging}
                whileTap={isLogging ? undefined : M3_TAP}
                transition={M3_SPRING.press}
                className="w-full py-4 mt-2 bg-primary text-white dark:text-[#121212] font-bold rounded-xl hover:bg-primaryHover m3-pressable disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {isLogging ? <Loader2 className="w-5 h-5 animate-spin" /> : <span>Save Changes</span>}
              </motion.button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
}
