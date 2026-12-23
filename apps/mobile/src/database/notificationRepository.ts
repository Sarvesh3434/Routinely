import {
  createNotificationRuleInputSchema,
  updateNotificationRuleInputSchema,
  type CreateNotificationRuleInput,
  type NotificationRule,
  type UpdateNotificationRuleInput,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface NotificationRow {
  id: string;
  user_id: string;
  activity_id: string | null;
  title: string;
  body: string;
  time_of_day: string;
  weekdays_json: string;
  enabled: number;
  local_notification_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: NotificationRule['syncStatus'];
}

function mapNotificationRow(row: NotificationRow): NotificationRule {
  let weekdays = [1, 2, 3, 4, 5, 6, 7];
  try {
    const parsed = JSON.parse(row.weekdays_json);
    if (Array.isArray(parsed)) weekdays = parsed;
  } catch {
    weekdays = [1, 2, 3, 4, 5, 6, 7];
  }
  return {
    id: row.id,
    userId: row.user_id,
    activityId: row.activity_id,
    title: row.title,
    body: row.body,
    timeOfDay: row.time_of_day,
    weekdays,
    enabled: row.enabled === 1,
    localNotificationId: row.local_notification_id,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function listNotificationRules(
  db: SQLiteExecutor,
  userId: string
): Promise<NotificationRule[]> {
  const rows = await db.getAllAsync<NotificationRow>(
    `SELECT * FROM notifications
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY time_of_day ASC, created_at DESC`,
    userId
  );
  return rows.map(mapNotificationRow);
}

export async function createNotificationRule(
  db: SQLiteExecutor,
  userId: string,
  rawInput: CreateNotificationRuleInput,
  generateId: () => string
): Promise<NotificationRule> {
  const input = createNotificationRuleInputSchema.parse(rawInput);
  const now = new Date().toISOString();
  const weekdays = [...new Set(input.weekdays)].sort((a, b) => a - b);

  const rule: NotificationRule = {
    id: generateId(),
    userId,
    activityId: input.activityId ?? null,
    title: input.title,
    body: input.body,
    timeOfDay: input.timeOfDay,
    weekdays,
    enabled: input.enabled,
    localNotificationId: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO notifications (
        id, user_id, activity_id, title, body, time_of_day, weekdays_json,
        enabled, local_notification_id, version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, ?, NULL, 'pending')`,
      rule.id,
      userId,
      rule.activityId,
      rule.title,
      rule.body,
      rule.timeOfDay,
      JSON.stringify(weekdays),
      rule.enabled ? 1 : 0,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'notifications',
      entityId: rule.id,
      action: 'create',
      payload: rule,
      now,
      generateId,
    });
  });

  return rule;
}

export async function updateNotificationRule(
  db: SQLiteExecutor,
  userId: string,
  ruleId: string,
  rawInput: UpdateNotificationRuleInput,
  generateId: () => string
): Promise<NotificationRule | null> {
  const input = updateNotificationRuleInputSchema.parse(rawInput);
  const existingRow = await db.getFirstAsync<NotificationRow>(
    `SELECT * FROM notifications
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    ruleId,
    userId
  );
  if (!existingRow) return null;

  const prev = mapNotificationRow(existingRow);
  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;
  const weekdays = input.weekdays
    ? [...new Set(input.weekdays)].sort((a, b) => a - b)
    : prev.weekdays;

  const updated: NotificationRule = {
    ...prev,
    title: input.title ?? prev.title,
    body: input.body ?? prev.body,
    timeOfDay: input.timeOfDay ?? prev.timeOfDay,
    weekdays,
    enabled: input.enabled !== undefined ? input.enabled : prev.enabled,
    version: nextVersion,
    updatedAt: now,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE notifications
       SET title = ?, body = ?, time_of_day = ?, weekdays_json = ?, enabled = ?,
           version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      updated.title,
      updated.body,
      updated.timeOfDay,
      JSON.stringify(weekdays),
      updated.enabled ? 1 : 0,
      nextVersion,
      now,
      ruleId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'notifications',
      entityId: ruleId,
      action: 'update',
      payload: updated,
      now,
      generateId,
    });
  });

  return updated;
}

export async function setLocalNotificationIds(
  db: SQLiteExecutor,
  userId: string,
  ruleId: string,
  localNotificationId: string | null
): Promise<void> {
  await db.runAsync(
    `UPDATE notifications
     SET local_notification_id = ?
     WHERE id = ? AND user_id = ?`,
    localNotificationId,
    ruleId,
    userId
  );
}

export async function softDeleteNotificationRule(
  db: SQLiteExecutor,
  userId: string,
  ruleId: string,
  generateId: () => string
): Promise<NotificationRule | null> {
  const existingRow = await db.getFirstAsync<NotificationRow>(
    `SELECT * FROM notifications
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    ruleId,
    userId
  );
  if (!existingRow) return null;

  const prev = mapNotificationRow(existingRow);
  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE notifications
       SET deleted_at = ?, enabled = 0, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      ruleId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'notifications',
      entityId: ruleId,
      action: 'delete',
      payload: { id: ruleId, deletedAt: now, version: nextVersion },
      now,
      generateId,
    });
  });

  return prev;
}
