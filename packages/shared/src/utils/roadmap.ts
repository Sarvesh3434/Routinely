import type {
  ActivityLog,
  Resolution,
  ResolutionPhase,
  ResolutionStep,
} from '../types/domain';

export type RoadmapPaceStatus =
  | 'completed'
  | 'ahead'
  | 'on_track'
  | 'behind'
  | 'overdue'
  | 'unscheduled';

export interface RoadmapStepRollup {
  step: ResolutionStep;
  effectiveTarget: number;
  loggedValue: number;
  creditedValue: number;
  ratio: number;
  percentage: number;
  isEffectivelyComplete: boolean;
  pace: RoadmapPaceStatus;
  paceLabel: string | null;
  assignedLogIds: string[];
}

export interface RoadmapPhaseRollup {
  phase: ResolutionPhase;
  steps: RoadmapStepRollup[];
  completedStepCount: number;
  totalStepCount: number;
  completedUnits: number;
  totalUnits: number;
  loggedValue: number;
  commonUnit: string | null;
  ratio: number;
  percentage: number;
  pace: RoadmapPaceStatus;
  paceLabel: string | null;
}

export interface ResolutionRoadmapTree {
  resolutionId: string;
  phases: RoadmapPhaseRollup[];
  unphasedSteps: RoadmapStepRollup[];
  allSteps: RoadmapStepRollup[];
  activeFocusStep: RoadmapStepRollup | null;
  completedStepCount: number;
  totalStepCount: number;
  completedUnits: number;
  totalUnits: number;
  loggedValue: number;
  commonUnit: string | null;
  ratio: number;
  percentage: number;
  hasSteps: boolean;
}

export interface RoadmapTemplate {
  id: string;
  title: string;
  description: string;
  phases: {
    title: string;
    targetLabel: string;
    steps: {
      title: string;
      targetLabel: string;
      mode: 'numeric' | 'checkbox';
      targetValue: number;
      targetUnit: string;
    }[];
  }[];
}

