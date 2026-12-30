import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  getDatabaseContext,
  getSyncMetadata,
  listSyncConflicts,
  resolveConflictKeepLocal,
  resolveConflictUseServer,
  type SyncConflictItem,
} from '../database';
import { runSyncCycle } from '../services/syncService';
import { generateUuid } from '../utils/id';
import { useActivities } from './ActivitiesContext';
import { useAppBootstrap } from './AppBootstrapContext';
import { useAuth } from './AuthContext';

interface SyncContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  conflicts: SyncConflictItem[];
  syncNow: () => Promise<void>;
  keepLocalConflict: (conflict: SyncConflictItem) => Promise<void>;
  useServerConflict: (conflict: SyncConflictItem) => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const {
    ready,
    userId,
    profile,
    pendingSyncCount,
    refresh: refreshBootstrap,
  } = useAppBootstrap();
  const { accessToken, refreshSessionIfNeeded } = useAuth();
  const { refreshAll: refreshActivities, rolloverCount } = useActivities();

  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflictItem[]>([]);

  const syncInFlightRef = useRef(false);
  const retryDelayMsRef = useRef(4000);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncErrorRef = useRef<string | null>(null);
  const lastRolloverRef = useRef(0);

  const loadLocalSyncState = useCallback(async () => {
    if (!ready || !userId) return;
    const { db } = await getDatabaseContext();
    const [meta, conflictItems] = await Promise.all([
      getSyncMetadata(db, userId),
      listSyncConflicts(db, userId),
    ]);
    setLastSyncedAt(meta?.lastSyncedAt ?? null);
    const err = meta?.lastSyncError ?? null;
    lastSyncErrorRef.current = err;
    setLastSyncError(err);
    setConflicts(conflictItems);
  }, [ready, userId]);

  useEffect(() => {
    void loadLocalSyncState();
  }, [loadLocalSyncState, pendingSyncCount]);

  const syncNow = useCallback(async () => {
    if (
      !ready ||
      !userId ||
      !accessToken ||
      !profile ||
      profile.isLocalOnly ||
      !isOnline ||
      syncInFlightRef.current
    ) {
      return;
    }

    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    syncInFlightRef.current = true;
    setIsSyncing(true);
    try {
      const { db } = await getDatabaseContext();
      const result = await runSyncCycle({
        db,
        userId,
        accessToken,
        refreshAccessToken: refreshSessionIfNeeded,
      });
      retryDelayMsRef.current = 4000;
      lastSyncErrorRef.current = null;
      setLastSyncedAt(result.serverTimestamp);
      setLastSyncError(null);
      await Promise.all([
        loadLocalSyncState(),
        refreshBootstrap(),
        refreshActivities(),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      lastSyncErrorRef.current = msg;
      setLastSyncError(msg);
      await loadLocalSyncState();

      // Exponential backoff retry (respecting 429 rate limits cleanly).
      const isRateLimited = msg.toLowerCase().includes('too many');
      const delay = isRateLimited
        ? Math.max(30000, retryDelayMsRef.current)
        : retryDelayMsRef.current;
      retryDelayMsRef.current = Math.min(120000, delay * 2);
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        void syncNow();
      }, delay);
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [
    accessToken,
    isOnline,
    loadLocalSyncState,
    profile,
    ready,
    refreshActivities,
    refreshBootstrap,
    refreshSessionIfNeeded,
    userId,
  ]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online =
        Boolean(state.isConnected) && state.isInternetReachable !== false;
      setIsOnline(online);
    });
    return () => {
      unsubscribe();
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncNow();
      }
    });
    return () => subscription.remove();
  }, [syncNow]);

  // Debounced auto-sync when online + authenticated + local outbox changes,
  // plus immediate upload at 12:00 AM midnight rollover.
  useEffect(() => {
    if (!isOnline || !accessToken || !profile || profile.isLocalOnly) {
      return;
    }
    const isRolloverTrigger = rolloverCount > lastRolloverRef.current;
    if (isRolloverTrigger) {
      lastRolloverRef.current = rolloverCount;
    } else if (
      lastSyncErrorRef.current ||
      (pendingSyncCount === 0 && lastSyncedAt !== null)
    ) {
      return;
    }

    const timer = setTimeout(
      () => {
        void syncNow();
      },
      isRolloverTrigger ? 150 : 900
    );
    return () => clearTimeout(timer);
  }, [
    accessToken,
    isOnline,
    lastSyncedAt,
    pendingSyncCount,
    profile,
    rolloverCount,
    syncNow,
  ]);

  const keepLocalConflict = useCallback(
    async (conflict: SyncConflictItem) => {
      if (!userId) return;
      const { db } = await getDatabaseContext();
      await resolveConflictKeepLocal(db, userId, conflict, generateUuid);
      await Promise.all([loadLocalSyncState(), refreshBootstrap()]);
      void syncNow();
    },
    [loadLocalSyncState, refreshBootstrap, syncNow, userId]
  );

  const useServerConflict = useCallback(
    async (conflict: SyncConflictItem) => {
      if (!userId) return;
      const { db } = await getDatabaseContext();
      await resolveConflictUseServer(db, userId, conflict);
      await Promise.all([
        loadLocalSyncState(),
        refreshBootstrap(),
        refreshActivities(),
      ]);
    },
    [loadLocalSyncState, refreshActivities, refreshBootstrap, userId]
  );

  const value = useMemo<SyncContextValue>(
    () => ({
      isOnline,
      isSyncing,
      lastSyncedAt,
      lastSyncError,
      conflicts,
      syncNow,
      keepLocalConflict,
      useServerConflict,
    }),
    [
      conflicts,
      isOnline,
      isSyncing,
      keepLocalConflict,
      lastSyncError,
      lastSyncedAt,
      syncNow,
      useServerConflict,
    ]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error('useSync must be used inside SyncProvider');
  }
  return ctx;
}
