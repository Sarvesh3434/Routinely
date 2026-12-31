import {
  SYNC_ENTITY_ORDER,
  type SyncEntityType,
  type SyncPushOperationInput,
  type SyncPushResultItem,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface SyncOpRow {
  id: string;
  user_id: string;
  entity_type: SyncEntityType;
  entity_id: string;
  action: 'create' | 'update' | 'delete';
  payload_json: string;
  idempotency_key: string;
  retry_count: number;
  last_error: string | null;
  status: 'pending' | 'in_flight' | 'failed' | 'completed';
  created_at: string;
  updated_at: string;
}

export interface SyncMetadataState {
  userId: string;
  lastSyncedAt: string | null;
  lastSyncAttemptAt: string | null;
  lastSyncError: string | null;
}

export interface SyncConflictItem {
  operationId: string;
  entityType: SyncEntityType;
  entityId: string;
  serverVersion: number;
  serverRecord: Record<string, unknown>;
  reason: string;
}

const ORDER_INDEX = new Map<string, number>(
  SYNC_ENTITY_ORDER.map((name, idx) => [name, idx])
);

export async function getSyncMetadata(
  db: SQLiteExecutor,
  userId: string
): Promise<SyncMetadataState | null> {
  const row = await db.getFirstAsync<{
    user_id: string;
    last_synced_at: string | null;
    last_sync_attempt_at: string | null;
    last_sync_error: string | null;
  }>('SELECT * FROM sync_metadata WHERE user_id = ? LIMIT 1', userId);

  if (!row) return null;
  return {
    userId: row.user_id,
    lastSyncedAt: row.last_synced_at,
    lastSyncAttemptAt: row.last_sync_attempt_at,
    lastSyncError: row.last_sync_error,
  };
}

export async function listPendingSyncOperations(
  db: SQLiteExecutor,
  userId: string,
  limit = 100
): Promise<SyncPushOperationInput[]> {
  const rows = await db.getAllAsync<SyncOpRow>(
    `SELECT * FROM sync_operations
     WHERE user_id = ?
       AND (
         status = 'pending'
         OR (
           status = 'failed'
           AND retry_count < 5
           AND (last_error IS NULL OR last_error NOT LIKE 'CONFLICT:%')
         )
       )
     ORDER BY created_at ASC
     LIMIT ?`,
    userId,
    limit
  );

  rows.sort((a, b) => {
    const orderDiff =
      (ORDER_INDEX.get(a.entity_type) ?? 99) -
      (ORDER_INDEX.get(b.entity_type) ?? 99);
    if (orderDiff !== 0) return orderDiff;
    return a.created_at.localeCompare(b.created_at);
  });

  return rows.map((row) => ({
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    action: row.action,
    payload: JSON.parse(row.payload_json) as Record<string, unknown>,
    idempotencyKey: row.idempotency_key,
    createdAt: row.created_at,
  }));
}

export async function listSyncConflicts(
  db: SQLiteExecutor,
  userId: string
): Promise<SyncConflictItem[]> {
  const rows = await db.getAllAsync<SyncOpRow>(
    `SELECT * FROM sync_operations
     WHERE user_id = ? AND status = 'failed' AND last_error LIKE 'CONFLICT:%'
     ORDER BY updated_at DESC`,
    userId
  );

  const items: SyncConflictItem[] = [];
  for (const row of rows) {
    if (!row.last_error) continue;
    try {
      const parsed = JSON.parse(
        row.last_error.slice('CONFLICT:'.length)
      ) as {
        serverVersion: number;
        serverRecord: Record<string, unknown>;
        reason: string;
      };
      items.push({
        operationId: row.id,
        entityType: row.entity_type,
        entityId: row.entity_id,
        serverVersion: parsed.serverVersion,
        serverRecord: parsed.serverRecord,
        reason: parsed.reason,
      });
    } catch {
      // Skip malformed conflict metadata
    }
  }
  return items;
}

export async function recordSyncPushResults(
  db: SQLiteExecutor,
  userId: string,
  results: SyncPushResultItem[]
): Promise<void> {
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const item of results) {
      if (item.status === 'applied' || item.status === 'duplicate') {
        await db.runAsync(
          `UPDATE sync_operations
           SET status = 'completed', last_error = NULL, updated_at = ?
           WHERE id = ? AND user_id = ?`,
          now,
          item.operationId,
          userId
        );
        await db.runAsync(
          `UPDATE ${item.entityType}
           SET sync_status = 'synced'
           WHERE id = ? AND user_id = ? AND sync_status = 'pending'`,
          item.entityId,
          userId
        );
      } else if (item.status === 'conflict') {
        const encoded =
          'CONFLICT:' +
          JSON.stringify({
            serverVersion: item.serverVersion ?? 1,
            serverRecord: item.serverRecord ?? {},
            reason: item.reason ?? 'Version conflict with server record',
          });
        await db.runAsync(
          `UPDATE sync_operations
           SET status = 'failed', last_error = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`,
          encoded,
          now,
          item.operationId,
          userId
        );
        await db.runAsync(
          `UPDATE ${item.entityType}
           SET sync_status = 'conflict'
           WHERE id = ? AND user_id = ?`,
          item.entityId,
          userId
        );
      } else {
        await db.runAsync(
          `UPDATE sync_operations
           SET status = 'failed', retry_count = retry_count + 1, last_error = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`,
          item.reason ?? 'Operation rejected by server',
          now,
          item.operationId,
          userId
        );
      }
    }
  });
}

