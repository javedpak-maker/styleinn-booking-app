import { useEffect, useState, useCallback } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { offlineDb } from './offlineDb';
import { db, isFirebaseConfigured } from './firebase';

export type SyncStatus = 'online_synced' | 'syncing' | 'offline' | 'demo_local';

export function useOfflineSync(isDemoMode: boolean) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await offlineDb.sync_queue.count();
      setPendingCount(count);
    } catch {
      // Ignore IndexedDB unavailability
    }
  }, []);

  const flushSyncQueue = useCallback(async () => {
    if (isDemoMode || !isFirebaseConfigured || !db || !navigator.onLine) {
      return;
    }
    try {
      const items = await offlineDb.sync_queue.orderBy('id').toArray();
      if (items.length === 0) return;

      setIsSyncing(true);
      for (const item of items) {
        const docId = typeof item.payload.id === 'string' ? item.payload.id : '';
        if (!docId) {
          if (item.id !== undefined) await offlineDb.sync_queue.delete(item.id);
          continue;
        }
        const ref = doc(db, item.table, docId);
        if (item.operation === 'upsert') {
          await setDoc(ref, item.payload, { merge: true });
          if (item.id !== undefined) await offlineDb.sync_queue.delete(item.id);
        } else if (item.operation === 'delete') {
          await deleteDoc(ref);
          if (item.id !== undefined) await offlineDb.sync_queue.delete(item.id);
        }
      }
    } catch {
      // Keep items in queue for next retry
    } finally {
      setIsSyncing(false);
      await refreshPendingCount();
    }
  }, [isDemoMode, refreshPendingCount]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void flushSyncQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void refreshPendingCount();

    const interval = window.setInterval(() => {
      void refreshPendingCount();
      if (navigator.onLine) {
        void flushSyncQueue();
      }
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, [flushSyncQueue, refreshPendingCount]);

  const status: SyncStatus = !isOnline
    ? 'offline'
    : isDemoMode
    ? 'demo_local'
    : isSyncing
    ? 'syncing'
    : 'online_synced';

  return {
    isOnline,
    isSyncing,
    pendingCount,
    status,
    flushSyncQueue,
    refreshPendingCount
  };
}
