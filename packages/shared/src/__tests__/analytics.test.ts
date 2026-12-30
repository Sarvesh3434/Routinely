import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity, ActivityLog } from '../types/domain';
import {
  calculateStreaks,
  computeDaySummary,
  computeOverallAnalytics,
  getMonthCalendarCells,
  getYearlyContributionGrid,
  indexLogsByActivity,
} from '../utils/analytics';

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

test('getMonthCalendarCells aligns Monday-first grid and getYearlyContributionGrid builds 12-month grid', () => {
  const activity = makeDailyActivity('a1', '2026-12-01');
  const logsByActivity = indexLogsByActivity([makeLog('a1', '2026-12-01', 1)]);

  // Dec 1, 2026 is a Tuesday -> 1 leading empty cell for Monday
  const monthCells = getMonthCalendarCells({
    year: 2026,
    monthIndex: 11,
    items: [{ activity, schedule: null }],
    logsByActivity,
    todayStr: '2026-12-23',
  });
  assert.equal(monthCells[0].date, null);
  assert.equal(monthCells[1].date, '2026-12-01');
  assert.equal(monthCells[1].summary?.cellState, 'level_4');
  assert.equal(monthCells.length % 7, 0);

  const yearly = getYearlyContributionGrid({
    year: 2026,
    items: [{ activity, schedule: null }],
    logsByActivity,
    todayStr: '2026-12-23',
  });
  assert.equal(yearly.monthLabels.length, 12);
  assert.ok(yearly.weeks.length >= 52 && yearly.weeks.length <= 54);
  assert.equal(yearly.weeks[0].length, 7);
});

test('computeOverallAnalytics aggregates stats, categories, and charts from actual logs', () => {
  const act1 = makeDailyActivity('a1', '2026-12-21');
  const act2 = makeDailyActivity('a2', '2026-12-21');
  const logs = [
    makeLog('a1', '2026-12-21', 1),
    makeLog('a1', '2026-12-22', 1),
    makeLog('a1', '2026-12-23', 1),
  ];

  const analytics = computeOverallAnalytics({
    items: [
      { activity: act1, schedule: null },
      { activity: act2, schedule: null },
    ],
    logs,
    categories: [],
    todayStr: '2026-12-23',
    selectedYear: 2026,
  });

  assert.equal(analytics.totalCompleted, 3);
  assert.equal(analytics.weeklyPerformancePct, 50);
  assert.equal(analytics.charts.daily.length, 7);
  assert.equal(analytics.charts.monthly.length, 12);
  assert.equal(analytics.charts.yearly.length, 4);
  assert.equal(analytics.activityStats.length, 2);
});

test('computeDaySummary excludes unlogged quick-increment drafts on today until completed, explicitly logged, or past midnight', () => {
  const qtyActivity: Activity = {
    ...makeDailyActivity('q1', '2026-12-30'),
    trackingType: 'quantity',
    targetValue: 3,
    targetUnit: 'cups',
  };
  const draftLog: ActivityLog = {
    ...makeLog('q1', '2026-12-30', 2),
    targetValueSnapshot: 3,
    targetUnitSnapshot: 'cups',
    isCompleted: false,
  };
  const draftIds = new Set([draftLog.id]);
  const logsMap = indexLogsByActivity([draftLog]);

  // 1. Today with unlogged +1 draft (2/3): hidden from Today summary progress
  const todayDraft = computeDaySummary({
    items: [{ activity: qtyActivity, schedule: null }],
    logsByActivity: logsMap,
    dateStr: '2026-12-30',
    todayStr: '2026-12-30',
    draftLogIds: draftIds,
  });
  assert.equal(todayDraft.completedCount, 0);
  assert.equal(todayDraft.percentage, 0);

  // 2. Explicitly logged (removed from draftIds): partial 2/3 included in bar, completedCount still 0
  const todayExplicit = computeDaySummary({
    items: [{ activity: qtyActivity, schedule: null }],
    logsByActivity: logsMap,
    dateStr: '2026-12-30',
    todayStr: '2026-12-30',
    draftLogIds: new Set(),
  });
  assert.equal(todayExplicit.completedCount, 0);
  assert.equal(todayExplicit.percentage, 67);

  // 3. Past 12 AM (dateStr < todayStr): Day 1 partial 2/3 automatically counts
  const pastMidnight = computeDaySummary({
    items: [{ activity: qtyActivity, schedule: null }],
    logsByActivity: logsMap,
    dateStr: '2026-12-30',
    todayStr: '2026-12-31',
    draftLogIds: draftIds,
  });
  assert.equal(pastMidnight.percentage, 67);
});

test('scheduled rest and cheat days are neutral and preserve streaks', () => {
  const activity = makeDailyActivity('a1', '2026-12-20');
  const logs = [
    makeLog('a1', '2026-12-20', 1),
    // 2026-12-21 is scheduled as a rest day (no completion required)
    makeLog('a1', '2026-12-22', 1),
  ];
  const restDates = new Set(['2026-12-21', '2026-12-25']);

  const restDaySummary = computeDaySummary({
    items: [{ activity, schedule: null }],
    logsByActivity: indexLogsByActivity(logs),
    dateStr: '2026-12-21',
    todayStr: '2026-12-22',
    restDates,
  });
  assert.equal(restDaySummary.scheduledCount, 0);
  assert.equal(restDaySummary.cellState, 'unscheduled');

  const streaks = calculateStreaks({
    items: [{ activity, schedule: null }],
    logs,
    todayStr: '2026-12-22',
    restDates,
  });
  assert.equal(streaks.currentStreak, 2);
  assert.equal(streaks.longestStreak, 2);
});
