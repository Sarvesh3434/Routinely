import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completionRatioToLevel,
  getMondayWeekDates,
  parseLocalDate,
  resolveHeatmapCellState,
} from '../utils/heatmap';

test('getMondayWeekDates always returns 7 days starting Monday', () => {
  // 2026-12-23 is a Wednesday
  const week = getMondayWeekDates(parseLocalDate('2026-12-23'));
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-12-21'); // Monday
  assert.equal(week[6], '2026-12-27'); // Sunday
});

test('completionRatioToLevel maps thresholds accurately', () => {
  assert.equal(completionRatioToLevel(0), 0);
  assert.equal(completionRatioToLevel(0.25), 1);
  assert.equal(completionRatioToLevel(0.5), 2);
  assert.equal(completionRatioToLevel(0.8), 3);
  assert.equal(completionRatioToLevel(1), 4);
});

test('resolveHeatmapCellState handles future and unscheduled days neutrally', () => {
  assert.equal(
    resolveHeatmapCellState({
      date: '2026-12-24',
      today: '2026-12-23',
      scheduledCount: 3,
      completionRatio: 0,
    }),
    'future'
  );
  assert.equal(
    resolveHeatmapCellState({
      date: '2026-12-22',
      today: '2026-12-23',
      scheduledCount: 0,
      completionRatio: 0,
    }),
    'unscheduled'
  );
  assert.equal(
    resolveHeatmapCellState({
      date: '2026-12-22',
      today: '2026-12-23',
      scheduledCount: 2,
      completionRatio: 1,
    }),
    'level_4'
  );
});
