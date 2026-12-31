import type { ResolutionStep, RoadmapStepMode } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface ResolutionStepRow {
  id: string;
  user_id: string;
  resolution_id: string;
  phase_id: string | null;
  title: string;
  target_label: string | null;
  mode: RoadmapStepMode;
  target_value: number;
  target_unit: string;
  start_date: string | null;
  due_date: string | null;
  notes: string | null;
  resource_url: string | null;
  is_completed: number;
  completed_at: string | null;
  sort_order: number;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: ResolutionStep['syncStatus'];
}

function mapStepRow(row: ResolutionStepRow): ResolutionStep {
  return {
    id: row.id,
    userId: row.user_id,
    resolutionId: row.resolution_id,
    phaseId: row.phase_id,
    title: row.title,
    targetLabel: row.target_label,
    mode: row.mode === 'numeric' ? 'numeric' : 'checkbox',
    targetValue: row.target_value,
    targetUnit: row.target_unit,
    startDate: row.start_date,
    dueDate: row.due_date,
    notes: row.notes,
    resourceUrl: row.resource_url,
    isCompleted: row.is_completed === 1,
    completedAt: row.completed_at,
    sortOrder: row.sort_order,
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

export async function listResolutionSteps(
  db: SQLiteExecutor,
  userId: string
): Promise<ResolutionStep[]> {
  const rows = await db.getAllAsync<ResolutionStepRow>(
    `SELECT * FROM resolution_steps
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC, created_at ASC`,
    userId
  );
  return rows.map(mapStepRow);
}

export interface CreateResolutionStepInput {
  resolutionId: string;
  phaseId?: string | null;
  title: string;
  targetLabel?: string | null;
  mode?: RoadmapStepMode;
  targetValue?: number;
  targetUnit?: string;
  startDate?: string | null;
  dueDate?: string | null;
  notes?: string | null;
  resourceUrl?: string | null;
}

export async function createResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  input: CreateResolutionStepInput,
  generateId: () => string
): Promise<ResolutionStep> {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Mini-task title is required');
  }
  const mode: RoadmapStepMode = input.mode ?? 'numeric';
  const targetValue =
    mode === 'checkbox'
      ? Math.max(1, input.targetValue ?? 1)
      : Math.max(0.25, Number(input.targetValue ?? 5));
  const targetUnit =
    input.targetUnit?.trim() || (mode === 'checkbox' ? 'done' : 'hrs');
  const phaseId = input.phaseId ?? null;
  const now = new Date().toISOString();

  const countRow = phaseId
    ? await db.getFirstAsync<{ max_order: number | null }>(
        `SELECT MAX(sort_order) as max_order
         FROM resolution_steps
         WHERE user_id = ? AND resolution_id = ? AND phase_id = ? AND deleted_at IS NULL`,
        userId,
        input.resolutionId,
        phaseId
      )
    : await db.getFirstAsync<{ max_order: number | null }>(
        `SELECT MAX(sort_order) as max_order
         FROM resolution_steps
         WHERE user_id = ? AND resolution_id = ? AND phase_id IS NULL AND deleted_at IS NULL`,
        userId,
        input.resolutionId
      );

  const step: ResolutionStep = {
    id: generateId(),
    userId,
    resolutionId: input.resolutionId,
    phaseId,
    title,
    targetLabel: input.targetLabel?.trim() || null,
    mode,
    targetValue,
    targetUnit,
    startDate: input.startDate?.trim() || null,
    dueDate: input.dueDate?.trim() || null,
    notes: input.notes?.trim() || null,
    resourceUrl: input.resourceUrl?.trim() || null,
    isCompleted: false,
    completedAt: null,
    sortOrder: (countRow?.max_order ?? -1) + 1,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO resolution_steps (
        id, user_id, resolution_id, phase_id, title, target_label,
        mode, target_value, target_unit, start_date, due_date, notes, resource_url,
        is_completed, completed_at, sort_order, version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, 1, ?, ?, NULL, 'pending')`,
      step.id,
      userId,
      step.resolutionId,
      step.phaseId,
      step.title,
      step.targetLabel,
      step.mode,
      step.targetValue,
      step.targetUnit,
      step.startDate,
      step.dueDate,
      step.notes,
      step.resourceUrl,
      step.sortOrder,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolution_steps',
      entityId: step.id,
      action: 'create',
      payload: step,
      now,
      generateId,
    });
  });

  return step;
}

export async function updateResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  stepId: string,
  patch: Partial<
    Pick<
      ResolutionStep,
      | 'phaseId'
      | 'title'
      | 'targetLabel'
      | 'mode'
      | 'targetValue'
      | 'targetUnit'
      | 'startDate'
      | 'dueDate'
      | 'notes'
      | 'resourceUrl'
      | 'isCompleted'
      | 'sortOrder'
    >
  >,
  generateId: () => string = fallbackGenerateId
): Promise<ResolutionStep | null> {
  const row = await db.getFirstAsync<ResolutionStepRow>(
    `SELECT * FROM resolution_steps
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
    stepId,
    userId
  );
  if (!row) return null;

  const current = mapStepRow(row);
  const now = new Date().toISOString();
  const nextMode = patch.mode ?? current.mode;
  const nextTargetValue =
    patch.targetValue !== undefined
      ? Math.max(nextMode === 'checkbox' ? 1 : 0.25, patch.targetValue)
      : nextMode === 'checkbox'
        ? Math.max(1, current.targetValue)
        : current.targetValue;
  const nextIsCompleted =
    patch.isCompleted !== undefined ? patch.isCompleted : current.isCompleted;
  const nextCompletedAt =
    patch.isCompleted !== undefined
      ? patch.isCompleted
        ? current.completedAt ?? now
        : null
      : current.completedAt;

  const next: ResolutionStep = {
    ...current,
    phaseId: patch.phaseId !== undefined ? patch.phaseId : current.phaseId,
    title:
      patch.title !== undefined
        ? patch.title.trim() || current.title
        : current.title,
    targetLabel:
      patch.targetLabel !== undefined
        ? patch.targetLabel?.trim() || null
        : current.targetLabel,
    mode: nextMode,
    targetValue: nextTargetValue,
    targetUnit:
      patch.targetUnit !== undefined
        ? patch.targetUnit.trim() || (nextMode === 'checkbox' ? 'done' : 'hrs')
        : current.targetUnit,
    startDate:
      patch.startDate !== undefined
        ? patch.startDate?.trim() || null
        : current.startDate,
    dueDate:
      patch.dueDate !== undefined
        ? patch.dueDate?.trim() || null
        : current.dueDate,
    notes:
      patch.notes !== undefined ? patch.notes?.trim() || null : current.notes,
    resourceUrl:
      patch.resourceUrl !== undefined
        ? patch.resourceUrl?.trim() || null
        : current.resourceUrl,
    isCompleted: nextIsCompleted,
    completedAt: nextCompletedAt,
    sortOrder: patch.sortOrder !== undefined ? patch.sortOrder : current.sortOrder,
    version: current.version + 1,
    updatedAt: now,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE resolution_steps
       SET phase_id = ?, title = ?, target_label = ?, mode = ?, target_value = ?,
           target_unit = ?, start_date = ?, due_date = ?, notes = ?, resource_url = ?,
           is_completed = ?, completed_at = ?, sort_order = ?, version = ?,
           updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      next.phaseId,
      next.title,
      next.targetLabel,
      next.mode,
      next.targetValue,
      next.targetUnit,
      next.startDate,
      next.dueDate,
      next.notes,
      next.resourceUrl,
      next.isCompleted ? 1 : 0,
      next.completedAt,
      next.sortOrder,
      next.version,
      now,
      stepId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolution_steps',
      entityId: stepId,
      action: 'update',
      payload: next,
      now,
      generateId,
    });
  });

  return next;
}

