export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

export const INITIAL_PRAGMAS = [
  'PRAGMA journal_mode = WAL;',
  'PRAGMA foreign_keys = ON;',
];

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_offline_first_schema',
    statements: [
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );`,

      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        email TEXT,
        display_name TEXT NOT NULL,
        avatar_url TEXT,
        is_local_only INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,

      `CREATE TABLE IF NOT EXISTS user_settings (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL UNIQUE,
        theme_mode TEXT NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('light', 'dark', 'system')),
        week_starts_on INTEGER NOT NULL DEFAULT 1,
        daily_reminder_enabled INTEGER NOT NULL DEFAULT 0,
        daily_reminder_time TEXT,
        timezone TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        icon TEXT NOT NULL,
        is_default INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS activities (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        category_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
        tracking_type TEXT NOT NULL CHECK (tracking_type IN ('checkbox', 'quantity', 'duration', 'numeric', 'count')),
        target_value REAL NOT NULL DEFAULT 1,
        target_unit TEXT NOT NULL DEFAULT 'times',
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
        start_date TEXT NOT NULL,
        end_date TEXT,
        color TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      );`,

      `CREATE TABLE IF NOT EXISTS activity_schedules (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        activity_id TEXT NOT NULL,
        weekdays_json TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,7]',
        interval_count INTEGER NOT NULL DEFAULT 1,
        day_of_month INTEGER,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS activity_target_history (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        activity_id TEXT NOT NULL,
        target_value REAL NOT NULL,
        target_unit TEXT NOT NULL,
        effective_from TEXT NOT NULL,
        effective_to TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS activity_logs (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        activity_id TEXT NOT NULL,
        log_date TEXT NOT NULL,
        value REAL NOT NULL DEFAULT 0,
        target_value_snapshot REAL NOT NULL DEFAULT 1,
        target_unit_snapshot TEXT NOT NULL DEFAULT 'times',
        is_completed INTEGER NOT NULL DEFAULT 0,
        note TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      );`,

      `CREATE UNIQUE INDEX IF NOT EXISTS idx_activity_logs_unique_day
        ON activity_logs (activity_id, log_date)
        WHERE deleted_at IS NULL;`,

      `CREATE TABLE IF NOT EXISTS activity_log_revisions (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        activity_log_id TEXT NOT NULL,
        previous_value REAL NOT NULL,
        new_value REAL NOT NULL,
        previous_completed INTEGER NOT NULL,
        new_completed INTEGER NOT NULL,
        reason TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (activity_log_id) REFERENCES activity_logs(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS resolutions (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        target_date TEXT,
        target_value REAL NOT NULL DEFAULT 100,
        target_unit TEXT NOT NULL DEFAULT '%',
        current_value REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS resolution_activities (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        resolution_id TEXT NOT NULL,
        activity_id TEXT NOT NULL,
        weight REAL NOT NULL DEFAULT 1,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (resolution_id) REFERENCES resolutions(id) ON DELETE CASCADE,
        FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      );`,

      `CREATE UNIQUE INDEX IF NOT EXISTS idx_resolution_activities_unique
        ON resolution_activities (resolution_id, activity_id)
        WHERE deleted_at IS NULL;`,

      `CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        activity_id TEXT,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        time_of_day TEXT NOT NULL,
        weekdays_json TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,7]',
        enabled INTEGER NOT NULL DEFAULT 1,
        local_notification_id TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS sync_metadata (
        user_id TEXT PRIMARY KEY NOT NULL,
        last_synced_at TEXT,
        last_sync_attempt_at TEXT,
        last_sync_error TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,

      `CREATE TABLE IF NOT EXISTS sync_operations (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
        payload_json TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_flight', 'failed', 'completed')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,

      `CREATE INDEX IF NOT EXISTS idx_categories_user ON categories (user_id, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_activities_user_status ON activities (user_id, status, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_activity_schedules_activity ON activity_schedules (activity_id, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_activity_logs_user_date ON activity_logs (user_id, log_date, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_sync_operations_queue ON sync_operations (user_id, status, created_at);`,
    ],
  },
  {
    version: 2,
    name: 'add_accent_theme_preference',
    statements: [
      `ALTER TABLE user_settings ADD COLUMN accent_theme TEXT NOT NULL DEFAULT 'ocean';`,
    ],
  },
  {
    version: 3,
    name: 'add_rollover_tracking',
    statements: [
      `ALTER TABLE sync_metadata ADD COLUMN last_rollover_date TEXT;`,
    ],
  },
  {
    version: 4,
    name: 'add_log_explicit_flag',
    statements: [
      `ALTER TABLE activity_logs ADD COLUMN is_explicit INTEGER NOT NULL DEFAULT 1;`,
    ],
  },
  {
    version: 5,
    name: 'add_daily_checkins',
    statements: [
      `CREATE TABLE IF NOT EXISTS daily_checkins (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        checkin_date TEXT NOT NULL,
        mood TEXT NOT NULL CHECK (mood IN ('great', 'good', 'okay', 'low', 'rough')),
        energy INTEGER NOT NULL DEFAULT 3,
        note TEXT,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, checkin_date),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date
        ON daily_checkins (user_id, checkin_date);`,
    ],
  },
  {
    version: 6,
    name: 'add_rest_days_and_custom_accent',
    statements: [
      `ALTER TABLE user_settings ADD COLUMN custom_accent_hex TEXT;`,
      `CREATE TABLE IF NOT EXISTS scheduled_rest_days (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        rest_date TEXT NOT NULL,
        day_type TEXT NOT NULL CHECK (day_type IN ('rest', 'cheat')),
        note TEXT,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, rest_date),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_scheduled_rest_days_user_date
        ON scheduled_rest_days (user_id, rest_date);`,
    ],
  },
  {
    version: 7,
    name: 'add_resolution_steps',
    statements: [
      `CREATE TABLE IF NOT EXISTS resolution_steps (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        resolution_id TEXT NOT NULL,
        title TEXT NOT NULL,
        target_label TEXT,
        is_completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (resolution_id) REFERENCES resolutions(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_resolution_steps_resolution
        ON resolution_steps (user_id, resolution_id, sort_order);`,
    ],
  },
  {
    version: 8,
    name: 'upgrade_roadmap_tree_and_full_sync',
    statements: [
      `ALTER TABLE activity_logs ADD COLUMN roadmap_step_id TEXT;`,

      `CREATE TABLE IF NOT EXISTS resolution_phases (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        resolution_id TEXT NOT NULL,
        title TEXT NOT NULL,
        target_label TEXT,
        start_date TEXT,
        due_date TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (resolution_id) REFERENCES resolutions(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_resolution_phases_res
        ON resolution_phases (user_id, resolution_id, sort_order, deleted_at);`,

      `ALTER TABLE resolution_steps RENAME TO resolution_steps_v7;`,
      `CREATE TABLE resolution_steps (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        resolution_id TEXT NOT NULL,
        phase_id TEXT,
        title TEXT NOT NULL,
        target_label TEXT,
        mode TEXT NOT NULL DEFAULT 'checkbox' CHECK (mode IN ('numeric', 'checkbox')),
        target_value REAL NOT NULL DEFAULT 1,
        target_unit TEXT NOT NULL DEFAULT 'done',
        start_date TEXT,
        due_date TEXT,
        notes TEXT,
        resource_url TEXT,
        is_completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (resolution_id) REFERENCES resolutions(id) ON DELETE CASCADE,
        FOREIGN KEY (phase_id) REFERENCES resolution_phases(id) ON DELETE SET NULL
      );`,
      `INSERT INTO resolution_steps (
        id, user_id, resolution_id, phase_id, title, target_label,
        mode, target_value, target_unit, start_date, due_date, notes, resource_url,
        is_completed, completed_at, sort_order, version, created_at, updated_at, deleted_at, sync_status
      )
      SELECT
        id, user_id, resolution_id, NULL, title, target_label,
        'checkbox', 1, 'done', NULL, NULL, NULL, NULL,
        is_completed, completed_at, sort_order, 1, created_at, updated_at, NULL, 'pending'
      FROM resolution_steps_v7;`,
      `DROP TABLE resolution_steps_v7;`,
      `CREATE INDEX IF NOT EXISTS idx_resolution_steps_resolution
        ON resolution_steps (user_id, resolution_id, sort_order, deleted_at);`,
      `CREATE INDEX IF NOT EXISTS idx_resolution_steps_phase
        ON resolution_steps (user_id, phase_id, deleted_at);`,

      `ALTER TABLE scheduled_rest_days RENAME TO scheduled_rest_days_v6;`,
      `CREATE TABLE scheduled_rest_days (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        rest_date TEXT NOT NULL,
        day_type TEXT NOT NULL CHECK (day_type IN ('rest', 'cheat')),
        note TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'conflict')),
        UNIQUE(user_id, rest_date),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );`,
      `INSERT INTO scheduled_rest_days (
        id, user_id, rest_date, day_type, note,
        version, created_at, updated_at, deleted_at, sync_status
      )
      SELECT
        id, user_id, rest_date, day_type, note,
        1, updated_at, updated_at, NULL, 'pending'
      FROM scheduled_rest_days_v6;`,
      `DROP TABLE scheduled_rest_days_v6;`,
      `CREATE INDEX IF NOT EXISTS idx_scheduled_rest_days_user_date
        ON scheduled_rest_days (user_id, rest_date, deleted_at);`,
    ],
  },
];
