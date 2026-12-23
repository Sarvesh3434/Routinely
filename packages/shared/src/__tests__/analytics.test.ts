import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity, ActivityLog } from '../types/domain';
import { calculateStreaks, computeDaySummary, indexLogsByActivity } from '../utils/analytics';

function makeDailyActivity(id: string, startDate: string): Activity {
  return {
    id,
    userId: 'u1',
    categoryId: null,
    title: 'Habit',
    description: null,
    frequency: 'daily',
    trackingType: 'checkbox',
    targetValue: 1,
    targetUnit: 'done',
    status: 'active',
    startDate,
    endDate: null,
    color: null,
    sortOrder: 1,
    version: 1,
    createdAt: `${startDate}T00:00:00Z`,
    updatedAt: `${startDate}T00:00:00Z`,
    deletedAt: null,
    syncStatus: 'pending',
  };
}

function makeLog(activityId: string, logDate: string, value = 1): ActivityLog {
  return {
    id: `${activityId}-${logDate}`,
    userId: 'u1',
    activityId,
    logDate,
    value,
    targetValueSnapshot: 1,
    targetUnitSnapshot: 'done',
    isCompleted: value >= 1,
    note: null,
    version: 1,
    createdAt: `${logDate}T09:00:00Z`,
    updatedAt: `${logDate}T09:00:00Z`,
    deletedAt: null,
    syncStatus: 'pending',
  };
}

test('calculateStreaks preserves active streak if today is not yet finished and skips unscheduled days', () => {
  const activity = makeDailyActivity('a1', '2026-12-19');
  // Scheduled Mon-Sat (1..6), Sunday (2026-12-20) is unscheduled
  const schedule = {
    id: 's1',
    userId: 'u1',
    activityId: 'a1',
    weekdays: [1, 2, 3, 4, 5, 6],
    intervalCount: 1,
    dayOfMonth: null,
    version: 1,
    createdAt: '2026-12-19T00:00:00Z',
    updatedAt: '2026-12-19T00:00:00Z',
    deletedAt: null,
    syncStatus: 'pending' as const,
  };

  // Completed Sat Dec 19, Mon Dec 21, Tue Dec 22. Today is Wed Dec 23 (pending).
  const logs = [
    makeLog('a1', '2026-12-19', 1),
    makeLog('a1', '2026-12-21', 1),
    makeLog('a1', '2026-12-22', 1),
  ];

  const streaks = calculateStreaks({
    items: [{ activity, schedule }],
    logs,
    todayStr: '2026-12-23',
  });

  assert.equal(streaks.currentStreak, 3);
  assert.equal(streaks.longestStreak, 3);

  // Completing today increments currentStreak to 4
  const streaksWithToday = calculateStreaks({
    items: [{ activity, schedule }],
    logs: [...logs, makeLog('a1', '2026-12-23', 1)],
    todayStr: '2026-12-23',
  });

  assert.equal(streaksWithToday.currentStreak, 4);
  assert.equal(streaksWithToday.longestStreak, 4);
});

test('computeDaySummary keeps future dates neutral even when activities exist', () => {
  const activity = makeDailyActivity('a1', '2026-12-20');
  const summary = computeDaySummary({
    items: [{ activity, schedule: null }],
    logsByActivity: indexLogsByActivity([]),
    dateStr: '2026-12-25',
    todayStr: '2026-12-23',
  });

  assert.equal(summary.cellState, 'future');
});
