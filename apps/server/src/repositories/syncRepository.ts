import type { PrismaClient } from '@prisma/client';
import {
  SYNC_ENTITY_ORDER,
  type SyncEntityType,
  type SyncPushOperationInput,
  type SyncPushResultItem,
} from '@routinely/shared';

export interface SyncRepository {
  processPushOperations(
    userId: string,
    operations: SyncPushOperationInput[]
  ): Promise<{ serverTimestamp: string; results: SyncPushResultItem[] }>;

  pullChangesSince(
    userId: string,
    sinceIso: string | null
  ): Promise<{
    serverTimestamp: string;
    changes: Record<SyncEntityType, Record<string, unknown>[]>;
  }>;
}

function toDate(value: unknown, fallback = new Date()): Date {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return fallback;
}

function toNullableDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

function serializeRecord(
  record: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

export class PrismaSyncRepository implements SyncRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async processPushOperations(
    userId: string,
    operations: SyncPushOperationInput[]
  ): Promise<{ serverTimestamp: string; results: SyncPushResultItem[] }> {
    const results: SyncPushResultItem[] = [];

    for (const op of operations) {
      const existingProcessed =
        await this.prisma.processedSyncOperation.findUnique({
          where: { idempotencyKey: op.idempotencyKey },
        });

      if (existingProcessed) {
        if (existingProcessed.userId !== userId) {
          results.push({
            operationId: op.id,
            idempotencyKey: op.idempotencyKey,
            entityType: op.entityType,
            entityId: op.entityId,
            status: 'rejected',
            reason: 'Idempotency key belongs to another user',
          });
          continue;
        }
        const cached = JSON.parse(
          existingProcessed.responseJson
        ) as SyncPushResultItem;
        results.push({ ...cached, operationId: op.id, status: 'duplicate' });
        continue;
      }

      const outcome = await this.applySingleOperation(userId, op);
      results.push(outcome);

      if (outcome.status === 'applied') {
        await this.prisma.processedSyncOperation.create({
          data: {
            userId,
            idempotencyKey: op.idempotencyKey,
            entityType: op.entityType,
            entityId: op.entityId,
            action: op.action,
            responseJson: JSON.stringify(outcome),
          },
        });
      }
    }

    await this.prisma.syncMetadata.upsert({
      where: { userId },
      create: { userId, lastSyncedAt: new Date() },
      update: { lastSyncedAt: new Date() },
    });

    return {
      serverTimestamp: new Date().toISOString(),
      results,
    };
  }

  private async applySingleOperation(
    userId: string,
    op: SyncPushOperationInput
  ): Promise<SyncPushResultItem> {
    const p = op.payload;
    const incomingVersion =
      typeof p.version === 'number' ? p.version : 1;

    // Never trust client-supplied userId in payload; always scope by authenticated userId.
    try {
      if (op.action === 'delete') {
        return await this.applySoftDelete(
          userId,
          op,
          incomingVersion,
          toDate(p.deletedAt)
        );
      }

      switch (op.entityType) {
        case 'user_settings': {
          const existing = await this.prisma.userSettings.findUnique({
            where: { userId },
          });
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.userSettings.upsert({
            where: { userId },
            create: {
              id: op.entityId,
              userId,
              themeMode: String(p.themeMode ?? 'system'),
              accentTheme: String(p.accentTheme ?? 'ocean'),
              customAccentHex:
                typeof p.customAccentHex === 'string'
                  ? p.customAccentHex
                  : null,
              weekStartsOn: Number(p.weekStartsOn ?? 1),
              dailyReminderEnabled: Boolean(p.dailyReminderEnabled),
              dailyReminderTime:
                typeof p.dailyReminderTime === 'string'
                  ? p.dailyReminderTime
                  : null,
              timezone: String(p.timezone ?? 'UTC'),
              version: incomingVersion,
              deletedAt: null,
            },
            update: {
              themeMode: String(p.themeMode ?? 'system'),
              accentTheme: String(p.accentTheme ?? 'ocean'),
              customAccentHex:
                typeof p.customAccentHex === 'string'
                  ? p.customAccentHex
                  : null,
              weekStartsOn: Number(p.weekStartsOn ?? 1),
              dailyReminderEnabled: Boolean(p.dailyReminderEnabled),
              dailyReminderTime:
                typeof p.dailyReminderTime === 'string'
                  ? p.dailyReminderTime
                  : null,
              timezone: String(p.timezone ?? 'UTC'),
              version: incomingVersion,
              deletedAt: null,
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'categories': {
          const existing = await this.prisma.category.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.category.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              name: String(p.name ?? 'Category'),
              color: String(p.color ?? '#2EA043'),
              icon: String(p.icon ?? 'tag'),
              isDefault: Boolean(p.isDefault),
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              name: String(p.name ?? 'Category'),
              color: String(p.color ?? '#2EA043'),
              icon: String(p.icon ?? 'tag'),
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'activities': {
          const existing = await this.prisma.activity.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.activity.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              categoryId:
                typeof p.categoryId === 'string' ? p.categoryId : null,
              title: String(p.title ?? 'Activity'),
              description:
                typeof p.description === 'string' ? p.description : null,
              frequency: String(p.frequency ?? 'daily'),
              trackingType: String(p.trackingType ?? 'checkbox'),
              targetValue: Number(p.targetValue ?? 1),
              targetUnit: String(p.targetUnit ?? 'times'),
              status: String(p.status ?? 'active'),
              startDate: String(p.startDate ?? '2026-01-01'),
              endDate: typeof p.endDate === 'string' ? p.endDate : null,
              color: typeof p.color === 'string' ? p.color : null,
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              categoryId:
                typeof p.categoryId === 'string' ? p.categoryId : null,
              title: String(p.title ?? 'Activity'),
              description:
                typeof p.description === 'string' ? p.description : null,
              frequency: String(p.frequency ?? 'daily'),
              trackingType: String(p.trackingType ?? 'checkbox'),
              targetValue: Number(p.targetValue ?? 1),
              targetUnit: String(p.targetUnit ?? 'times'),
              status: String(p.status ?? 'active'),
              startDate: String(p.startDate ?? '2026-01-01'),
              endDate: typeof p.endDate === 'string' ? p.endDate : null,
              color: typeof p.color === 'string' ? p.color : null,
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'activity_schedules': {
          const existing = await this.prisma.activitySchedule.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const weekdaysJson = Array.isArray(p.weekdays)
            ? JSON.stringify(p.weekdays)
            : String(p.weekdaysJson ?? '[1,2,3,4,5,6,7]');
          const saved = await this.prisma.activitySchedule.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              activityId: String(p.activityId),
              weekdaysJson,
              intervalCount: Number(p.intervalCount ?? 1),
              dayOfMonth:
                typeof p.dayOfMonth === 'number' ? p.dayOfMonth : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              weekdaysJson,
              intervalCount: Number(p.intervalCount ?? 1),
              dayOfMonth:
                typeof p.dayOfMonth === 'number' ? p.dayOfMonth : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'activity_target_history': {
          const existing = await this.prisma.activityTargetHistory.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.activityTargetHistory.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              activityId: String(p.activityId),
              targetValue: Number(p.targetValue ?? 1),
              targetUnit: String(p.targetUnit ?? 'times'),
              effectiveFrom: String(p.effectiveFrom),
              effectiveTo:
                typeof p.effectiveTo === 'string' ? p.effectiveTo : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              targetValue: Number(p.targetValue ?? 1),
              targetUnit: String(p.targetUnit ?? 'times'),
              effectiveFrom: String(p.effectiveFrom),
              effectiveTo:
                typeof p.effectiveTo === 'string' ? p.effectiveTo : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'activity_logs': {
          const activityId = String(p.activityId);
          const logDate = String(p.logDate);
          const existingById = await this.prisma.activityLog.findUnique({
            where: { id: op.entityId },
          });
          if (existingById && existingById.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existingById && incomingVersion <= existingById.version) {
            return this.conflictResult(op, existingById.version, existingById);
          }
          if (!existingById) {
            const duplicateDay = await this.prisma.activityLog.findFirst({
              where: {
                userId,
                activityId,
                logDate,
                deletedAt: null,
              },
            });
            if (duplicateDay) {
              return this.conflictResult(
                op,
                duplicateDay.version,
                duplicateDay,
                'A log already exists for this activity on this date'
              );
            }
          }
          const saved = await this.prisma.activityLog.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              activityId,
              roadmapStepId:
                typeof p.roadmapStepId === 'string' ? p.roadmapStepId : null,
              logDate,
              value: Number(p.value ?? 0),
              targetValueSnapshot: Number(p.targetValueSnapshot ?? 1),
              targetUnitSnapshot: String(p.targetUnitSnapshot ?? 'times'),
              isCompleted: Boolean(p.isCompleted),
              note: typeof p.note === 'string' ? p.note : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              roadmapStepId:
                p.roadmapStepId === null
                  ? null
                  : typeof p.roadmapStepId === 'string'
                    ? p.roadmapStepId
                    : undefined,
              value: Number(p.value ?? 0),
              isCompleted: Boolean(p.isCompleted),
              note: typeof p.note === 'string' ? p.note : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'activity_log_revisions': {
          const existing = await this.prisma.activityLogRevision.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          const saved = await this.prisma.activityLogRevision.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              activityLogId: String(p.activityLogId),
              previousValue: Number(p.previousValue ?? 0),
              newValue: Number(p.newValue ?? 0),
              previousCompleted: Boolean(p.previousCompleted),
              newCompleted: Boolean(p.newCompleted),
              reason: typeof p.reason === 'string' ? p.reason : null,
              version: incomingVersion,
            },
            update: {},
          });
          return this.appliedResult(op, saved.version);
        }

        case 'resolutions': {
          const existing = await this.prisma.resolution.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.resolution.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              title: String(p.title ?? 'Resolution'),
              description:
                typeof p.description === 'string' ? p.description : null,
              targetDate:
                typeof p.targetDate === 'string' ? p.targetDate : null,
              targetValue: Number(p.targetValue ?? 100),
              targetUnit: String(p.targetUnit ?? '%'),
              currentValue: Number(p.currentValue ?? 0),
              status: String(p.status ?? 'active'),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              title: String(p.title ?? 'Resolution'),
              description:
                typeof p.description === 'string' ? p.description : null,
              targetDate:
                typeof p.targetDate === 'string' ? p.targetDate : null,
              targetValue: Number(p.targetValue ?? 100),
              targetUnit: String(p.targetUnit ?? '%'),
              currentValue: Number(p.currentValue ?? 0),
              status: String(p.status ?? 'active'),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'resolution_phases': {
          const existing = await this.prisma.resolutionPhase.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.resolutionPhase.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              resolutionId: String(p.resolutionId),
              title: String(p.title ?? 'Phase'),
              targetLabel:
                typeof p.targetLabel === 'string' ? p.targetLabel : null,
              startDate: typeof p.startDate === 'string' ? p.startDate : null,
              dueDate: typeof p.dueDate === 'string' ? p.dueDate : null,
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              title: String(p.title ?? 'Phase'),
              targetLabel:
                typeof p.targetLabel === 'string' ? p.targetLabel : null,
              startDate: typeof p.startDate === 'string' ? p.startDate : null,
              dueDate: typeof p.dueDate === 'string' ? p.dueDate : null,
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'resolution_steps': {
          const existing = await this.prisma.resolutionStep.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.resolutionStep.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              resolutionId: String(p.resolutionId),
              phaseId: typeof p.phaseId === 'string' ? p.phaseId : null,
              title: String(p.title ?? 'Step'),
              targetLabel:
                typeof p.targetLabel === 'string' ? p.targetLabel : null,
              mode: p.mode === 'checkbox' ? 'checkbox' : 'numeric',
              targetValue: Number(p.targetValue ?? 1),
              targetUnit: String(p.targetUnit ?? 'hrs'),
              startDate: typeof p.startDate === 'string' ? p.startDate : null,
              dueDate: typeof p.dueDate === 'string' ? p.dueDate : null,
              notes: typeof p.notes === 'string' ? p.notes : null,
              resourceUrl:
                typeof p.resourceUrl === 'string' ? p.resourceUrl : null,
              isCompleted: Boolean(p.isCompleted),
              completedAt: toNullableDate(p.completedAt),
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              phaseId: typeof p.phaseId === 'string' ? p.phaseId : null,
              title: String(p.title ?? 'Step'),
              targetLabel:
                typeof p.targetLabel === 'string' ? p.targetLabel : null,
              mode: p.mode === 'checkbox' ? 'checkbox' : 'numeric',
              targetValue: Number(p.targetValue ?? 1),
              targetUnit: String(p.targetUnit ?? 'hrs'),
              startDate: typeof p.startDate === 'string' ? p.startDate : null,
              dueDate: typeof p.dueDate === 'string' ? p.dueDate : null,
              notes: typeof p.notes === 'string' ? p.notes : null,
              resourceUrl:
                typeof p.resourceUrl === 'string' ? p.resourceUrl : null,
              isCompleted: Boolean(p.isCompleted),
              completedAt: toNullableDate(p.completedAt),
              sortOrder: Number(p.sortOrder ?? 0),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'scheduled_rest_days': {
          const restDate = String(p.restDate);
          const existing = await this.prisma.scheduledRestDay.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.scheduledRestDay.upsert({
            where: { userId_restDate: { userId, restDate } },
            create: {
              id: op.entityId,
              userId,
              restDate,
              dayType: p.dayType === 'cheat' ? 'cheat' : 'rest',
              note: typeof p.note === 'string' ? p.note : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              dayType: p.dayType === 'cheat' ? 'cheat' : 'rest',
              note: typeof p.note === 'string' ? p.note : null,
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'resolution_activities': {
          const existing = await this.prisma.resolutionActivity.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const saved = await this.prisma.resolutionActivity.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              resolutionId: String(p.resolutionId),
              activityId: String(p.activityId),
              weight: Number(p.weight ?? 1),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              weight: Number(p.weight ?? 1),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }

        case 'notifications': {
          const existing = await this.prisma.notificationRule.findUnique({
            where: { id: op.entityId },
          });
          if (existing && existing.userId !== userId) {
            return this.forbiddenResult(op);
          }
          if (existing && incomingVersion <= existing.version) {
            return this.conflictResult(op, existing.version, existing);
          }
          const weekdaysJson = Array.isArray(p.weekdays)
            ? JSON.stringify(p.weekdays)
            : String(p.weekdaysJson ?? '[1,2,3,4,5,6,7]');
          const saved = await this.prisma.notificationRule.upsert({
            where: { id: op.entityId },
            create: {
              id: op.entityId,
              userId,
              activityId:
                typeof p.activityId === 'string' ? p.activityId : null,
              title: String(p.title ?? 'Reminder'),
              body: String(p.body ?? ''),
              timeOfDay: String(p.timeOfDay ?? '09:00'),
              weekdaysJson,
              enabled: Boolean(p.enabled ?? true),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
            update: {
              title: String(p.title ?? 'Reminder'),
              body: String(p.body ?? ''),
              timeOfDay: String(p.timeOfDay ?? '09:00'),
              weekdaysJson,
              enabled: Boolean(p.enabled ?? true),
              version: incomingVersion,
              deletedAt: toNullableDate(p.deletedAt),
            },
          });
          return this.appliedResult(op, saved.version);
        }
      }
    } catch (err) {
      return {
        operationId: op.id,
        idempotencyKey: op.idempotencyKey,
        entityType: op.entityType,
        entityId: op.entityId,
        status: 'rejected',
        reason: err instanceof Error ? err.message : 'Failed to apply sync op',
      };
    }
  }

  private async applySoftDelete(
    userId: string,
    op: SyncPushOperationInput,
    incomingVersion: number,
    deletedAt: Date
  ): Promise<SyncPushResultItem> {
    const modelMap = {
      user_settings: this.prisma.userSettings,
      categories: this.prisma.category,
      activities: this.prisma.activity,
      activity_schedules: this.prisma.activitySchedule,
      activity_target_history: this.prisma.activityTargetHistory,
      activity_logs: this.prisma.activityLog,
      activity_log_revisions: this.prisma.activityLogRevision,
      resolutions: this.prisma.resolution,
      resolution_phases: this.prisma.resolutionPhase,
      resolution_steps: this.prisma.resolutionStep,
      resolution_activities: this.prisma.resolutionActivity,
      notifications: this.prisma.notificationRule,
      scheduled_rest_days: this.prisma.scheduledRestDay,
    } as const;

    const delegate = modelMap[op.entityType] as unknown as {
      findUnique(args: { where: { id: string } }): Promise<{
        id: string;
        userId: string;
        version: number;
      } | null>;
      update(args: {
        where: { id: string };
        data: { deletedAt: Date; version: number };
      }): Promise<{ version: number }>;
    };

    const existing = await delegate.findUnique({ where: { id: op.entityId } });
    if (!existing) {
      return this.appliedResult(op, incomingVersion);
    }
    if (existing.userId !== userId) {
      return this.forbiddenResult(op);
    }
    if (incomingVersion <= existing.version) {
      return this.conflictResult(op, existing.version, existing);
    }
    const updated = await delegate.update({
      where: { id: op.entityId },
      data: { deletedAt, version: incomingVersion },
    });
    return this.appliedResult(op, updated.version);
  }

  private appliedResult(
    op: SyncPushOperationInput,
    serverVersion: number
  ): SyncPushResultItem {
    return {
      operationId: op.id,
      idempotencyKey: op.idempotencyKey,
      entityType: op.entityType,
      entityId: op.entityId,
      status: 'applied',
      serverVersion,
    };
  }

  private conflictResult(
    op: SyncPushOperationInput,
    serverVersion: number,
    serverRecord: unknown,
    reason = 'Server has a newer or conflicting version'
  ): SyncPushResultItem {
    return {
      operationId: op.id,
      idempotencyKey: op.idempotencyKey,
      entityType: op.entityType,
      entityId: op.entityId,
      status: 'conflict',
      serverVersion,
      serverRecord: serializeRecord(serverRecord as Record<string, unknown>),
      reason,
    };
  }

  private forbiddenResult(op: SyncPushOperationInput): SyncPushResultItem {
    return {
      operationId: op.id,
      idempotencyKey: op.idempotencyKey,
      entityType: op.entityType,
      entityId: op.entityId,
      status: 'rejected',
      reason: 'Access denied for target entity',
    };
  }

  async pullChangesSince(
    userId: string,
    sinceIso: string | null
  ): Promise<{
    serverTimestamp: string;
    changes: Record<SyncEntityType, Record<string, unknown>[]>;
  }> {
    const sinceDate = sinceIso ? toNullableDate(sinceIso) : null;
    const where = sinceDate
      ? { userId, updatedAt: { gt: sinceDate } }
      : { userId };

    const [
      userSettings,
      categories,
      resolutions,
      resolutionPhases,
      resolutionSteps,
      activities,
      activitySchedules,
      activityTargetHistory,
      resolutionActivities,
      activityLogs,
      activityLogRevisions,
      notifications,
      scheduledRestDays,
    ] = await Promise.all([
      this.prisma.userSettings.findMany({ where }),
      this.prisma.category.findMany({ where }),
      this.prisma.resolution.findMany({ where }),
      this.prisma.resolutionPhase.findMany({ where }),
      this.prisma.resolutionStep.findMany({ where }),
      this.prisma.activity.findMany({ where }),
      this.prisma.activitySchedule.findMany({ where }),
      this.prisma.activityTargetHistory.findMany({ where }),
      this.prisma.resolutionActivity.findMany({ where }),
      this.prisma.activityLog.findMany({ where }),
      this.prisma.activityLogRevision.findMany({ where }),
      this.prisma.notificationRule.findMany({ where }),
      this.prisma.scheduledRestDay.findMany({ where }),
    ]);

    const rawByType: Record<SyncEntityType, Record<string, unknown>[]> = {
      user_settings: userSettings.map(serializeRecord),
      categories: categories.map(serializeRecord),
      resolutions: resolutions.map(serializeRecord),
      resolution_phases: resolutionPhases.map(serializeRecord),
      resolution_steps: resolutionSteps.map(serializeRecord),
      activities: activities.map(serializeRecord),
      activity_schedules: activitySchedules.map(serializeRecord),
      activity_target_history: activityTargetHistory.map(serializeRecord),
      resolution_activities: resolutionActivities.map(serializeRecord),
      activity_logs: activityLogs.map(serializeRecord),
      activity_log_revisions: activityLogRevisions.map(serializeRecord),
      notifications: notifications.map(serializeRecord),
      scheduled_rest_days: scheduledRestDays.map(serializeRecord),
    };

    const ordered = {} as Record<SyncEntityType, Record<string, unknown>[]>;
    for (const entityType of SYNC_ENTITY_ORDER) {
      ordered[entityType] = rawByType[entityType];
    }

    return {
      serverTimestamp: new Date().toISOString(),
      changes: ordered,
    };
  }
}
