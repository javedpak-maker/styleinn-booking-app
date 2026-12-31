import { useEffect, useState, useCallback } from 'react';
import { offlineDb } from './offlineDb';
import { supabase, isSupabaseConfigured } from './supabase';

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
      // Ignore IndexedDB unavailability in private contexts
    }
  }, []);

  const flushSyncQueue = useCallback(async () => {
    if (isDemoMode || !isSupabaseConfigured || !supabase || !navigator.onLine) {
      return;
    }
    try {
      const items = await offlineDb.sync_queue.orderBy('id').toArray();
      if (items.length === 0) return;

      setIsSyncing(true);
      for (const item of items) {
        if (item.operation === 'upsert') {
          const { error } = await supabase.from(item.table).upsert(item.payload);
          if (!error && item.id !== undefined) {
            await offlineDb.sync_queue.delete(item.id);
          }
        } else if (item.operation === 'delete' && typeof item.payload.id === 'string') {
          const { error } = await supabase.from(item.table).delete().eq('id', item.payload.id);
          if (!error && item.id !== undefined) {
            await offlineDb.sync_queue.delete(item.id);
          }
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
