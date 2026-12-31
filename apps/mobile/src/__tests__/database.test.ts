import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {
  bindCloudAccountToLocalDb,
  ensureLocalGuestWorkspace,
} from '../database/accountRepository';
import {
  createActivity,
  getActivityWithScheduleById,
  listActivitiesWithSchedule,
  listTargetHistory,
  setActivityStatus,
  softDeleteActivity,
  updateActivity,
} from '../database/activityRepository';
import {
  bootstrapLocalWorkspace,
  DEFAULT_CATEGORIES,
  runMigrations,
  type SQLiteExecutor,
} from '../database/bootstrap';
import { createCategory, listCategories } from '../database/categoryRepository';
import {
  listDailyCheckIns,
  upsertDailyCheckIn,
} from '../database/checkInRepository';
import {
  finalizeEndedDaysSnapshot,
  listLogRevisions,
  listLogsInRange,
  recordActivityProgress,
} from '../database/logRepository';
import {
  createNotificationRule,
  listNotificationRules,
  setLocalNotificationIds,
  softDeleteNotificationRule,
  updateNotificationRule,
} from '../database/notificationRepository';
import {
  createResolution,
  listResolutionsWithLinks,
  setActivityResolutions,
  softDeleteResolution,
  updateResolution,
} from '../database/resolutionRepository';
import {
  createResolutionPhase,
  reorderResolutionPhases,
  softDeleteResolutionPhase,
  listResolutionPhases,
} from '../database/resolutionPhaseRepository';
import {
  createResolutionStep,
  deleteResolutionStep,
  listResolutionSteps,
  reorderResolutionSteps,
  toggleResolutionStep,
  updateResolutionStep,
} from '../database/resolutionStepRepository';
import {
  getCustomAccentHex,
  getUserProfile,
  getUserSettings,
  updateAccentTheme,
  updateCustomAccentHex,
  updateThemeMode,
} from '../database/settingsRepository';
import {
  deleteScheduledRestDay,
  listScheduledRestDays,
  upsertScheduledRestDay,
} from '../database/restDayRepository';
import {
  applyPulledChanges,
  getSyncMetadata,
  listPendingSyncOperations,
  listSyncConflicts,
  recordSyncPushResults,
  resolveConflictKeepLocal,
  resolveConflictUseServer,
} from '../database/syncRepository';

function createInMemoryExecutor(): {
  executor: SQLiteExecutor;
  close: () => void;
} {
  const sqlite = new DatabaseSync(':memory:');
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

function createDeterministicIdGenerator() {
  let counter = 0;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
  };
}

test('runMigrations creates schema idempotently and bootstraps local workspace', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    await runMigrations(executor);

    const userId = await bootstrapLocalWorkspace(executor, nextId);
    const secondBootUserId = await bootstrapLocalWorkspace(executor, nextId);
    assert.equal(secondBootUserId, userId);

    const profile = await getUserProfile(executor, userId);
    assert.ok(profile);
    assert.equal(profile.isLocalOnly, true);
    assert.equal(profile.displayName, 'Local User');

    const settings = await getUserSettings(executor, userId);
    assert.ok(settings);
    assert.equal(settings.themeMode, 'system');
    assert.equal(settings.accentTheme, 'ocean');
    assert.equal(settings.weekStartsOn, 1);

    const categories = await listCategories(executor, userId);
    assert.equal(categories.length, DEFAULT_CATEGORIES.length);
  } finally {
    close();
  }
});

test('updateThemeMode updates settings, bumps version, and enqueues sync operation', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const updated = await updateThemeMode(executor, userId, 'dark', nextId);
    assert.ok(updated);
    assert.equal(updated.themeMode, 'dark');
    assert.equal(updated.version, 2);
    assert.equal(updated.syncStatus, 'pending');

    const ops = await executor.getAllAsync<{
      entity_type: string;
      action: string;
      status: string;
    }>(
      'SELECT entity_type, action, status FROM sync_operations WHERE user_id = ?',
      userId
    );

    assert.equal(ops.length, 1);
    assert.equal(ops[0].entity_type, 'user_settings');
    assert.equal(ops[0].action, 'update');

    const withAccent = await updateAccentTheme(executor, userId, 'violet', nextId);
    assert.ok(withAccent);
    assert.equal(withAccent.accentTheme, 'violet');
    assert.equal(withAccent.version, 3);
    assert.equal(withAccent.syncStatus, 'pending');
  } finally {
    close();
  }
});

