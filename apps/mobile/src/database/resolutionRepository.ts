import {
  createResolutionInputSchema,
  updateResolutionInputSchema,
  type ActivityStatus,
  type CreateResolutionInput,
  type Resolution,
  type ResolutionActivity,
  type UpdateResolutionInput,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface ResolutionRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  target_value: number;
  target_unit: string;
  current_value: number;
  status: ActivityStatus;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: Resolution['syncStatus'];
}

interface ResolutionActivityRow {
  id: string;
  user_id: string;
  resolution_id: string;
  activity_id: string;
  weight: number;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: Resolution['syncStatus'];
}

export interface ResolutionWithLinks {
  resolution: Resolution;
  links: ResolutionActivity[];
}

function mapResolutionRow(row: ResolutionRow): Resolution {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    targetDate: row.target_date,
    targetValue: row.target_value,
    targetUnit: row.target_unit,
    currentValue: row.current_value,
    status: row.status,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

function mapLinkRow(row: ResolutionActivityRow): ResolutionActivity {
  return {
    id: row.id,
    userId: row.user_id,
    resolutionId: row.resolution_id,
    activityId: row.activity_id,
    weight: row.weight,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function listResolutionsWithLinks(
  db: SQLiteExecutor,
  userId: string
): Promise<ResolutionWithLinks[]> {
  const [resRows, linkRows] = await Promise.all([
    db.getAllAsync<ResolutionRow>(
      `SELECT * FROM resolutions
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY created_at DESC`,
      userId
    ),
    db.getAllAsync<ResolutionActivityRow>(
      `SELECT * FROM resolution_activities
       WHERE user_id = ? AND deleted_at IS NULL`,
      userId
    ),
  ]);

  const linksByResolution = new Map<string, ResolutionActivity[]>();
  for (const row of linkRows) {
    const mapped = mapLinkRow(row);
    const list = linksByResolution.get(mapped.resolutionId);
    if (list) {
      list.push(mapped);
    } else {
      linksByResolution.set(mapped.resolutionId, [mapped]);
    }
  }

  return resRows.map((row) => ({
    resolution: mapResolutionRow(row),
    links: linksByResolution.get(row.id) ?? [],
  }));
}

export async function createResolution(
  db: SQLiteExecutor,
  userId: string,
  rawInput: CreateResolutionInput,
  generateId: () => string
): Promise<ResolutionWithLinks> {
  const input = createResolutionInputSchema.parse(rawInput);
  const now = new Date().toISOString();
  const resolutionId = generateId();
  const uniqueActivityIds = [...new Set(input.linkedActivityIds)];

  const resolution: Resolution = {
    id: resolutionId,
    userId,
    title: input.title,
    description: input.description ?? null,
    targetDate: input.targetDate ?? null,
    targetValue: input.targetValue,
    targetUnit: input.targetUnit,
    currentValue: input.currentValue,
    status: 'active',
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  const links: ResolutionActivity[] = uniqueActivityIds.map((activityId) => ({
    id: generateId(),
    userId,
    resolutionId,
    activityId,
    weight: 1,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  }));

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO resolutions (
        id, user_id, title, description, target_date, target_value, target_unit,
        current_value, status, version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?, NULL, 'pending')`,
      resolution.id,
      userId,
      resolution.title,
      resolution.description,
      resolution.targetDate,
      resolution.targetValue,
      resolution.targetUnit,
      resolution.currentValue,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolutions',
      entityId: resolution.id,
      action: 'create',
      payload: resolution,
      now,
      generateId,
    });

    for (const link of links) {
      await db.runAsync(
        `INSERT INTO resolution_activities (
          id, user_id, resolution_id, activity_id, weight,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, 1, 1, ?, ?, NULL, 'pending')`,
        link.id,
        userId,
        link.resolutionId,
        link.activityId,
        now,
        now
      );

      await enqueueSyncOperation(db, {
        userId,
        entityType: 'resolution_activities',
        entityId: link.id,
        action: 'create',
        payload: link,
        now,
        generateId,
      });
    }
  });

  return { resolution, links };
}

export async function updateResolution(
  db: SQLiteExecutor,
  userId: string,
  resolutionId: string,
  rawInput: UpdateResolutionInput,
  generateId: () => string
): Promise<ResolutionWithLinks | null> {
  const input = updateResolutionInputSchema.parse(rawInput);
  const existingRow = await db.getFirstAsync<ResolutionRow>(
    `SELECT * FROM resolutions
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    resolutionId,
    userId
  );
  if (!existingRow) return null;

  const prev = mapResolutionRow(existingRow);
  const now = new Date().toISOString();
  const nextVersion = prev.version + 1;

  const updated: Resolution = {
    ...prev,
    title: input.title ?? prev.title,
    description:
      input.description !== undefined ? input.description : prev.description,
    targetDate:
      input.targetDate !== undefined ? input.targetDate : prev.targetDate,
    targetValue: input.targetValue ?? prev.targetValue,
    targetUnit: input.targetUnit ?? prev.targetUnit,
    currentValue:
      input.currentValue !== undefined ? input.currentValue : prev.currentValue,
    status: input.status ?? prev.status,
    version: nextVersion,
    updatedAt: now,
    syncStatus: 'pending',
  };

  const existingLinkRows = await db.getAllAsync<ResolutionActivityRow>(
    `SELECT * FROM resolution_activities
     WHERE resolution_id = ? AND user_id = ? AND deleted_at IS NULL`,
    resolutionId,
    userId
  );
  let finalLinks = existingLinkRows.map(mapLinkRow);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE resolutions
       SET title = ?, description = ?, target_date = ?, target_value = ?, target_unit = ?,
           current_value = ?, status = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      updated.title,
      updated.description,
      updated.targetDate,
      updated.targetValue,
      updated.targetUnit,
      updated.currentValue,
      updated.status,
      nextVersion,
      now,
      resolutionId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolutions',
      entityId: resolutionId,
      action: 'update',
      payload: updated,
      now,
      generateId,
    });

    if (input.linkedActivityIds !== undefined) {
      const desiredSet = new Set(input.linkedActivityIds);
      const kept: ResolutionActivity[] = [];

      for (const link of finalLinks) {
        if (desiredSet.has(link.activityId)) {
          kept.push(link);
          desiredSet.delete(link.activityId);
        } else {
          const delVersion = link.version + 1;
          await db.runAsync(
            `UPDATE resolution_activities
             SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
             WHERE id = ? AND user_id = ?`,
            now,
            delVersion,
            now,
            link.id,
            userId
          );
          await enqueueSyncOperation(db, {
            userId,
            entityType: 'resolution_activities',
            entityId: link.id,
            action: 'delete',
            payload: { id: link.id, deletedAt: now, version: delVersion },
            now,
            generateId,
          });
        }
      }

      for (const activityId of desiredSet) {
        const newLink: ResolutionActivity = {
          id: generateId(),
          userId,
          resolutionId,
          activityId,
          weight: 1,
          version: 1,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          syncStatus: 'pending',
        };
        await db.runAsync(
          `INSERT INTO resolution_activities (
            id, user_id, resolution_id, activity_id, weight,
            version, created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, 1, 1, ?, ?, NULL, 'pending')`,
          newLink.id,
          userId,
          resolutionId,
          activityId,
          now,
          now
        );
        await enqueueSyncOperation(db, {
          userId,
          entityType: 'resolution_activities',
          entityId: newLink.id,
          action: 'create',
          payload: newLink,
          now,
          generateId,
        });
        kept.push(newLink);
      }

      finalLinks = kept;
    }
  });

  return { resolution: updated, links: finalLinks };
}

