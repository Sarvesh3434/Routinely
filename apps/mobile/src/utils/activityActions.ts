import type { PeriodProgress } from '@routinely/shared';
import type { ActivityWithSchedule } from '../database';

export function computeQuickIncrementValue(
  item: ActivityWithSchedule,
  progress: PeriodProgress
): number {
  if (item.activity.trackingType === 'checkbox') {
    return progress.todayValue >= 1 ? 0 : 1;
  }
  return Number((progress.todayValue + 1).toFixed(2));
}

export function computeToggleCompleteValue(
  item: ActivityWithSchedule,
  progress: PeriodProgress
): number {
  if (item.activity.trackingType === 'checkbox') {
    return progress.isCompleted ? 0 : 1;
  }
  if (progress.isCompleted) {
    return 0;
  }
  return Number(
    (
      progress.todayValue +
      Math.max(0, progress.targetValue - progress.currentValue)
    ).toFixed(2)
  );
}
