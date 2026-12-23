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
  isActivityScheduledOnDate,
  toLocalDateString,
  type ActivityLog,
  type ActivityStatus,
  type Category,
  type CreateActivityInput,
  type CreateCategoryInput,
  type PeriodProgress,
  type UpdateActivityInput,
} from '@routinely/shared';
import {
  createActivity,
  createCategory,
  getDatabaseContext,
  listActivitiesWithSchedule,
  listCategories,
  listLogsInRange,
  recordActivityProgress,
  setActivityStatus,
  softDeleteActivity,
  updateActivity,
  type ActivityWithSchedule,
} from '../database';
import { generateUuid } from '../utils/id';
import { useAppBootstrap } from './AppBootstrapContext';

interface ActivitiesContextValue {
  loading: boolean;
  categories: Category[];
  activities: ActivityWithSchedule[];
  logs: ActivityLog[];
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
  getProgressForActivity: (
    item: ActivityWithSchedule,
    anchorDateStr: string
  ) => PeriodProgress;
  getScheduledForDate: (dateStr: string) => ActivityWithSchedule[];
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

  const refreshAll = useCallback(async () => {
    if (!ready || !userId) return;
    const { db } = await getDatabaseContext();
    const now = new Date();
    const yearStart = `${now.getFullYear() - 1}-01-01`;
    const yearEnd = `${now.getFullYear() + 1}-12-31`;

    const [cats, acts, loadedLogs] = await Promise.all([
      listCategories(db, userId),
      listActivitiesWithSchedule(db, userId),
      listLogsInRange(db, userId, yearStart, yearEnd),
    ]);

    setCategories(cats);
    setActivities(acts);
    setLogs(loadedLogs);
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

  const logsByActivityId = useMemo(() => {
    const map = new Map<string, ActivityLog[]>();
    for (const log of logs) {
      const existing = map.get(log.activityId);
      if (existing) {
        existing.push(log);
      } else {
        map.set(log.activityId, [log]);
      }
    }
    return map;
  }, [logs]);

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

  const getScheduledForDate = useCallback(
    (dateStr: string): ActivityWithSchedule[] => {
      return activities.filter((item) =>
        isActivityScheduledOnDate(item.activity, item.schedule, dateStr)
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
      refreshAll,
      addCategory,
      addActivity,
      editActivity,
      changeActivityStatus,
      removeActivity,
      logProgress,
      getProgressForActivity,
      getScheduledForDate,
    }),
    [
      loading,
      categories,
      activities,
      logs,
      refreshAll,
      addCategory,
      addActivity,
      editActivity,
      changeActivityStatus,
      removeActivity,
      logProgress,
      getProgressForActivity,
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
