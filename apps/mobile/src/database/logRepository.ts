import {
  addDays,
  isActivityScheduledOnDate,
  recordProgressInputSchema,
  type ActivityLog,
  type ActivityLogRevision,
  type RecordProgressInput,
} from '@routinely/shared';
import { listActivitiesWithSchedule } from './activityRepository';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface ActivityLogRow {
  id: string;
  user_id: string;
  activity_id: string;
  roadmap_step_id?: string | null;
  log_date: string;
  value: number;
  target_value_snapshot: number;
  target_unit_snapshot: string;
  is_completed: number;
  note: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: ActivityLog['syncStatus'];
}

interface RevisionRow {
  id: string;
  user_id: string;
  activity_log_id: string;
  previous_value: number;
  new_value: number;
  previous_completed: number;
  new_completed: number;
  reason: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: ActivityLog['syncStatus'];
}

function mapLogRow(row: ActivityLogRow): ActivityLog {
  return {
    id: row.id,
    userId: row.user_id,
    activityId: row.activity_id,
    roadmapStepId: row.roadmap_step_id ?? null,
    logDate: row.log_date,
    value: row.value,
    targetValueSnapshot: row.target_value_snapshot,
    targetUnitSnapshot: row.target_unit_snapshot,
    isCompleted: row.is_completed === 1,
    note: row.note,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

function mapRevisionRow(row: RevisionRow): ActivityLogRevision {
  return {
    id: row.id,
    userId: row.user_id,
    activityLogId: row.activity_log_id,
    previousValue: row.previous_value,
    newValue: row.new_value,
    previousCompleted: row.previous_completed === 1,
    newCompleted: row.new_completed === 1,
    reason: row.reason,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function listLogsInRange(
  db: SQLiteExecutor,
  userId: string,
  startDate: string,
  endDate: string
): Promise<ActivityLog[]> {
  const rows = await db.getAllAsync<ActivityLogRow>(
    `SELECT * FROM activity_logs
     WHERE user_id = ? AND deleted_at IS NULL
       AND log_date >= ? AND log_date <= ?
     ORDER BY log_date ASC`,
    userId,
    startDate,
    endDate
  );
  return rows.map(mapLogRow);
}

export async function listLogRevisions(
  db: SQLiteExecutor,
  userId: string,
  activityLogId: string
): Promise<ActivityLogRevision[]> {
  const rows = await db.getAllAsync<RevisionRow>(
    `SELECT * FROM activity_log_revisions
     WHERE user_id = ? AND activity_log_id = ? AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    userId,
    activityLogId
  );
  return rows.map(mapRevisionRow);
}

export async function listDraftLogIds(
  db: SQLiteExecutor,
  userId: string
): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM activity_logs
     WHERE user_id = ? AND deleted_at IS NULL AND is_explicit = 0 AND is_completed = 0`,
    userId
  );
  return new Set(rows.map((r) => r.id));
}

export async function recordActivityProgress(
  db: SQLiteExecutor,
  userId: string,
  rawInput: RecordProgressInput,
  generateId: () => string,
  options?: { isExplicit?: boolean }
): Promise<ActivityLog> {
  const input = recordProgressInputSchema.parse(rawInput);

  const activity = await db.getFirstAsync<{
    id: string;
    tracking_type: string;
    target_value: number;
    target_unit: string;
  }>(
    `SELECT id, tracking_type, target_value, target_unit
     FROM activities
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    input.activityId,
    userId
  );

  if (!activity) {
    throw new Error('Activity not found');
  }

  const effectiveTargetRow = await db.getFirstAsync<{
    target_value: number;
    target_unit: string;
  }>(
    `SELECT target_value, target_unit
     FROM activity_target_history
     WHERE activity_id = ? AND user_id = ? AND deleted_at IS NULL
       AND effective_from <= ?
       AND (effective_to IS NULL OR effective_to >= ?)
     ORDER BY effective_from DESC
     LIMIT 1`,
    input.activityId,
    userId,
    input.logDate,
    input.logDate
  );

  const targetSnapshot =
    activity.tracking_type === 'checkbox'
      ? 1
      : (effectiveTargetRow?.target_value ?? activity.target_value);
  const unitSnapshot =
    activity.tracking_type === 'checkbox'
      ? 'done'
      : (effectiveTargetRow?.target_unit ?? activity.target_unit);

  const normalizedValue =
    activity.tracking_type === 'checkbox' ? (input.value >= 1 ? 1 : 0) : input.value;
  const isCompleted = normalizedValue >= targetSnapshot;
  const effectiveExplicit =
    isCompleted || options?.isExplicit !== false ? 1 : 0;

  const existingRow = await db.getFirstAsync<ActivityLogRow>(
    `SELECT * FROM activity_logs
     WHERE activity_id = ? AND user_id = ? AND log_date = ? AND deleted_at IS NULL
     LIMIT 1`,
    input.activityId,
    userId,
    input.logDate
  );

  const now = new Date().toISOString();

  if (!existingRow) {
    const newLog: ActivityLog = {
      id: generateId(),
      userId,
      activityId: input.activityId,
      roadmapStepId: input.roadmapStepId ?? null,
      logDate: input.logDate,
      value: normalizedValue,
      targetValueSnapshot: targetSnapshot,
      targetUnitSnapshot: unitSnapshot,
      isCompleted,
      note: input.note ?? null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      syncStatus: 'pending',
    };

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO activity_logs (
          id, user_id, activity_id, roadmap_step_id, log_date, value,
          target_value_snapshot, target_unit_snapshot, is_completed, note,
          is_explicit, version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, 'pending')`,
        newLog.id,
        userId,
        newLog.activityId,
        newLog.roadmapStepId ?? null,
        newLog.logDate,
        newLog.value,
        newLog.targetValueSnapshot,
        newLog.targetUnitSnapshot,
        newLog.isCompleted ? 1 : 0,
        newLog.note,
        effectiveExplicit,
        now,
        now
      );

      await enqueueSyncOperation(db, {
        userId,
        entityType: 'activity_logs',
        entityId: newLog.id,
        action: 'create',
        payload: newLog,
        now,
        generateId,
      });
    });

    return newLog;
  }

  const nextVersion = existingRow.version + 1;
  const nextRoadmapStepId =
    input.roadmapStepId !== undefined
      ? input.roadmapStepId
      : (existingRow.roadmap_step_id ?? null);
  const updatedLog: ActivityLog = {
    ...mapLogRow(existingRow),
    roadmapStepId: nextRoadmapStepId,
    value: normalizedValue,
    isCompleted,
    note: input.note !== undefined ? input.note : existingRow.note,
    version: nextVersion,
    updatedAt: now,
    syncStatus: 'pending',
  };

  const revision: ActivityLogRevision = {
    id: generateId(),
    userId,
    activityLogId: existingRow.id,
    previousValue: existingRow.value,
    newValue: normalizedValue,
    previousCompleted: existingRow.is_completed === 1,
    newCompleted: isCompleted,
    reason: input.reason ?? null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE activity_logs
       SET roadmap_step_id = ?, value = ?, is_completed = ?, note = ?, is_explicit = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      updatedLog.roadmapStepId ?? null,
      updatedLog.value,
      updatedLog.isCompleted ? 1 : 0,
      updatedLog.note,
      effectiveExplicit,
      nextVersion,
      now,
      existingRow.id,
      userId
    );

    await db.runAsync(
      `INSERT INTO activity_log_revisions (
        id, user_id, activity_log_id, previous_value, new_value,
        previous_completed, new_completed, reason,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, 'pending')`,
      revision.id,
      userId,
      revision.activityLogId,
      revision.previousValue,
      revision.newValue,
      revision.previousCompleted ? 1 : 0,
      revision.newCompleted ? 1 : 0,
      revision.reason,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activity_logs',
      entityId: updatedLog.id,
      action: 'update',
      payload: updatedLog,
      now,
      generateId,
    });

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activity_log_revisions',
      entityId: revision.id,
      action: 'create',
      payload: revision,
      now,
      generateId,
    });
  });

  return updatedLog;
}

