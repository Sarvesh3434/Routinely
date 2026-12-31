import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  computePeriodProgress,
  computeResolutionProgress,
  computeResolutionRoadmapTree,
  indexLogsByActivity,
  isActivityScheduledOnDate,
  parseBulkRoadmapText,
  toLocalDateString,
  type ActivityLog,
  type ActivityLogRevision,
  type ActivityStatus,
  type Category,
  type CreateActivityInput,
  type CreateCategoryInput,
  type CreateNotificationRuleInput,
  type CreateResolutionInput,
  type NotificationRule,
  type PeriodProgress,
  type ResolutionPhase,
  type ResolutionProgressSummary,
  type ResolutionRoadmapTree,
  type ResolutionStep,
  type RestDayType,
  type RoadmapStepRollup,
  type RoadmapTemplate,
  type ScheduledRestDay,
  type UpdateActivityInput,
  type UpdateNotificationRuleInput,
  type UpdateResolutionInput,
} from '@routinely/shared';
import {
  createActivity,
  createCategory,
  createNotificationRule,
  createResolution,
  createResolutionPhase,
  createResolutionStep,
  deleteResolutionStep,
  deleteScheduledRestDay,
  finalizeEndedDaysSnapshot,
  getDatabaseContext,
  listActivitiesWithSchedule,
  listCategories,
  listDraftLogIds,
  listLogRevisions,
  listLogsInRange,
  listNotificationRules,
  listResolutionPhases,
  listResolutionSteps,
  listResolutionsWithLinks,
  listScheduledRestDays,
  recordActivityProgress,
  reorderResolutionPhases,
  reorderResolutionSteps,
  setActivityResolutions,
  setActivityStatus,
  setLocalNotificationIds,
  softDeleteActivity,
  softDeleteNotificationRule,
  softDeleteResolution,
  softDeleteResolutionPhase,
  toggleResolutionStep,
  updateActivity,
  updateNotificationRule,
  updateResolution,
  updateResolutionPhase,
  updateResolutionStep,
  upsertScheduledRestDay,
  type ActivityWithSchedule,
  type CreateResolutionStepInput,
  type ResolutionWithLinks,
} from '../database';
import {
  cancelLocalReminder,
  configureForegroundNotifications,
  scheduleLocalReminder,
} from '../services/notificationService';
import { generateUuid } from '../utils/id';
import { refreshTodayWidget } from '../widget/updateWidget';
import { useAppBootstrap } from './AppBootstrapContext';
import { useTodayDate } from './useTodayDate';

