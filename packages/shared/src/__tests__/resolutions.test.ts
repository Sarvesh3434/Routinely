import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity, ActivityLog, Resolution, ResolutionActivity } from '../types/domain';
import { indexLogsByActivity } from '../utils/analytics';
import { computeResolutionProgress } from '../utils/resolutions';

function makeResolution(overrides?: Partial<Resolution>): Resolution {
  return {
    id: 'r1',
    userId: 'u1',
    title: 'Read 12 books',
    description: null,
    targetDate: '2026-12-31',
    targetValue: 12,
    targetUnit: 'books',
    currentValue: 6,
    status: 'active',
    version: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    deletedAt: null,
    syncStatus: 'pending',
    ...overrides,
  };
}

function makeActivity(id: string): Activity {
  return {
    id,
    userId: 'u1',
    categoryId: null,
    title: 'Read daily',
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
  };
}

function makeLink(resolutionId: string, activityId: string): ResolutionActivity {
  return {
    id: `link-${activityId}`,
    userId: 'u1',
    resolutionId,
    activityId,
    weight: 1,
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    deletedAt: null,
    syncStatus: 'pending',
  };
}

test('computeResolutionProgress handles explicit milestones and linked-activity-driven goals', () => {
  const act1 = makeActivity('a1');
  const act2 = makeActivity('a2');
  const logs: ActivityLog[] = [
    {
      id: 'l1',
      userId: 'u1',
      activityId: 'a1',
      logDate: '2026-12-23',
      value: 1,
      targetValueSnapshot: 1,
      targetUnitSnapshot: 'done',
      isCompleted: true,
      note: null,
      version: 1,
      createdAt: '2026-12-23T09:00:00Z',
      updatedAt: '2026-12-23T09:00:00Z',
      deletedAt: null,
      syncStatus: 'pending',
    },
  ];
  const logsByActivity = indexLogsByActivity(logs);

  const booksProgress = computeResolutionProgress({
    resolution: makeResolution(),
    linkedActivities: [{ link: makeLink('r1', 'a1'), activity: act1 }],
    logsByActivity,
    todayStr: '2026-12-23',
  });
  assert.equal(booksProgress.overallPct, 50);
  assert.equal(booksProgress.linkedActivityPct, 100);
  assert.equal(booksProgress.totalLinkedCompletions, 1);

  const percentGoalProgress = computeResolutionProgress({
    resolution: makeResolution({
      title: 'Learn Java',
      targetValue: 100,
      targetUnit: '%',
      currentValue: 0,
    }),
    linkedActivities: [
      { link: makeLink('r1', 'a1'), activity: act1 },
      { link: makeLink('r1', 'a2'), activity: act2 },
    ],
    logsByActivity,
    todayStr: '2026-12-23',
  });
  assert.equal(percentGoalProgress.linkedCount, 2);
  assert.equal(percentGoalProgress.linkedActivityPct, 50);
  assert.equal(percentGoalProgress.overallPct, 50);
});
