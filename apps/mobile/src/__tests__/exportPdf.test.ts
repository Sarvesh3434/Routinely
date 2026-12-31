import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReportHtml } from '../utils/exportPdfHtml';

test('buildReportHtml renders KPIs, activities, roadmaps, logs, and escapes HTML', () => {
  const base = {
    userId: 'u1',
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    deletedAt: null,
    syncStatus: 'synced' as const,
  };

  const html = buildReportHtml({
    displayName: 'Sarvesh <Dev>',
    generatedDate: '2026-12-31',
    currentStreak: 7,
    longestStreak: 14,
    totalCompleted: 42,
    overallCompletionPct: 86,
    activities: [
      {
        ...base,
        id: 'a1',
        categoryId: null,
        title: 'Study Java',
        description: null,
        frequency: 'daily',
        trackingType: 'duration',
        targetValue: 2,
        targetUnit: 'hrs',
        status: 'active',
        startDate: '2026-12-01',
        endDate: null,
        color: null,
        sortOrder: 0,
      },
    ],
    resolutions: [
      {
        ...base,
        id: 'r1',
        title: 'Learn Java',
        description: null,
        targetDate: '2027-03-01',
        targetValue: 100,
        targetUnit: '%',
        currentValue: 0,
        status: 'active',
      },
    ],
    resolutionSteps: [
      {
        ...base,
        id: 's1',
        resolutionId: 'r1',
        phaseId: null,
        title: 'Variables',
        targetLabel: 'Week 1',
        mode: 'numeric',
        targetValue: 5,
        targetUnit: 'hrs',
        startDate: null,
        dueDate: null,
        notes: null,
        resourceUrl: null,
        isCompleted: true,
        completedAt: '2026-12-07T00:00:00Z',
        sortOrder: 0,
      },
      {
        ...base,
        id: 's2',
        resolutionId: 'r1',
        phaseId: null,
        title: 'Objects',
        targetLabel: 'Week 2',
        mode: 'numeric',
        targetValue: 5,
        targetUnit: 'hrs',
        startDate: null,
        dueDate: null,
        notes: null,
        resourceUrl: null,
        isCompleted: false,
        completedAt: null,
        sortOrder: 1,
      },
    ],
    logs: [
      {
        ...base,
        id: 'l1',
        activityId: 'a1',
        roadmapStepId: 's1',
        logDate: '2026-12-30',
        value: 2,
        targetValueSnapshot: 2,
        targetUnitSnapshot: 'hrs',
        isCompleted: true,
        note: 'Finished <loops>',
      },
    ],
  });

  assert.ok(html.includes('Sarvesh &lt;Dev&gt;'));
  assert.ok(html.includes('7d'));
  assert.ok(html.includes('14d'));
  assert.ok(html.includes('42'));
  assert.ok(html.includes('86%'));
  assert.ok(html.includes('Study Java'));
  assert.ok(html.includes('Learn Java'));
  assert.ok(html.includes('1/2 steps'));
  assert.ok(html.includes('Next: Objects'));
  assert.ok(html.includes('Finished &lt;loops&gt;'));
});
