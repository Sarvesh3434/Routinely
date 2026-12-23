import type { SyncOperationAction } from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';

export async function enqueueSyncOperation(
  db: SQLiteExecutor,
  params: {
    userId: string;
    entityType: string;
    entityId: string;
    action: SyncOperationAction;
    payload: unknown;
    now: string;
    generateId: () => string;
  }
): Promise<void> {
  await db.runAsync(
    `INSERT INTO sync_operations (
      id, user_id, entity_type, entity_id, action, payload_json,
      idempotency_key, retry_count, last_error, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, 'pending', ?, ?)`,
    params.generateId(),
    params.userId,
    params.entityType,
    params.entityId,
    params.action,
    JSON.stringify(params.payload),
    params.generateId(),
    params.now,
    params.now
  );
}