test('activity lifecycle: create, target history preservation, partial progress, revisions, and soft delete', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const customCat = await createCategory(
      executor,
      userId,
      { name: 'Hydration', color: '#0969DA', icon: 'droplet' },
      nextId
    );
    assert.equal(customCat.name, 'Hydration');

    const created = await createActivity(
      executor,
      userId,
      {
        title: 'Drink water',
        description: 'Stay hydrated daily',
        categoryId: customCat.id,
        frequency: 'daily',
        trackingType: 'quantity',
        targetValue: 2,
        targetUnit: 'litres',
        startDate: '2026-12-20',
        weekdays: [1, 2, 3, 4, 5, 6, 7],
      },
      nextId
    );

    assert.equal(created.activity.targetValue, 2);
    assert.equal(created.schedule?.weekdays.length, 7);

    // Record partial progress on 2026-12-20 (1.5 of 2 litres -> not completed)
    const partialLog = await recordActivityProgress(
      executor,
      userId,
      {
        activityId: created.activity.id,
        logDate: '2026-12-20',
        value: 1.5,
        note: 'Afternoon check-in',
      },
      nextId
    );
    assert.equal(partialLog.value, 1.5);
    assert.equal(partialLog.targetValueSnapshot, 2);
    assert.equal(partialLog.isCompleted, false);

    // Update same day to 2.0 litres -> creates an audit revision
    const completedLog = await recordActivityProgress(
      executor,
      userId,
      {
        activityId: created.activity.id,
        logDate: '2026-12-20',
        value: 2.0,
        reason: 'Finished bottle',
      },
      nextId
    );
    assert.equal(completedLog.id, partialLog.id);
    assert.equal(completedLog.isCompleted, true);
    assert.equal(completedLog.version, 2);

    const revisions = await listLogRevisions(executor, userId, completedLog.id);
    assert.equal(revisions.length, 1);
    assert.equal(revisions[0].previousValue, 1.5);
    assert.equal(revisions[0].newValue, 2.0);
    assert.equal(revisions[0].reason, 'Finished bottle');

    // Increase target to 3 litres effective 2026-12-23 -> preserves prior target history
    await updateActivity(
      executor,
      userId,
      created.activity.id,
      { targetValue: 3, targetUnit: 'litres' },
      nextId,
      '2026-12-23'
    );

    const history = await listTargetHistory(
      executor,
      userId,
      created.activity.id
    );
    assert.equal(history.length, 2);
    assert.equal(history[0].targetValue, 2);
    assert.equal(history[0].effectiveTo, '2026-12-22');
    assert.equal(history[1].targetValue, 3);
    assert.equal(history[1].effectiveFrom, '2026-12-23');
    assert.equal(history[1].effectiveTo, null);

    // Historical log still retains its original snapshot (2 litres)
    const logs = await listLogsInRange(
      executor,
      userId,
      '2026-12-20',
      '2026-12-23'
    );
    assert.equal(logs.length, 1);
    assert.equal(logs[0].targetValueSnapshot, 2);

    // Pause, archive, and soft delete
    const paused = await setActivityStatus(
      executor,
      userId,
      created.activity.id,
      'paused',
      nextId
    );
    assert.equal(paused?.activity.status, 'paused');

    const deleted = await softDeleteActivity(
      executor,
      userId,
      created.activity.id,
      nextId
    );
    assert.equal(deleted, true);

    const remaining = await listActivitiesWithSchedule(executor, userId);
    assert.equal(remaining.length, 0);

    const fetchedDeleted = await getActivityWithScheduleById(
      executor,
      userId,
      created.activity.id
    );
    assert.equal(fetchedDeleted, null);

    const deleteOps = await executor.getAllAsync<{ action: string }>(
      `SELECT action FROM sync_operations
       WHERE user_id = ? AND entity_type = 'activities' AND entity_id = ? AND action = 'delete'`,
      userId,
      created.activity.id
    );
    assert.equal(deleteOps.length, 1);
  } finally {
    close();
  }
});