export const ROADMAP_TEMPLATES: RoadmapTemplate[] = [
  {
    id: 'learn-language',
    title: 'Learn a Programming Language',
    description: '3-month plan from syntax to a working project',
    phases: [
      {
        title: 'Foundations',
        targetLabel: 'Month 1',
        steps: [
          {
            title: 'Variables, types & operators',
            targetLabel: 'Week 1',
            mode: 'numeric',
            targetValue: 5,
            targetUnit: 'hrs',
          },
          {
            title: 'Conditionals & loops',
            targetLabel: 'Week 2',
            mode: 'numeric',
            targetValue: 5,
            targetUnit: 'hrs',
          },
          {
            title: 'Functions & collections',
            targetLabel: 'Week 3',
            mode: 'numeric',
            targetValue: 6,
            targetUnit: 'hrs',
          },
          {
            title: 'Mini console exercises',
            targetLabel: 'Week 4',
            mode: 'numeric',
            targetValue: 6,
            targetUnit: 'hrs',
          },
        ],
      },
      {
        title: 'Core Concepts & OOP',
        targetLabel: 'Month 2',
        steps: [
          {
            title: 'Classes & objects',
            targetLabel: 'Week 5',
            mode: 'numeric',
            targetValue: 6,
            targetUnit: 'hrs',
          },
          {
            title: 'Inheritance & interfaces',
            targetLabel: 'Week 6',
            mode: 'numeric',
            targetValue: 6,
            targetUnit: 'hrs',
          },
          {
            title: 'Error handling & file I/O',
            targetLabel: 'Week 7',
            mode: 'numeric',
            targetValue: 5,
            targetUnit: 'hrs',
          },
          {
            title: 'Testing & debugging',
            targetLabel: 'Week 8',
            mode: 'numeric',
            targetValue: 5,
            targetUnit: 'hrs',
          },
        ],
      },
      {
        title: 'Build Real Projects',
        targetLabel: 'Month 3',
        steps: [
          {
            title: 'Design capstone project',
            targetLabel: 'Week 9',
            mode: 'numeric',
            targetValue: 4,
            targetUnit: 'hrs',
          },
          {
            title: 'Implement core features',
            targetLabel: 'Week 10',
            mode: 'numeric',
            targetValue: 8,
            targetUnit: 'hrs',
          },
          {
            title: 'Polish, tests & README',
            targetLabel: 'Week 11',
            mode: 'numeric',
            targetValue: 6,
            targetUnit: 'hrs',
          },
          {
            title: 'Publish & review',
            targetLabel: 'Week 12',
            mode: 'checkbox',
            targetValue: 1,
            targetUnit: 'done',
          },
        ],
      },
    ],
  },
  {
    id: 'read-12-books',
    title: 'Read 12 Books',
    description: '4 quarters, 1 book per month',
    phases: [
      {
        title: 'Q1 — Build the Habit',
        targetLabel: 'Months 1–3',
        steps: [
          { title: 'Book 1', targetLabel: 'Month 1', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 2', targetLabel: 'Month 2', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 3', targetLabel: 'Month 3', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
        ],
      },
      {
        title: 'Q2 — Stay Consistent',
        targetLabel: 'Months 4–6',
        steps: [
          { title: 'Book 4', targetLabel: 'Month 4', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 5', targetLabel: 'Month 5', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 6', targetLabel: 'Month 6', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
        ],
      },
      {
        title: 'Q3 — Deepen Focus',
        targetLabel: 'Months 7–9',
        steps: [
          { title: 'Book 7', targetLabel: 'Month 7', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 8', targetLabel: 'Month 8', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 9', targetLabel: 'Month 9', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
        ],
      },
      {
        title: 'Q4 — Finish Strong',
        targetLabel: 'Months 10–12',
        steps: [
          { title: 'Book 10', targetLabel: 'Month 10', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 11', targetLabel: 'Month 11', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
          { title: 'Book 12', targetLabel: 'Month 12', mode: 'checkbox', targetValue: 1, targetUnit: 'book' },
        ],
      },
    ],
  },
  {
    id: 'build-5-projects',
    title: 'Build 5 Personal Projects',
    description: 'Progressive portfolio milestones',
    phases: [
      {
        title: 'Starter Builds',
        targetLabel: 'Phase 1',
        steps: [
          { title: 'Project 1: CLI Utility', targetLabel: 'Week 1–2', mode: 'numeric', targetValue: 10, targetUnit: 'hrs' },
          { title: 'Project 2: Web App', targetLabel: 'Week 3–4', mode: 'numeric', targetValue: 12, targetUnit: 'hrs' },
        ],
      },
      {
        title: 'Intermediate Builds',
        targetLabel: 'Phase 2',
        steps: [
          { title: 'Project 3: Full-Stack API', targetLabel: 'Week 5–7', mode: 'numeric', targetValue: 15, targetUnit: 'hrs' },
          { title: 'Project 4: Mobile App', targetLabel: 'Week 8–10', mode: 'numeric', targetValue: 15, targetUnit: 'hrs' },
        ],
      },
      {
        title: 'Capstone',
        targetLabel: 'Phase 3',
        steps: [
          { title: 'Project 5: Shipped Capstone', targetLabel: 'Week 11–14', mode: 'numeric', targetValue: 20, targetUnit: 'hrs' },
        ],
      },
    ],
  },
  {
    id: 'fitness-12w',
    title: '12-Week Fitness Plan',
    description: 'Ramp up sessions across 3 training blocks',
    phases: [
      {
        title: 'Base Conditioning',
        targetLabel: 'Month 1',
        steps: [
          { title: 'Consistency week', targetLabel: 'Week 1', mode: 'numeric', targetValue: 3, targetUnit: 'sessions' },
          { title: 'Full-body routine', targetLabel: 'Week 2', mode: 'numeric', targetValue: 4, targetUnit: 'sessions' },
          { title: 'Add cardio block', targetLabel: 'Week 3', mode: 'numeric', targetValue: 4, targetUnit: 'sessions' },
          { title: 'Active recovery & check-in', targetLabel: 'Week 4', mode: 'numeric', targetValue: 3, targetUnit: 'sessions' },
        ],
      },
      {
        title: 'Strength & Stamina',
        targetLabel: 'Month 2',
        steps: [
          { title: 'Progressive overload', targetLabel: 'Week 5', mode: 'numeric', targetValue: 4, targetUnit: 'sessions' },
          { title: 'Volume week', targetLabel: 'Week 6', mode: 'numeric', targetValue: 5, targetUnit: 'sessions' },
          { title: 'Intensity week', targetLabel: 'Week 7', mode: 'numeric', targetValue: 5, targetUnit: 'sessions' },
          { title: 'Deload & mobility', targetLabel: 'Week 8', mode: 'numeric', targetValue: 3, targetUnit: 'sessions' },
        ],
      },
      {
        title: 'Peak & Sustain',
        targetLabel: 'Month 3',
        steps: [
          { title: 'Peak block 1', targetLabel: 'Week 9', mode: 'numeric', targetValue: 5, targetUnit: 'sessions' },
          { title: 'Peak block 2', targetLabel: 'Week 10', mode: 'numeric', targetValue: 5, targetUnit: 'sessions' },
          { title: 'Benchmark test', targetLabel: 'Week 11', mode: 'numeric', targetValue: 4, targetUnit: 'sessions' },
          { title: 'Final review & next goal', targetLabel: 'Week 12', mode: 'checkbox', targetValue: 1, targetUnit: 'done' },
        ],
      },
    ],
  },
];

function diffCalendarDays(startDate: string, endDate: string): number {
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computePaceStatus(params: {
  startDate: string | null;
  dueDate: string | null;
  ratio: number;
  isComplete: boolean;
  todayStr: string;
}): { pace: RoadmapPaceStatus; paceLabel: string | null } {
  const { startDate, dueDate, ratio, isComplete, todayStr } = params;
  if (isComplete) {
    return { pace: 'completed', paceLabel: 'Completed' };
  }
  if (!dueDate) {
    return { pace: 'unscheduled', paceLabel: null };
  }
  if (todayStr > dueDate) {
    const overdueDays = diffCalendarDays(dueDate, todayStr);
    return {
      pace: 'overdue',
      paceLabel: `${overdueDays}d overdue`,
    };
  }
  if (!startDate || todayStr < startDate) {
    const daysLeft = diffCalendarDays(todayStr, dueDate);
    return {
      pace: 'on_track',
      paceLabel: `Due in ${daysLeft}d`,
    };
  }
  const totalDays = Math.max(1, diffCalendarDays(startDate, dueDate) + 1);
  const elapsedDays = Math.min(totalDays, Math.max(0, diffCalendarDays(startDate, todayStr) + 1));
  const expectedRatio = elapsedDays / totalDays;
  const delta = ratio - expectedRatio;

  if (delta >= 0.12) {
    return { pace: 'ahead', paceLabel: 'Ahead of pace' };
  }
  if (delta <= -0.18) {
    return { pace: 'behind', paceLabel: 'Slightly behind' };
  }
  const daysLeft = diffCalendarDays(todayStr, dueDate);
  return {
    pace: 'on_track',
    paceLabel: daysLeft === 0 ? 'Due today' : `On track · ${daysLeft}d left`,
  };
}

function detectCommonUnit(steps: RoadmapStepRollup[]): string | null {
  const numericUnits = new Set<string>();
  let hasCheckbox = false;
  for (const s of steps) {
    if (s.step.mode === 'checkbox') {
      hasCheckbox = true;
    } else {
      numericUnits.add(s.step.targetUnit.trim().toLowerCase());
    }
  }
  if (!hasCheckbox && numericUnits.size === 1) {
    const first = steps.find((s) => s.step.mode === 'numeric');
    return first?.step.targetUnit ?? null;
  }
  return null;
}

/**
 * Computes the cascading Option A (target-weighted unit rollup) Goal Tree for a resolution:
 * Daily linked activity logs -> Weekly steps -> Monthly phases -> Long-term resolution.
 *
 * Allocation rules (no double-counting):
 * 1. Explicit pins (`log.roadmapStepId` matching a step in this resolution) go straight to that step.
 * 2. Unpinned logs go to a date-matching incomplete numeric step if `startDate <= logDate <= dueDate`.
 * 3. Remaining unpinned logs waterfall sequentially through ordered incomplete numeric steps,
 *    and any overflow past the final step accumulates on the last numeric step's `loggedValue`.
 */
export function computeResolutionRoadmapTree(params: {
  resolution: Resolution;
  phases: ResolutionPhase[];
  steps: ResolutionStep[];
  linkedActivityIds: string[];
  logs: ActivityLog[];
  todayStr: string;
}): ResolutionRoadmapTree {
  const { resolution, phases, steps, linkedActivityIds, logs, todayStr } = params;

  const activePhases = phases
    .filter((p) => p.resolutionId === resolution.id && !p.deletedAt)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));

  const phaseIndexMap = new Map(activePhases.map((p, idx) => [p.id, idx]));

  const activeSteps = steps
    .filter((s) => s.resolutionId === resolution.id && !s.deletedAt)
    .sort((a, b) => {
      const pA = a.phaseId !== null && phaseIndexMap.has(a.phaseId) ? phaseIndexMap.get(a.phaseId)! : 9999;
      const pB = b.phaseId !== null && phaseIndexMap.has(b.phaseId) ? phaseIndexMap.get(b.phaseId)! : 9999;
      if (pA !== pB) return pA - pB;
      return a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt);
    });

  const stepIds = new Set(activeSteps.map((s) => s.id));
  const linkedSet = new Set(linkedActivityIds);

  const relevantLogs = logs
    .filter(
      (l) =>
        !l.deletedAt &&
        l.value > 0 &&
        (linkedSet.has(l.activityId) ||
          (Boolean(l.roadmapStepId) && stepIds.has(l.roadmapStepId!)))
    )
    .sort(
      (a, b) =>
        a.logDate.localeCompare(b.logDate) || a.createdAt.localeCompare(b.createdAt)
    );

  const loggedByStep = new Map<string, number>();
  const logIdsByStep = new Map<string, string[]>();
  for (const s of activeSteps) {
    loggedByStep.set(s.id, 0);
    logIdsByStep.set(s.id, []);
  }

  const unpinnedLogs: ActivityLog[] = [];
  for (const log of relevantLogs) {
    if (log.roadmapStepId && stepIds.has(log.roadmapStepId)) {
      loggedByStep.set(
        log.roadmapStepId,
        round2((loggedByStep.get(log.roadmapStepId) ?? 0) + log.value)
      );
      logIdsByStep.get(log.roadmapStepId)?.push(log.id);
    } else {
      unpinnedLogs.push(log);
    }
  }

  const numericSteps = activeSteps.filter((s) => s.mode === 'numeric');

  for (const log of unpinnedLogs) {
    if (numericSteps.length === 0) break;
    let remaining = log.value;

    // Step 1: Prefer a step whose date window explicitly covers this logDate and still has room.
    for (const s of numericSteps) {
      if (remaining <= 0) break;
      if (s.isCompleted) continue;
      if (!s.startDate || !s.dueDate) continue;
      if (log.logDate < s.startDate || log.logDate > s.dueDate) continue;
      const effTarget = Math.max(0.01, s.targetValue);
      const current = loggedByStep.get(s.id) ?? 0;
      if (current >= effTarget) continue;
      const take = Math.min(remaining, effTarget - current);
      loggedByStep.set(s.id, round2(current + take));
      logIdsByStep.get(s.id)?.push(log.id);
      remaining = round2(remaining - take);
    }

    // Step 2: Waterfall sequentially through remaining incomplete numeric steps.
    if (remaining > 0) {
      for (const s of numericSteps) {
        if (remaining <= 0) break;
        if (s.isCompleted) continue;
        const effTarget = Math.max(0.01, s.targetValue);
        const current = loggedByStep.get(s.id) ?? 0;
        if (current >= effTarget) continue;
        const take = Math.min(remaining, effTarget - current);
        loggedByStep.set(s.id, round2(current + take));
        const list = logIdsByStep.get(s.id);
        if (list && !list.includes(log.id)) list.push(log.id);
        remaining = round2(remaining - take);
      }
    }

    // Step 3: Overflow goes to the last numeric step so total logged hours remain truthful.
    if (remaining > 0) {
      const last = numericSteps[numericSteps.length - 1];
      loggedByStep.set(
        last.id,
        round2((loggedByStep.get(last.id) ?? 0) + remaining)
      );
      const list = logIdsByStep.get(last.id);
      if (list && !list.includes(log.id)) list.push(log.id);
    }
  }

  const allSteps: RoadmapStepRollup[] = activeSteps.map((step) => {
    const effectiveTarget =
      step.mode === 'checkbox'
        ? Math.max(1, step.targetValue > 0 ? step.targetValue : 1)
        : Math.max(0.01, step.targetValue);
    const loggedValue = loggedByStep.get(step.id) ?? 0;
    const isEffectivelyComplete =
      step.isCompleted || (step.mode === 'numeric' && loggedValue >= effectiveTarget);
    const creditedValue =
      step.mode === 'checkbox'
        ? step.isCompleted
          ? effectiveTarget
          : 0
        : step.isCompleted
          ? effectiveTarget
          : Math.min(effectiveTarget, loggedValue);
    const ratio =
      effectiveTarget > 0 ? Math.min(1, Math.max(0, creditedValue / effectiveTarget)) : 0;
    const percentage = Math.round(ratio * 100);
    const { pace, paceLabel } = computePaceStatus({
      startDate: step.startDate,
      dueDate: step.dueDate,
      ratio,
      isComplete: isEffectivelyComplete,
      todayStr,
    });

    return {
      step,
      effectiveTarget: round2(effectiveTarget),
      loggedValue: round2(loggedValue),
      creditedValue: round2(creditedValue),
      ratio,
      percentage,
      isEffectivelyComplete,
      pace,
      paceLabel,
      assignedLogIds: logIdsByStep.get(step.id) ?? [],
    };
  });

  const stepRollupsByPhase = new Map<string, RoadmapStepRollup[]>();
  const unphasedSteps: RoadmapStepRollup[] = [];
  for (const rollup of allSteps) {
    if (rollup.step.phaseId && phaseIndexMap.has(rollup.step.phaseId)) {
      const list = stepRollupsByPhase.get(rollup.step.phaseId) ?? [];
      list.push(rollup);
      stepRollupsByPhase.set(rollup.step.phaseId, list);
    } else {
      unphasedSteps.push(rollup);
    }
  }

  const phaseRollups: RoadmapPhaseRollup[] = activePhases.map((phase) => {
    const pSteps = stepRollupsByPhase.get(phase.id) ?? [];
    const totalUnits = round2(
      pSteps.reduce((acc, s) => acc + s.effectiveTarget, 0)
    );
    const completedUnits = round2(
      pSteps.reduce((acc, s) => acc + s.creditedValue, 0)
    );
    const loggedValue = round2(
      pSteps.reduce((acc, s) => acc + s.loggedValue, 0)
    );
    const completedStepCount = pSteps.filter((s) => s.isEffectivelyComplete).length;
    const ratio = totalUnits > 0 ? Math.min(1, completedUnits / totalUnits) : 0;
    const percentage = Math.round(ratio * 100);

    const derivedStart =
      phase.startDate ??
      pSteps
        .map((s) => s.step.startDate)
        .filter((d): d is string => Boolean(d))
        .sort()[0] ??
      null;
    const derivedDue =
      phase.dueDate ??
      pSteps
        .map((s) => s.step.dueDate)
        .filter((d): d is string => Boolean(d))
        .sort()
        .slice(-1)[0] ??
      null;

    const { pace, paceLabel } = computePaceStatus({
      startDate: derivedStart,
      dueDate: derivedDue,
      ratio,
      isComplete: pSteps.length > 0 && completedStepCount === pSteps.length,
      todayStr,
    });

    return {
      phase,
      steps: pSteps,
      completedStepCount,
      totalStepCount: pSteps.length,
      completedUnits,
      totalUnits,
      loggedValue,
      commonUnit: detectCommonUnit(pSteps),
      ratio,
      percentage,
      pace,
      paceLabel,
    };
  });

  const totalUnits = round2(
    allSteps.reduce((acc, s) => acc + s.effectiveTarget, 0)
  );
  const completedUnits = round2(
    allSteps.reduce((acc, s) => acc + s.creditedValue, 0)
  );
  const loggedValue = round2(
    allSteps.reduce((acc, s) => acc + s.loggedValue, 0)
  );
  const completedStepCount = allSteps.filter((s) => s.isEffectivelyComplete).length;
  const ratio = totalUnits > 0 ? Math.min(1, completedUnits / totalUnits) : 0;
  const percentage = Math.round(ratio * 100);

  const activeFocusStep =
    allSteps.find((s) => !s.step.isCompleted && !s.isEffectivelyComplete) ??
    allSteps.find((s) => !s.step.isCompleted) ??
    null;

  return {
    resolutionId: resolution.id,
    phases: phaseRollups,
    unphasedSteps,
    allSteps,
    activeFocusStep,
    completedStepCount,
    totalStepCount: allSteps.length,
    completedUnits,
    totalUnits,
    loggedValue,
    commonUnit: detectCommonUnit(allSteps),
    ratio,
    percentage,
    hasSteps: allSteps.length > 0,
  };
}

export interface ParsedBulkStep {
  title: string;
  targetLabel: string | null;
  mode: 'numeric' | 'checkbox';
  targetValue: number;
  targetUnit: string;
}

/**
 * Parses multi-line roadmap text into structured steps.
 * Supported formats per line:
 *   "Week 1: Variables - 5 hrs"
 *   "Objects (6 hrs)"
 *   "Classes | 4 hours"
 *   "Final Review" (checkbox)
 */
export function parseBulkRoadmapText(
  rawText: string,
  defaultUnit = 'hrs'
): ParsedBulkStep[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\]]+\s*/, '').trim())
    .filter(Boolean);

  return lines.map((line) => {
    let working = line;
    let targetLabel: string | null = null;

    const labelMatch = working.match(/^((?:week|wk|month|mo|phase|day)\s*\d+)\s*[:\-–]\s*(.+)$/i);
    if (labelMatch) {
      targetLabel = labelMatch[1].trim();
      working = labelMatch[2].trim();
    }

    const targetMatch = working.match(
      /^(.*?)\s*(?:[-–|]|\()\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?\s*\)?$/
    );
    if (targetMatch && targetMatch[1].trim().length > 0) {
      const value = Number(targetMatch[2]);
      const unitRaw = targetMatch[3]?.trim() || defaultUnit;
      const normalizedUnit =
        /^h(ou)?rs?$/i.test(unitRaw)
          ? 'hrs'
          : /^min(ute)?s?$/i.test(unitRaw)
            ? 'mins'
            : unitRaw;
      if (Number.isFinite(value) && value > 0) {
        return {
          title: targetMatch[1].trim(),
          targetLabel,
          mode: 'numeric' as const,
          targetValue: value,
          targetUnit: normalizedUnit,
        };
      }
    }

    return {
      title: working,
      targetLabel,
      mode: 'checkbox' as const,
      targetValue: 1,
      targetUnit: 'done',
    };
  });
}
