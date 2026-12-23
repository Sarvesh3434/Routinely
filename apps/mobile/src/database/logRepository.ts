import {
  recordProgressInputSchema,
  type ActivityLog,
  type ActivityLogRevision,
  type RecordProgressInput,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface ActivityLogRow {
  id: string;
  user_id: string;
  activity_id: string;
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

export async function recordActivityProgress(
  db: SQLiteExecutor,
  userId: string,
  rawInput: RecordProgressInput,
  generateId: () => string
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
          id, user_id, activity_id, log_date, value,
          target_value_snapshot, target_unit_snapshot, is_completed, note,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, 'pending')`,
        newLog.id,
        userId,
        newLog.activityId,
        newLog.logDate,
        newLog.value,
        newLog.targetValueSnapshot,
        newLog.targetUnitSnapshot,
        newLog.isCompleted ? 1 : 0,
        newLog.note,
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
  const updatedLog: ActivityLog = {
    ...mapLogRow(existingRow),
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
       SET value = ?, is_completed = ?, note = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      updatedLog.value,
      updatedLog.isCompleted ? 1 : 0,
      updatedLog.note,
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
