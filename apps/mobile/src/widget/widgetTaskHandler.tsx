import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import {
  calculateStreaks,
  computeDaySummary,
  computePeriodProgress,
  indexLogsByActivity,
  isActivityScheduledOnDate,
  toLocalDateString,
} from '@routinely/shared';
import {
  getDatabaseContext,
  listActivitiesWithSchedule,
  listDraftLogIds,
  listLogsInRange,
  listScheduledRestDays,
  recordActivityProgress,
} from '../database';
import { generateUuid } from '../utils/id';
import { TodayTasksWidget, type WidgetTaskItem } from './TodayTasksWidget';

export const TODAY_WIDGET_NAME = 'RoutinelyToday';

export async function buildTodayWidgetElement(): Promise<React.JSX.Element> {
  const { db, activeUserId: userId } = await getDatabaseContext();
  const today = new Date();
  const todayStr = toLocalDateString(today);
  const startStr = `${today.getFullYear() - 1}-01-01`;

  const [activities, logs, draftLogIds, restDays] = await Promise.all([
    listActivitiesWithSchedule(db, userId),
    listLogsInRange(db, userId, startStr, todayStr),
    listDraftLogIds(db, userId),
    listScheduledRestDays(db, userId),
  ]);

  const restDates = new Set(restDays.map((r) => r.restDate));
  const logsByActivity = indexLogsByActivity(logs);

  const summary = computeDaySummary({
    items: activities,
    logsByActivity,
    dateStr: todayStr,
    todayStr,
    draftLogIds,
    restDates,
  });

  const streaks = calculateStreaks({
    items: activities,
    logs,
    todayStr,
    restDates,
  });

  const scheduled = activities.filter((item) =>
    isActivityScheduledOnDate(item.activity, item.schedule, todayStr)
  );

  const tasks: WidgetTaskItem[] = scheduled
    .map((item) => {
      const progress = computePeriodProgress({
        activity: item.activity,
        logsInPeriod: logsByActivity.get(item.activity.id) ?? [],
        anchorDateStr: todayStr,
      });
      return {
        id: item.activity.id,
        title: item.activity.title,
        trackingType: item.activity.trackingType,
        isCompleted: progress.isCompleted,
        progressLabel:
          item.activity.trackingType === 'checkbox'
            ? progress.isCompleted
              ? 'Done'
              : 'Tap'
            : `${progress.currentValue}/${progress.targetValue}`,
      };
    })
    .sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted));

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(today);

  return (
    <TodayTasksWidget
      dateLabel={dateLabel}
      streak={streaks.currentStreak}
      completedCount={summary.completedCount}
      scheduledCount={summary.scheduledCount}
      tasks={tasks}
    />
  );
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const element = await buildTodayWidgetElement();
      props.renderWidget(element);
      break;
    }

    case 'WIDGET_CLICK': {
      if (
        props.clickAction === 'TOGGLE_TASK' &&
        typeof props.clickActionData?.activityId === 'string'
      ) {
        const activityId = props.clickActionData.activityId;
        const { db, activeUserId: userId } = await getDatabaseContext();
        const todayStr = toLocalDateString(new Date());
        const [activities, logs] = await Promise.all([
          listActivitiesWithSchedule(db, userId),
          listLogsInRange(db, userId, todayStr, todayStr),
        ]);
        const target = activities.find((a) => a.activity.id === activityId);
        if (target && target.activity.trackingType === 'checkbox') {
          const existing = logs.find(
            (l) => l.activityId === activityId && l.logDate === todayStr && !l.deletedAt
          );
          const nextValue = existing?.isCompleted ? 0 : 1;
          await recordActivityProgress(
            db,
            userId,
            { activityId, logDate: todayStr, value: nextValue },
            generateUuid,
            { isExplicit: true }
          );
        }
        const element = await buildTodayWidgetElement();
        props.renderWidget(element);
      }
      break;
    }

    case 'WIDGET_DELETED':
      break;
  }
}