/**
 * Runs at 12:00 AM rollover (or when opening the app on a new calendar day):
 * preserves any partial Day-1 progress already logged (e.g. 8/10) and writes
 * editable 0-value baseline entries for any scheduled tasks without a log yet
 * so ended days are finalized and uploaded automatically without waiting for user action.
 */
export async function finalizeEndedDaysSnapshot(
  db: SQLiteExecutor,
  userId: string,
  currentTodayStr: string,
  generateId: () => string
): Promise<{ finalizedCount: number; didRollover: boolean }> {
  const meta = await db.getFirstAsync<{ last_rollover_date: string | null }>(
    'SELECT last_rollover_date FROM sync_metadata WHERE user_id = ? LIMIT 1',
    userId
  );

  const lastRolloverDate = meta?.last_rollover_date ?? null;
  if (!lastRolloverDate) {
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO sync_metadata (user_id, last_synced_at, last_sync_attempt_at, last_sync_error, last_rollover_date)
         VALUES (?, NULL, NULL, NULL, ?)
         ON CONFLICT(user_id) DO UPDATE SET last_rollover_date = excluded.last_rollover_date`,
        userId,
        currentTodayStr
      );
    });
    return { finalizedCount: 0, didRollover: false };
  }

  if (lastRolloverDate >= currentTodayStr) {
    return { finalizedCount: 0, didRollover: false };
  }

  const earliestAllowed = addDays(currentTodayStr, -7);
  let cursor =
    lastRolloverDate > earliestAllowed ? lastRolloverDate : earliestAllowed;
  const endedDates: string[] = [];
  while (cursor < currentTodayStr) {
    endedDates.push(cursor);
    cursor = addDays(cursor, 1);
  }

  if (endedDates.length === 0) {
    return { finalizedCount: 0, didRollover: false };
  }

  const items = await listActivitiesWithSchedule(db, userId);
  const now = new Date().toISOString();
  let finalizedCount = 0;

  await db.withTransactionAsync(async () => {
    for (const dateStr of endedDates) {
      for (const item of items) {
        if (item.activity.status !== 'active') continue;
        if (item.activity.createdAt.slice(0, 10) > dateStr) continue;
        if (!isActivityScheduledOnDate(item.activity, item.schedule, dateStr)) {
          continue;
        }

        const existing = await db.getFirstAsync<{ id: string }>(
          `SELECT id FROM activity_logs
           WHERE activity_id = ? AND user_id = ? AND log_date = ? AND deleted_at IS NULL
           LIMIT 1`,
          item.activity.id,
          userId,
          dateStr
        );
        if (existing) {
          continue;
        }

        const targetSnapshot =
          item.activity.trackingType === 'checkbox'
            ? 1
            : item.activity.targetValue;
        const unitSnapshot =
          item.activity.trackingType === 'checkbox'
            ? 'done'
            : item.activity.targetUnit;

        const autoLog: ActivityLog = {
          id: generateId(),
          userId,
          activityId: item.activity.id,
          logDate: dateStr,
          value: 0,
          targetValueSnapshot: targetSnapshot,
          targetUnitSnapshot: unitSnapshot,
          isCompleted: false,
          note: 'Auto-recorded at 12:00 AM rollover',
          version: 1,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          syncStatus: 'pending',
        };

        await db.runAsync(
          `INSERT INTO activity_logs (
            id, user_id, activity_id, log_date, value,
            target_value_snapshot, target_unit_snapshot, is_completed, note,
            version, created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, 0, ?, ?, 0, ?, 1, ?, ?, NULL, 'pending')`,
          autoLog.id,
          userId,
          autoLog.activityId,
          autoLog.logDate,
          autoLog.targetValueSnapshot,
          autoLog.targetUnitSnapshot,
          autoLog.note,
          now,
          now
        );

        await enqueueSyncOperation(db, {
          userId,
          entityType: 'activity_logs',
          entityId: autoLog.id,
          action: 'create',
          payload: autoLog,
          now,
          generateId,
        });

        finalizedCount += 1;
      }
    }

    await db.runAsync(
      `UPDATE activity_logs
       SET is_explicit = 1
       WHERE user_id = ? AND log_date < ? AND deleted_at IS NULL AND is_explicit = 0`,
      userId,
      currentTodayStr
    );

    await db.runAsync(
      `UPDATE sync_metadata SET last_rollover_date = ? WHERE user_id = ?`,
      currentTodayStr,
      userId
    );
  });

  return { finalizedCount, didRollover: true };
}