export async function recordSyncFailure(
  db: SQLiteExecutor,
  userId: string,
  operationIds: string[],
  errorMessage: string
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const opId of operationIds) {
      await db.runAsync(
        `UPDATE sync_operations
         SET status = 'failed', retry_count = retry_count + 1, last_error = ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND status != 'completed'`,
        errorMessage,
        now,
        opId,
        userId
      );
    }
    await db.runAsync(
      `UPDATE sync_metadata
       SET last_sync_attempt_at = ?, last_sync_error = ?
       WHERE user_id = ?`,
      now,
      errorMessage,
      userId
    );
  });
}

export async function applyPulledChanges(
  db: SQLiteExecutor,
  userId: string,
  changes: Record<SyncEntityType, Record<string, unknown>[]>,
  serverTimestamp: string
): Promise<void> {
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const entityType of SYNC_ENTITY_ORDER) {
      const records = changes[entityType] ?? [];
      for (const rec of records) {
        const id = String(rec.id);
        const existing = await db.getFirstAsync<{
          version: number;
          sync_status: string;
        }>(
          `SELECT version, sync_status FROM ${entityType} WHERE id = ? AND user_id = ? LIMIT 1`,
          id,
          userId
        );

        // Preserve dirty local rows rather than silently overwriting them.
        if (existing && existing.sync_status !== 'synced') {
          continue;
        }

        await upsertPulledRecord(db, userId, entityType, rec);
      }
    }

    await db.runAsync(
      `UPDATE sync_metadata
       SET last_synced_at = ?, last_sync_attempt_at = ?, last_sync_error = NULL
       WHERE user_id = ?`,
      serverTimestamp,
      now,
      userId
    );
  });
}

