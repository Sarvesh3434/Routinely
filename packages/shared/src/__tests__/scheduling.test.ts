import assert from 'node:assert/strict';
import test from 'node:test';
import type { ActivityLog } from '../types/domain';
import {
  addDays,
  computePeriodProgress,
  getPeriodRange,
  isActivityScheduledOnDate,
} from '../utils/scheduling';

test('addDays shifts calendar dates safely', () => {
  assert.equal(addDays('2026-12-23', -1), '2026-12-22');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('getPeriodRange returns accurate daily, weekly, monthly, and yearly bounds', () => {
  assert.deepEqual(getPeriodRange('daily', '2026-12-23'), {
    start: '2026-12-23',
    end: '2026-12-23',
    label: 'Today',
  });
  assert.deepEqual(getPeriodRange('weekly', '2026-12-23'), {
    start: '2026-12-21',
    end: '2026-12-27',
    label: 'This week',
  });
  assert.deepEqual(getPeriodRange('monthly', '2026-02-14'), {
    start: '2026-02-01',
    end: '2026-02-28',
    label: 'This month',
  });
  assert.deepEqual(getPeriodRange('yearly', '2026-12-23'), {
    start: '2026-01-01',
    end: '2026-12-31',
    label: 'This year',
  });
});

test('isActivityScheduledOnDate respects status, bounds, weekdays, and dayOfMonth', () => {
  const dailyActivity = {
    frequency: 'daily' as const,
    status: 'active' as const,
    startDate: '2026-12-21',
    endDate: '2026-12-25',
  };
  const monWedFri = { weekdays: [1, 3, 5], dayOfMonth: null };

  assert.equal(
    isActivityScheduledOnDate(dailyActivity, monWedFri, '2026-12-21'),
    true
  ); // Mon
  assert.equal(
    isActivityScheduledOnDate(dailyActivity, monWedFri, '2026-12-22'),
    false
  ); // Tue
  assert.equal(
    isActivityScheduledOnDate(dailyActivity, monWedFri, '2026-12-28'),
    false
  ); // Past endDate
});

test('computePeriodProgress supports partial daily completion and weekly period aggregation', () => {
  const waterProgress = computePeriodProgress({
    activity: {
      frequency: 'daily',
      trackingType: 'quantity',
      targetValue: 3,
      targetUnit: 'litres',
    },
    logsInPeriod: [
      {
        id: '1',
        userId: 'u',
        activityId: 'a1',
        logDate: '2026-12-23',
        value: 1.5,
        targetValueSnapshot: 3,
        targetUnitSnapshot: 'litres',
        isCompleted: false,
        note: null,
        version: 1,
        createdAt: '2026-12-23T08:00:00Z',
        updatedAt: '2026-12-23T08:00:00Z',
        deletedAt: null,
        syncStatus: 'pending',
      },
    ],
    anchorDateStr: '2026-12-23',
  });

  assert.equal(waterProgress.currentValue, 1.5);
  assert.equal(waterProgress.percentage, 50);
  assert.equal(waterProgress.isCompleted, false);

  const weeklyLogs: ActivityLog[] = ['2026-12-21', '2026-12-23', '2026-12-24'].map(
    (date, i) => ({
      id: `l-${i}`,
      userId: 'u',
      activityId: 'a2',
      logDate: date,
      value: 1,
      targetValueSnapshot: 5,
      targetUnitSnapshot: 'times',
      isCompleted: false,
      note: null,
      version: 1,
      createdAt: `${date}T08:00:00Z`,
      updatedAt: `${date}T08:00:00Z`,
      deletedAt: null,
      syncStatus: 'pending',
    })
  );

  const exerciseProgress = computePeriodProgress({
    activity: {
      frequency: 'weekly',
      trackingType: 'count',
      targetValue: 5,
      targetUnit: 'times',
    },
    logsInPeriod: weeklyLogs,
    anchorDateStr: '2026-12-24',
  });

  assert.equal(exerciseProgress.currentValue, 3);
  assert.equal(exerciseProgress.percentage, 60);
  assert.equal(exerciseProgress.periodLabel, 'This week');
  assert.equal(exerciseProgress.isCompleted, false);
});