test('bindCloudAccountToLocalDb preserves local-only data and isolates separate users', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const localUserId = await bootstrapLocalWorkspace(executor, nextId);

    await createActivity(
      executor,
      localUserId,
      {
        title: 'Offline Habit Before Signup',
        frequency: 'daily',
        trackingType: 'checkbox',
        targetValue: 1,
        targetUnit: 'done',
        startDate: '2026-12-23',
      },
      nextId
    );

    const userA = {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'alice@example.com',
      displayName: 'Alice',
      avatarUrl: null,
      emailVerified: true,
      createdAt: '2026-12-23T00:00:00Z',
      updatedAt: '2026-12-23T00:00:00Z',
    };

    const boundUserA = await bindCloudAccountToLocalDb(
      executor,
      localUserId,
      userA,
      nextId
    );
    assert.equal(boundUserA, userA.id);

    const aliceActivities = await listActivitiesWithSchedule(executor, userA.id);
    assert.equal(aliceActivities.length, 1);
    assert.equal(aliceActivities[0].activity.title, 'Offline Habit Before Signup');

    // Second user signing in on the same device must NOT see Alice's activities
    const userB = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'bob@example.com',
      displayName: 'Bob',
      avatarUrl: null,
      emailVerified: true,
      createdAt: '2026-12-23T00:00:00Z',
      updatedAt: '2026-12-23T00:00:00Z',
    };
    const boundUserB = await bindCloudAccountToLocalDb(
      executor,
      boundUserA,
      userB,
      nextId
    );
    assert.equal(boundUserB, userB.id);

    const bobActivities = await listActivitiesWithSchedule(executor, userB.id);
    assert.equal(bobActivities.length, 0);

    // Signing out switches to clean local guest workspace without exposing Alice or Bob
    const guestId = await ensureLocalGuestWorkspace(executor, nextId);
    const guestActivities = await listActivitiesWithSchedule(executor, guestId);
    assert.equal(guestActivities.length, 0);
  } finally {
    close();
  }
});

