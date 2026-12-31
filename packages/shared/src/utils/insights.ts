import type {
  Activity,
  ActivityLog,
  Resolution,
  ResolutionStep,
  RestDayType,
  ScheduledRestDay,
} from '../types/domain';
import {
  calculateStreaks,
  computeDaySummary,
  indexLogsByActivity,
  type SchedulableActivity,
} from './analytics';
import { parseLocalDate } from './heatmap';
import { addDays, computePeriodProgress } from './scheduling';

export type { RestDayType, ScheduledRestDay };

export type DailyMood = 'great' | 'good' | 'okay' | 'low' | 'rough';

export interface DailyCheckIn {
  id: string;
  userId: string;
  checkInDate: string; // YYYY-MM-DD
  mood: DailyMood;
  energy: number; // 1..5
  note: string | null;
  updatedAt: string;
}

export interface MilestoneBadge {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export interface WeeklyCoachSummary {
  completedLast7: number;
  scheduledLast7: number;
  completionPct: number;
  bestWeekday: { label: string; pct: number } | null;
  weakestWeekday: { label: string; pct: number } | null;
  topHabitTitle: string | null;
  needsAttentionTitle: string | null;
  headline: string;
  tip: string;
}

export interface QuickLogMatch {
  activityId: string;
  title: string;
  value: number;
  targetUnit: string;
  trackingType: Activity['trackingType'];
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function computeMilestones(params: {
  items: SchedulableActivity[];
  logs: ActivityLog[];
  resolutions: Resolution[];
  resolutionSteps?: ResolutionStep[];
  restDays?: ScheduledRestDay[];
  todayStr: string;
}): MilestoneBadge[] {
  const {
    items,
    logs,
    resolutions,
    resolutionSteps = [],
    restDays = [],
    todayStr,
  } = params;
  const activeLogs = logs.filter((l) => !l.deletedAt);
  const logsByActivity = indexLogsByActivity(activeLogs);
  const streaks = calculateStreaks({ items, logs: activeLogs, todayStr });

  const totalCompleted = activeLogs.filter((l) => l.isCompleted).length;
  const uniqueDates = Array.from(new Set(activeLogs.map((l) => l.logDate)));

  let perfectDaysCount = 0;
  for (const dateStr of uniqueDates) {
    if (dateStr > todayStr) continue;
    const summary = computeDaySummary({
      items,
      logsByActivity,
      dateStr,
      todayStr,
    });
    if (summary.scheduledCount >= 2 && summary.completedCount === summary.scheduledCount) {
      perfectDaysCount += 1;
    }
  }

  const maxStreak = Math.max(streaks.currentStreak, streaks.longestStreak);
  const activeGoals = resolutions.filter((r) => !r.deletedAt).length;
  const completedSteps = resolutionSteps.filter(
    (s) => !s.deletedAt && s.isCompleted
  ).length;
  const activeRestDays = restDays.filter((r) => !r.deletedAt).length;

  return [
    {
      id: 'first_step',
      title: 'First Step',
      description: 'Complete your first task',
      current: Math.min(totalCompleted, 1),
      target: 1,
      unlocked: totalCompleted >= 1,
    },
    {
      id: 'streak_3',
      title: 'Spark',
      description: 'Reach a 3-day streak',
      current: Math.min(maxStreak, 3),
      target: 3,
      unlocked: maxStreak >= 3,
    },
    {
      id: 'streak_7',
      title: 'Full Week',
      description: 'Reach a 7-day streak',
      current: Math.min(maxStreak, 7),
      target: 7,
      unlocked: maxStreak >= 7,
    },
    {
      id: 'streak_14',
      title: 'Fortnight',
      description: 'Reach a 14-day streak',
      current: Math.min(maxStreak, 14),
      target: 14,
      unlocked: maxStreak >= 14,
    },
    {
      id: 'streak_30',
      title: 'Unstoppable',
      description: 'Reach a 30-day streak',
      current: Math.min(maxStreak, 30),
      target: 30,
      unlocked: maxStreak >= 30,
    },
    {
      id: 'streak_100',
      title: 'Legend',
      description: 'Reach a 100-day streak',
      current: Math.min(maxStreak, 100),
      target: 100,
      unlocked: maxStreak >= 100,
    },
    {
      id: 'completed_25',
      title: 'Momentum',
      description: 'Complete 25 tasks total',
      current: Math.min(totalCompleted, 25),
      target: 25,
      unlocked: totalCompleted >= 25,
    },
    {
      id: 'completed_50',
      title: 'Half-Century',
      description: 'Complete 50 tasks total',
      current: Math.min(totalCompleted, 50),
      target: 50,
      unlocked: totalCompleted >= 50,
    },
    {
      id: 'completed_100',
      title: 'Centurion',
      description: 'Complete 100 tasks total',
      current: Math.min(totalCompleted, 100),
      target: 100,
      unlocked: totalCompleted >= 100,
    },
    {
      id: 'completed_250',
      title: 'Habit Master',
      description: 'Complete 250 tasks total',
      current: Math.min(totalCompleted, 250),
      target: 250,
      unlocked: totalCompleted >= 250,
    },
    {
      id: 'perfect_day',
      title: 'Perfect Day',
      description: 'Finish every task on a day (2+)',
      current: Math.min(perfectDaysCount, 1),
      target: 1,
      unlocked: perfectDaysCount >= 1,
    },
    {
      id: 'perfect_week',
      title: 'Golden Week',
      description: 'Score 7 perfect days overall',
      current: Math.min(perfectDaysCount, 7),
      target: 7,
      unlocked: perfectDaysCount >= 7,
    },
    {
      id: 'goal_setter',
      title: 'Goal Setter',
      description: 'Track a long-term resolution',
      current: Math.min(activeGoals, 1),
      target: 1,
      unlocked: activeGoals >= 1,
    },
    {
      id: 'roadmap_first',
      title: 'Step Cleared',
      description: 'Finish your first roadmap step',
      current: Math.min(completedSteps, 1),
      target: 1,
      unlocked: completedSteps >= 1,
    },
    {
      id: 'roadmap_10',
      title: 'Pathfinder',
      description: 'Finish 10 roadmap steps',
      current: Math.min(completedSteps, 10),
      target: 10,
      unlocked: completedSteps >= 10,
    },
    {
      id: 'smart_recovery',
      title: 'Smart Recovery',
      description: 'Schedule a rest or cheat day',
      current: Math.min(activeRestDays, 1),
      target: 1,
      unlocked: activeRestDays >= 1,
    },
  ];
}

export function computeWeeklyCoachSummary(params: {
  items: SchedulableActivity[];
  logs: ActivityLog[];
  todayStr: string;
}): WeeklyCoachSummary {
  const { items, logs, todayStr } = params;
  const logsByActivity = indexLogsByActivity(logs);

  let completedLast7 = 0;
  let scheduledLast7 = 0;

  const weekdayTotals = new Map<number, { completed: number; scheduled: number }>();
  const habitStats = new Map<
    string,
    { title: string; completed: number; scheduled: number }
  >();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const dateStr = addDays(todayStr, -offset);
    const summary = computeDaySummary({
      items,
      logsByActivity,
      dateStr,
      todayStr,
    });
    completedLast7 += summary.completedCount;
    scheduledLast7 += summary.scheduledCount;

    if (summary.scheduledCount > 0) {
      const dow = parseLocalDate(dateStr).getDay();
      const prev = weekdayTotals.get(dow) ?? { completed: 0, scheduled: 0 };
      weekdayTotals.set(dow, {
        completed: prev.completed + summary.completedCount,
        scheduled: prev.scheduled + summary.scheduledCount,
      });
    }

    for (const item of items) {
      if (item.activity.status !== 'active') continue;
      if (item.activity.startDate > dateStr) continue;
      if (item.activity.endDate && item.activity.endDate < dateStr) continue;
      const progress = computePeriodProgress({
        activity: item.activity,
        logsInPeriod: logsByActivity.get(item.activity.id) ?? [],
        anchorDateStr: dateStr,
      });
      const prev = habitStats.get(item.activity.id) ?? {
        title: item.activity.title,
        completed: 0,
        scheduled: 0,
      };
      habitStats.set(item.activity.id, {
        title: item.activity.title,
        completed: prev.completed + (progress.isCompleted ? 1 : 0),
        scheduled: prev.scheduled + 1,
      });
    }
  }

