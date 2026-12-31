import { z } from 'zod';

export const SYNC_ENTITY_ORDER = [
  'user_settings',
  'categories',
  'resolutions',
  'resolution_phases',
  'resolution_steps',
  'activities',
  'activity_schedules',
  'activity_target_history',
  'resolution_activities',
  'activity_logs',
  'activity_log_revisions',
  'notifications',
  'scheduled_rest_days',
] as const;

export const syncEntityTypeSchema = z.enum(SYNC_ENTITY_ORDER);
export type SyncEntityType = z.infer<typeof syncEntityTypeSchema>;

export const syncPushOperationSchema = z.object({
  id: z.string().uuid(),
  entityType: syncEntityTypeSchema,
  entityId: z.string().uuid(),
  action: z.enum(['create', 'update', 'delete']),
  payload: z.record(z.unknown()),
  idempotencyKey: z.string().uuid(),
  createdAt: z.string(),
});

export const syncPushRequestSchema = z.object({
  operations: z.array(syncPushOperationSchema).max(200),
});

export type SyncPushOperationInput = z.infer<typeof syncPushOperationSchema>;
export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;

export type SyncOperationOutcomeStatus =
  | 'applied'
  | 'duplicate'
  | 'conflict'
  | 'rejected';

export interface SyncPushResultItem {
  operationId: string;
  idempotencyKey: string;
  entityType: SyncEntityType;
  entityId: string;
  status: SyncOperationOutcomeStatus;
  serverVersion?: number;
  serverRecord?: Record<string, unknown>;
  reason?: string;
}

export interface SyncPushResponse {
  serverTimestamp: string;
  results: SyncPushResultItem[];
}

export interface SyncPullResponse {
  serverTimestamp: string;
  changes: Record<SyncEntityType, Record<string, unknown>[]>;
}
