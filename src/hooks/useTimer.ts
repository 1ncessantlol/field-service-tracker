import { useState, useEffect, useCallback, useRef } from 'react';
import { db } from '../firebase';
import {
  doc,
  setDoc,
  onSnapshot,
  collection,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { useUser } from '../context/UserContext';

export interface ActiveTimerState {
  isRunning: boolean;
  startedAt: number | null;
  accumulatedSeconds: number;
  updatedAt: number;
}

export type TimerStatus = 'idle' | 'running' | 'paused';

export const INITIAL_ACTIVE_TIMER: ActiveTimerState = {
  isRunning: false,
  startedAt: null,
  accumulatedSeconds: 0,
  updatedAt: 0,
};

const CACHE_KEY_PREFIX = 'fst_active_timer_';
const LEGACY_KEYS = [
  'fst_active_session_id',
  'fst_active_start_time',
  'fst_accumulated_time',
  'fst_pause_time',
  'fst_timer_status',
];

function getCacheKey(uid: string): string {
  return `${CACHE_KEY_PREFIX}${uid}`;
}

function normalizeActiveTimer(raw: unknown): ActiveTimerState {
  if (!raw || typeof raw !== 'object') {
    return INITIAL_ACTIVE_TIMER;
  }
  const obj = raw as Record<string, unknown>;
  const isRunning = obj.isRunning === true;
  const startedAt =
    isRunning && typeof obj.startedAt === 'number' && Number.isFinite(obj.startedAt)
      ? obj.startedAt
      : null;
  const accumulatedSeconds =
    typeof obj.accumulatedSeconds === 'number' && Number.isFinite(obj.accumulatedSeconds)
      ? Math.max(0, Math.floor(obj.accumulatedSeconds))
      : 0;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : 0;

  return {
    isRunning: isRunning && startedAt !== null,
    startedAt,
    accumulatedSeconds,
    updatedAt,
  };
}

function areTimersEqual(a: ActiveTimerState, b: ActiveTimerState): boolean {
  return (
    a.isRunning === b.isRunning &&
    a.startedAt === b.startedAt &&
    a.accumulatedSeconds === b.accumulatedSeconds &&
    a.updatedAt === b.updatedAt
  );
}

function readCachedTimer(uid: string | undefined): ActiveTimerState {
  if (!uid) return INITIAL_ACTIVE_TIMER;
  try {
    const raw = localStorage.getItem(getCacheKey(uid));
    if (!raw) return INITIAL_ACTIVE_TIMER;
    return normalizeActiveTimer(JSON.parse(raw));
  } catch {
    return INITIAL_ACTIVE_TIMER;
  }
}

function writeCachedTimer(uid: string, state: ActiveTimerState): void {
  try {
    localStorage.setItem(getCacheKey(uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function clearLegacyKeys(): void {
  try {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
    localStorage.removeItem('fst_notified');
  } catch {
    // Ignore storage errors
  }
}

/**
 * Pure helper to compute the live display seconds from the synced Firestore timer state.
 * Used both by the isolated 1-second display tick and by Pause/Stop calculations.
 */
export function computeDisplaySeconds(
  timer: ActiveTimerState,
  now: number = Date.now()
): number {
  if (timer.isRunning && timer.startedAt !== null) {
    return timer.accumulatedSeconds + Math.max(0, Math.floor((now - timer.startedAt) / 1000));
  }
  return Math.max(0, timer.accumulatedSeconds);
}

export interface UseTimerResult {
  activeTimer: ActiveTimerState;
  status: TimerStatus;
  startTimer: () => Promise<void>;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: (studies: number) => Promise<void>;
  discardTimer: () => void;
}

export function useTimer(): UseTimerResult {
  const { user } = useUser();
  const uid = user?.uid;

  const [timerRecord, setTimerRecord] = useState<{
    uid: string | undefined;
    state: ActiveTimerState;
  }>(() => ({
    uid,
    state: readCachedTimer(uid),
  }));

  const activeTimer =
    uid && timerRecord.uid === uid
      ? timerRecord.state
      : uid
        ? readCachedTimer(uid)
        : INITIAL_ACTIVE_TIMER;

  // Ref mirrors latest activeTimer via effect & callbacks (never mutated during render)
  const activeTimerRef = useRef<ActiveTimerState>(activeTimer);
  useEffect(() => {
    activeTimerRef.current = activeTimer;
  }, [activeTimer]);

  const isStartingRef = useRef(false);
  const isStoppingRef = useRef(false);

  const applyLocalTimer = useCallback(
    (nextState: ActiveTimerState) => {
      activeTimerRef.current = nextState;
      setTimerRecord((prev) =>
        prev.uid === uid && areTimersEqual(prev.state, nextState)
          ? prev
          : { uid, state: nextState }
      );
      if (uid) {
        writeCachedTimer(uid, nextState);
      }
    },
    [uid]
  );

  // Subscribe to users/{uid} activeTimer field whenever signed in
  useEffect(() => {
    if (!uid) {
      activeTimerRef.current = INITIAL_ACTIVE_TIMER;
      return;
    }

    const userDocRef = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(
      userDocRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          applyLocalTimer(INITIAL_ACTIVE_TIMER);
          return;
        }
        const data = docSnap.data();
        const synced = normalizeActiveTimer(data.activeTimer);
        if (!synced.isRunning && synced.accumulatedSeconds === 0) {
          localStorage.removeItem('fst_notified');
        }
        applyLocalTimer(synced);
      },
      (err) => {
        console.error('Error subscribing to activeTimer:', err);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [uid, applyLocalTimer]);

  const status: TimerStatus = activeTimer.isRunning
    ? 'running'
    : activeTimer.accumulatedSeconds > 0
      ? 'paused'
      : 'idle';

  const startTimer = useCallback(async () => {
    if (!uid || isStartingRef.current) return;
    const current = activeTimerRef.current;
    if (current.isRunning) return;

    isStartingRef.current = true;
    try {
      const now = Date.now();
      const nextState: ActiveTimerState = {
        isRunning: true,
        startedAt: now,
        accumulatedSeconds: current.accumulatedSeconds,
        updatedAt: now,
      };

      localStorage.removeItem('fst_notified');
      applyLocalTimer(nextState);

      // Fire-and-forget Firestore write so offline mode updates optimistically and syncs on reconnect
      setDoc(doc(db, 'users', uid), { activeTimer: nextState }, { merge: true }).catch(
        (err) => {
          console.error('Error starting activeTimer in Firestore:', err);
        }
      );
    } finally {
      isStartingRef.current = false;
    }
  }, [uid, applyLocalTimer]);

  const pauseTimer = useCallback(() => {
    if (!uid) return;
    const current = activeTimerRef.current;
    if (!current.isRunning || current.startedAt === null) return;

    const now = Date.now();
    const newAccumulated =
      current.accumulatedSeconds + Math.max(0, Math.floor((now - current.startedAt) / 1000));

    const nextState: ActiveTimerState = {
      isRunning: false,
      startedAt: null,
      accumulatedSeconds: newAccumulated,
      updatedAt: now,
    };

    applyLocalTimer(nextState);

    setDoc(doc(db, 'users', uid), { activeTimer: nextState }, { merge: true }).catch(
      (err) => {
        console.error('Error pausing activeTimer in Firestore:', err);
      }
    );
  }, [uid, applyLocalTimer]);

  const resumeTimer = useCallback(() => {
    if (!uid) return;
    const current = activeTimerRef.current;
    if (current.isRunning) return;

    const now = Date.now();
    const nextState: ActiveTimerState = {
      isRunning: true,
      startedAt: now,
      accumulatedSeconds: current.accumulatedSeconds,
      updatedAt: now,
    };

    applyLocalTimer(nextState);

    setDoc(doc(db, 'users', uid), { activeTimer: nextState }, { merge: true }).catch(
      (err) => {
        console.error('Error resuming activeTimer in Firestore:', err);
      }
    );
  }, [uid, applyLocalTimer]);

  const stopTimer = useCallback(
    async (studies: number) => {
      if (!uid || isStoppingRef.current) return;
      const current = activeTimerRef.current;
      // Guard against duplicate saves if another device already stopped & reset the timer
      if (!current.isRunning && current.accumulatedSeconds === 0) return;

      isStoppingRef.current = true;
      try {
        const now = Date.now();
        const totalSeconds = computeDisplaySeconds(current, now);
        const finalDurationMs = totalSeconds * 1000;
        const sessionStartTime = now - finalDurationMs;

        const resetState: ActiveTimerState = {
          isRunning: false,
          startedAt: null,
          accumulatedSeconds: 0,
          updatedAt: now,
        };

        clearLegacyKeys();
        applyLocalTimer(resetState);

        // Atomically create the completed session log AND reset activeTimer so
        // all other signed-in devices clear to 00:00:00 without duplicate logs.
        const batch = writeBatch(db);
        const newSessionRef = doc(collection(db, 'sessions'));
        batch.set(newSessionRef, {
          uid,
          startTime: sessionStartTime,
          endTime: now,
          durationMs: finalDurationMs,
          studies,
          status: 'completed',
          monthYear: new Date(now).toISOString().substring(0, 7),
          createdAt: serverTimestamp(),
        });
        batch.set(
          doc(db, 'users', uid),
          { activeTimer: resetState },
          { merge: true }
        );

        batch.commit().catch((err) => {
          console.error('Error saving session and resetting activeTimer:', err);
        });
      } finally {
        isStoppingRef.current = false;
      }
    },
    [uid, applyLocalTimer]
  );

  const discardTimer = useCallback(() => {
    if (!uid || isStoppingRef.current) return;
    const current = activeTimerRef.current;
    if (!current.isRunning && current.accumulatedSeconds === 0) return;

    const now = Date.now();
    const resetState: ActiveTimerState = {
      isRunning: false,
      startedAt: null,
      accumulatedSeconds: 0,
      updatedAt: now,
    };

    clearLegacyKeys();
    applyLocalTimer(resetState);

    setDoc(doc(db, 'users', uid), { activeTimer: resetState }, { merge: true }).catch(
      (err) => {
        console.error('Error discarding activeTimer in Firestore:', err);
      }
    );
  }, [uid, applyLocalTimer]);

  return {
    activeTimer,
    status,
    startTimer,
    pauseTimer,
    resumeTimer,
    stopTimer,
    discardTimer,
  };
}
