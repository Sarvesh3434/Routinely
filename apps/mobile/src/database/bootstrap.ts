import { INITIAL_PRAGMAS, MIGRATIONS } from './schema';

export interface SQLiteExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(
    source: string,
    ...params: (string | number | null)[]
  ): Promise<{ changes: number; lastInsertRowId: number }>;
  getFirstAsync<T>(
    source: string,
    ...params: (string | number | null)[]
  ): Promise<T | null>;
  getAllAsync<T>(
    source: string,
    ...params: (string | number | null)[]
  ): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface DefaultCategorySeed {
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  { name: 'Health & Fitness', color: '#2EA043', icon: 'heart-pulse', sortOrder: 1 },
  { name: 'Learning', color: '#0969DA', icon: 'book-open', sortOrder: 2 },
  { name: 'Deep Work', color: '#8250DF', icon: 'laptop', sortOrder: 3 },
  { name: 'Mindfulness', color: '#1B7C83', icon: 'sparkles', sortOrder: 4 },
  { name: 'Personal Projects', color: '#BF8700', icon: 'rocket', sortOrder: 5 },
  { name: 'Finance', color: '#CF222E', icon: 'wallet', sortOrder: 6 },
];

export async function runMigrations(db: SQLiteExecutor): Promise<void> {
  for (const pragma of INITIAL_PRAGMAS) {
    await db.execAsync(pragma);
  }

  // Ensure schema_migrations exists before querying applied versions.
  await db.execAsync(MIGRATIONS[0].statements[0]);

  const appliedRows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations'
  );
  const appliedVersions = new Set(appliedRows.map((row) => row.version));

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    await db.withTransactionAsync(async () => {
      for (const statement of migration.statements) {
        await db.execAsync(statement);
      }
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        migration.version,
        migration.name,
        new Date().toISOString()
      );
    });
  }
}

export async function bootstrapLocalWorkspace(
  db: SQLiteExecutor,
  generateId: () => string
): Promise<string> {
  const existingUser = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM users ORDER BY created_at ASC LIMIT 1'
  );

  if (existingUser) {
    return existingUser.id;
  }

  const now = new Date().toISOString();
  const userId = generateId();
  const settingsId = generateId();
  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO users (id, email, display_name, avatar_url, is_local_only, created_at, updated_at)
       VALUES (?, NULL, ?, NULL, 1, ?, ?)`,
      userId,
      'Local User',
      now,
      now
    );

    await db.runAsync(
      `INSERT INTO user_settings (
        id, user_id, theme_mode, week_starts_on, daily_reminder_enabled,
        daily_reminder_time, timezone, version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, 'system', 1, 0, NULL, ?, 1, ?, ?, NULL, 'pending')`,
      settingsId,
      userId,
      timezone,
      now,
      now
    );

    await db.runAsync(
      `INSERT INTO sync_metadata (user_id, last_synced_at, last_sync_attempt_at, last_sync_error)
       VALUES (?, NULL, NULL, NULL)`,
      userId
    );

    for (const cat of DEFAULT_CATEGORIES) {
      await db.runAsync(
        `INSERT INTO categories (
          id, user_id, name, color, icon, is_default, sort_order,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, 1, ?, 1, ?, ?, NULL, 'pending')`,
        generateId(),
        userId,
        cat.name,
        cat.color,
        cat.icon,
        cat.sortOrder,
        now,
        now
      );
    }
  });

  return userId;
}
