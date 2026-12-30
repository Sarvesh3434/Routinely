import type { RestDayType, ScheduledRestDay } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';

interface RestDayRow {
  id: string;
  user_id: string;
  rest_date: string;
  day_type: RestDayType;
  note: string | null;
  updated_at: string;
}

function mapRestDayRow(row: RestDayRow): ScheduledRestDay {
  return {
    id: row.id,
    userId: row.user_id,
    restDate: row.rest_date,
    dayType: row.day_type,
    note: row.note,
    updatedAt: row.updated_at,
  };
}

export async function listScheduledRestDays(
  db: SQLiteExecutor,
  userId: string
): Promise<ScheduledRestDay[]> {
  const rows = await db.getAllAsync<RestDayRow>(
    `SELECT * FROM scheduled_rest_days
     WHERE user_id = ?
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

  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM scheduled_rest_days
     WHERE user_id = ? AND rest_date = ? LIMIT 1`,
    userId,
    input.restDate
  );

  const id = existing?.id ?? generateId();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO scheduled_rest_days (id, user_id, rest_date, day_type, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, rest_date) DO UPDATE SET
         day_type = excluded.day_type,
         note = excluded.note,
         updated_at = excluded.updated_at`,
      id,
      userId,
      input.restDate,
      input.dayType,
      note,
      now
    );
  });

  return {
    id,
    userId,
    restDate: input.restDate,
    dayType: input.dayType,
    note,
    updatedAt: now,
  };
}

export async function deleteScheduledRestDay(
  db: SQLiteExecutor,
  userId: string,
  restDate: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM scheduled_rest_days WHERE user_id = ? AND rest_date = ?',
      userId,
      restDate
    );
  });
}