export async function softDeleteResolution(
  db: SQLiteExecutor,
  userId: string,
  resolutionId: string,
  generateId: () => string
): Promise<boolean> {
  const existing = await db.getFirstAsync<ResolutionRow>(
    `SELECT * FROM resolutions
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    resolutionId,
    userId
  );
  if (!existing) return false;

  const now = new Date().toISOString();
  const nextVersion = existing.version + 1;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE resolutions
       SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      resolutionId,
      userId
    );
    await db.runAsync(
      `UPDATE resolution_activities
       SET deleted_at = ?, version = version + 1, updated_at = ?, sync_status = 'pending'
       WHERE resolution_id = ? AND user_id = ? AND deleted_at IS NULL`,
      now,
      now,
      resolutionId,
      userId
    );

    // Unlink any daily logs pinned to this resolution's roadmap steps without deleting logs.
    await db.runAsync(
      `UPDATE activity_logs
       SET roadmap_step_id = NULL
       WHERE user_id = ?
         AND roadmap_step_id IN (
           SELECT id FROM resolution_steps WHERE resolution_id = ? AND user_id = ?
         )`,
      userId,
      resolutionId,
      userId
    );

    const childSteps = await db.getAllAsync<{ id: string; version: number }>(
      `SELECT id, version FROM resolution_steps
       WHERE resolution_id = ? AND user_id = ? AND deleted_at IS NULL`,
      resolutionId,
      userId
    );
    for (const s of childSteps) {
      const sv = s.version + 1;
      await db.runAsync(
        `UPDATE resolution_steps
         SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
         WHERE id = ? AND user_id = ?`,
        now,
        sv,
        now,
        s.id,
        userId
      );
      await enqueueSyncOperation(db, {
        userId,
        entityType: 'resolution_steps',
        entityId: s.id,
        action: 'delete',
        payload: { id: s.id, deletedAt: now, version: sv },
        now,
        generateId,
      });
    }

    const childPhases = await db.getAllAsync<{ id: string; version: number }>(
      `SELECT id, version FROM resolution_phases
       WHERE resolution_id = ? AND user_id = ? AND deleted_at IS NULL`,
      resolutionId,
      userId
    );
    for (const p of childPhases) {
      const pv = p.version + 1;
      await db.runAsync(
        `UPDATE resolution_phases
         SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
         WHERE id = ? AND user_id = ?`,
        now,
        pv,
        now,
        p.id,
        userId
      );
      await enqueueSyncOperation(db, {
        userId,
        entityType: 'resolution_phases',
        entityId: p.id,
        action: 'delete',
        payload: { id: p.id, deletedAt: now, version: pv },
        now,
        generateId,
      });
    }

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'resolutions',
      entityId: resolutionId,
      action: 'delete',
      payload: { id: resolutionId, deletedAt: now, version: nextVersion },
      now,
      generateId,
    });
  });

  return true;
}

export async function setActivityResolutions(
  db: SQLiteExecutor,
  userId: string,
  activityId: string,
  resolutionIds: string[],
  generateId: () => string
): Promise<void> {
  const existingLinks = await db.getAllAsync<ResolutionActivityRow>(
    `SELECT * FROM resolution_activities
     WHERE activity_id = ? AND user_id = ? AND deleted_at IS NULL`,
    activityId,
    userId
  );
  const desiredSet = new Set(resolutionIds);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const row of existingLinks) {
      if (desiredSet.has(row.resolution_id)) {
        desiredSet.delete(row.resolution_id);
      } else {
        const nextVersion = row.version + 1;
        await db.runAsync(
          `UPDATE resolution_activities
           SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
           WHERE id = ? AND user_id = ?`,
          now,
          nextVersion,
          now,
          row.id,
          userId
        );
        await enqueueSyncOperation(db, {
          userId,
          entityType: 'resolution_activities',
          entityId: row.id,
          action: 'delete',
          payload: { id: row.id, deletedAt: now, version: nextVersion },
          now,
          generateId,
        });
      }
    }

    for (const resolutionId of desiredSet) {
      const link: ResolutionActivity = {
        id: generateId(),
        userId,
        resolutionId,
        activityId,
        weight: 1,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        syncStatus: 'pending',
      };
      await db.runAsync(
        `INSERT INTO resolution_activities (
          id, user_id, resolution_id, activity_id, weight,
          version, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, 1, 1, ?, ?, NULL, 'pending')`,
        link.id,
        userId,
        resolutionId,
        activityId,
        now,
        now
      );
      await enqueueSyncOperation(db, {
        userId,
        entityType: 'resolution_activities',
        entityId: link.id,
        action: 'create',
        payload: link,
        now,
        generateId,
      });
    }
  });
}
