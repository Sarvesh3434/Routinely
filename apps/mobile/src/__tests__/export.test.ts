import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity, ActivityLog } from '@routinely/shared';
import { buildExportJson, buildLogsCsv } from '../utils/exportSerializers';

test('buildExportJson and buildLogsCsv serialize offline records accurately', () => {
  const activity: Activity = {
    id: 'a1',
    userId: 'u1',
    categoryId: null,
    title: 'Read, Reflect & Write',
    description: null,
    frequency: 'daily',
    trackingType: 'numeric',
    targetValue: 20,
    targetUnit: 'pages',
    status: 'active',
    startDate: '2026-12-23',
    endDate: null,
    color: null,
    sortOrder: 1,
    version: 1,
    createdAt: '2026-12-23T00:00:00Z',
    updatedAt: '2026-12-23T00:00:00Z',
    deletedAt: null,
    syncStatus: 'pending',
  };

  const log: ActivityLog = {
    id: 'l1',
    userId: 'u1',
    activityId: 'a1',
    logDate: '2026-12-23',
    value: 15,
    targetValueSnapshot: 20,
    targetUnitSnapshot: 'pages',
    isCompleted: false,
    note: 'Chapter 3',
    version: 1,
    createdAt: '2026-12-23T09:00:00Z',
    updatedAt: '2026-12-23T09:00:00Z',
    deletedAt: null,
    syncStatus: 'pending',
  };

  const json = JSON.parse(
    buildExportJson({
      userId: 'u1',
      categories: [],
      activities: [activity],
      logs: [log],
      resolutions: [],
    })
  ) as { app: string; activities: Activity[]; logs: ActivityLog[] };
  assert.equal(json.app, 'Routinely');
  assert.equal(json.activities.length, 1);
  assert.equal(json.logs.length, 1);

  const csv = buildLogsCsv({ activities: [activity], logs: [log] });
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes('"Read, Reflect & Write"'));
  assert.ok(lines[1].includes('15,20,pages,false,Chapter 3'));
});