  const completionPct =
    scheduledLast7 > 0 ? Math.round((completedLast7 / scheduledLast7) * 100) : 0;

  let bestWeekday: { label: string; pct: number } | null = null;
  let weakestWeekday: { label: string; pct: number } | null = null;
  for (const [dow, stats] of weekdayTotals.entries()) {
    const pct = Math.round((stats.completed / stats.scheduled) * 100);
    const label = WEEKDAY_NAMES[dow];
    if (!bestWeekday || pct > bestWeekday.pct) {
      bestWeekday = { label, pct };
    }
    if (!weakestWeekday || pct < weakestWeekday.pct) {
      weakestWeekday = { label, pct };
    }
  }

  const rankedHabits = Array.from(habitStats.values())
    .filter((h) => h.scheduled >= 2)
    .map((h) => ({ ...h, pct: Math.round((h.completed / h.scheduled) * 100) }))
    .sort((a, b) => b.pct - a.pct);

  const topHabitTitle = rankedHabits.length > 0 && rankedHabits[0].pct > 0
    ? rankedHabits[0].title
    : null;
  const weakestHabit =
    rankedHabits.length > 1 &&
    rankedHabits[rankedHabits.length - 1].pct < 100
      ? rankedHabits[rankedHabits.length - 1]
      : null;