async function upsertPulledRecord(
  db: SQLiteExecutor,
  userId: string,
  entityType: SyncEntityType,
  r: Record<string, unknown>
): Promise<void> {
  const id = String(r.id);
  const version = Number(r.version ?? 1);
  const createdAt = String(r.createdAt ?? new Date().toISOString());
  const updatedAt = String(r.updatedAt ?? new Date().toISOString());
  const deletedAt = typeof r.deletedAt === 'string' ? r.deletedAt : null;

  switch (entityType) {
    case 'user_settings':
      await db.runAsync(
        `INSERT INTO user_settings (
          id, user_id, theme_mode, accent_theme, custom_accent_hex, week_starts_on, daily_reminder_enabled,
          daily_reminder_time, timezone, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(user_id) DO UPDATE SET
          theme_mode = excluded.theme_mode,
          accent_theme = excluded.accent_theme,
          custom_accent_hex = excluded.custom_accent_hex,
          week_starts_on = excluded.week_starts_on,
          daily_reminder_enabled = excluded.daily_reminder_enabled,
          daily_reminder_time = excluded.daily_reminder_time,
          timezone = excluded.timezone,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.themeMode ?? 'system'),
        String(r.accentTheme ?? 'ocean'),
        typeof r.customAccentHex === 'string' ? r.customAccentHex : null,
        Number(r.weekStartsOn ?? 1),
        r.dailyReminderEnabled ? 1 : 0,
        typeof r.dailyReminderTime === 'string' ? r.dailyReminderTime : null,
        String(r.timezone ?? 'UTC'),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'categories':
      await db.runAsync(
        `INSERT INTO categories (
          id, user_id, name, color, icon, is_default, sort_order,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          color = excluded.color,
          icon = excluded.icon,
          sort_order = excluded.sort_order,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.name ?? 'Category'),
        String(r.color ?? '#2EA043'),
        String(r.icon ?? 'tag'),
        r.isDefault ? 1 : 0,
        Number(r.sortOrder ?? 0),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'activities':
      await db.runAsync(
        `INSERT INTO activities (
          id, user_id, category_id, title, description, frequency, tracking_type,
          target_value, target_unit, status, start_date, end_date, color, sort_order,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          category_id = excluded.category_id,
          title = excluded.title,
          description = excluded.description,
          frequency = excluded.frequency,
          tracking_type = excluded.tracking_type,
          target_value = excluded.target_value,
          target_unit = excluded.target_unit,
          status = excluded.status,
          start_date = excluded.start_date,
          end_date = excluded.end_date,
          color = excluded.color,
          sort_order = excluded.sort_order,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        typeof r.categoryId === 'string' ? r.categoryId : null,
        String(r.title ?? 'Activity'),
        typeof r.description === 'string' ? r.description : null,
        String(r.frequency ?? 'daily'),
        String(r.trackingType ?? 'checkbox'),
        Number(r.targetValue ?? 1),
        String(r.targetUnit ?? 'times'),
        String(r.status ?? 'active'),
        String(r.startDate ?? '2026-01-01'),
        typeof r.endDate === 'string' ? r.endDate : null,
        typeof r.color === 'string' ? r.color : null,
        Number(r.sortOrder ?? 0),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'activity_schedules': {
      const weekdaysJson = Array.isArray(r.weekdays)
        ? JSON.stringify(r.weekdays)
        : String(r.weekdaysJson ?? '[1,2,3,4,5,6,7]');
      await db.runAsync(
        `INSERT INTO activity_schedules (
          id, user_id, activity_id, weekdays_json, interval_count, day_of_month,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          weekdays_json = excluded.weekdays_json,
          interval_count = excluded.interval_count,
          day_of_month = excluded.day_of_month,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.activityId),
        weekdaysJson,
        Number(r.intervalCount ?? 1),
        typeof r.dayOfMonth === 'number' ? r.dayOfMonth : null,
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;
    }

    case 'activity_target_history':
      await db.runAsync(
        `INSERT INTO activity_target_history (
          id, user_id, activity_id, target_value, target_unit, effective_from, effective_to,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          target_value = excluded.target_value,
          target_unit = excluded.target_unit,
          effective_from = excluded.effective_from,
          effective_to = excluded.effective_to,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.activityId),
        Number(r.targetValue ?? 1),
        String(r.targetUnit ?? 'times'),
        String(r.effectiveFrom),
        typeof r.effectiveTo === 'string' ? r.effectiveTo : null,
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'activity_logs':
      await db.runAsync(
        `INSERT INTO activity_logs (
          id, user_id, activity_id, roadmap_step_id, log_date, value, target_value_snapshot,
          target_unit_snapshot, is_completed, note, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          roadmap_step_id = excluded.roadmap_step_id,
          value = excluded.value,
          is_completed = excluded.is_completed,
          note = excluded.note,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.activityId),
        typeof r.roadmapStepId === 'string' ? r.roadmapStepId : null,
        String(r.logDate),
        Number(r.value ?? 0),
        Number(r.targetValueSnapshot ?? 1),
        String(r.targetUnitSnapshot ?? 'times'),
        r.isCompleted ? 1 : 0,
        typeof r.note === 'string' ? r.note : null,
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'activity_log_revisions':
      await db.runAsync(
        `INSERT OR IGNORE INTO activity_log_revisions (
          id, user_id, activity_log_id, previous_value, new_value,
          previous_completed, new_completed, reason, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
        id,
        userId,
        String(r.activityLogId),
        Number(r.previousValue ?? 0),
        Number(r.newValue ?? 0),
        r.previousCompleted ? 1 : 0,
        r.newCompleted ? 1 : 0,
        typeof r.reason === 'string' ? r.reason : null,
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'resolutions':
      await db.runAsync(
        `INSERT INTO resolutions (
          id, user_id, title, description, target_date, target_value, target_unit,
          current_value, status, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          description = excluded.description,
          target_date = excluded.target_date,
          target_value = excluded.target_value,
          target_unit = excluded.target_unit,
          current_value = excluded.current_value,
          status = excluded.status,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.title ?? 'Resolution'),
        typeof r.description === 'string' ? r.description : null,
        typeof r.targetDate === 'string' ? r.targetDate : null,
        Number(r.targetValue ?? 100),
        String(r.targetUnit ?? '%'),
        Number(r.currentValue ?? 0),
        String(r.status ?? 'active'),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'resolution_phases':
      await db.runAsync(
        `INSERT INTO resolution_phases (
          id, user_id, resolution_id, title, target_label, start_date, due_date,
          sort_order, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          target_label = excluded.target_label,
          start_date = excluded.start_date,
          due_date = excluded.due_date,
          sort_order = excluded.sort_order,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.resolutionId),
        String(r.title ?? 'Phase'),
        typeof r.targetLabel === 'string' ? r.targetLabel : null,
        typeof r.startDate === 'string' ? r.startDate : null,
        typeof r.dueDate === 'string' ? r.dueDate : null,
        Number(r.sortOrder ?? 0),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'resolution_steps':
      await db.runAsync(
        `INSERT INTO resolution_steps (
          id, user_id, resolution_id, phase_id, title, target_label,
          mode, target_value, target_unit, start_date, due_date, notes, resource_url,
          is_completed, completed_at, sort_order, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          phase_id = excluded.phase_id,
          title = excluded.title,
          target_label = excluded.target_label,
          mode = excluded.mode,
          target_value = excluded.target_value,
          target_unit = excluded.target_unit,
          start_date = excluded.start_date,
          due_date = excluded.due_date,
          notes = excluded.notes,
          resource_url = excluded.resource_url,
          is_completed = excluded.is_completed,
          completed_at = excluded.completed_at,
          sort_order = excluded.sort_order,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.resolutionId),
        typeof r.phaseId === 'string' ? r.phaseId : null,
        String(r.title ?? 'Step'),
        typeof r.targetLabel === 'string' ? r.targetLabel : null,
        r.mode === 'checkbox' ? 'checkbox' : 'numeric',
        Number(r.targetValue ?? 1),
        String(r.targetUnit ?? 'hrs'),
        typeof r.startDate === 'string' ? r.startDate : null,
        typeof r.dueDate === 'string' ? r.dueDate : null,
        typeof r.notes === 'string' ? r.notes : null,
        typeof r.resourceUrl === 'string' ? r.resourceUrl : null,
        r.isCompleted ? 1 : 0,
        typeof r.completedAt === 'string' ? r.completedAt : null,
        Number(r.sortOrder ?? 0),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'scheduled_rest_days':
      await db.runAsync(
        `INSERT INTO scheduled_rest_days (
          id, user_id, rest_date, day_type, note,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(user_id, rest_date) DO UPDATE SET
          day_type = excluded.day_type,
          note = excluded.note,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.restDate),
        r.dayType === 'cheat' ? 'cheat' : 'rest',
        typeof r.note === 'string' ? r.note : null,
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'resolution_activities':
      await db.runAsync(
        `INSERT INTO resolution_activities (
          id, user_id, resolution_id, activity_id, weight,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          weight = excluded.weight,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        String(r.resolutionId),
        String(r.activityId),
        Number(r.weight ?? 1),
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;

    case 'notifications': {
      const weekdaysJson = Array.isArray(r.weekdays)
        ? JSON.stringify(r.weekdays)
        : String(r.weekdaysJson ?? '[1,2,3,4,5,6,7]');
      await db.runAsync(
        `INSERT INTO notifications (
          id, user_id, activity_id, title, body, time_of_day, weekdays_json,
          enabled, local_notification_id, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, 'synced')
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          body = excluded.body,
          time_of_day = excluded.time_of_day,
          weekdays_json = excluded.weekdays_json,
          enabled = excluded.enabled,
          version = excluded.version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          sync_status = 'synced'`,
        id,
        userId,
        typeof r.activityId === 'string' ? r.activityId : null,
        String(r.title ?? 'Reminder'),
        String(r.body ?? ''),
        String(r.timeOfDay ?? '09:00'),
        weekdaysJson,
        r.enabled ? 1 : 0,
        version,
        createdAt,
        updatedAt,
        deletedAt
      );
      break;
    }
  }
}

export async function resolveConflictUseServer(
  db: SQLiteExecutor,
  userId: string,
  conflict: SyncConflictItem
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await upsertPulledRecord(
      db,
      userId,
      conflict.entityType,
      conflict.serverRecord
    );
    await db.runAsync(
      `UPDATE sync_operations
       SET status = 'completed', last_error = NULL, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      now,
      conflict.operationId,
      userId
    );
  });
}

export async function resolveConflictKeepLocal(
  db: SQLiteExecutor,
  userId: string,
  conflict: SyncConflictItem,
  generateId: () => string
): Promise<void> {
  const now = new Date().toISOString();
  const nextVersion = conflict.serverVersion + 1;

  await db.withTransactionAsync(async () => {
    const opRow = await db.getFirstAsync<SyncOpRow>(
      'SELECT * FROM sync_operations WHERE id = ? AND user_id = ? LIMIT 1',
      conflict.operationId,
      userId
    );
    if (!opRow) return;

    const payload = JSON.parse(opRow.payload_json) as Record<string, unknown>;
    const updatedPayload = {
      ...payload,
      version: nextVersion,
      updatedAt: now,
    };

    await db.runAsync(
      `UPDATE ${conflict.entityType}
       SET version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      nextVersion,
      now,
      conflict.entityId,
      userId
    );

    await db.runAsync(
      `UPDATE sync_operations
       SET status = 'completed', last_error = NULL, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      now,
      conflict.operationId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: conflict.entityType,
      entityId: conflict.entityId,
      action: opRow.action === 'create' ? 'update' : opRow.action,
      payload: updatedPayload,
      now,
      generateId,
    });
  });
}