test('sync outbox causal ordering, conflict resolution, and pulled dirty-row protection', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const cat = await createCategory(
      executor,
      userId,
      { name: 'Study', color: '#0969DA', icon: 'book' },
      nextId
    );
    const act = await createActivity(
      executor,
      userId,
      {
        title: 'Read Java',
        categoryId: cat.id,
        frequency: 'daily',
        trackingType: 'numeric',
        targetValue: 20,
        targetUnit: 'pages',
        startDate: '2026-12-23',
      },
      nextId
    );
    await recordActivityProgress(
      executor,
      userId,
      { activityId: act.activity.id, logDate: '2026-12-23', value: 10 },
      nextId
    );

    const pending = await listPendingSyncOperations(executor, userId);
    assert.ok(pending.length >= 4);
    const catIdx = pending.findIndex((o) => o.entityType === 'categories');
    const actIdx = pending.findIndex((o) => o.entityType === 'activities');
    const logIdx = pending.findIndex((o) => o.entityType === 'activity_logs');
    assert.ok(catIdx < actIdx && actIdx < logIdx);

    // Simulate conflict on activity push, applied on others
    await recordSyncPushResults(
      executor,
      userId,
      pending.map((op) =>
        op.entityType === 'activities'
          ? {
              operationId: op.id,
              idempotencyKey: op.idempotencyKey,
              entityType: op.entityType,
              entityId: op.entityId,
              status: 'conflict' as const,
              serverVersion: 2,
              serverRecord: {
                ...act.activity,
                title: 'Read Java (Cloud)',
                version: 2,
              },
              reason: 'Server has newer version',
            }
          : {
              operationId: op.id,
              idempotencyKey: op.idempotencyKey,
              entityType: op.entityType,
              entityId: op.entityId,
              status: 'applied' as const,
              serverVersion: 1,
            }
      )
    );

    const conflicts = await listSyncConflicts(executor, userId);
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].entityId, act.activity.id);

    // Resolving with Keep Mine bumps version past serverVersion and re-enqueues
    await resolveConflictKeepLocal(executor, userId, conflicts[0], nextId);
    assert.equal((await listSyncConflicts(executor, userId)).length, 0);

    const afterKeep = await getActivityWithScheduleById(
      executor,
      userId,
      act.activity.id
    );
    assert.equal(afterKeep?.activity.version, 3);
    assert.equal(afterKeep?.activity.syncStatus, 'pending');

    // Pulling remote changes must NOT overwrite local pending activity
    await applyPulledChanges(
      executor,
      userId,
      {
        user_settings: [],
        categories: [],
        resolutions: [],
        resolution_phases: [],
        resolution_steps: [],
        activities: [
          {
            ...act.activity,
            title: 'Should Not Clobber Pending',
            version: 2,
          },
        ],
        activity_schedules: [],
        activity_target_history: [],
        resolution_activities: [],
        activity_logs: [],
        activity_log_revisions: [],
        notifications: [],
        scheduled_rest_days: [],
      },
      '2026-12-23T12:00:00Z'
    );

    const stillLocal = await getActivityWithScheduleById(
      executor,
      userId,
      act.activity.id
    );
    assert.equal(stillLocal?.activity.title, 'Read Java');

    const meta = await getSyncMetadata(executor, userId);
    assert.equal(meta?.lastSyncedAt, '2026-12-23T12:00:00Z');

    // Now verify resolveConflictUseServer cleanly applies server record
    const pendingAfter = await listPendingSyncOperations(executor, userId);
    const rePush = pendingAfter.find((o) => o.entityId === act.activity.id)!;
    await recordSyncPushResults(executor, userId, [
      {
        operationId: rePush.id,
        idempotencyKey: rePush.idempotencyKey,
        entityType: 'activities',
        entityId: act.activity.id,
        status: 'conflict',
        serverVersion: 4,
        serverRecord: {
          ...act.activity,
          title: 'Read Java (Cloud Wins)',
          version: 4,
        },
        reason: 'Remote updated again',
      },
    ]);
    const nextConflicts = await listSyncConflicts(executor, userId);
    await resolveConflictUseServer(executor, userId, nextConflicts[0]);
    const cloudChosen = await getActivityWithScheduleById(
      executor,
      userId,
      act.activity.id
    );
    assert.equal(cloudChosen?.activity.title, 'Read Java (Cloud Wins)');
    assert.equal(cloudChosen?.activity.syncStatus, 'synced');
  } finally {
    close();
  }
});

test('resolutions CRUD, multi-activity linking, and soft deletion', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const act1 = await createActivity(
      executor,
      userId,
      {
        title: 'Practice Java',
        frequency: 'daily',
        trackingType: 'duration',
        targetValue: 60,
        targetUnit: 'mins',
        startDate: '2026-12-23',
      },
      nextId
    );
    const act2 = await createActivity(
      executor,
      userId,
      {
        title: 'Solve LeetCode',
        frequency: 'weekly',
        trackingType: 'count',
        targetValue: 5,
        targetUnit: 'problems',
        startDate: '2026-12-23',
      },
      nextId
    );

    const res = await createResolution(
      executor,
      userId,
      {
        title: 'Learn Java',
        targetValue: 5,
        targetUnit: 'projects',
        currentValue: 1,
        linkedActivityIds: [act1.activity.id, act2.activity.id],
      },
      nextId
    );
    assert.equal(res.links.length, 2);

    const updated = await updateResolution(
      executor,
      userId,
      res.resolution.id,
      {
        currentValue: 3,
        linkedActivityIds: [act1.activity.id],
      },
      nextId
    );
    assert.equal(updated?.resolution.currentValue, 3);
    assert.equal(updated?.links.length, 1);

    // Link act2 back via setActivityResolutions
    await setActivityResolutions(
      executor,
      userId,
      act2.activity.id,
      [res.resolution.id],
      nextId
    );
    const listed = await listResolutionsWithLinks(executor, userId);
    assert.equal(listed.length, 1);
    assert.equal(listed[0].links.length, 2);

    const deleted = await softDeleteResolution(
      executor,
      userId,
      res.resolution.id,
      nextId
    );
    assert.equal(deleted, true);
    assert.equal((await listResolutionsWithLinks(executor, userId)).length, 0);
  } finally {
    close();
  }
});

