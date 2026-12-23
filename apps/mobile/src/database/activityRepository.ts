import {
  addDays,
  createActivityInputSchema,
  toLocalDateString,
  updateActivityInputSchema,
  type Activity,
  type ActivitySchedule,
  type ActivityStatus,
  type ActivityTargetHistory,
  type CreateActivityInput,
  type UpdateActivityInput,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface ActivityRow {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  frequency: Activity['frequency'];
  tracking_type: Activity['trackingType'];
  target_value: number;
  target_unit: string;
  status: ActivityStatus;
  start_date: string;
  end_date: string | null;
  color: string | null;
  sort_order: number;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: Activity['syncStatus'];
}

interface ScheduleRow {
  id: string;
  user_id: string;
  activity_id: string;
  weekdays_json: string;
  interval_count: number;
  day_of_month: number | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: Activity['syncStatus'];
}

interface TargetHistoryRow {
  id: string;
  user_id: string;
  activity_id: string;
  target_value: number;
  target_unit: string;
  effective_from: string;
  effective_to: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: Activity['syncStatus'];
}

export interface ActivityWithSchedule {
  activity: Activity;
  schedule: ActivitySchedule | null;
}

function mapActivityRow(row: ActivityRow): Activity {
  return {
    id: row.id,
    userId: row.user_id,
    categoryId: row.category_id,
    title: row.title,
    description: row.description,
    frequency: row.frequency,
    trackingType: row.tracking_type,
    targetValue: row.target_value,
    targetUnit: row.target_unit,
    status: row.status,
    startDate: row.start_date,
    endDate: row.end_date,
    color: row.color,
    sortOrder: row.sort_order,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

function mapScheduleRow(row: ScheduleRow): ActivitySchedule {
  let weekdays: number[] = [1, 2, 3, 4, 5, 6, 7];
  try {
    const parsed = JSON.parse(row.weekdays_json);
    if (Array.isArray(parsed)) {
      weekdays = parsed;
    }
  } catch {
    weekdays = [1, 2, 3, 4, 5, 6, 7];
  }
  return {
    id: row.id,
    userId: row.user_id,
    activityId: row.activity_id,
    weekdays,
    intervalCount: row.interval_count,
    dayOfMonth: row.day_of_month,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

function mapTargetHistoryRow(row: TargetHistoryRow): ActivityTargetHistory {
  return {
    id: row.id,
    userId: row.user_id,
    activityId: row.activity_id,
    targetValue: row.target_value,
    targetUnit: row.target_unit,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function listActivitiesWithSchedule(
  db: SQLiteExecutor,
  userId: string,
  options?: { status?: ActivityStatus }
): Promise<ActivityWithSchedule[]> {
  const activityRows = options?.status
    ? await db.getAllAsync<ActivityRow>(
        `SELECT * FROM activities
         WHERE user_id = ? AND deleted_at IS NULL AND status = ?
         ORDER BY sort_order ASC, created_at DESC`,
        userId,
        options.status
      )
    : await db.getAllAsync<ActivityRow>(
        `SELECT * FROM activities
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at DESC`,
        userId
      );

  const scheduleRows = await db.getAllAsync<ScheduleRow>(
    `SELECT * FROM activity_schedules
     WHERE user_id = ? AND deleted_at IS NULL`,
    userId
  );

  const scheduleByActivityId = new Map<string, ActivitySchedule>();
  for (const row of scheduleRows) {
    scheduleByActivityId.set(row.activity_id, mapScheduleRow(row));
  }

  return activityRows.map((row) => ({
    activity: mapActivityRow(row),
    schedule: scheduleByActivityId.get(row.id) ?? null,
  }));
}

export async function getActivityWithScheduleById(
  db: SQLiteExecutor,
  userId: string,
  activityId: string
): Promise<ActivityWithSchedule | null> {
  const row = await db.getFirstAsync<ActivityRow>(
    `SELECT * FROM activities
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    activityId,
    userId
  );
  if (!row) return null;

  const scheduleRow = await db.getFirstAsync<ScheduleRow>(
    `SELECT * FROM activity_schedules
     WHERE activity_id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    activityId,
    userId
  );

  return {
    activity: mapActivityRow(row),
    schedule: scheduleRow ? mapScheduleRow(scheduleRow) : null,
  };
}

export async function listTargetHistory(
  db: SQLiteExecutor,
  userId: string,
  activityId: string
): Promise<ActivityTargetHistory[]> {
  const rows = await db.getAllAsync<TargetHistoryRow>(
    `SELECT * FROM activity_target_history
     WHERE user_id = ? AND activity_id = ? AND deleted_at IS NULL
     ORDER BY effective_from ASC, created_at ASC`,
    userId,
    activityId
  );
  return rows.map(mapTargetHistoryRow);
}

export async function createActivity(
  db: SQLiteExecutor,
  userId: string,
  rawInput: CreateActivityInput,
  generateId: () => string
): Promise<ActivityWithSchedule> {
  const input = createActivityInputSchema.parse(rawInput);
  const now = new Date().toISOString();
  const activityId = generateId();
  const scheduleId = generateId();
  const historyId = generateId();

  const normalizedTargetValue =
    input.trackingType === 'checkbox' ? 1 : input.targetValue;
  const normalizedTargetUnit =
    input.trackingType === 'checkbox' ? 'done' : input.targetUnit;
  const weekdays = input.weekdays?.length
    ? [...new Set(input.weekdays)].sort((a, b) => a - b)
    : [1, 2, 3, 4, 5, 6, 7];

  const maxSortRow = await db.getFirstAsync<{ max_sort: number | null }>(
    'SELECT MAX(sort_order) as max_sort FROM activities WHERE user_id = ? AND deleted_at IS NULL',
    userId
  );
  const sortOrder = (maxSortRow?.max_sort ?? 0) + 1;

  const activity: Activity = {
    id: activityId,
    userId,
    categoryId: input.categoryId ?? null,
    title: input.title,
    description: input.description ?? null,
    frequency: input.frequency,
    trackingType: input.trackingType,
    targetValue: normalizedTargetValue,
    targetUnit: normalizedTargetUnit,
    status: 'active',
    startDate: input.startDate,
    endDate: input.endDate ?? null,
    color: input.color ?? null,
    sortOrder,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  const schedule: ActivitySchedule = {
    id: scheduleId,
    userId,
    activityId,
    weekdays,
    intervalCount: 1,
    dayOfMonth: input.dayOfMonth ?? null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  const targetHistory: ActivityTargetHistory = {
    id: historyId,
    userId,
    activityId,
    targetValue: normalizedTargetValue,
    targetUnit: normalizedTargetUnit,
    effectiveFrom: input.startDate,
    effectiveTo: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO activities (
        id, user_id, category_id, title, description, frequency, tracking_type,
        target_value, target_unit, status, start_date, end_date, color, sort_order,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, 1, ?, ?, NULL, 'pending')`,
      activity.id,
      userId,
      activity.categoryId,
      activity.title,
      activity.description,
      activity.frequency,
      activity.trackingType,
      activity.targetValue,
      activity.targetUnit,
      activity.startDate,
      activity.endDate,
      activity.color,
      activity.sortOrder,
      now,
      now
    );

    await db.runAsync(
      `INSERT INTO activity_schedules (
        id, user_id, activity_id, weekdays_json, interval_count, day_of_month,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, 1, ?, 1, ?, ?, NULL, 'pending')`,
      schedule.id,
      userId,
      activityId,
      JSON.stringify(weekdays),
      schedule.dayOfMonth,
      now,
      now
    );

    await db.runAsync(
      `INSERT INTO activity_target_history (
        id, user_id, activity_id, target_value, target_unit, effective_from, effective_to,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, ?, NULL, 'pending')`,
      targetHistory.id,
      userId,
      activityId,
      targetHistory.targetValue,
      targetHistory.targetUnit,
      targetHistory.effectiveFrom,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activities',
      entityId: activity.id,
      action: 'create',
      payload: activity,
      now,
      generateId,
    });
    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activity_schedules',
      entityId: schedule.id,
      action: 'create',
      payload: schedule,
      now,
      generateId,
    });
    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activity_target_history',
      entityId: targetHistory.id,
      action: 'create',
      payload: targetHistory,
      now,
      generateId,
    });
  });

  return { activity, schedule };
}

export async function updateActivity(
  db: SQLiteExecutor,
  userId: string,
  activityId: string,
  rawInput: UpdateActivityInput,
  generateId: () => string,
  effectiveDateStr: string = toLocalDateString(new Date())
): Promise<ActivityWithSchedule | null> {
  const input = updateActivityInputSchema.parse(rawInput);
  const existing = await getActivityWithScheduleById(db, userId, activityId);
  if (!existing) return null;

  const prev = existing.activity;
  const nextTrackingType = input.trackingType ?? prev.trackingType;
  const nextTargetValue =
    nextTrackingType === 'checkbox'
      ? 1
      : (input.targetValue ?? prev.targetValue);
  const nextTargetUnit =
    nextTrackingType === 'checkbox'
      ? 'done'
      : (input.targetUnit ?? prev.targetUnit);
  const nextStartDate = input.startDate ?? prev.startDate;
  const nextEndDate =
    input.endDate !== undefined ? input.endDate : prev.endDate;

  if (nextEndDate && nextEndDate < nextStartDate) {
    throw new Error('End date must be on or after start date');
  }

  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;

  const updatedActivity: Activity = {
    ...prev,
    title: input.title ?? prev.title,
    description:
      input.description !== undefined ? input.description : prev.description,
    categoryId:
      input.categoryId !== undefined ? input.categoryId : prev.categoryId,
    frequency: input.frequency ?? prev.frequency,
    trackingType: nextTrackingType,
    targetValue: nextTargetValue,
    targetUnit: nextTargetUnit,
    status: input.status ?? prev.status,
    startDate: nextStartDate,
    endDate: nextEndDate,
    color: input.color !== undefined ? input.color : prev.color,
    version: nextVersion,
    updatedAt: now,
    syncStatus: 'pending',
  };

  let updatedSchedule = existing.schedule;
  const scheduleChanged =
    input.weekdays !== undefined || input.dayOfMonth !== undefined;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE activities SET
        category_id = ?, title = ?, description = ?, frequency = ?, tracking_type = ?,
        target_value = ?, target_unit = ?, status = ?, start_date = ?, end_date = ?,
        color = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      updatedActivity.categoryId,
      updatedActivity.title,
      updatedActivity.description,
      updatedActivity.frequency,
      updatedActivity.trackingType,
      updatedActivity.targetValue,
      updatedActivity.targetUnit,
      updatedActivity.status,
      updatedActivity.startDate,
      updatedActivity.endDate,
      updatedActivity.color,
      nextVersion,
      now,
      activityId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activities',
      entityId: activityId,
      action: 'update',
      payload: updatedActivity,
      now,
      generateId,
    });

    if (scheduleChanged && existing.schedule) {
      const nextWeekdays = input.weekdays?.length
        ? [...new Set(input.weekdays)].sort((a, b) => a - b)
        : existing.schedule.weekdays;
      const nextDayOfMonth =
        input.dayOfMonth !== undefined
          ? input.dayOfMonth
          : existing.schedule.dayOfMonth;
      const nextSchedVersion = existing.schedule.version + 1;

      updatedSchedule = {
        ...existing.schedule,
        weekdays: nextWeekdays,
        dayOfMonth: nextDayOfMonth,
        version: nextSchedVersion,
        updatedAt: now,
        syncStatus: 'pending',
      };

      await db.runAsync(
        `UPDATE activity_schedules
         SET weekdays_json = ?, day_of_month = ?, version = ?, updated_at = ?, sync_status = 'pending'
         WHERE id = ? AND user_id = ?`,
        JSON.stringify(nextWeekdays),
        nextDayOfMonth,
        nextSchedVersion,
        now,
        existing.schedule.id,
        userId
      );

      await enqueueSyncOperation(db, {
        userId,
        entityType: 'activity_schedules',
        entityId: existing.schedule.id,
        action: 'update',
        payload: updatedSchedule,
        now,
        generateId,
      });
    }

    const targetChanged =
      nextTargetValue !== prev.targetValue || nextTargetUnit !== prev.targetUnit;

    if (targetChanged) {
      const activeHistory = await db.getFirstAsync<TargetHistoryRow>(
        `SELECT * FROM activity_target_history
         WHERE activity_id = ? AND user_id = ? AND deleted_at IS NULL AND effective_to IS NULL
         ORDER BY effective_from DESC LIMIT 1`,
        activityId,
        userId
      );

      if (activeHistory && activeHistory.effective_from === effectiveDateStr) {
        const nextHistVersion = activeHistory.version + 1;
        await db.runAsync(
          `UPDATE activity_target_history
           SET target_value = ?, target_unit = ?, version = ?, updated_at = ?, sync_status = 'pending'
           WHERE id = ? AND user_id = ?`,
          nextTargetValue,
          nextTargetUnit,
          nextHistVersion,
          now,
          activeHistory.id,
          userId
        );
        await enqueueSyncOperation(db, {
          userId,
          entityType: 'activity_target_history',
          entityId: activeHistory.id,
          action: 'update',
          payload: {
            ...mapTargetHistoryRow(activeHistory),
            targetValue: nextTargetValue,
            targetUnit: nextTargetUnit,
            version: nextHistVersion,
            updatedAt: now,
            syncStatus: 'pending',
          },
          now,
          generateId,
        });
      } else {
        if (activeHistory) {
          const closedTo = addDays(effectiveDateStr, -1);
          const closedVersion = activeHistory.version + 1;
          await db.runAsync(
            `UPDATE activity_target_history
             SET effective_to = ?, version = ?, updated_at = ?, sync_status = 'pending'
             WHERE id = ? AND user_id = ?`,
            closedTo,
            closedVersion,
            now,
            activeHistory.id,
            userId
          );
          await enqueueSyncOperation(db, {
            userId,
            entityType: 'activity_target_history',
            entityId: activeHistory.id,
            action: 'update',
            payload: {
              ...mapTargetHistoryRow(activeHistory),
              effectiveTo: closedTo,
              version: closedVersion,
              updatedAt: now,
              syncStatus: 'pending',
            },
            now,
            generateId,
          });
        }

        const newHistory: ActivityTargetHistory = {
          id: generateId(),
          userId,
          activityId,
          targetValue: nextTargetValue,
          targetUnit: nextTargetUnit,
          effectiveFrom: effectiveDateStr,
          effectiveTo: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          syncStatus: 'pending',
        };

        await db.runAsync(
          `INSERT INTO activity_target_history (
            id, user_id, activity_id, target_value, target_unit, effective_from, effective_to,
            version, created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, ?, NULL, 'pending')`,
          newHistory.id,
          userId,
          activityId,
          newHistory.targetValue,
          newHistory.targetUnit,
          newHistory.effectiveFrom,
          now,
          now
        );
        await enqueueSyncOperation(db, {
          userId,
          entityType: 'activity_target_history',
          entityId: newHistory.id,
          action: 'create',
          payload: newHistory,
          now,
          generateId,
        });
      }
    }
  });

  return { activity: updatedActivity, schedule: updatedSchedule };
}

export async function setActivityStatus(
  db: SQLiteExecutor,
  userId: string,
  activityId: string,
  status: ActivityStatus,
  generateId: () => string
): Promise<ActivityWithSchedule | null> {
  return updateActivity(db, userId, activityId, { status }, generateId);
}

export async function softDeleteActivity(
  db: SQLiteExecutor,
  userId: string,
  activityId: string,
  generateId: () => string
): Promise<boolean> {
  const existing = await getActivityWithScheduleById(db, userId, activityId);
  if (!existing) return false;

  const now = new Date().toISOString();
  const nextVersion = existing.activity.version + 1;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE activities
       SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      activityId,
      userId
    );

    await db.runAsync(
      `UPDATE activity_schedules
       SET deleted_at = ?, version = version + 1, updated_at = ?, sync_status = 'pending'
       WHERE activity_id = ? AND user_id = ? AND deleted_at IS NULL`,
      now,
      now,
      activityId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'activities',
      entityId: activityId,
      action: 'delete',
      payload: { id: activityId, deletedAt: now, version: nextVersion },
      now,
      generateId,
    });
  });

  return true;
}
