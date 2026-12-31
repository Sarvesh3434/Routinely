import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity, ActivityLog, Resolution } from '../types/domain';
import {
  computeMilestones,
  computeWeeklyCoachSummary,
  parseQuickLogInput,
} from '../utils/insights';

function makeActivity(
  id: string,
  title: string,
  overrides: Partial<Activity> = {}
): Activity {
  return {
    id,
    userId: 'u1',
    categoryId: null,
    title,
    description: null,
    frequency: 'daily',
    trackingType: 'checkbox',
    targetValue: 1,
    targetUnit: 'done',
    status: 'active',
    startDate: '2026-12-01',
    endDate: null,
    color: null,
    sortOrder: 1,
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    deletedAt: null,
    syncStatus: 'pending',
    ...overrides,
  };
}

function makeLog(
  activityId: string,
  logDate: string,
  value: number,
  target: number
): ActivityLog {
  return {
    id: `${activityId}-${logDate}`,
    userId: 'u1',
    activityId,
    logDate,
    value,
    targetValueSnapshot: target,
    targetUnitSnapshot: 'unit',
    isCompleted: value >= target,
    note: null,
    version: 1,
    createdAt: `${logDate}T08:00:00Z`,
    updatedAt: `${logDate}T08:00:00Z`,
    deletedAt: null,
    syncStatus: 'pending',
  };
}

test('computeMilestones unlocks streak, total, perfect day, and goal badges from real data', () => {
  const a1 = makeActivity('a1', 'Water');
  const a2 = makeActivity('a2', 'Walk');
  const logs = [
    makeLog('a1', '2026-12-28', 1, 1),
    makeLog('a2', '2026-12-28', 1, 1),
    makeLog('a1', '2026-12-29', 1, 1),
    makeLog('a2', '2026-12-29', 1, 1),
    makeLog('a1', '2026-12-30', 1, 1),
    makeLog('a2', '2026-12-30', 1, 1),
  ];
  const resolutions: Resolution[] = [
    {
      id: 'r1',
      userId: 'u1',
      title: 'Stay fit',
      description: null,
      targetDate: null,
      targetValue: 10,
      targetUnit: 'workouts',
      currentValue: 2,
      status: 'active',
      version: 1,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      deletedAt: null,
      syncStatus: 'pending',
    },
  ];

  const badges = computeMilestones({
    items: [
      { activity: a1, schedule: null },
      { activity: a2, schedule: null },
    ],
    logs,
    resolutions,
    resolutionSteps: [
      {
        id: 'step-1',
        userId: 'u1',
        resolutionId: 'r1',
        phaseId: null,
        title: 'Week 1',
        targetLabel: 'Week 1',
        mode: 'checkbox',
        targetValue: 1,
        targetUnit: 'done',
        startDate: null,
        dueDate: null,
        notes: null,
        resourceUrl: null,
        isCompleted: true,
        completedAt: '2026-12-30T10:00:00Z',
        sortOrder: 0,
        version: 1,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-30T10:00:00Z',
        deletedAt: null,
        syncStatus: 'pending',
      },
    ],
    restDays: [
      {
        id: 'rest-1',
        userId: 'u1',
        restDate: '2026-12-31',
        dayType: 'rest',
        note: 'Recovery',
        version: 1,
        createdAt: '2026-12-30T00:00:00Z',
        updatedAt: '2026-12-30T00:00:00Z',
        deletedAt: null,
        syncStatus: 'pending',
      },
    ],
    todayStr: '2026-12-30',
  });

  const byId = new Map(badges.map((b) => [b.id, b]));
  assert.equal(badges.length, 16);
  assert.equal(byId.get('first_step')?.unlocked, true);
  assert.equal(byId.get('streak_3')?.unlocked, true);
  assert.equal(byId.get('streak_7')?.unlocked, false);
  assert.equal(byId.get('streak_14')?.unlocked, false);
  assert.equal(byId.get('streak_100')?.unlocked, false);
  assert.equal(byId.get('completed_50')?.unlocked, false);
  assert.equal(byId.get('completed_250')?.unlocked, false);
  assert.equal(byId.get('perfect_day')?.unlocked, true);
  assert.equal(byId.get('perfect_week')?.unlocked, false);
  assert.equal(byId.get('goal_setter')?.unlocked, true);
  assert.equal(byId.get('roadmap_first')?.unlocked, true);
  assert.equal(byId.get('roadmap_10')?.unlocked, false);
  assert.equal(byId.get('smart_recovery')?.unlocked, true);
});

test('computeWeeklyCoachSummary reports completion percentage, best day, and tip', () => {
  const a1 = makeActivity('a1', 'Read');
  const a2 = makeActivity('a2', 'Exercise');
  const logs = [
    makeLog('a1', '2026-12-28', 1, 1),
    makeLog('a2', '2026-12-28', 1, 1),
    makeLog('a1', '2026-12-29', 1, 1),
    makeLog('a1', '2026-12-30', 1, 1),
  ];

  const coach = computeWeeklyCoachSummary({
    items: [
      { activity: a1, schedule: null },
      { activity: a2, schedule: null },
    ],
    logs,
    todayStr: '2026-12-30',
  });

  assert.equal(coach.completedLast7, 4);
  assert.equal(coach.scheduledLast7, 14);
  assert.equal(coach.topHabitTitle, 'Read');
  assert.equal(coach.needsAttentionTitle, 'Exercise');
  assert.ok(coach.tip.length > 0);
});

test('parseQuickLogInput matches natural-language entries and converts duration units', () => {
  const activities = [
    makeActivity('w1', 'Drink Water', {
      trackingType: 'quantity',
      targetValue: 3,
      targetUnit: 'liters',
    }),
    makeActivity('j1', 'Study Java', {
      trackingType: 'duration',
      targetValue: 2,
      targetUnit: 'hours',
    }),
    makeActivity('m1', 'Meditate'),
  ];

  const matches = parseQuickLogInput(
    'water 1.5l and study java 30 mins, meditate',
    activities
  );
  assert.equal(matches.length, 3);
  assert.equal(matches[0].activityId, 'w1');
  assert.equal(matches[0].value, 1.5);
  assert.equal(matches[1].activityId, 'j1');
  assert.equal(matches[1].value, 0.5);
  assert.equal(matches[2].activityId, 'm1');
  assert.equal(matches[2].value, 1);
});
