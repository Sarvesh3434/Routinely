import type { DailyCheckIn, DailyMood } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';

interface CheckInRow {
  id: string;
  user_id: string;
  checkin_date: string;
  mood: DailyMood;
  energy: number;
  note: string | null;
  updated_at: string;
}

function mapCheckInRow(row: CheckInRow): DailyCheckIn {
  return {
    id: row.id,
    userId: row.user_id,
    checkInDate: row.checkin_date,
    mood: row.mood,
    energy: row.energy,
    note: row.note,
    updatedAt: row.updated_at,
  };
}

export async function listDailyCheckIns(
  db: SQLiteExecutor,
  userId: string
): Promise<DailyCheckIn[]> {
  const rows = await db.getAllAsync<CheckInRow>(
    `SELECT * FROM daily_checkins
     WHERE user_id = ?
     ORDER BY checkin_date DESC`,
    userId
  );
  return rows.map(mapCheckInRow);
}

export async function upsertDailyCheckIn(
  db: SQLiteExecutor,
  userId: string,
  input: {
    checkInDate: string;
    mood: DailyMood;
    energy?: number;
    note?: string | null;
  },
  generateId: () => string
): Promise<DailyCheckIn> {
  const now = new Date().toISOString();
  const energy = Math.max(1, Math.min(5, Math.round(input.energy ?? 3)));
  const note = input.note === undefined ? null : input.note;

  const existing = await db.getFirstAsync<{ id: string; note: string | null }>(
    `SELECT id, note FROM daily_checkins
     WHERE user_id = ? AND checkin_date = ? LIMIT 1`,
    userId,
    input.checkInDate
  );

  const id = existing?.id ?? generateId();
  const resolvedNote = input.note === undefined ? (existing?.note ?? null) : note;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO daily_checkins (id, user_id, checkin_date, mood, energy, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, checkin_date) DO UPDATE SET
         mood = excluded.mood,
         energy = excluded.energy,
         note = excluded.note,
         updated_at = excluded.updated_at`,
      id,
      userId,
      input.checkInDate,
      input.mood,
      energy,
      resolvedNote,
      now
    );
  });

  return {
    id,
    userId,
    checkInDate: input.checkInDate,
    mood: input.mood,
    energy,
    note: resolvedNote,
    updatedAt: now,
  };
}