test('notification rules CRUD, toggling, local IDs, and soft deletion', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const rule = await createNotificationRule(
      executor,
      userId,
      {
        title: 'Evening Habit Check',
        body: 'Review today',
        timeOfDay: '20:30',
        weekdays: [1, 3, 5],
        enabled: true,
      },
      nextId
    );
    assert.equal(rule.timeOfDay, '20:30');
    assert.deepEqual(rule.weekdays, [1, 3, 5]);

    await setLocalNotificationIds(
      executor,
      userId,
      rule.id,
      JSON.stringify(['os-id-1', 'os-id-2'])
    );

    const updated = await updateNotificationRule(
      executor,
      userId,
      rule.id,
      { enabled: false, timeOfDay: '21:00' },
      nextId
    );
    assert.equal(updated?.enabled, false);
    assert.equal(updated?.timeOfDay, '21:00');
    assert.equal(updated?.version, 2);

    const rules = await listNotificationRules(executor, userId);
    assert.equal(rules.length, 1);

    const removed = await softDeleteNotificationRule(
      executor,
      userId,
      rule.id,
      nextId
    );
    assert.ok(removed);
    assert.equal((await listNotificationRules(executor, userId)).length, 0);
  } finally {
    close();
  }
});

test('12 AM rollover preserves Day 1 partial progress, snapshots untouched tasks, and stays editable', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const taskPartial = await createActivity(
      executor,
      userId,
      {
        title: 'Solve Coding Problems',
        frequency: 'daily',
        trackingType: 'quantity',
        targetValue: 10,
        targetUnit: 'problems',
        startDate: '2026-01-01',
      },
      nextId
    );

    const taskUntouched = await createActivity(
      executor,
      userId,
      {
        title: 'Read Book',
        frequency: 'daily',
        trackingType: 'checkbox',
        targetValue: 1,
        targetUnit: 'done',
        startDate: '2026-01-01',
      },
      nextId
    );

    // Ensure created_at is on or before Day 1 so rollover applies cleanly
    await executor.runAsync(
      'UPDATE activities SET created_at = ? WHERE user_id = ?',
      '2026-12-30T08:00:00.000Z',
      userId
    );

    // Day 1: initialize rollover baseline and log partial 8/10 progress
    const initial = await finalizeEndedDaysSnapshot(
      executor,
      userId,
      '2026-12-30',
      nextId
    );
    assert.equal(initial.didRollover, false);

    await recordActivityProgress(
      executor,
      userId,
      { activityId: taskPartial.activity.id, logDate: '2026-12-30', value: 8 },
      nextId
    );

    // Day 2 at 12:00 AM: rollover finalizes Day 1
    const rollover = await finalizeEndedDaysSnapshot(
      executor,
      userId,
      '2026-12-31',
      nextId
    );
    assert.equal(rollover.didRollover, true);
    assert.equal(rollover.finalizedCount, 1); // taskUntouched gets 0 snapshot; taskPartial keeps 8

    const logs = await listLogsInRange(
      executor,
      userId,
      '2026-12-30',
      '2026-12-30'
    );
    const partialLog = logs.find(
      (l) => l.activityId === taskPartial.activity.id
    );
    const untouchedLog = logs.find(
      (l) => l.activityId === taskUntouched.activity.id
    );
    assert.equal(partialLog?.value, 8);
    assert.equal(untouchedLog?.value, 0);
    assert.equal(untouchedLog?.isCompleted, false);

    // Both records remain editable afterward with audit revision history
    const edited = await recordActivityProgress(
      executor,
      userId,
      {
        activityId: taskPartial.activity.id,
        logDate: '2026-12-30',
        value: 10,
        reason: 'Updated next day',
      },
      nextId
    );
    assert.equal(edited.value, 10);
    assert.equal(edited.isCompleted, true);
    const revisions = await listLogRevisions(executor, userId, edited.id);
    assert.equal(revisions.length, 1);
    assert.equal(revisions[0].previousValue, 8);
    assert.equal(revisions[0].newValue, 10);
  } finally {
    close();
  }
});

