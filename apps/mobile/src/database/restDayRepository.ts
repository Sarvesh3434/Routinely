import type { RestDayType, ScheduledRestDay } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface RestDayRow {
  id: string;
  user_id: string;
  rest_date: string;
  day_type: RestDayType;
  note: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: ScheduledRestDay['syncStatus'];
}

function mapRestDayRow(row: RestDayRow): ScheduledRestDay {
  return {
    id: row.id,
    userId: row.user_id,
    restDate: row.rest_date,
    dayType: row.day_type,
    note: row.note,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

function fallbackGenerateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function listScheduledRestDays(
  db: SQLiteExecutor,
  userId: string
): Promise<ScheduledRestDay[]> {
  const rows = await db.getAllAsync<RestDayRow>(
    `SELECT * FROM scheduled_rest_days
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY rest_date ASC`,
    userId
  );
  return rows.map(mapRestDayRow);
}

export async function upsertScheduledRestDay(
  db: SQLiteExecutor,
  userId: string,
  input: {
    restDate: string;
    dayType: RestDayType;
    note?: string | null;
  },
  generateId: () => string
): Promise<ScheduledRestDay> {
  const now = new Date().toISOString();
  const note = input.note?.trim() ? input.note.trim() : null;

  const existing = await db.getFirstAsync<RestDayRow>(
    `SELECT * FROM scheduled_rest_days
     WHERE user_id = ? AND rest_date = ? LIMIT 1`,
    userId,
    input.restDate
  );

  const id = existing?.id ?? generateId();
  const nextVersion = existing ? existing.version + 1 : 1;
  const createdAt = existing?.created_at ?? now;
  const action = existing ? 'update' : 'create';

  const record: ScheduledRestDay = {
    id,
    userId,
    restDate: input.restDate,
    dayType: input.dayType,
    note,
    version: nextVersion,
    createdAt,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO scheduled_rest_days (
        id, user_id, rest_date, day_type, note,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pending')
      ON CONFLICT(user_id, rest_date) DO UPDATE SET
        day_type = excluded.day_type,
        note = excluded.note,
        version = excluded.version,
        updated_at = excluded.updated_at,
        deleted_at = NULL,
        sync_status = 'pending'`,
      id,
      userId,
      record.restDate,
      record.dayType,
      record.note,
      record.version,
      record.createdAt,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'scheduled_rest_days',
      entityId: id,
      action,
      payload: record,
      now,
      generateId,
    });
  });

  return record;
}

export async function deleteScheduledRestDay(
  db: SQLiteExecutor,
  userId: string,
  restDate: string,
  generateId: () => string = fallbackGenerateId
): Promise<void> {
  const existing = await db.getFirstAsync<RestDayRow>(
    `SELECT * FROM scheduled_rest_days
     WHERE user_id = ? AND rest_date = ? AND deleted_at IS NULL LIMIT 1`,
    userId,
    restDate
  );
  if (!existing) return;

  const now = new Date().toISOString();
  const nextVersion = existing.version + 1;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE scheduled_rest_days
       SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      existing.id,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'scheduled_rest_days',
      entityId: existing.id,
      action: 'delete',
      payload: { id: existing.id, version: nextVersion, deletedAt: now },
      now,
      generateId,
    });
  });
}
