import type { AuthUserDTO } from '@routinely/shared';
import { DEFAULT_CATEGORIES, type SQLiteExecutor } from './bootstrap';

const USER_OWNED_TABLES = [
  'user_settings',
  'categories',
  'activities',
  'activity_schedules',
  'activity_target_history',
  'activity_logs',
  'activity_log_revisions',
  'resolutions',
  'resolution_phases',
  'resolution_steps',
  'resolution_activities',
  'notifications',
  'scheduled_rest_days',
  'sync_metadata',
  'sync_operations',
] as const;

async function seedDefaultUserRows(
  db: SQLiteExecutor,
  user: AuthUserDTO,
  generateId: () => string
): Promise<void> {
  const now = new Date().toISOString();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  await db.runAsync(
    `INSERT INTO users (id, email, display_name, avatar_url, is_local_only, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, ?, ?)`,
    user.id,
    user.email,
    user.displayName,
    user.avatarUrl,
    user.createdAt || now,
    now
  );

  await db.runAsync(
    `INSERT INTO user_settings (
      id, user_id, theme_mode, week_starts_on, daily_reminder_enabled,
      daily_reminder_time, timezone, version, created_at, updated_at, deleted_at, sync_status
    ) VALUES (?, ?, 'system', 1, 0, NULL, ?, 1, ?, ?, NULL, 'pending')`,
    generateId(),
    user.id,
    timezone,
    now,
    now
  );

  await db.runAsync(
    `INSERT INTO sync_metadata (user_id, last_synced_at, last_sync_attempt_at, last_sync_error)
     VALUES (?, NULL, NULL, NULL)`,
    user.id
  );

  for (const cat of DEFAULT_CATEGORIES) {
    await db.runAsync(
      `INSERT INTO categories (
        id, user_id, name, color, icon, is_default, sort_order,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, 1, ?, 1, ?, ?, NULL, 'pending')`,
      generateId(),
      user.id,
      cat.name,
      cat.color,
      cat.icon,
      cat.sortOrder,
      now,
      now
    );
  }
}

/**
 * Connects an authenticated cloud account to the local SQLite store.
 * - If the current active workspace is `is_local_only = 1` and the cloud user
 *   does not yet have local rows, migrates all local-only records to `cloudUser.id`
 *   so offline data created before signing in is preserved.
 * - If another user already owns local records, keeps user data strictly isolated
 *   under each user's own `user_id`.
 */
export async function bindCloudAccountToLocalDb(
  db: SQLiteExecutor,
  currentActiveUserId: string,
  cloudUser: AuthUserDTO,
  generateId: () => string
): Promise<string> {
  const existingCloudUser = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM users WHERE id = ? LIMIT 1',
    cloudUser.id
  );

  if (existingCloudUser) {
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE users
       SET email = ?, display_name = ?, avatar_url = ?, is_local_only = 0, updated_at = ?
       WHERE id = ?`,
      cloudUser.email,
      cloudUser.displayName,
      cloudUser.avatarUrl,
      now,
      cloudUser.id
    );
    return cloudUser.id;
  }

  const currentUser = await db.getFirstAsync<{
    id: string;
    is_local_only: number;
  }>('SELECT id, is_local_only FROM users WHERE id = ? LIMIT 1', currentActiveUserId);

  if (currentUser && currentUser.is_local_only === 1) {
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      // Insert new cloud user row first so foreign keys stay satisfied during migration.
      await db.runAsync(
        `INSERT INTO users (id, email, display_name, avatar_url, is_local_only, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)`,
        cloudUser.id,
        cloudUser.email,
        cloudUser.displayName,
        cloudUser.avatarUrl,
        cloudUser.createdAt || now,
        now
      );

      for (const table of USER_OWNED_TABLES) {
        await db.runAsync(
          `UPDATE ${table} SET user_id = ? WHERE user_id = ?`,
          cloudUser.id,
          currentActiveUserId
        );
      }

      await db.runAsync('DELETE FROM users WHERE id = ?', currentActiveUserId);
    });

    return cloudUser.id;
  }

  await db.withTransactionAsync(async () => {
    await seedDefaultUserRows(db, cloudUser, generateId);
  });

  return cloudUser.id;
}

/**
 * Ensures a clean local-only workspace exists after logging out of a cloud account,
 * without exposing the signed-out user's data.
 */
export async function ensureLocalGuestWorkspace(
  db: SQLiteExecutor,
  generateId: () => string
): Promise<string> {
  const existingLocal = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM users WHERE is_local_only = 1 ORDER BY created_at ASC LIMIT 1'
  );
  if (existingLocal) {
    return existingLocal.id;
  }

  const now = new Date().toISOString();
  const guestId = generateId();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO users (id, email, display_name, avatar_url, is_local_only, created_at, updated_at)
       VALUES (?, NULL, 'Local User', NULL, 1, ?, ?)`,
      guestId,
      now,
      now
    );

    await db.runAsync(
      `INSERT INTO user_settings (
        id, user_id, theme_mode, week_starts_on, daily_reminder_enabled,
        daily_reminder_time, timezone, version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, 'system', 1, 0, NULL, ?, 1, ?, ?, NULL, 'pending')`,
      generateId(),
      guestId,
      timezone,
      now,
      now
    );

    await db.runAsync(
      `INSERT INTO sync_metadata (user_id, last_synced_at, last_sync_attempt_at, last_sync_error)
       VALUES (?, NULL, NULL, NULL)`,
      guestId
    );

    for (const cat of DEFAULT_CATEGORIES) {
      await db.runAsync(
        `INSERT INTO categories (
          id, user_id, name, color, icon, is_default, sort_order,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, 1, ?, 1, ?, ?, NULL, 'pending')`,
        generateId(),
        guestId,
        cat.name,
        cat.color,
        cat.icon,
        cat.sortOrder,
        now,
        now
      );
    }
  });

  return guestId;
}