interface ActivitiesContextValue {
  loading: boolean;
  todayStr: string;
  rolloverCount: number;
  categories: Category[];
  activities: ActivityWithSchedule[];
  logs: ActivityLog[];
  draftLogIds: Set<string>;
  restDays: ScheduledRestDay[];
  restDates: Set<string>;
  resolutions: ResolutionWithLinks[];
  resolutionPhases: ResolutionPhase[];
  resolutionSteps: ResolutionStep[];
  reminders: NotificationRule[];
  refreshAll: () => Promise<void>;
  addCategory: (input: CreateCategoryInput) => Promise<Category>;
  addActivity: (input: CreateActivityInput) => Promise<ActivityWithSchedule>;
  editActivity: (
    activityId: string,
    input: UpdateActivityInput
  ) => Promise<ActivityWithSchedule | null>;
  changeActivityStatus: (
    activityId: string,
    status: ActivityStatus
  ) => Promise<void>;
  removeActivity: (activityId: string) => Promise<void>;
  logProgress: (params: {
    activityId: string;
    roadmapStepId?: string | null;
    logDate: string;
    value: number;
    note?: string | null;
    reason?: string | null;
    isExplicit?: boolean;
  }) => Promise<ActivityLog>;
  saveRestDay: (input: {
    restDate: string;
    dayType: RestDayType;
    note?: string | null;
  }) => Promise<ScheduledRestDay>;
  removeRestDay: (restDate: string) => Promise<void>;
  fetchLogRevisions: (activityLogId: string) => Promise<ActivityLogRevision[]>;
  addResolution: (input: CreateResolutionInput) => Promise<ResolutionWithLinks>;
  editResolution: (
    resolutionId: string,
    input: UpdateResolutionInput
  ) => Promise<ResolutionWithLinks | null>;
  removeResolution: (resolutionId: string) => Promise<void>;
  addResolutionPhase: (input: {
    resolutionId: string;
    title: string;
    targetLabel?: string | null;
    startDate?: string | null;
    dueDate?: string | null;
  }) => Promise<ResolutionPhase>;
  editResolutionPhase: (
    phaseId: string,
    patch: Partial<
      Pick<
        ResolutionPhase,
        'title' | 'targetLabel' | 'startDate' | 'dueDate' | 'sortOrder'
      >
    >
  ) => Promise<ResolutionPhase | null>;
  removeResolutionPhase: (phaseId: string) => Promise<void>;
  reorderPhases: (orderedPhaseIds: string[]) => Promise<void>;
  addResolutionStep: (
    input: CreateResolutionStepInput
  ) => Promise<ResolutionStep>;
  editResolutionStep: (
    stepId: string,
    patch: Partial<
      Pick<
        ResolutionStep,
        | 'phaseId'
        | 'title'
        | 'targetLabel'
        | 'mode'
        | 'targetValue'
        | 'targetUnit'
        | 'startDate'
        | 'dueDate'
        | 'notes'
        | 'resourceUrl'
        | 'isCompleted'
        | 'sortOrder'
      >
    >
  ) => Promise<ResolutionStep | null>;
  setResolutionStepCompleted: (
    stepId: string,
    isCompleted: boolean
  ) => Promise<void>;
  removeResolutionStep: (stepId: string) => Promise<void>;
  reorderSteps: (orderedStepIds: string[]) => Promise<void>;
  applyRoadmapTemplate: (
    resolutionId: string,
    template: RoadmapTemplate
  ) => Promise<void>;
  bulkAddStepsFromText: (params: {
    resolutionId: string;
    phaseId?: string | null;
    rawText: string;
    defaultUnit?: string;
  }) => Promise<number>;
  addReminder: (input: CreateNotificationRuleInput) => Promise<NotificationRule>;
  editReminder: (
    ruleId: string,
    input: UpdateNotificationRuleInput
  ) => Promise<NotificationRule | null>;
  removeReminder: (ruleId: string) => Promise<void>;
  getProgressForActivity: (
    item: ActivityWithSchedule,
    anchorDateStr: string
  ) => PeriodProgress;
  getProgressForResolution: (
    item: ResolutionWithLinks,
    todayStr: string
  ) => ResolutionProgressSummary;
  getRoadmapTree: (resolutionId: string) => ResolutionRoadmapTree | null;
  getFocusStepForActivity: (
    activityId: string
  ) => { resolutionTitle: string; step: RoadmapStepRollup } | null;
  getScheduledForDate: (
    dateStr: string,
    options?: { includePausedOrArchived?: boolean }
  ) => ActivityWithSchedule[];
}

const ActivitiesContext = createContext<ActivitiesContextValue | null>(null);

