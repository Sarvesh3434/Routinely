import type {
  Activity,
  ActivityFrequency,
  ActivityLog,
  ActivitySchedule,
} from '../types/domain';
import {
  getIsoWeekday,
  getMondayWeekDates,
  parseLocalDate,
  toLocalDateString,
} from './heatmap';

export interface PeriodRange {
  start: string;
  end: string;
  label: string;
}

export interface PeriodProgress {
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  currentValue: number;
  targetValue: number;
  targetUnit: string;
  ratio: number;
  percentage: number;
  isCompleted: boolean;
  todayValue: number;
  todayLog: ActivityLog | null;
}

export function addDays(dateStr: string, deltaDays: number): string {
  const date = parseLocalDate(dateStr);
  const shifted = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + deltaDays
  );
  return toLocalDateString(shifted);
}

export function getPeriodRange(
  frequency: ActivityFrequency,
  anchorDateStr: string
): PeriodRange {
  const date = parseLocalDate(anchorDateStr);
  const year = date.getFullYear();
  const month = date.getMonth();

  switch (frequency) {
    case 'daily':
      return {
        start: anchorDateStr,
        end: anchorDateStr,
        label: 'Today',
      };
    case 'weekly': {
      const weekDates = getMondayWeekDates(date);
      return {
        start: weekDates[0],
        end: weekDates[6],
        label: 'This week',
      };
    }
    case 'monthly': {
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      return {
        start: toLocalDateString(firstDay),
        end: toLocalDateString(lastDay),
        label: 'This month',
      };
    }
    case 'yearly': {
      return {
        start: `${year}-01-01`,
        end: `${year}-12-31`,
        label: 'This year',
      };
    }
  }
}

export function isActivityScheduledOnDate(
  activity: Pick<Activity, 'frequency' | 'status' | 'startDate' | 'endDate'>,
  schedule: Pick<ActivitySchedule, 'weekdays' | 'dayOfMonth'> | null,
  dateStr: string,
  options?: { includePausedOrArchived?: boolean }
): boolean {
  if (!options?.includePausedOrArchived && activity.status !== 'active') {
    return false;
  }
  if (dateStr < activity.startDate) {
    return false;
  }
  if (activity.endDate && dateStr > activity.endDate) {
    return false;
  }

  const date = parseLocalDate(dateStr);
  const isoWeekday = getIsoWeekday(date);
  const weekdays = schedule?.weekdays?.length
    ? schedule.weekdays
    : [1, 2, 3, 4, 5, 6, 7];

  if (activity.frequency === 'daily' || activity.frequency === 'weekly') {
    return weekdays.includes(isoWeekday);
  }

  if (activity.frequency === 'monthly' && schedule?.dayOfMonth) {
    const lastDayOfMonth = new Date(
      date.getFullYear(),
      date.getMonth() + 1,
      0
    ).getDate();
    const effectiveDay = Math.min(schedule.dayOfMonth, lastDayOfMonth);
    return date.getDate() === effectiveDay;
  }

  return true;
}

export function computePeriodProgress(params: {
  activity: Pick<
    Activity,
    'frequency' | 'trackingType' | 'targetValue' | 'targetUnit'
  >;
  logsInPeriod: ActivityLog[];
  anchorDateStr: string;
  effectiveTargetValue?: number;
  effectiveTargetUnit?: string;
}): PeriodProgress {
  const { activity, logsInPeriod, anchorDateStr } = params;
  const range = getPeriodRange(activity.frequency, anchorDateStr);
  const targetValue =
    params.effectiveTargetValue ??
    (activity.trackingType === 'checkbox' ? 1 : activity.targetValue);
  const targetUnit = params.effectiveTargetUnit ?? activity.targetUnit;

  const activeLogs = logsInPeriod.filter(
    (log) =>
      !log.deletedAt && log.logDate >= range.start && log.logDate <= range.end
  );

  const todayLog =
    activeLogs.find((log) => log.logDate === anchorDateStr) ?? null;
  const todayValue = todayLog ? todayLog.value : 0;

  const rawSum = activeLogs.reduce((acc, log) => acc + log.value, 0);
  const currentValue =
    activity.trackingType === 'checkbox' ? (rawSum >= 1 ? 1 : 0) : rawSum;

  const ratio =
    targetValue > 0 ? Math.min(1, Math.max(0, currentValue / targetValue)) : 0;
  const percentage = Math.round(ratio * 100);
  const isCompleted = targetValue > 0 && currentValue >= targetValue;

  return {
    periodStart: range.start,
    periodEnd: range.end,
    periodLabel: range.label,
    currentValue,
    targetValue,
    targetUnit,
    ratio,
    percentage,
    isCompleted,
    todayValue,
    todayLog,
  };
}