test('daily check-ins upsert mood, energy, and note offline per date', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const saved = await upsertDailyCheckIn(
      executor,
      userId,
      {
        checkInDate: '2026-12-30',
        mood: 'good',
        energy: 4,
        note: 'Productive morning',
      },
      nextId
    );
    assert.equal(saved.mood, 'good');
    assert.equal(saved.energy, 4);

    const updated = await upsertDailyCheckIn(
      executor,
      userId,
      {
        checkInDate: '2026-12-30',
        mood: 'great',
        energy: 5,
        note: 'Finished everything',
      },
      nextId
    );
    assert.equal(updated.id, saved.id);
    assert.equal(updated.mood, 'great');

    const list = await listDailyCheckIns(executor, userId);
    assert.equal(list.length, 1);
    assert.equal(list[0].note, 'Finished everything');
  } finally {
    close();
  }
});

test('scheduled rest/cheat days and custom accent hex persist offline', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    // Schedule a future rest day in advance
    const rest = await upsertScheduledRestDay(
      executor,
      userId,
      { restDate: '2027-01-03', dayType: 'rest', note: 'Sunday recovery' },
      nextId
    );
    assert.equal(rest.dayType, 'rest');

    // Update same date to cheat day
    const cheat = await upsertScheduledRestDay(
      executor,
      userId,
      { restDate: '2027-01-03', dayType: 'cheat', note: 'Birthday dinner' },
      nextId
    );
    assert.equal(cheat.id, rest.id);
    assert.equal(cheat.dayType, 'cheat');
    assert.equal((await listScheduledRestDays(executor, userId)).length, 1);

    await deleteScheduledRestDay(executor, userId, '2027-01-03');
    assert.equal((await listScheduledRestDays(executor, userId)).length, 0);

    // Custom accent hex persistence
    await updateCustomAccentHex(executor, userId, '#06B6D4');
    assert.equal(await getCustomAccentHex(executor, userId), '#06B6D4');
    await updateCustomAccentHex(executor, userId, null);
    assert.equal(await getCustomAccentHex(executor, userId), null);
  } finally {
    close();
  }
});

test('resolution roadmap mini-tasks create, order, toggle completion, and delete offline', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const res = await createResolution(
      executor,
      userId,
      {
        title: 'Learn Java',
        targetValue: 3,
        targetUnit: 'topics',
        currentValue: 0,
      },
      nextId
    );

    const s1 = await createResolutionStep(
      executor,
      userId,
      { resolutionId: res.resolution.id, title: 'Variables', targetLabel: 'Week 1' },
      nextId
    );
    const s2 = await createResolutionStep(
      executor,
      userId,
      { resolutionId: res.resolution.id, title: 'Objects', targetLabel: 'Week 2' },
      nextId
    );

    assert.equal(s1.sortOrder, 0);
    assert.equal(s2.sortOrder, 1);
    assert.equal(s1.isCompleted, false);
    assert.equal(s1.completedAt, null);

    // Toggle first step complete
    await toggleResolutionStep(executor, userId, s1.id, true);

    const listed = await listResolutionSteps(executor, userId);
    assert.equal(listed.length, 2);
    assert.equal(listed[0].title, 'Variables');
    assert.equal(listed[0].isCompleted, true);
    assert.ok(listed[0].completedAt);
    assert.equal(listed[1].title, 'Objects');
    assert.equal(listed[1].isCompleted, false);

    // Toggle back to incomplete clears completedAt
    await toggleResolutionStep(executor, userId, s1.id, false);
    const afterUncheck = await listResolutionSteps(executor, userId);
    assert.equal(afterUncheck[0].isCompleted, false);
    assert.equal(afterUncheck[0].completedAt, null);

    // Delete second step (soft delete + unlink logs)
    await deleteResolutionStep(executor, userId, s2.id, nextId);
    const remaining = await listResolutionSteps(executor, userId);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].id, s1.id);
  } finally {
    close();
  }
});

