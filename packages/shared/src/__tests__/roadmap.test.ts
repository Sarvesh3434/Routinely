import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  ActivityLog,
  Resolution,
  ResolutionPhase,
  ResolutionStep,
} from '../types/domain';
import {
  computeResolutionRoadmapTree,
  parseBulkRoadmapText,
  ROADMAP_TEMPLATES,
} from '../utils/roadmap';

const baseMeta = {
  userId: 'u1',
  version: 1,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  deletedAt: null,
  syncStatus: 'synced' as const,
};

test('computeResolutionRoadmapTree rolls up daily logs -> weekly steps -> monthly phases -> resolution (Option A weighted)', () => {
  const resolution: Resolution = {
    ...baseMeta,
    id: 'r1',
    title: 'Learn Java',
    description: null,
    targetDate: '2027-03-01',
    targetValue: 100,
    targetUnit: '%',
    currentValue: 0,
    status: 'active',
  };

  const phases: ResolutionPhase[] = [
    {
      ...baseMeta,
      id: 'p1',
      resolutionId: 'r1',
      title: 'Foundations',
      targetLabel: 'Month 1',
      startDate: '2026-12-01',
      dueDate: '2026-12-31',
      sortOrder: 0,
    },
    {
      ...baseMeta,
      id: 'p2',
      resolutionId: 'r1',
      title: 'OOP',
      targetLabel: 'Month 2',
      startDate: '2027-01-01',
      dueDate: '2027-01-31',
      sortOrder: 1,
    },
  ];

  const steps: ResolutionStep[] = [
    {
      ...baseMeta,
      id: 's1',
      resolutionId: 'r1',
      phaseId: 'p1',
      title: 'Variables',
      targetLabel: 'Week 1',
      mode: 'numeric',
      targetValue: 5,
      targetUnit: 'hrs',
      startDate: null,
      dueDate: '2026-12-07',
      notes: null,
      resourceUrl: null,
      isCompleted: false,
      completedAt: null,
      sortOrder: 0,
    },
    {
      ...baseMeta,
      id: 's2',
      resolutionId: 'r1',
      phaseId: 'p1',
      title: 'Objects',
      targetLabel: 'Week 2',
      mode: 'numeric',
      targetValue: 10,
      targetUnit: 'hrs',
      startDate: null,
      dueDate: '2027-01-10',
      notes: null,
      resourceUrl: null,
      isCompleted: false,
      completedAt: null,
      sortOrder: 1,
    },
    {
      ...baseMeta,
      id: 's3',
      resolutionId: 'r1',
      phaseId: 'p2',
      title: 'Inheritance',
      targetLabel: 'Week 3',
      mode: 'numeric',
      targetValue: 5,
      targetUnit: 'hrs',
      startDate: null,
      dueDate: '2027-01-20',
      notes: null,
      resourceUrl: null,
      isCompleted: false,
      completedAt: null,
      sortOrder: 0,
    },
  ];

  const logs: ActivityLog[] = [
    {
      ...baseMeta,
      id: 'l1',
      activityId: 'a-java',
      roadmapStepId: null,
      logDate: '2026-12-02',
      value: 7, // Fills s1 (5/5 = 100%) and overflows 2 hrs into s2 (2/10 = 20%)
      targetValueSnapshot: 1,
      targetUnitSnapshot: 'hrs',
      isCompleted: true,
      note: null,
    },
    {
      ...baseMeta,
      id: 'l2',
      activityId: 'a-java',
      roadmapStepId: 's3', // Explicitly pinned to s3 (2/5 = 40%)
      logDate: '2026-12-03',
      value: 2,
      targetValueSnapshot: 1,
      targetUnitSnapshot: 'hrs',
      isCompleted: true,
      note: null,
    },
  ];

  const tree = computeResolutionRoadmapTree({
    resolution,
    phases,
    steps,
    linkedActivityIds: ['a-java'],
    logs,
    todayStr: '2026-12-10',
  });

  // Week 1: 5/5 (100%), Week 2: 2/10 (20%), Week 3: 2/5 (40%)
  assert.equal(tree.allSteps[0].loggedValue, 5);
  assert.equal(tree.allSteps[0].percentage, 100);
  assert.equal(tree.allSteps[0].isEffectivelyComplete, true);

  assert.equal(tree.allSteps[1].loggedValue, 2);
  assert.equal(tree.allSteps[1].percentage, 20);
  assert.equal(tree.allSteps[1].isEffectivelyComplete, false);

  assert.equal(tree.allSteps[2].loggedValue, 2);
  assert.equal(tree.allSteps[2].percentage, 40);

  // Month 1 (Option A weighted): (5 + 2) / (5 + 10) = 7/15 = 47%
  assert.equal(tree.phases[0].completedUnits, 7);
  assert.equal(tree.phases[0].totalUnits, 15);
  assert.equal(tree.phases[0].percentage, 47);
  assert.equal(tree.phases[0].commonUnit, 'hrs');

  // Month 2: 2/5 = 40%
  assert.equal(tree.phases[1].percentage, 40);

  // Long-term resolution: (5 + 2 + 2) / (5 + 10 + 5) = 9/20 = 45%
  assert.equal(tree.completedUnits, 9);
  assert.equal(tree.totalUnits, 20);
  assert.equal(tree.percentage, 45);
  assert.equal(tree.activeFocusStep?.step.id, 's2');
});

test('parseBulkRoadmapText parses labels, numeric targets, and checkbox items', () => {
  const parsed = parseBulkRoadmapText(
    [
      'Week 1: Variables - 5 hrs',
      'Objects (6 hours)',
      '- Final Review',
    ].join('\n')
  );

  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[0], {
    title: 'Variables',
    targetLabel: 'Week 1',
    mode: 'numeric',
    targetValue: 5,
    targetUnit: 'hrs',
  });
  assert.equal(parsed[1].mode, 'numeric');
  assert.equal(parsed[1].targetValue, 6);
  assert.equal(parsed[1].targetUnit, 'hrs');
  assert.equal(parsed[2].title, 'Final Review');
  assert.equal(parsed[2].mode, 'checkbox');
  assert.ok(ROADMAP_TEMPLATES.length >= 4);
});
