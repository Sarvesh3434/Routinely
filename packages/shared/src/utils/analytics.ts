import type {
  Activity,
  ActivityLog,
  ActivitySchedule,
  HeatmapCellState,
} from '../types/domain';
import { parseLocalDate, resolveHeatmapCellState, toLocalDateString } from './heatmap';
import {
  addDays,
  computePeriodProgress,
  isActivityScheduledOnDate,
} from './scheduling';

export interface SchedulableActivity {
  activity: Activity;
  schedule: ActivitySchedule | null;
}

export interface DaySummary {
  date: string;
  scheduledCount: number;
  completedCount: number;
  pendingCount: number;
  completionRatio: number;
  percentage: number;
  cellState: HeatmapCellState;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
}

export function indexLogsByActivity(
  logs: ActivityLog[]
): Map<string, ActivityLog[]> {
  const map = new Map<string, ActivityLog[]>();
  for (const log of logs) {
    if (log.deletedAt) continue;
    const list = map.get(log.activityId);
    if (list) {
      list.push(log);
    } else {
      map.set(log.activityId, [log]);
    }
  }
  return map;
}

export function computeDaySummary(params: {
  items: SchedulableActivity[];
  logsByActivity: Map<string, ActivityLog[]>;
  dateStr: string;
  todayStr: string;
}): DaySummary {
  const { items, logsByActivity, dateStr, todayStr } = params;

  const scheduled = items.filter((item) =>
    isActivityScheduledOnDate(item.activity, item.schedule, dateStr)
  );

  const scheduledCount = scheduled.length;
  if (scheduledCount === 0) {
    return {
      date: dateStr,
      scheduledCount: 0,
      completedCount: 0,
      pendingCount: 0,
      completionRatio: 0,
      percentage: 0,
      cellState: resolveHeatmapCellState({
        date: dateStr,
        today: todayStr,
        scheduledCount: 0,
        completionRatio: 0,
      }),
    };
  }

  let ratioSum = 0;
  let completedCount = 0;

  for (const item of scheduled) {
    const progress = computePeriodProgress({
      activity: item.activity,
      logsInPeriod: logsByActivity.get(item.activity.id) ?? [],
      anchorDateStr: dateStr,
    });
    ratioSum += progress.ratio;
    if (progress.isCompleted) {
      completedCount += 1;
    }
  }

  const completionRatio = ratioSum / scheduledCount;
  const percentage = Math.round(completionRatio * 100);
  const cellState = resolveHeatmapCellState({
    date: dateStr,
    today: todayStr,
    scheduledCount,
    completionRatio,
  });

  return {
    date: dateStr,
    scheduledCount,
    completedCount,
    pendingCount: scheduledCount - completedCount,
    completionRatio,
    percentage,
    cellState,
  };
}

export function calculateStreaks(params: {
  items: SchedulableActivity[];
  logs: ActivityLog[];
  todayStr: string;
}): StreakSummary {
  const { items, logs, todayStr } = params;
  const activeItems = items.filter((item) => item.activity.status === 'active');
  if (activeItems.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let earliestStart = todayStr;
  for (const item of activeItems) {
    if (item.activity.startDate < earliestStart) {
      earliestStart = item.activity.startDate;
    }
  }

  // Cap lookback at 730 days to keep iteration fast on multi-year histories.
  const maxLookbackDate = addDays(todayStr, -730);
  const startDate =
    earliestStart < maxLookbackDate ? maxLookbackDate : earliestStart;

  const logsByActivity = indexLogsByActivity(logs);
  let running = 0;
  let longest = 0;
  let current = 0;

  const startMs = parseLocalDate(startDate).getTime();
  const endMs = parseLocalDate(todayStr).getTime();
  const cursor = new Date(startMs);

  while (cursor.getTime() <= endMs) {
    const dateStr = toLocalDateString(cursor);
    const summary = computeDaySummary({
      items: activeItems,
      logsByActivity,
      dateStr,
      todayStr,
    });

    if (summary.scheduledCount > 0) {
      if (summary.completedCount === summary.scheduledCount) {
        running += 1;
        if (running > longest) {
          longest = running;
        }
        current = running;
      } else if (dateStr === todayStr) {
        // Today is still in progress: preserve consecutive streak ending yesterday.
        current = running;
      } else {
        running = 0;
        current = 0;
      }
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    currentStreak: current,
    longestStreak: longest,
  };
}
