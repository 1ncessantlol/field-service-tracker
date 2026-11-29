import { useState, useEffect, useCallback, useRef } from 'react';
import { db } from '../firebase';
import { waitForPendingWrites } from 'firebase/firestore';

export function useNetwork() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const mountedRef = useRef(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkPendingWrites = useCallback(async () => {
    if (!mountedRef.current) return;
    setHasPendingWrites(true);

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    try {
      // Race pending writes against a 3-second timeout to prevent infinite spinner
      await Promise.race([
        waitForPendingWrites(db),
        new Promise<void>((resolve) => {
          timeoutRef.current = setTimeout(resolve, 3000);
        }),
      ]);
    } catch (error) {
      console.error('Error waiting for pending writes:', error);
    } finally {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (mountedRef.current) {
        setHasPendingWrites(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const handleOnline = () => {
      setIsOnline(true);
      checkPendingWrites();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) {
      checkPendingWrites();
    }

    return () => {
      mountedRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [checkPendingWrites]);

  return { isOnline, hasPendingWrites, checkPendingWrites };
}
