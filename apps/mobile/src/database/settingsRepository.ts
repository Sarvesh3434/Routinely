import type {
  AccentTheme,
  ThemeMode,
  UserProfile,
  UserSettings,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface UserRow {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  is_local_only: number;
  created_at: string;
  updated_at: string;
}

interface UserSettingsRow {
  id: string;
  user_id: string;
  theme_mode: ThemeMode;
  accent_theme?: AccentTheme;
  custom_accent_hex?: string | null;
  week_starts_on: number;
  daily_reminder_enabled: number;
  daily_reminder_time: string | null;
  timezone: string;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: 'pending' | 'synced' | 'conflict';
}

function mapUserRow(row: UserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    isLocalOnly: row.is_local_only === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUserSettingsRow(row: UserSettingsRow): UserSettings {
  return {
    id: row.id,
    userId: row.user_id,
    themeMode: row.theme_mode,
    accentTheme: row.accent_theme ?? 'ocean',
    customAccentHex: row.custom_accent_hex ?? null,
    weekStartsOn: 1,
    dailyReminderEnabled: row.daily_reminder_enabled === 1,
    dailyReminderTime: row.daily_reminder_time,
    timezone: row.timezone,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function getUserProfile(
  db: SQLiteExecutor,
  userId: string
): Promise<UserProfile | null> {
  const row = await db.getFirstAsync<UserRow>(
    'SELECT * FROM users WHERE id = ? LIMIT 1',
    userId
  );
  return row ? mapUserRow(row) : null;
}

export async function getUserSettings(
  db: SQLiteExecutor,
  userId: string
): Promise<UserSettings | null> {
  const row = await db.getFirstAsync<UserSettingsRow>(
    'SELECT * FROM user_settings WHERE user_id = ? AND deleted_at IS NULL LIMIT 1',
    userId
  );
  return row ? mapUserSettingsRow(row) : null;
}

async function patchUserSettings(
  db: SQLiteExecutor,
  userId: string,
  patch: Partial<Pick<UserSettings, 'themeMode' | 'accentTheme' | 'customAccentHex'>>,
  generateId: () => string
): Promise<UserSettings | null> {
  const current = await getUserSettings(db, userId);
  if (!current) {
    return null;
  }

  const now = new Date().toISOString();
  const nextVersion = current.version + 1;
  const updatedPayload: UserSettings = {
    ...current,
    ...patch,
    version: nextVersion,
    updatedAt: now,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE user_settings
       SET theme_mode = ?, accent_theme = ?, custom_accent_hex = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      updatedPayload.themeMode,
      updatedPayload.accentTheme,
      updatedPayload.customAccentHex,
      nextVersion,
      now,
      current.id,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'user_settings',
      entityId: current.id,
      action: 'update',
      payload: updatedPayload,
      now,
      generateId,
    });
  });

  return updatedPayload;
}

export function updateThemeMode(
  db: SQLiteExecutor,
  userId: string,
  themeMode: ThemeMode,
  generateId: () => string
): Promise<UserSettings | null> {
  return patchUserSettings(db, userId, { themeMode }, generateId);
}

export function updateAccentTheme(
  db: SQLiteExecutor,
  userId: string,
  accentTheme: AccentTheme,
  generateId: () => string
): Promise<UserSettings | null> {
  return patchUserSettings(db, userId, { accentTheme }, generateId);
}

export async function updateDisplayName(
  db: SQLiteExecutor,
  userId: string,
  displayName: string
): Promise<void> {
  const trimmed = displayName.trim();
  if (!trimmed) return;
  await db.runAsync(
    `UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?`,
    trimmed,
    new Date().toISOString(),
    userId
  );
}

export async function getCustomAccentHex(
  db: SQLiteExecutor,
  userId: string
): Promise<string | null> {
  const row = await db.getFirstAsync<{ custom_accent_hex: string | null }>(
    `SELECT custom_accent_hex FROM user_settings
     WHERE user_id = ? AND deleted_at IS NULL LIMIT 1`,
    userId
  );
  return row?.custom_accent_hex ?? null;
}

export async function updateCustomAccentHex(
  db: SQLiteExecutor,
  userId: string,
  hex: string | null,
  generateId?: () => string
): Promise<void> {
  if (generateId) {
    await patchUserSettings(db, userId, { customAccentHex: hex }, generateId);
    return;
  }
  await db.runAsync(
    `UPDATE user_settings SET custom_accent_hex = ?, updated_at = ? WHERE user_id = ?`,
    hex,
    new Date().toISOString(),
    userId
  );
}