test('resolution phases, step editing, reordering, log reassignment, and safe deletion sync cleanly', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const res = await createResolution(
      executor,
      userId,
      { title: 'Learn Java', targetValue: 100, targetUnit: '%', currentValue: 0 },
      nextId
    );
    const act = await createActivity(
      executor,
      userId,
      {
        title: 'Study Java',
        frequency: 'daily',
        trackingType: 'duration',
        targetValue: 1,
        targetUnit: 'hrs',
        startDate: '2026-12-01',
      },
      nextId
    );

    const p1 = await createResolutionPhase(
      executor,
      userId,
      { resolutionId: res.resolution.id, title: 'Foundations', targetLabel: 'Month 1' },
      nextId
    );
    const p2 = await createResolutionPhase(
      executor,
      userId,
      { resolutionId: res.resolution.id, title: 'OOP', targetLabel: 'Month 2' },
      nextId
    );

    const s1 = await createResolutionStep(
      executor,
      userId,
      {
        resolutionId: res.resolution.id,
        phaseId: p1.id,
        title: 'Variables',
        mode: 'numeric',
        targetValue: 5,
        targetUnit: 'hrs',
      },
      nextId
    );
    const s2 = await createResolutionStep(
      executor,
      userId,
      {
        resolutionId: res.resolution.id,
        phaseId: p1.id,
        title: 'Loops',
        mode: 'numeric',
        targetValue: 4,
        targetUnit: 'hrs',
      },
      nextId
    );

    // Edit step target & move to phase 2
    const edited = await updateResolutionStep(
      executor,
      userId,
      s2.id,
      { targetValue: 6, phaseId: p2.id, notes: 'Practice nested loops' },
      nextId
    );
    assert.equal(edited?.targetValue, 6);
    assert.equal(edited?.phaseId, p2.id);
    assert.equal(edited?.notes, 'Practice nested loops');

    // Reorder phases
    await reorderResolutionPhases(executor, userId, [p2.id, p1.id], nextId);
    const orderedPhases = await listResolutionPhases(executor, userId);
    assert.equal(orderedPhases[0].id, p2.id);

    // Reorder steps
    await reorderResolutionSteps(executor, userId, [s2.id, s1.id], nextId);

    // Pin daily log to s1, then soft delete s1 -> log must survive with roadmapStepId = null
    const log = await recordActivityProgress(
      executor,
      userId,
      { activityId: act.activity.id, roadmapStepId: s1.id, logDate: '2026-12-20', value: 2 },
      nextId
    );
    assert.equal(log.roadmapStepId, s1.id);

    await deleteResolutionStep(executor, userId, s1.id, nextId);
    const logsAfter = await listLogsInRange(executor, userId, '2026-12-20', '2026-12-20');
    assert.equal(logsAfter.length, 1);
    assert.equal(logsAfter[0].value, 2);
    assert.equal(logsAfter[0].roadmapStepId, null);

    // Soft-deleting p2 safely unlinks s2 instead of losing it
    await softDeleteResolutionPhase(executor, userId, p2.id, nextId);
    const survivingSteps = await listResolutionSteps(executor, userId);
    assert.equal(survivingSteps.length, 1);
    assert.equal(survivingSteps[0].id, s2.id);
    assert.equal(survivingSteps[0].phaseId, null);

    // Verify sync queue captured phases and steps
    const pendingOps = await listPendingSyncOperations(executor, userId);
    assert.ok(pendingOps.some((o) => o.entityType === 'resolution_phases'));
    assert.ok(pendingOps.some((o) => o.entityType === 'resolution_steps'));

    // Soft-deleting the resolution also soft-deletes remaining steps/phases while preserving daily logs
    const resDeleted = await softDeleteResolution(
      executor,
      userId,
      res.resolution.id,
      nextId
    );
    assert.equal(resDeleted, true);
    assert.equal((await listResolutionSteps(executor, userId)).length, 0);
    assert.equal((await listResolutionPhases(executor, userId)).length, 0);
    const logsStillSafe = await listLogsInRange(executor, userId, '2026-12-20', '2026-12-20');
    assert.equal(logsStillSafe.length, 1);
    assert.equal(logsStillSafe[0].value, 2);
  } finally {
    close();
  }
});
