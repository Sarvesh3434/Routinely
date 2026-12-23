import {
  applyPulledChanges,
  getSyncMetadata,
  listPendingSyncOperations,
  recordSyncFailure,
  recordSyncPushResults,
  type SQLiteExecutor,
} from '../database';
import { ApiError, syncApi } from './apiClient';

export interface SyncRunResult {
  pushedCount: number;
  pulledCount: number;
  conflictCount: number;
  serverTimestamp: string | null;
}

export async function runSyncCycle(params: {
  db: SQLiteExecutor;
  userId: string;
  accessToken: string;
  refreshAccessToken: () => Promise<string | null>;
}): Promise<SyncRunResult> {
  const { db, userId, refreshAccessToken } = params;
  let token = params.accessToken;
  let pushedCount = 0;
  let conflictCount = 0;

  const executeWithRefresh = async <T>(
    fn: (activeToken: string) => Promise<T>
  ): Promise<T> => {
    try {
      return await fn(token);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        const nextToken = await refreshAccessToken();
        if (nextToken) {
          token = nextToken;
          return fn(nextToken);
        }
      }
      throw err;
    }
  };

  while (true) {
    const pendingOps = await listPendingSyncOperations(db, userId, 100);
    if (pendingOps.length === 0) break;

    try {
      const pushRes = await executeWithRefresh((activeToken) =>
        syncApi.push(activeToken, pendingOps)
      );
      await recordSyncPushResults(db, userId, pushRes.results);
      pushedCount += pushRes.results.filter(
        (r) => r.status === 'applied' || r.status === 'duplicate'
      ).length;
      conflictCount += pushRes.results.filter(
        (r) => r.status === 'conflict'
      ).length;

      if (pendingOps.length < 100) break;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Sync push failed';
      await recordSyncFailure(
        db,
        userId,
        pendingOps.map((o) => o.id),
        msg
      );
      throw err;
    }
  }

  const meta = await getSyncMetadata(db, userId);
  let pulledCount = 0;
  let serverTimestamp: string | null = meta?.lastSyncedAt ?? null;

  try {
    const pullRes = await executeWithRefresh((activeToken) =>
      syncApi.pull(activeToken, meta?.lastSyncedAt ?? null)
    );
    await applyPulledChanges(db, userId, pullRes.changes, pullRes.serverTimestamp);
    serverTimestamp = pullRes.serverTimestamp;
    for (const rows of Object.values(pullRes.changes)) {
      pulledCount += rows.length;
    }
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Sync pull failed';
    await recordSyncFailure(db, userId, [], msg);
    throw err;
  }

  return {
    pushedCount,
    pulledCount,
    conflictCount,
    serverTimestamp,
  };
}
