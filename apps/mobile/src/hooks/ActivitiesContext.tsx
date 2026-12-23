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
  indexLogsByActivity,
  isActivityScheduledOnDate,
  toLocalDateString,
  type ActivityLog,
  type ActivityLogRevision,
  type ActivityStatus,
  type Category,
  type CreateActivityInput,
  type CreateCategoryInput,
  type CreateResolutionInput,
  type PeriodProgress,
  type ResolutionProgressSummary,
  type UpdateActivityInput,
  type UpdateResolutionInput,
} from '@routinely/shared';
import {
  createActivity,
  createCategory,
  createResolution,
  getDatabaseContext,
  listActivitiesWithSchedule,
  listCategories,
  listLogRevisions,
  listLogsInRange,
  listResolutionsWithLinks,
  recordActivityProgress,
  setActivityResolutions,
  setActivityStatus,
  softDeleteActivity,
  softDeleteResolution,
  updateActivity,
  updateResolution,
  type ActivityWithSchedule,
  type ResolutionWithLinks,
} from '../database';
import { generateUuid } from '../utils/id';
import { useAppBootstrap } from './AppBootstrapContext';

interface ActivitiesContextValue {
  loading: boolean;
  categories: Category[];
  activities: ActivityWithSchedule[];
  logs: ActivityLog[];
  resolutions: ResolutionWithLinks[];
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
    logDate: string;
    value: number;
    note?: string | null;
    reason?: string | null;
  }) => Promise<ActivityLog>;
  fetchLogRevisions: (activityLogId: string) => Promise<ActivityLogRevision[]>;
  addResolution: (input: CreateResolutionInput) => Promise<ResolutionWithLinks>;
  editResolution: (
    resolutionId: string,
    input: UpdateResolutionInput
  ) => Promise<ResolutionWithLinks | null>;
  removeResolution: (resolutionId: string) => Promise<void>;
  getProgressForActivity: (
    item: ActivityWithSchedule,
    anchorDateStr: string
  ) => PeriodProgress;
  getProgressForResolution: (
    item: ResolutionWithLinks,
    todayStr: string
  ) => ResolutionProgressSummary;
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
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activities, setActivities] = useState<ActivityWithSchedule[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [resolutions, setResolutions] = useState<ResolutionWithLinks[]>([]);

  const refreshAll = useCallback(async () => {
    if (!ready || !userId) return;
    const { db } = await getDatabaseContext();
    const now = new Date();
    const yearStart = `${now.getFullYear() - 2}-01-01`;
    const yearEnd = `${now.getFullYear() + 1}-12-31`;

    const [cats, acts, loadedLogs, loadedResolutions] = await Promise.all([
      listCategories(db, userId),
      listActivitiesWithSchedule(db, userId),
      listLogsInRange(db, userId, yearStart, yearEnd),
      listResolutionsWithLinks(db, userId),
    ]);

    setCategories(cats);
    setActivities(acts);
    setLogs(loadedLogs);
    setResolutions(loadedResolutions);
    setLoading(false);
  }, [ready, userId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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
      await softDeleteActivity(db, userId, activityId, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
    },
    [refreshAll, refreshBootstrap, userId]
  );

  const logProgress = useCallback(
    async (params: {
      activityId: string;
      logDate: string;
      value: number;
      note?: string | null;
      reason?: string | null;
    }) => {
      if (!userId) throw new Error('Workspace not ready');
      const { db } = await getDatabaseContext();
      const log = await recordActivityProgress(db, userId, params, generateUuid);
      await Promise.all([refreshAll(), refreshBootstrap()]);
      return log;
    },
    [refreshAll, refreshBootstrap, userId]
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

  const value = useMemo<ActivitiesContextValue>(
    () => ({
      loading,
      categories,
      activities,
      logs,
      resolutions,
      refreshAll,
      addCategory,
      addActivity,
      editActivity,
      changeActivityStatus,
      removeActivity,
      logProgress,
      fetchLogRevisions,
      addResolution,
      editResolution,
      removeResolution,
      getProgressForActivity,
      getProgressForResolution,
      getScheduledForDate,
    }),
    [
      loading,
      categories,
      activities,
      logs,
      resolutions,
      refreshAll,
      addCategory,
      addActivity,
      editActivity,
      changeActivityStatus,
      removeActivity,
      logProgress,
      fetchLogRevisions,
      addResolution,
      editResolution,
      removeResolution,
      getProgressForActivity,
      getProgressForResolution,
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
