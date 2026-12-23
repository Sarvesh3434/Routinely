# Routinely Architecture

## 1. Monorepo Layout

- `apps/mobile` (`@routinely/mobile`): Expo SDK 58 / React Native app with Expo Router 5-tab navigation, `expo-sqlite` local database, `expo-secure-store` session token storage, `expo-notifications` offline reminders, and `@react-native-community/netinfo` connectivity tracking.
- `apps/server` (`@routinely/server`): Node.js + Express + TypeScript REST API using Prisma ORM + PostgreSQL.
- `packages/shared` (`@routinely/shared`): Shared TypeScript domain models, Zod validation schemas, period/scheduling math, streak/heatmap/analytics engine, and resolution progress calculators.
- `prisma/`: PostgreSQL Prisma schema and migrations.

## 2. Offline-First Data Flow

1. **Local-First Writes**: Every create, edit, log, status change, resolution update, or soft-delete writes to local SQLite inside a transaction (`PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`) and appends an idempotent entry to `sync_operations`.
2. **Auth & Isolation**:
   - First-time users start in `Local-Only Mode` without network access.
   - Connecting an account atomically binds local-only rows to the authenticated `user.id` inside a SQLite transaction.
   - Multiple accounts on one device remain strictly isolated by `user_id`, with JWT tokens stored solely in `expo-secure-store`.
3. **Sync Engine**:
   - Triggered automatically when `NetInfo` reports connectivity, on foreground resume, or manually in **Settings**.
   - **Push**: Operations are sent in causal dependency order (`SYNC_ENTITY_ORDER`) with client-generated UUID `idempotencyKey`s. Conflicts return `conflict` + `serverRecord` for explicit **Keep Mine / Use Cloud** resolution.
   - **Pull**: Fetches records updated after `sync_metadata.last_synced_at` (including `deletedAt` tombstones) without overwriting unsent local `pending` edits.

## 3. Historical Integrity

- `activity_target_history` stores effective-dated target changes so past completion percentages and heatmaps remain accurate.
- `activity_logs` records `target_value_snapshot` and `target_unit_snapshot`.
- Editing any existing log records an immutable entry in `activity_log_revisions`.
