import type { ResolutionPhase } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface ResolutionPhaseRow {
  id: string;
  user_id: string;
  resolution_id: string;
  title: string;
  target_label: string | null;
  start_date: string | null;
  due_date: string | null;
  sort_order: number;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: ResolutionPhase['syncStatus'];
}

function mapPhaseRow(row: ResolutionPhaseRow): ResolutionPhase {
  return {
    id: row.id,
    userId: row.user_id,
    resolutionId: row.resolution_id,
    title: row.title,
    targetLabel: row.target_label,
    startDate: row.start_date,
    dueDate: row.due_date,
    sortOrder: row.sort_order,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function listResolutionPhases(
  db: SQLiteExecutor,
  userId: string
): Promise<ResolutionPhase[]> {
  const rows = await db.getAllAsync<ResolutionPhaseRow>(
    `SELECT * FROM resolution_phases
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC, created_at ASC`,
    userId
  );
  return rows.map(mapPhaseRow);
}

export async function createResolutionPhase(
  db: SQLiteExecutor,
  userId: string,
  input: {
    resolutionId: string;
    title: string;
    targetLabel?: string | null;
    startDate?: string | null;
    dueDate?: string | null;
  },
  generateId: () => string
): Promise<ResolutionPhase> {
  const title = input.title.trim();
  if (!title) throw new Error('Phase title is required');
  const now = new Date().toISOString();
  const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
    `SELECT MAX(sort_order) as max_order
     FROM resolution_phases
     WHERE user_id = ? AND resolution_id = ? AND deleted_at IS NULL`,
    userId,
    input.resolutionId
  );

  const phase: ResolutionPhase = {
    id: generateId(),
    userId,
    resolutionId: input.resolutionId,
    title,
    targetLabel: input.targetLabel?.trim() || null,
    startDate: input.startDate?.trim() || null,
    dueDate: input.dueDate?.trim() || null,
    sortOrder: (maxRow?.max_order ?? -1) + 1,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO resolution_phases (
        id, user_id, resolution_id, title, target_label, start_date, due_date,
        sort_order, version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, 'pending')`,
      phase.id,
      userId,
      phase.resolutionId,
      phase.title,
      phase.targetLabel,
      phase.startDate,
      phase.dueDate,
      phase.sortOrder,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolution_phases',
      entityId: phase.id,
      action: 'create',
      payload: phase,
      now,
      generateId,
    });
  });

  return phase;
}

export async function updateResolutionPhase(
  db: SQLiteExecutor,
  userId: string,
  phaseId: string,
  patch: Partial<
    Pick<
      ResolutionPhase,
      'title' | 'targetLabel' | 'startDate' | 'dueDate' | 'sortOrder'
    >
  >,
  generateId: () => string
): Promise<ResolutionPhase | null> {
  const row = await db.getFirstAsync<ResolutionPhaseRow>(
    `SELECT * FROM resolution_phases
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
    phaseId,
    userId
  );
  if (!row) return null;

  const current = mapPhaseRow(row);
  const now = new Date().toISOString();
  const next: ResolutionPhase = {
    ...current,
    title: patch.title !== undefined ? patch.title.trim() || current.title : current.title,
    targetLabel:
      patch.targetLabel !== undefined
        ? patch.targetLabel?.trim() || null
        : current.targetLabel,
    startDate:
      patch.startDate !== undefined
        ? patch.startDate?.trim() || null
        : current.startDate,
    dueDate:
      patch.dueDate !== undefined ? patch.dueDate?.trim() || null : current.dueDate,
    sortOrder: patch.sortOrder !== undefined ? patch.sortOrder : current.sortOrder,
    version: current.version + 1,
    updatedAt: now,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE resolution_phases
       SET title = ?, target_label = ?, start_date = ?, due_date = ?,
           sort_order = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      next.title,
      next.targetLabel,
      next.startDate,
      next.dueDate,
      next.sortOrder,
      next.version,
      now,
      phaseId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolution_phases',
      entityId: phaseId,
      action: 'update',
      payload: next,
      now,
      generateId,
    });
  });

  return next;
}

export async function softDeleteResolutionPhase(
  db: SQLiteExecutor,
  userId: string,
  phaseId: string,
  generateId: () => string
): Promise<boolean> {
  const row = await db.getFirstAsync<ResolutionPhaseRow>(
    `SELECT * FROM resolution_phases
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
    phaseId,
    userId
  );
  if (!row) return false;

  const now = new Date().toISOString();
  const nextVersion = row.version + 1;

  await db.withTransactionAsync(async () => {
    // Safely unlink child steps so no mini-tasks or daily logs are lost.
    const childSteps = await db.getAllAsync<{
      id: string;
      version: number;
      resolution_id: string;
      title: string;
      target_label: string | null;
      mode: 'numeric' | 'checkbox';
      target_value: number;
      target_unit: string;
      start_date: string | null;
      due_date: string | null;
      notes: string | null;
      resource_url: string | null;
      is_completed: number;
      completed_at: string | null;
      sort_order: number;
      created_at: string;
    }>(
      `SELECT * FROM resolution_steps
       WHERE user_id = ? AND phase_id = ? AND deleted_at IS NULL`,
      userId,
      phaseId
    );

    for (const s of childSteps) {
      const sv = s.version + 1;
      await db.runAsync(
        `UPDATE resolution_steps
         SET phase_id = NULL, version = ?, updated_at = ?, sync_status = 'pending'
         WHERE id = ? AND user_id = ?`,
        sv,
        now,
        s.id,
        userId
      );
      await enqueueSyncOperation(db, {
        userId,
        entityType: 'resolution_steps',
        entityId: s.id,
        action: 'update',
        payload: {
          id: s.id,
          userId,
          resolutionId: s.resolution_id,
          phaseId: null,
          title: s.title,
          targetLabel: s.target_label,
          mode: s.mode,
          targetValue: s.target_value,
          targetUnit: s.target_unit,
          startDate: s.start_date,
          dueDate: s.due_date,
          notes: s.notes,
          resourceUrl: s.resource_url,
          isCompleted: s.is_completed === 1,
          completedAt: s.completed_at,
          sortOrder: s.sort_order,
          version: sv,
          createdAt: s.created_at,
          updatedAt: now,
          deletedAt: null,
          syncStatus: 'pending',
        },
        now,
        generateId,
      });
    }

    await db.runAsync(
      `UPDATE resolution_phases
       SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      phaseId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolution_phases',
      entityId: phaseId,
      action: 'delete',
      payload: { id: phaseId, version: nextVersion, deletedAt: now },
      now,
      generateId,
    });
  });

  return true;
}

export async function reorderResolutionPhases(
  db: SQLiteExecutor,
  userId: string,
  orderedPhaseIds: string[],
  generateId: () => string
): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (let idx = 0; idx < orderedPhaseIds.length; idx += 1) {
      const id = orderedPhaseIds[idx];
      const row = await db.getFirstAsync<ResolutionPhaseRow>(
        `SELECT * FROM resolution_phases
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
        id,
        userId
      );
      if (!row || row.sort_order === idx) continue;
      const next = {
        ...mapPhaseRow(row),
        sortOrder: idx,
        version: row.version + 1,
        updatedAt: now,
        syncStatus: 'pending' as const,
      };
      await db.runAsync(
        `UPDATE resolution_phases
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
        entityType: 'resolution_phases',
        entityId: id,
        action: 'update',
        payload: next,
        now,
        generateId,
      });
    }
  });
}
