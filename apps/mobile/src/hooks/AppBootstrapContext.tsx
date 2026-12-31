import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  AccentTheme,
  ThemeMode,
  UserProfile,
  UserSettings,
} from '@routinely/shared';
import {
  getCustomAccentHex,
  getDatabaseContext,
  getUserProfile,
  getUserSettings,
  updateAccentTheme,
  updateCustomAccentHex,
  updateDisplayName,
  updateThemeMode,
} from '../database';
import { generateUuid } from '../utils/id';

export interface AppBootstrapContextValue {
  ready: boolean;
  error: string | null;
  userId: string | null;
  profile: UserProfile | null;
  settings: UserSettings | null;
  customAccentHex: string | null;
  categoryCount: number;
  pendingSyncCount: number;
  refresh: () => Promise<void>;
  persistThemeMode: (mode: ThemeMode) => Promise<void>;
  persistAccentTheme: (accent: AccentTheme) => Promise<void>;
  persistCustomAccentHex: (hex: string | null) => Promise<void>;
  saveDisplayName: (name: string) => Promise<void>;
}

const AppBootstrapContext = createContext<AppBootstrapContextValue | null>(
  null
);

export function AppBootstrapProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [customAccentHex, setCustomAccentHex] = useState<string | null>(null);
  const [categoryCount, setCategoryCount] = useState(0);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const { db, activeUserId } = await getDatabaseContext();
      const [
        loadedProfile,
        loadedSettings,
        loadedCustomHex,
        categoryRow,
        syncRow,
      ] = await Promise.all([
        getUserProfile(db, activeUserId),
        getUserSettings(db, activeUserId),
        getCustomAccentHex(db, activeUserId),
        db.getFirstAsync<{ total: number }>(
          'SELECT COUNT(*) as total FROM categories WHERE user_id = ? AND deleted_at IS NULL',
          activeUserId
        ),
        db.getFirstAsync<{ total: number }>(
          `SELECT COUNT(*) as total FROM sync_operations
           WHERE user_id = ?
             AND (
               status = 'pending'
               OR (
                 status = 'failed'
                 AND retry_count < 5
                 AND (last_error IS NULL OR last_error NOT LIKE 'CONFLICT:%')
               )
             )`,
          activeUserId
        ),
      ]);

      setUserId(activeUserId);
      setProfile(loadedProfile);
      setSettings(loadedSettings);
      setCustomAccentHex(loadedCustomHex);
      setCategoryCount(categoryRow?.total ?? 0);
      setPendingSyncCount(syncRow?.total ?? 0);
      setError(null);
      setReady(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to initialize database'
      );
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const persistThemeMode = useCallback(
    async (mode: ThemeMode) => {
      if (!userId) return;
      const { db } = await getDatabaseContext();
      const updated = await updateThemeMode(db, userId, mode, generateUuid);
      if (updated) {
        const syncRow = await db.getFirstAsync<{ total: number }>(
          `SELECT COUNT(*) as total FROM sync_operations
           WHERE user_id = ?
             AND (
               status = 'pending'
               OR (
                 status = 'failed'
                 AND retry_count < 5
                 AND (last_error IS NULL OR last_error NOT LIKE 'CONFLICT:%')
               )
             )`,
          userId
        );
        setSettings(updated);
        setPendingSyncCount(syncRow?.total ?? pendingSyncCount);
      }
    },
    [pendingSyncCount, userId]
  );

  const persistAccentTheme = useCallback(
    async (accent: AccentTheme) => {
      if (!userId) return;
      const { db } = await getDatabaseContext();
      const updated = await updateAccentTheme(db, userId, accent, generateUuid);
      if (updated) {
        const syncRow = await db.getFirstAsync<{ total: number }>(
          `SELECT COUNT(*) as total FROM sync_operations
           WHERE user_id = ?
             AND (
               status = 'pending'
               OR (
                 status = 'failed'
                 AND retry_count < 5
                 AND (last_error IS NULL OR last_error NOT LIKE 'CONFLICT:%')
               )
             )`,
          userId
        );
        setSettings(updated);
        setPendingSyncCount(syncRow?.total ?? pendingSyncCount);
      }
    },
    [pendingSyncCount, userId]
  );

  const persistCustomAccentHex = useCallback(
    async (hex: string | null) => {
      if (!userId) return;
      const { db } = await getDatabaseContext();
      await updateCustomAccentHex(db, userId, hex, generateUuid);
      setCustomAccentHex(hex);
      await refresh();
    },
    [refresh, userId]
  );

  const saveDisplayName = useCallback(
    async (name: string) => {
      if (!userId) return;
      const { db } = await getDatabaseContext();
      await updateDisplayName(db, userId, name);
      await refresh();
    },
    [refresh, userId]
  );

  const value = useMemo<AppBootstrapContextValue>(
    () => ({
      ready,
      error,
      userId,
      profile,
      settings,
      customAccentHex,
      categoryCount,
      pendingSyncCount,
      refresh,
      persistThemeMode,
      persistAccentTheme,
      persistCustomAccentHex,
      saveDisplayName,
    }),
    [
      ready,
      error,
      userId,
      profile,
      settings,
      customAccentHex,
      categoryCount,
      pendingSyncCount,
      refresh,
      persistThemeMode,
      persistAccentTheme,
      persistCustomAccentHex,
      saveDisplayName,
    ]
  );

  return (
    <AppBootstrapContext.Provider value={value}>
      {children}
    </AppBootstrapContext.Provider>
  );
}

export function useAppBootstrap(): AppBootstrapContextValue {
  const ctx = useContext(AppBootstrapContext);
  if (!ctx) {
    throw new Error(
      'useAppBootstrap must be used inside AppBootstrapProvider'
    );
  }
  return ctx;
}