export function ActivitiesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { ready, userId, refresh: refreshBootstrap } = useAppBootstrap();
  const todayStr = useTodayDate();
  const [rolloverCount, setRolloverCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activities, setActivities] = useState<ActivityWithSchedule[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [draftLogIds, setDraftLogIds] = useState<Set<string>>(() => new Set());
  const [restDays, setRestDays] = useState<ScheduledRestDay[]>([]);
  const [resolutions, setResolutions] = useState<ResolutionWithLinks[]>([]);
  const [resolutionPhases, setResolutionPhases] = useState<ResolutionPhase[]>([]);
  const [resolutionSteps, setResolutionSteps] = useState<ResolutionStep[]>([]);
  const [reminders, setReminders] = useState<NotificationRule[]>([]);

  useEffect(() => {
    configureForegroundNotifications();
  }, []);

  const refreshAll = useCallback(async () => {
    if (!ready || !userId) return;
    const { db } = await getDatabaseContext();
    const now = new Date();
    const yearStart = `${now.getFullYear() - 2}-01-01`;
    const yearEnd = `${now.getFullYear() + 1}-12-31`;

    const [
      cats,
      acts,
      loadedLogs,
      loadedDraftIds,
      loadedRestDays,
      loadedResolutions,
      loadedPhases,
      loadedSteps,
      loadedReminders,
    ] = await Promise.all([
      listCategories(db, userId),
      listActivitiesWithSchedule(db, userId),
      listLogsInRange(db, userId, yearStart, yearEnd),
      listDraftLogIds(db, userId),
      listScheduledRestDays(db, userId),
      listResolutionsWithLinks(db, userId),
      listResolutionPhases(db, userId),
      listResolutionSteps(db, userId),
      listNotificationRules(db, userId),
    ]);

    setCategories(cats);
    setActivities(acts);
    setLogs(loadedLogs);
    setDraftLogIds(loadedDraftIds);
    setRestDays(loadedRestDays);
    setResolutions(loadedResolutions);
    setResolutionPhases(loadedPhases);
    setResolutionSteps(loadedSteps);
    setReminders(loadedReminders);
    setLoading(false);
    void refreshTodayWidget();
  }, [ready, userId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // At 12:00 AM (or when opening the app on a new calendar day), finalize ended-day
  // progress logs and trigger cloud upload via rolloverCount.
  useEffect(() => {
    if (!ready || !userId || loading) return;
    let active = true;
    (async () => {
      const { db } = await getDatabaseContext();
      const result = await finalizeEndedDaysSnapshot(
        db,
        userId,
        todayStr,
        generateUuid
      );
      if (!active || !result.didRollover) return;
      await Promise.all([refreshAll(), refreshBootstrap()]);
      setRolloverCount((c) => c + 1);
    })();
    return () => {
      active = false;
    };
  }, [loading, ready, refreshAll, refreshBootstrap, todayStr, userId]);

  const addCategory = useCallback(
    async (input: CreateCategoryInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const created = await createCategory(db, userId, input, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return created;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const addActivity = useCallback(
    async (input: CreateActivityInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const created = await createActivity(db, userId, input, generateUuid);
      if (input.resolutionIds && input.resolutionIds.length > 0) {
        await setActivityResolutions(
          db,
          userId,
          created.activity.id,
          input.resolutionIds,
          generateUuid
        );
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return created;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const editActivity = useCallback(
    async (activityId: string, input: UpdateActivityInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const updated = await updateActivity(
        db,
        userId,
        activityId,
        input,
        generateUuid,
        toLocalDateString(new Date())
      );
      if (updated && input.resolutionIds !== undefined) {
        await setActivityResolutions(
          db,
          userId,
          activityId,
          input.resolutionIds,
          generateUuid
        );
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return updated;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const changeActivityStatus = useCallback(
    async (activityId: string, status: ActivityStatus) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await setActivityStatus(db, userId, activityId, status, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const removeActivity = useCallback(
    async (activityId: string) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const linkedReminders = reminders.filter(
        (r) => r.activityId === activityId
      );
      for (const rule of linkedReminders) {
        await softDeleteNotificationRule(db, userId, rule.id, generateUuid);
        await cancelLocalReminder(rule.localNotificationId);
      }
      await softDeleteActivity(db, userId, activityId, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, reminders, userId]
  );

  const logProgress = useCallback(
    async (params: {
      activityId: string;
      roadmapStepId?: string | null;
      logDate: string;
      value: number;
      note?: string | null;
      reason?: string | null;
      isExplicit?: boolean;
    }) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const { isExplicit, ...input } = params;
      const log = await recordActivityProgress(
        db,
        userId,
        input,
        generateUuid,
        { isExplicit }
      );
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return log;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const saveRestDay = useCallback(
    async (input: {
      restDate: string;
      dayType: RestDayType;
      note?: string | null;
    }) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const saved = await upsertScheduledRestDay(db, userId, input, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return saved;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const removeRestDay = useCallback(
    async (restDate: string) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await deleteScheduledRestDay(db, userId, restDate, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const restDates = useMemo(
    () => new Set(restDays.map((r) => r.restDate)),
    [restDays]
  );

  const fetchLogRevisions = useCallback(
    async (activityLogId: string): Promise<ActivityLogRevision[]> => {
      if (!userId) return [];
      const { db } = await getDatabaseContext();
      return listLogRevisions(db, userId, activityLogId);
    },
    [userId]
  );

  const addResolution = useCallback(
    async (input: CreateResolutionInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const created = await createResolution(db, userId, input, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return created;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const editResolution = useCallback(
    async (resolutionId: string, input: UpdateResolutionInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const updated = await updateResolution(
        db,
        userId,
        resolutionId,
        input,
        generateUuid
      );
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return updated;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const removeResolution = useCallback(
    async (resolutionId: string) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await softDeleteResolution(db, userId, resolutionId, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const addResolutionPhase = useCallback(
    async (input: {
      resolutionId: string;
      title: string;
      targetLabel?: string | null;
      startDate?: string | null;
      dueDate?: string | null;
    }) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const created = await createResolutionPhase(db, userId, input, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return created;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const editResolutionPhase = useCallback(
    async (
      phaseId: string,
      patch: Partial<
        Pick<
          ResolutionPhase,
          'title' | 'targetLabel' | 'startDate' | 'dueDate' | 'sortOrder'
        >
      >
    ) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const updated = await updateResolutionPhase(
        db,
        userId,
        phaseId,
        patch,
        generateUuid
      );
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return updated;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const removeResolutionPhase = useCallback(
    async (phaseId: string) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await softDeleteResolutionPhase(db, userId, phaseId, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const reorderPhases = useCallback(
    async (orderedPhaseIds: string[]) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await reorderResolutionPhases(db, userId, orderedPhaseIds, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const addResolutionStep = useCallback(
    async (input: CreateResolutionStepInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const created = await createResolutionStep(
        db,
        userId,
        input,
        generateUuid
      );
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return created;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const editResolutionStep = useCallback(
    async (
      stepId: string,
      patch: Partial<
        Pick<
          ResolutionStep,
          | 'phaseId'
          | 'title'
          | 'targetLabel'
          | 'mode'
          | 'targetValue'
          | 'targetUnit'
          | 'startDate'
          | 'dueDate'
          | 'notes'
          | 'resourceUrl'
          | 'isCompleted'
          | 'sortOrder'
        >
      >
    ) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const updated = await updateResolutionStep(
        db,
        userId,
        stepId,
        patch,
        generateUuid
      );
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return updated;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const setResolutionStepCompleted = useCallback(
    async (stepId: string, isCompleted: boolean) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await toggleResolutionStep(db, userId, stepId, isCompleted, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const removeResolutionStep = useCallback(
    async (stepId: string) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await deleteResolutionStep(db, userId, stepId, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const reorderSteps = useCallback(
    async (orderedStepIds: string[]) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      await reorderResolutionSteps(db, userId, orderedStepIds, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const applyRoadmapTemplate = useCallback(
    async (resolutionId: string, template: RoadmapTemplate) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      for (const phaseDef of template.phases) {
        const phase = await createResolutionPhase(
          db,
          userId,
          {
            resolutionId,
            title: phaseDef.title,
            targetLabel: phaseDef.targetLabel,
          },
          generateUuid
        );
        for (const stepDef of phaseDef.steps) {
          await createResolutionStep(
            db,
            userId,
            {
              resolutionId,
              phaseId: phase.id,
              title: stepDef.title,
              targetLabel: stepDef.targetLabel,
              mode: stepDef.mode,
              targetValue: stepDef.targetValue,
              targetUnit: stepDef.targetUnit,
            },
            generateUuid
          );
        }
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const bulkAddStepsFromText = useCallback(
    async (params: {
      resolutionId: string;
      phaseId?: string | null;
      rawText: string;
      defaultUnit?: string;
    }) => {
      if (!userId) throw new Error('Workspace not ready');
      const parsed = parseBulkRoadmapText(params.rawText, params.defaultUnit);
      if (parsed.length === 0) return 0;
      const { db } = await getDatabaseContext();
      for (const item of parsed) {
        await createResolutionStep(
          db,
          userId,
          {
            resolutionId: params.resolutionId,
            phaseId: params.phaseId ?? null,
            title: item.title,
            targetLabel: item.targetLabel,
            mode: item.mode,
            targetValue: item.targetValue,
            targetUnit: item.targetUnit,
          },
          generateUuid
        );
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return parsed.length;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const addReminder = useCallback(
    async (input: CreateNotificationRuleInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const created = await createNotificationRule(
        db,
        userId,
        input,
        generateUuid
      );
      const localId = await scheduleLocalReminder(created);
      if (localId) {
        await setLocalNotificationIds(db, userId, created.id, localId);
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return { ...created, localNotificationId: localId };
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const editReminder = useCallback(
    async (ruleId: string, input: UpdateNotificationRuleInput) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const updated = await updateNotificationRule(
        db,
        userId,
        ruleId,
        input,
        generateUuid
      );
      if (updated) {
        const localId = await scheduleLocalReminder(updated);
        await setLocalNotificationIds(db, userId, updated.id, localId);
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return updated;
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const removeReminder = useCallback(
    async (ruleId: string) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const deleted = await softDeleteNotificationRule(
        db,
        userId,
        ruleId,
        generateUuid
      );
      if (deleted) {
        await cancelLocalReminder(deleted.localNotificationId);
      }
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const logsByActivityId = useMemo(() => indexLogsByActivity(logs), [logs]);

  const activityById = useMemo(
    () => new Map(activities.map((a) => [a.activity.id, a.activity])),
    [activities]
  );

  const getProgressForActivity = useCallback(
    (item: ActivityWithSchedule, anchorDateStr: string): PeriodProgress => {
      const activityLogs = logsByActivityId.get(item.activity.id) ?? [];
      return computePeriodProgress({
        activity: item.activity,
        logsInPeriod: activityLogs,
        anchorDateStr,
      });
    },
    [logsByActivityId]
  );

  const getProgressForResolution = useCallback(
    (
      item: ResolutionWithLinks,
      todayStr: string
    ): ResolutionProgressSummary => {
      const linked = item.links
        .map((link) => {
          const activity = activityById.get(link.activityId);
          return activity ? { link, activity } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return computeResolutionProgress({
        resolution: item.resolution,
        linkedActivities: linked,
        logsByActivity: logsByActivityId,
        todayStr,
      });
    },
    [activityById, logsByActivityId]
  );

  const getScheduledForDate = useCallback(
    (
      dateStr: string,
      options?: { includePausedOrArchived?: boolean }
    ): ActivityWithSchedule[] => {
      return activities.filter((item) =>
        isActivityScheduledOnDate(item.activity, item.schedule, dateStr, options)
      );
    },
    [activities]
  );

  const roadmapTreesById = useMemo(() => {
    const map = new Map<string, ResolutionRoadmapTree>();
    for (const item of resolutions) {
      map.set(
        item.resolution.id,
        computeResolutionRoadmapTree({
          resolution: item.resolution,
          phases: resolutionPhases,
          steps: resolutionSteps,
          linkedActivityIds: item.links.map((l) => l.activityId),
          logs,
          todayStr,
        })
      );
    }
    return map;
  }, [logs, resolutionPhases, resolutionSteps, resolutions, todayStr]);

  const getRoadmapTree = useCallback(
    (resolutionId: string): ResolutionRoadmapTree | null =>
      roadmapTreesById.get(resolutionId) ?? null,
    [roadmapTreesById]
  );

  const getFocusStepForActivity = useCallback(
    (
      activityId: string
    ): { resolutionTitle: string; step: RoadmapStepRollup } | null => {
      for (const item of resolutions) {
        if (!item.links.some((l) => l.activityId === activityId)) continue;
        const tree = roadmapTreesById.get(item.resolution.id);
        if (tree?.activeFocusStep) {
          return {
            resolutionTitle: item.resolution.title,
            step: tree.activeFocusStep,
          };
        }
      }
      return null;
    },
    [resolutions, roadmapTreesById]
  );

  const value = useMemo<ActivitiesContextValue>(
    () => ({
      loading,
      todayStr,
      rolloverCount,
      categories,
      activities,
      logs,
      draftLogIds,
      restDays,
      restDates,
      resolutions,
      resolutionPhases,
      resolutionSteps,
      reminders,
      refreshAll,
      addCategory,
      addActivity,
      editActivity,
      changeActivityStatus,
      removeActivity,
      logProgress,
      saveRestDay,
      removeRestDay,
      fetchLogRevisions,
      addResolution,
      editResolution,
      removeResolution,
      addResolutionPhase,
      editResolutionPhase,
      removeResolutionPhase,
      reorderPhases,
      addResolutionStep,
      editResolutionStep,
      setResolutionStepCompleted,
      removeResolutionStep,
      reorderSteps,
      applyRoadmapTemplate,
      bulkAddStepsFromText,
      addReminder,
      editReminder,
      removeReminder,
      getProgressForActivity,
      getProgressForResolution,
      getRoadmapTree,
      getFocusStepForActivity,
      getScheduledForDate,
    }),
    [
      loading,
      todayStr,
      rolloverCount,
      categories,
      activities,
      logs,
      draftLogIds,
      restDays,
      restDates,
      resolutions,
      resolutionPhases,
      resolutionSteps,
      reminders,
      refreshAll,
      addCategory,
      addActivity,
      editActivity,
      changeActivityStatus,
      removeActivity,
      logProgress,
      saveRestDay,
      removeRestDay,
      fetchLogRevisions,
      addResolution,
      editResolution,
      removeResolution,
      addResolutionPhase,
      editResolutionPhase,
      removeResolutionPhase,
      reorderPhases,
      addResolutionStep,
      editResolutionStep,
      setResolutionStepCompleted,
      removeResolutionStep,
      reorderSteps,
      applyRoadmapTemplate,
      bulkAddStepsFromText,
      addReminder,
      editReminder,
      removeReminder,
      getProgressForActivity,
      getProgressForResolution,
      getRoadmapTree,
      getFocusStepForActivity,
      getScheduledForDate,
    ]
  );

  return (
    <ActivitiesContext.Provider value={value}>
      {children}
    </ActivitiesContext.Provider>
  );
}

export function useActivities(): ActivitiesContextValue {
  const ctx = useContext(ActivitiesContext);
  if (!ctx) {
    throw new Error('useActivities must be used inside ActivitiesProvider');
  }
  return ctx;
}