export async function toggleResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  stepId: string,
  isCompleted: boolean,
  generateId: () => string = fallbackGenerateId
): Promise<void> {
  await updateResolutionStep(db, userId, stepId, { isCompleted }, generateId);
}

export async function deleteResolutionStep(
  db: SQLiteExecutor,
  userId: string,
  stepId: string,
  generateId: () => string = fallbackGenerateId
): Promise<void> {
  const row = await db.getFirstAsync<ResolutionStepRow>(
    `SELECT * FROM resolution_steps
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
    stepId,
    userId
  );
  if (!row) return;

  const now = new Date().toISOString();
  const nextVersion = row.version + 1;

  await db.withTransactionAsync(async () => {
    // Unlink any daily logs pinned to this step without deleting daily history.
    await db.runAsync(
      `UPDATE activity_logs SET roadmap_step_id = NULL WHERE user_id = ? AND roadmap_step_id = ?`,
      userId,
      stepId
    );

    await db.runAsync(
      `UPDATE resolution_steps
       SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      stepId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolution_steps',
      entityId: stepId,
      action: 'delete',
      payload: { id: stepId, version: nextVersion, deletedAt: now },
      now,
      generateId,
    });
  });
}

export async function reorderResolutionSteps(
  db: SQLiteExecutor,
  userId: string,
  orderedStepIds: string[],
  generateId: () => string
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (let idx = 0; idx < orderedStepIds.length; idx += 1) {
      const id = orderedStepIds[idx];
      const row = await db.getFirstAsync<ResolutionStepRow>(
        `SELECT * FROM resolution_steps
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
        id,
        userId
      );
      if (!row || row.sort_order === idx) continue;
      const next: ResolutionStep = {
        ...mapStepRow(row),
        sortOrder: idx,
        version: row.version + 1,
        updatedAt: now,
        syncStatus: 'pending',
      };
      await db.runAsync(
        `UPDATE resolution_steps
         SET sort_order = ?, version = ?, updated_at = ?, sync_status = 'pending'
         WHERE id = ? AND user_id = ?`,
        idx,
        next.version,
        now,
        id,
        userId
      );
      await enqueueSyncOperation(db, {
        userId,
        entityType: 'resolution_steps',
        entityId: id,
        action: 'update',
        payload: next,
        now,
        generateId,
      });
    }
  });
}
