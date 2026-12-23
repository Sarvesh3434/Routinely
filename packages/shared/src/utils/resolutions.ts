import type {
  Activity,
  ActivityLog,
  Resolution,
  ResolutionActivity,
} from '../types/domain';
import { computePeriodProgress } from './scheduling';

export interface LinkedResolutionActivity {
  link: ResolutionActivity;
  activity: Activity;
}

export interface ResolutionProgressSummary {
  overallPct: number;
  milestonePct: number;
  linkedActivityPct: number | null;
  linkedCount: number;
  totalLinkedCompletions: number;
  isAchieved: boolean;
}

export function computeResolutionProgress(params: {
  resolution: Resolution;
  linkedActivities: LinkedResolutionActivity[];
  logsByActivity: Map<string, ActivityLog[]>;
  todayStr: string;
}): ResolutionProgressSummary {
  const { resolution, linkedActivities, logsByActivity, todayStr } = params;

  const milestoneRatio =
    resolution.targetValue > 0
      ? Math.min(1, Math.max(0, resolution.currentValue / resolution.targetValue))
      : 0;
  const milestonePct = Math.round(milestoneRatio * 100);

  if (linkedActivities.length === 0) {
    return {
      overallPct: milestonePct,
      milestonePct,
      linkedActivityPct: null,
      linkedCount: 0,
      totalLinkedCompletions: 0,
      isAchieved: milestonePct >= 100,
    };
  }

  let weightSum = 0;
  let weightedRatioSum = 0;
  let totalLinkedCompletions = 0;

  for (const item of linkedActivities) {
    const actLogs = (logsByActivity.get(item.activity.id) ?? []).filter(
      (l) => !l.deletedAt
    );
    totalLinkedCompletions += actLogs.filter((l) => l.isCompleted).length;

    const currentPeriod = computePeriodProgress({
      activity: item.activity,
      logsInPeriod: actLogs,
      anchorDateStr: todayStr,
    });

    const weight = item.link.weight > 0 ? item.link.weight : 1;
    weightSum += weight;
    weightedRatioSum += currentPeriod.ratio * weight;
  }

  const linkedActivityPct =
    weightSum > 0 ? Math.round((weightedRatioSum / weightSum) * 100) : 0;

  // Use explicit milestone progress when tracking concrete units (e.g. 12 books),
  // or blend/auto-drive from linked activities when tracking a % goal without manual override.
  const overallPct =
    resolution.targetUnit === '%' && resolution.currentValue === 0
      ? linkedActivityPct
      : milestonePct;

  return {
    overallPct,
    milestonePct,
    linkedActivityPct,
    linkedCount: linkedActivities.length,
    totalLinkedCompletions,
    isAchieved: overallPct >= 100,
  };
}