  let headline = 'Build your baseline this week';
  let tip = 'Complete at least one task today to unlock weekly habit coaching.';

  if (scheduledLast7 > 0) {
    if (completionPct >= 85) {
      headline = 'Strong consistency this week!';
      tip = topHabitTitle
        ? `${topHabitTitle} led the way. Consider stepping up a target when ready.`
        : 'You stayed consistent across your schedule—keep the momentum going.';
    } else if (completionPct >= 50) {
      headline = 'Solid progress with room to grow';
      tip = weakestHabit
        ? `Try moving "${weakestHabit.title}" earlier or adding a reminder to push past ${weakestHabit.pct}%.`
        : weakestWeekday
          ? `${weakestWeekday.label} dipped to ${weakestWeekday.pct}%. Lighten that day's load or set a reminder.`
          : 'Focus on completing your top 2 habits first each morning.';
    } else {
      headline = 'Small wins restart momentum';
      tip = weakestHabit
        ? `Start by trimming or completing "${weakestHabit.title}" once tomorrow to rebuild traction.`
        : 'Pick 1–2 essential tasks to complete first before adding extra volume.';
    }
  }

  return {
    completedLast7,
    scheduledLast7,
    completionPct,
    bestWeekday,
    weakestWeekday:
      weakestWeekday && bestWeekday && weakestWeekday.label !== bestWeekday.label
        ? weakestWeekday
        : null,
    topHabitTitle,
    needsAttentionTitle: weakestHabit ? weakestHabit.title : null,
    headline,
    tip,
  };
}

const STOP_WORDS = new Set([
  'i',
  'a',
  'an',
  'the',
  'of',
  'for',
  'to',
  'in',
  'on',
  'my',
  'did',
  'drank',
  'read',
  'studied',
  'completed',
  'finished',
  'logged',
  'today',
  'minutes',
  'minute',
  'min',
  'mins',
  'hours',
  'hour',
  'hr',
  'hrs',
  'pages',
  'page',
  'liters',
  'liter',
  'litres',
  'litre',
]);

/**
 * Parses natural-language quick entries such as:
 *   "water 1.5l and read 20 pages"
 *   "done coding"
 *   "java 45m"
 * and matches them against the user's active activities.
 */
export function parseQuickLogInput(
  input: string,
  activities: Activity[]
): QuickLogMatch[] {
  const active = activities.filter((a) => !a.deletedAt && a.status === 'active');
  if (!input.trim() || active.length === 0) return [];

  const clauses = input
    .toLowerCase()
    .split(/\s*(?:,|;|\band\b|\bthen\b)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const matches: QuickLogMatch[] = [];
  const usedIds = new Set<string>();

  for (const clause of clauses) {
    const numberMatch = clause.match(/(\d+(?:\.\d+)?)/);
    const parsedNum = numberMatch ? Number(numberMatch[1]) : null;
    const isMinutesSuffix = Boolean(
      clause.match(/\d+(?:\.\d+)?\s*(m|min|mins|minute|minutes)\b/)
    );
    const isHoursSuffix = Boolean(
      clause.match(/\d+(?:\.\d+)?\s*(h|hr|hrs|hour|hours)\b/)
    );

    const words = clause
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !/^\d+$/.test(w));
    const meaningfulWords = words.filter((w) => !STOP_WORDS.has(w));
    const searchTokens = meaningfulWords.length > 0 ? meaningfulWords : words;

    let best: Activity | null = null;
    let bestScore = 0;

    for (const act of active) {
      if (usedIds.has(act.id)) continue;
      const titleLower = act.title.toLowerCase();
      const unitLower = act.targetUnit.toLowerCase();
      let score = 0;

      for (const token of searchTokens) {
        if (titleLower.includes(token)) {
          score += token.length >= 4 ? 3 : 2;
        } else if (unitLower.includes(token)) {
          score += 1;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        best = act;
      }
    }

    if (!best || bestScore === 0) continue;

    let value = 1;
    if (best.trackingType === 'checkbox') {
      value = 1;
    } else if (parsedNum !== null && Number.isFinite(parsedNum) && parsedNum >= 0) {
      const unitLower = best.targetUnit.toLowerCase();
      if (isMinutesSuffix && unitLower.startsWith('h')) {
        value = Number((parsedNum / 60).toFixed(2));
      } else if (isHoursSuffix && unitLower.startsWith('m')) {
        value = Math.round(parsedNum * 60);
      } else {
        value = parsedNum;
      }
    } else {
      value = 1;
    }

    usedIds.add(best.id);
    matches.push({
      activityId: best.id,
      title: best.title,
      value,
      targetUnit: best.targetUnit,
      trackingType: best.trackingType,
    });
  }

  return matches;
}
