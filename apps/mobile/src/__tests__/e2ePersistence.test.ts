import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {
  computeOverallAnalytics,
  computePeriodProgress,
} from '@routinely/shared';
import {
  createActivity,
  listActivitiesWithSchedule,
  softDeleteActivity,
} from '../database/activityRepository';
import {
  bootstrapLocalWorkspace,
  runMigrations,
  type SQLiteExecutor,
} from '../database/bootstrap';
import { listLogRevisions, listLogsInRange, recordActivityProgress } from '../database/logRepository';
import {
  applyPulledChanges,
  getSyncMetadata,
  listPendingSyncOperations,
  recordSyncPushResults,
} from '../database/syncRepository';

function openDiskExecutor(dbPath: string): {
  executor: SQLiteExecutor;
  close: () => void;
} {
  const sqlite = new DatabaseSync(dbPath);
  let inTransaction = false;

  const executor: SQLiteExecutor = {
    async execAsync(source: string) {
      sqlite.exec(source);
    },
    async runAsync(source: string, ...params: (string | number | null)[]) {
      const stmt = sqlite.prepare(source);
      const result = stmt.run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getFirstAsync<T>(
      source: string,
      ...params: (string | number | null)[]
    ): Promise<T | null> {
      const stmt = sqlite.prepare(source);
      const row = stmt.get(...params) as T | undefined;
      return row ?? null;
    },
    async getAllAsync<T>(
      source: string,
      ...params: (string | number | null)[]
    ): Promise<T[]> {
      const stmt = sqlite.prepare(source);
      return stmt.all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      if (inTransaction) {
        await task();
        return;
      }
      inTransaction = true;
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      } finally {
        inTransaction = false;
      }
    },
  };

  return {
    executor,
    close: () => sqlite.close(),
  };
}

function createIdGen(prefix: string) {
  let counter = 0;
  return () => {
    counter += 1;
    return `${prefix}-0000-4000-8000-${String(counter).padStart(12, '0')}`;
  };
}

test('offline persistence across app restarts, partial progress, analytics, and tombstone sync', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'routinely-e2e-'));
  const dbPath = path.join(tempDir, 'routinely-test.db');

  let userId = '';
  let waterId = '';
  let exerciseId = '';

  try {
    // Session 1: Offline creation & logging before app close
    {
      const { executor, close } = openDiskExecutor(dbPath);
      const nextId = createIdGen('10000000');
      try {
        await runMigrations(executor);
        userId = await bootstrapLocalWorkspace(executor, nextId);

        const water = await createActivity(
          executor,
          userId,
          {
            title: 'Drink 3 litres of water',
            frequency: 'daily',
            trackingType: 'quantity',
            targetValue: 3,
            targetUnit: 'litres',
            startDate: '2026-12-21',
          },
          nextId
        );
        waterId = water.activity.id;

        const exercise = await createActivity(
          executor,
          userId,
          {
            title: 'Exercise 5 times a week',
            frequency: 'weekly',
            trackingType: 'count',
            targetValue: 5,
            targetUnit: 'times',
            startDate: '2026-12-21',
          },
          nextId
        );
        exerciseId = exercise.activity.id;

        await recordActivityProgress(
          executor,
          userId,
          { activityId: waterId, logDate: '2026-12-23', value: 1.5 },
          nextId
        );
        await recordActivityProgress(
          executor,
          userId,
          { activityId: exerciseId, logDate: '2026-12-21', value: 1 },
          nextId
        );
        await recordActivityProgress(
          executor,
          userId,
          { activityId: exerciseId, logDate: '2026-12-23', value: 2 },
          nextId
        );
      } finally {
        close();
      }
    }

    // Session 2: App restart without internet -> verify full disk persistence
    {
      const { executor, close } = openDiskExecutor(dbPath);
      const nextId = createIdGen('20000000');
      try {
        await runMigrations(executor);
        const reloadedUserId = await bootstrapLocalWorkspace(executor, nextId);
        assert.equal(reloadedUserId, userId);

        const activities = await listActivitiesWithSchedule(executor, userId);
        assert.equal(activities.length, 2);

        const logs = await listLogsInRange(
          executor,
          userId,
          '2026-12-01',
          '2026-12-31'
        );
        assert.equal(logs.length, 3);

        const waterItem = activities.find((a) => a.activity.id === waterId)!;
        const waterProgress = computePeriodProgress({
          activity: waterItem.activity,
          logsInPeriod: logs.filter((l) => l.activityId === waterId),
          anchorDateStr: '2026-12-23',
        });
        assert.equal(waterProgress.percentage, 50);

        const exerciseItem = activities.find(
          (a) => a.activity.id === exerciseId
        )!;
        const exerciseProgress = computePeriodProgress({
          activity: exerciseItem.activity,
          logsInPeriod: logs.filter((l) => l.activityId === exerciseId),
          anchorDateStr: '2026-12-23',
        });
        assert.equal(exerciseProgress.currentValue, 3);
        assert.equal(exerciseProgress.percentage, 60);

        const analytics = computeOverallAnalytics({
          items: activities,
          logs,
          categories: [],
          todayStr: '2026-12-23',
          selectedYear: 2026,
        });
        assert.ok(analytics.weeklyPerformancePct > 0);

        // Edit historical log and confirm revision persists
        const updatedLog = await recordActivityProgress(
          executor,
          userId,
          {
            activityId: waterId,
            logDate: '2026-12-23',
            value: 3,
            reason: 'Finished evening bottle',
          },
          nextId
        );
        const revs = await listLogRevisions(executor, userId, updatedLog.id);
        assert.equal(revs.length, 1);

        // Flush pending operations + delete waterId -> tombstone persists across restart
        const pending = await listPendingSyncOperations(executor, userId);
        assert.ok(pending.length >= 6);
        await recordSyncPushResults(
          executor,
          userId,
          pending.map((op) => ({
            operationId: op.id,
            idempotencyKey: op.idempotencyKey,
            entityType: op.entityType,
            entityId: op.entityId,
            status: 'applied' as const,
            serverVersion: 1,
          }))
        );

        await softDeleteActivity(executor, userId, waterId, nextId);
        await applyPulledChanges(
          executor,
          userId,
          {
            user_settings: [],
            categories: [],
            resolutions: [],
            resolution_phases: [],
            resolution_steps: [],
            activities: [],
            activity_schedules: [],
            activity_target_history: [],
            resolution_activities: [],
            activity_logs: [],
            activity_log_revisions: [],
            notifications: [],
            scheduled_rest_days: [],
          },
          '2026-12-23T18:00:00Z'
        );
      } finally {
        close();
      }
    }

    // Session 3: Verify tombstone and sync cursor survived third restart
    {
      const { executor, close } = openDiskExecutor(dbPath);
      try {
        const remaining = await listActivitiesWithSchedule(executor, userId);
        assert.equal(remaining.length, 1);
        assert.equal(remaining[0].activity.id, exerciseId);

        const meta = await getSyncMetadata(executor, userId);
        assert.equal(meta?.lastSyncedAt, '2026-12-23T18:00:00Z');
      } finally {
        close();
      }
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
