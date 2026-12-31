import type { ResolutionStep } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';

interface ResolutionStepRow {
  id: string;
  user_id: string;
  resolution_id: string;
  title: string;
  target_label: string | null;
  is_completed: number;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapStepRow(row: ResolutionStepRow): ResolutionStep {
  return {
    id: row.id,
    userId: row.user_id,
    resolutionId: row.resolution_id,
    title: row.title,
    targetLabel: row.target_label,
    isCompleted: row.is_completed === 1,
    completedAt: row.completed_at,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listResolutionSteps(
  db: SQLiteExecutor,
  userId: string
): Promise<ResolutionStep[]> {
  const rows = await db.getAllAsync<ResolutionStepRow>(
    `SELECT * FROM resolution_steps
     WHERE user_id = ?
     ORDER BY sort_order ASC, created_at ASC`,
    userId
  );
  return rows.map(mapStepRow);
}

export async function createResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  input: {
    resolutionId: string;
    title: string;
    targetLabel?: string | null;
  },
  generateId: () => string
): Promise<ResolutionStep> {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Mini-task title is required');
  }
  const targetLabel = input.targetLabel?.trim()
    ? input.targetLabel.trim()
    : null;
  const now = new Date().toISOString();

  const countRow = await db.getFirstAsync<{ max_order: number | null }>(
    `SELECT MAX(sort_order) as max_order
     FROM resolution_steps
     WHERE user_id = ? AND resolution_id = ?`,
    userId,
    input.resolutionId
  );
  const sortOrder = (countRow?.max_order ?? -1) + 1;

  const step: ResolutionStep = {
    id: generateId(),
    userId,
    resolutionId: input.resolutionId,
    title,
    targetLabel,
    isCompleted: false,
    completedAt: null,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO resolution_steps (
        id, user_id, resolution_id, title, target_label,
        is_completed, completed_at, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)`,
      step.id,
      userId,
      step.resolutionId,
      step.title,
      step.targetLabel,
      step.sortOrder,
      now,
      now
    );
  });

  return step;
}

export async function toggleResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  stepId: string,
  isCompleted: boolean
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE resolution_steps
       SET is_completed = ?, completed_at = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      isCompleted ? 1 : 0,
      isCompleted ? now : null,
      now,
      stepId,
      userId
    );
  });
}

export async function deleteResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  stepId: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM resolution_steps WHERE id = ? AND user_id = ?',
      stepId,
      userId
    );
  });
}
