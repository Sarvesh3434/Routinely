import type {
  Activity,
  ActivityLog,
  ActivitySchedule,
  Category,
  HeatmapCellState,
} from '../types/domain';
import {
  getIsoWeekday,
  getMondayWeekDates,
  parseLocalDate,
  resolveHeatmapCellState,
  toLocalDateString,
} from './heatmap';
import {
  addDays,
  computePeriodProgress,
  getPeriodRange,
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

export interface MonthCalendarCell {
  key: string;
  date: string | null;
  dayNumber: number | null;
  summary: DaySummary | null;
}

export interface YearlyGridCell {
  key: string;
  date: string;
  inYear: boolean;
  summary: DaySummary | null;
}

export interface YearlyMonthLabel {
  monthIndex: number;
  label: string;
  weekIndex: number;
}

export interface YearlyContributionGrid {
  year: number;
  weeks: YearlyGridCell[][]; // [weekIndex][0..6 (Mon..Sun)]
  monthLabels: YearlyMonthLabel[];
}

export interface ChartPoint {
  label: string;
  value: number; // 0..100 percentage
}

export interface CategoryStat {
  categoryId: string | null;
  name: string;
  color: string;
  activityCount: number;
  completionPct: number;
  completedCount: number;
}

export interface ActivityStat {
  activityId: string;
  title: string;
  frequency: Activity['frequency'];
  trackingType: Activity['trackingType'];
  targetValue: number;
  targetUnit: string;
  completionPct: number;
  totalLoggedValue: number;
  scheduledCount: number;
  completedCount: number;
}

export interface OverallAnalytics {
  totalCompleted: number;
  overallCompletionPct: number;
  streaks: StreakSummary;
  weeklyPerformancePct: number;
  monthlyPerformancePct: number;
  yearlyPerformancePct: number;
  categoryStats: CategoryStat[];
  activityStats: ActivityStat[];
  charts: {
    daily: ChartPoint[];
    weekly: ChartPoint[];
    monthly: ChartPoint[];
    yearly: ChartPoint[];
  };
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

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

function filterItems(
  items: SchedulableActivity[],
  filterActivityId?: string | null
): SchedulableActivity[] {
  if (!filterActivityId) return items;
  return items.filter((item) => item.activity.id === filterActivityId);
}

export function computeDaySummary(params: {
  items: SchedulableActivity[];
  logsByActivity: Map<string, ActivityLog[]>;
  dateStr: string;
  todayStr: string;
  draftLogIds?: Set<string>;
  restDates?: Set<string>;
}): DaySummary {
  const { items, logsByActivity, dateStr, todayStr, draftLogIds, restDates } =
    params;

  if (restDates?.has(dateStr)) {
    return {
      date: dateStr,
      scheduledCount: 0,
      completedCount: 0,
      pendingCount: 0,
      completionRatio: 0,
      percentage: 0,
      cellState: 'unscheduled',
    };
  }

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
    const isUnloggedTodayDraft =
      dateStr === todayStr &&
      !progress.isCompleted &&
      Boolean(progress.todayLog && draftLogIds?.has(progress.todayLog.id));
    ratioSum += isUnloggedTodayDraft ? 0 : progress.ratio;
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
  restDates?: Set<string>;
}): StreakSummary {
  const { items, logs, todayStr, restDates } = params;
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

  const maxLookbackDate = addDays(todayStr, -730);
  const startDate =
    earliestStart < maxLookbackDate ? maxLookbackDate : earliestStart;

  const logsByActivity = indexLogsByActivity(logs);
  let running = 0;
  let longest = 0;
  let current = 0;

  const cursor = parseLocalDate(startDate);
  const endMs = parseLocalDate(todayStr).getTime();

  while (cursor.getTime() <= endMs) {
    const dateStr = toLocalDateString(cursor);
    const summary = computeDaySummary({
      items: activeItems,
      logsByActivity,
      dateStr,
      todayStr,
      restDates,
    });

    if (summary.scheduledCount > 0) {
      if (summary.completedCount === summary.scheduledCount) {
        running += 1;
        if (running > longest) {
          longest = running;
        }
        current = running;
      } else if (dateStr === todayStr) {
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

export function getMonthCalendarCells(params: {
  year: number;
  monthIndex: number; // 0..11
  items: SchedulableActivity[];
  logsByActivity: Map<string, ActivityLog[]>;
  todayStr: string;
  filterActivityId?: string | null;
  restDates?: Set<string>;
}): MonthCalendarCell[] {
  const {
    year,
    monthIndex,
    items,
    logsByActivity,
    todayStr,
    filterActivityId,
    restDates,
  } = params;
  const scopedItems = filterItems(items, filterActivityId);
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingEmpty = getIsoWeekday(firstDay) - 1; // 0 for Monday .. 6 for Sunday

  const cells: MonthCalendarCell[] = [];

  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({
      key: `empty-lead-${year}-${monthIndex}-${i}`,
      date: null,
      dayNumber: null,
      summary: null,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = toLocalDateString(new Date(year, monthIndex, day));
    const summary = computeDaySummary({
      items: scopedItems,
      logsByActivity,
      dateStr,
      todayStr,
      restDates,
    });
    cells.push({
      key: dateStr,
      date: dateStr,
      dayNumber: day,
      summary,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      key: `empty-trail-${year}-${monthIndex}-${cells.length}`,
      date: null,
      dayNumber: null,
      summary: null,
    });
  }

  return cells;
}

export function getYearlyContributionGrid(params: {
  year: number;
  items: SchedulableActivity[];
  logsByActivity: Map<string, ActivityLog[]>;
  todayStr: string;
  filterActivityId?: string | null;
  restDates?: Set<string>;
}): YearlyContributionGrid {
  const {
    year,
    items,
    logsByActivity,
    todayStr,
    filterActivityId,
    restDates,
  } = params;
  const scopedItems = filterItems(items, filterActivityId);

  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);
  const firstWeekDates = getMondayWeekDates(jan1);
  let cursor = parseLocalDate(firstWeekDates[0]);

  const weeks: YearlyGridCell[][] = [];
  const seenMonths = new Set<number>();
  const monthLabels: YearlyMonthLabel[] = [];

  let weekIndex = 0;
  while (cursor.getTime() <= dec31.getTime()) {
    const weekCells: YearlyGridCell[] = [];
    for (let row = 0; row < 7; row++) {
      const dateStr = toLocalDateString(cursor);
      const inYear = cursor.getFullYear() === year;

      if (inYear && !seenMonths.has(cursor.getMonth())) {
        seenMonths.add(cursor.getMonth());
        monthLabels.push({
          monthIndex: cursor.getMonth(),
          label: MONTH_SHORT_NAMES[cursor.getMonth()],
          weekIndex,
        });
      }

      weekCells.push({
        key: `${year}-w${weekIndex}-r${row}-${dateStr}`,
        date: dateStr,
        inYear,
        summary: inYear
          ? computeDaySummary({
              items: scopedItems,
              logsByActivity,
              dateStr,
              todayStr,
              restDates,
            })
          : null,
      });

      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(weekCells);
    weekIndex += 1;
  }

  return { year, weeks, monthLabels };
}

function computeAverageCompletionPct(params: {
  items: SchedulableActivity[];
  logsByActivity: Map<string, ActivityLog[]>;
  startDate: string;
  endDate: string;
  todayStr: string;
}): number {
  const { items, logsByActivity, startDate, endDate, todayStr } = params;
  const effectiveEnd = endDate > todayStr ? todayStr : endDate;
  if (effectiveEnd < startDate || items.length === 0) return 0;

  let ratioSum = 0;
  let scheduledDays = 0;
  const cursor = parseLocalDate(startDate);
  const endMs = parseLocalDate(effectiveEnd).getTime();

  while (cursor.getTime() <= endMs) {
    const dateStr = toLocalDateString(cursor);
    const summary = computeDaySummary({
      items,
      logsByActivity,
      dateStr,
      todayStr,
    });
    if (summary.scheduledCount > 0) {
      ratioSum += summary.completionRatio;
      scheduledDays += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return scheduledDays > 0 ? Math.round((ratioSum / scheduledDays) * 100) : 0;
}

export function computeOverallAnalytics(params: {
  items: SchedulableActivity[];
  logs: ActivityLog[];
  categories: Category[];
  todayStr: string;
  selectedYear: number;
  filterActivityId?: string | null;
}): OverallAnalytics {
  const {
    items,
    logs,
    categories,
    todayStr,
    selectedYear,
    filterActivityId,
  } = params;

  const scopedItems = filterItems(items, filterActivityId);
  const activeScopedItems = scopedItems.filter(
    (item) => item.activity.status !== 'archived'
  );
  const logsByActivity = indexLogsByActivity(logs);

  const scopedActivityIds = new Set(scopedItems.map((i) => i.activity.id));
  const totalCompleted = logs.filter(
    (l) => !l.deletedAt && l.isCompleted && scopedActivityIds.has(l.activityId)
  ).length;

  const streaks = calculateStreaks({
    items: scopedItems,
    logs,
    todayStr,
  });

  const weekRange = getPeriodRange('weekly', todayStr);
  const monthRange = getPeriodRange('monthly', todayStr);
  const yearRange = {
    start: `${selectedYear}-01-01`,
    end: `${selectedYear}-12-31`,
  };

  const weeklyPerformancePct = computeAverageCompletionPct({
    items: activeScopedItems,
    logsByActivity,
    startDate: weekRange.start,
    endDate: weekRange.end,
    todayStr,
  });

  const monthlyPerformancePct = computeAverageCompletionPct({
    items: activeScopedItems,
    logsByActivity,
    startDate: monthRange.start,
    endDate: monthRange.end,
    todayStr,
  });

  const yearlyPerformancePct = computeAverageCompletionPct({
    items: activeScopedItems,
    logsByActivity,
    startDate: yearRange.start,
    endDate: yearRange.end,
    todayStr,
  });

  const overallCompletionPct = yearlyPerformancePct;

  // Individual activity stats across selected year up to todayStr
  const effectiveYearEnd =
    yearRange.end > todayStr ? todayStr : yearRange.end;

  const activityStats: ActivityStat[] = scopedItems.map((item) => {
    const actLogs = logsByActivity.get(item.activity.id) ?? [];
    const totalLoggedValue = actLogs
      .filter(
        (l) => l.logDate >= yearRange.start && l.logDate <= effectiveYearEnd
      )
      .reduce((acc, l) => acc + l.value, 0);

    let scheduledCount = 0;
    let completedCount = 0;
    let ratioSum = 0;

    if (effectiveYearEnd >= yearRange.start) {
      const cursor = parseLocalDate(
        item.activity.startDate > yearRange.start
          ? item.activity.startDate
          : yearRange.start
      );
      const endMs = parseLocalDate(effectiveYearEnd).getTime();

      while (cursor.getTime() <= endMs) {
        const dateStr = toLocalDateString(cursor);
        if (
          isActivityScheduledOnDate(item.activity, item.schedule, dateStr, {
            includePausedOrArchived: true,
          })
        ) {
          const p = computePeriodProgress({
            activity: item.activity,
            logsInPeriod: actLogs,
            anchorDateStr: dateStr,
          });
          scheduledCount += 1;
          ratioSum += p.ratio;
          if (p.isCompleted) completedCount += 1;
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    return {
      activityId: item.activity.id,
      title: item.activity.title,
      frequency: item.activity.frequency,
      trackingType: item.activity.trackingType,
      targetValue: item.activity.targetValue,
      targetUnit: item.activity.targetUnit,
      completionPct:
        scheduledCount > 0 ? Math.round((ratioSum / scheduledCount) * 100) : 0,
      totalLoggedValue: Number(totalLoggedValue.toFixed(2)),
      scheduledCount,
      completedCount,
    };
  });

  // Category stats derived from individual activity stats
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const catBuckets = new Map<
    string,
    {
      categoryId: string | null;
      name: string;
      color: string;
      activityCount: number;
      pctSum: number;
      completedCount: number;
    }
  >();

  for (const item of scopedItems) {
    const stat = activityStats.find((s) => s.activityId === item.activity.id);
    const cat = item.activity.categoryId
      ? categoryById.get(item.activity.categoryId)
      : null;
    const key = cat?.id ?? 'uncategorized';
    const existing = catBuckets.get(key) ?? {
      categoryId: cat?.id ?? null,
      name: cat?.name ?? 'Uncategorized',
      color: cat?.color ?? '#818B98',
      activityCount: 0,
      pctSum: 0,
      completedCount: 0,
    };
    existing.activityCount += 1;
    existing.pctSum += stat?.completionPct ?? 0;
    existing.completedCount += stat?.completedCount ?? 0;
    catBuckets.set(key, existing);
  }

  const categoryStats: CategoryStat[] = Array.from(catBuckets.values())
    .map((bucket) => ({
      categoryId: bucket.categoryId,
      name: bucket.name,
      color: bucket.color,
      activityCount: bucket.activityCount,
      completionPct:
        bucket.activityCount > 0
          ? Math.round(bucket.pctSum / bucket.activityCount)
          : 0,
      completedCount: bucket.completedCount,
    }))
    .sort((a, b) => b.completionPct - a.completionPct);

  // Charts: Daily (last 7 days), Weekly (last 6 weeks), Monthly (12 months), Yearly (last 4 years)
  const dailyChart: ChartPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const dStr = addDays(todayStr, -offset);
    const d = parseLocalDate(dStr);
    const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][
      d.getDay()
    ];
    const summary = computeDaySummary({
      items: activeScopedItems,
      logsByActivity,
      dateStr: dStr,
      todayStr,
    });
    dailyChart.push({ label: weekday, value: summary.percentage });
  }

  const weeklyChart: ChartPoint[] = [];
  for (let w = 5; w >= 0; w--) {
    const anchor = addDays(todayStr, -w * 7);
    const range = getPeriodRange('weekly', anchor);
    const startObj = parseLocalDate(range.start);
    const label = `${startObj.getMonth() + 1}/${startObj.getDate()}`;
    weeklyChart.push({
      label,
      value: computeAverageCompletionPct({
        items: activeScopedItems,
        logsByActivity,
        startDate: range.start,
        endDate: range.end,
        todayStr,
      }),
    });
  }

  const monthlyChart: ChartPoint[] = MONTH_SHORT_NAMES.map((label, mIdx) => {
    const first = toLocalDateString(new Date(selectedYear, mIdx, 1));
    const last = toLocalDateString(new Date(selectedYear, mIdx + 1, 0));
    return {
      label,
      value: computeAverageCompletionPct({
        items: activeScopedItems,
        logsByActivity,
        startDate: first,
        endDate: last,
        todayStr,
      }),
    };
  });

  const yearlyChart: ChartPoint[] = [];
  for (let y = selectedYear - 3; y <= selectedYear; y++) {
    yearlyChart.push({
      label: String(y),
      value: computeAverageCompletionPct({
        items: activeScopedItems,
        logsByActivity,
        startDate: `${y}-01-01`,
        endDate: `${y}-12-31`,
        todayStr,
      }),
    });
  }

  return {
    totalCompleted,
    overallCompletionPct,
    streaks,
    weeklyPerformancePct,
    monthlyPerformancePct,
    yearlyPerformancePct,
    categoryStats,
    activityStats: activityStats.sort(
      (a, b) => b.completionPct - a.completionPct
    ),
    charts: {
      daily: dailyChart,
      weekly: weeklyChart,
      monthly: monthlyChart,
      yearly: yearlyChart,
    },
  };
}
