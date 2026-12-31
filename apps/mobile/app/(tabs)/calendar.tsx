import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  History,
  Sparkles,
  Target,
} from 'lucide-react-native';
import {
  addDays,
  computeDaySummary,
  getMondayWeekDates,
  getMonthCalendarCells,
  indexLogsByActivity,
  parseLocalDate,
  type ActivityLogRevision,
  type DaySummary,
} from '@routinely/shared';
import {
  ActivityCard,
  AnimatedProgressBar,
  Card,
  FadeSlideIn,
  MonthlyHeatmap,
  ProgressLogModal,
  RestDayCard,
  ScalePressable,
  ScreenContainer,
  WeeklyHeatmap,
} from '../../src/components';
import type { ActivityWithSchedule } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';
import {
  computeQuickIncrementValue,
  computeToggleCompleteValue,
} from '../../src/utils/activityActions';

type CalendarViewMode = 'monthly' | 'weekly' | 'daily';
type CalendarRecordFilter = 'all' | 'completed' | 'pending' | 'historical';

export default function CalendarScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const {
    todayStr,
    activities,
    categories,
    logs,
    draftLogIds,
    restDays,
    restDates,
    resolutions,
    resolutionSteps,
    getScheduledForDate,
    getProgressForActivity,
    getRoadmapTree,
    logProgress,
    saveRestDay,
    removeRestDay,
    fetchLogRevisions,
  } = useActivities();

  const currentMonday = useMemo(
    () => getMondayWeekDates(parseLocalDate(todayStr))[0],
    [todayStr]
  );

  const [viewMode, setViewMode] = useState<CalendarViewMode>('monthly');
  const [recordFilter, setRecordFilter] = useState<CalendarRecordFilter>('all');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [weekAnchorDate, setWeekAnchorDate] = useState(todayStr);
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = parseLocalDate(todayStr);
    return { year: d.getFullYear(), monthIndex: d.getMonth() };
  });
  const prevTodayRef = useRef(todayStr);

  const [modalItem, setModalItem] = useState<ActivityWithSchedule | null>(null);
  const [revisionTitle, setRevisionTitle] = useState<string>('');
  const [revisions, setRevisions] = useState<ActivityLogRevision[] | null>(
    null
  );

  useEffect(() => {
    if (prevTodayRef.current !== todayStr) {
      if (selectedDate === prevTodayRef.current) {
        setSelectedDate(todayStr);
      }
      if (weekAnchorDate === prevTodayRef.current) {
        setWeekAnchorDate(todayStr);
      }
      prevTodayRef.current = todayStr;
    }
  }, [selectedDate, todayStr, weekAnchorDate]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const dueRoadmapSteps = useMemo(() => {
    const resTitleById = new Map(
      resolutions.map((r) => [r.resolution.id, r.resolution.title])
    );
    return resolutionSteps
      .filter((s) => s.dueDate === selectedDate)
      .map((s) => ({
        step: s,
        resolutionTitle: resTitleById.get(s.resolutionId) ?? 'Resolution',
      }));
  }, [resolutionSteps, resolutions, selectedDate]);

  const modalStepOptions = useMemo(() => {
    if (!modalItem) return [];
    const options: { id: string; label: string }[] = [];
    for (const res of resolutions) {
      if (!res.links.some((l) => l.activityId === modalItem.activity.id)) {
        continue;
      }
      const tree = getRoadmapTree(res.resolution.id);
      if (!tree) continue;
      for (const s of tree.allSteps) {
        options.push({
          id: s.step.id,
          label: s.step.targetLabel
            ? `${s.step.targetLabel}: ${s.step.title}`
            : s.step.title,
        });
      }
    }
    return options;
  }, [getRoadmapTree, modalItem, resolutions]);
  const restDaysByDate = useMemo(
    () => new Map(restDays.map((r) => [r.restDate, r.dayType])),
    [restDays]
  );
  const logsByActivity = useMemo(() => indexLogsByActivity(logs), [logs]);

  const getDaySummary = useCallback(
    (dateStr: string): DaySummary =>
      computeDaySummary({
        items: activities,
        logsByActivity,
        dateStr,
        todayStr,
        draftLogIds,
        restDates,
      }),
    [activities, draftLogIds, logsByActivity, restDates, todayStr]
  );

  const selectedSummary = useMemo(
    () => getDaySummary(selectedDate),
    [getDaySummary, selectedDate]
  );

  const monthCells = useMemo(
    () =>
      getMonthCalendarCells({
        year: monthCursor.year,
        monthIndex: monthCursor.monthIndex,
        items: activities,
        logsByActivity,
        todayStr,
        restDates,
      }),
    [
      monthCursor.year,
      monthCursor.monthIndex,
      activities,
      logsByActivity,
      restDates,
      todayStr,
    ]
  );

  const selectedMonday = useMemo(
    () => getMondayWeekDates(parseLocalDate(weekAnchorDate))[0],
    [weekAnchorDate]
  );
  const canGoNextWeek = selectedMonday < currentMonday;
  const isViewingFuture = selectedDate > todayStr;

  const { dayItems, counts } = useMemo(() => {
    const scheduled = getScheduledForDate(selectedDate, {
      includePausedOrArchived: false,
    });
    const scheduledWithArchived = getScheduledForDate(selectedDate, {
      includePausedOrArchived: true,
    });
    const scheduledIds = new Set(scheduledWithArchived.map((s) => s.activity.id));
    const loggedExtra = activities.filter(
      (item) =>
        !scheduledIds.has(item.activity.id) &&
        (logsByActivity.get(item.activity.id) ?? []).some(
          (l) => l.logDate === selectedDate
        )
    );

    const historicalCombined = [...scheduledWithArchived, ...loggedExtra];

    let completedCount = 0;
    let pendingCount = 0;
    for (const item of scheduled) {
      const p = getProgressForActivity(item, selectedDate);
      if (p.isCompleted) completedCount += 1;
      else pendingCount += 1;
    }

    const base = recordFilter === 'historical' ? historicalCombined : scheduled;
    const filtered = base.filter((item) => {
      const progress = getProgressForActivity(item, selectedDate);
      if (recordFilter === 'completed') return progress.isCompleted;
      if (recordFilter === 'pending') return !progress.isCompleted;
      return true;
    });

    return {
      dayItems: filtered,
      counts: {
        all: scheduled.length,
        completed: completedCount,
        pending: pendingCount,
        historical: historicalCombined.length,
      },
    };
  }, [
    activities,
    getProgressForActivity,
    getScheduledForDate,
    logsByActivity,
    recordFilter,
    selectedDate,
  ]);

  const formattedSelectedDate = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(parseLocalDate(selectedDate));
  }, [selectedDate]);

  const shortSelectedTitle = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(parseLocalDate(selectedDate));
  }, [selectedDate]);

  const relativeChip = useMemo(() => {
    const restType = restDaysByDate.get(selectedDate);
    if (restType === 'rest') return 'Rest Day';
    if (restType === 'cheat') return 'Cheat Day';
    if (selectedDate === todayStr) return 'Today';
    if (selectedDate === addDays(todayStr, -1)) return 'Yesterday';
    if (selectedDate > todayStr) return 'Upcoming';
    return 'Past Record';
  }, [restDaysByDate, selectedDate, todayStr]);

  const selectDateAndSyncCursors = (dateStr: string) => {
    setSelectedDate(dateStr);
    setWeekAnchorDate(dateStr);
    const d = parseLocalDate(dateStr);
    setMonthCursor({ year: d.getFullYear(), monthIndex: d.getMonth() });
  };

  const handleQuickToggleOrIncrement = async (item: ActivityWithSchedule) => {
    if (isViewingFuture) return;
    const progress = getProgressForActivity(item, selectedDate);
    await logProgress({
      activityId: item.activity.id,
      logDate: selectedDate,
      value: computeQuickIncrementValue(item, progress),
      reason: selectedDate < todayStr ? 'Edited from calendar' : null,
      isExplicit: item.activity.trackingType === 'checkbox',
    });
  };

  const handleToggleComplete = async (item: ActivityWithSchedule) => {
    if (isViewingFuture) return;
    const progress = getProgressForActivity(item, selectedDate);
    await logProgress({
      activityId: item.activity.id,
      logDate: selectedDate,
      value: computeToggleCompleteValue(item, progress),
      reason: selectedDate < todayStr ? 'Edited from calendar' : null,
    });
  };

  const openRevisionHistory = async (
    title: string,
    activityLogId: string
  ) => {
    const list = await fetchLogRevisions(activityLogId);
    setRevisionTitle(title);
    setRevisions(list);
  };

  const modalProgress = modalItem
    ? getProgressForActivity(modalItem, selectedDate)
    : null;

  const calendarColumn = (
    <View style={isWide ? styles.leftCol : styles.stackCol}>
      <FadeSlideIn delayMs={20}>
        <Card>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTitleCol}>
              <View style={styles.heroBadgeRow}>
                <View
                  style={[
                    styles.statusChip,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <CalendarIcon size={12} color={colors.accent} />
                  <Text style={[typography.micro, { color: colors.accent }]}>
                    {relativeChip}
                  </Text>
                </View>
                {selectedDate !== todayStr ? (
                  <ScalePressable
                    scaleTo={0.94}
                    onPress={() => selectDateAndSyncCursors(todayStr)}
                    style={[
                      styles.todayJumpBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[typography.micro, { color: colors.textPrimary }]}
                    >
                      Back to Today
                    </Text>
                  </ScalePressable>
                ) : null}
              </View>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                {shortSelectedTitle}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {isViewingFuture
                  ? `${selectedSummary.scheduledCount} tasks scheduled ahead`
                  : `${selectedSummary.completedCount}/${selectedSummary.scheduledCount} tasks completed`}
              </Text>
            </View>

            <View style={styles.heroNavRow}>
              <ScalePressable
                scaleTo={0.9}
                onPress={() =>
                  selectDateAndSyncCursors(addDays(selectedDate, -1))
                }
                accessibilityLabel="Previous day"
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <ChevronLeft size={18} color={colors.textPrimary} />
              </ScalePressable>
              <ScalePressable
                scaleTo={0.9}
                onPress={() =>
                  selectDateAndSyncCursors(addDays(selectedDate, 1))
                }
                accessibilityLabel="Next day"
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <ChevronRight size={18} color={colors.textPrimary} />
              </ScalePressable>
            </View>
          </View>

          <AnimatedProgressBar
            percentage={isViewingFuture ? 0 : selectedSummary.percentage}
            color={
              selectedSummary.percentage >= 100 ? colors.success : colors.accent
            }
            trackColor={colors.surfaceSubtle}
            height={7}
            style={{ marginTop: spacing.md }}
          />
        </Card>
      </FadeSlideIn>

      <View
        style={[
          styles.segmentedControl,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.borderSubtle,
          },
        ]}
      >
        {(['monthly', 'weekly', 'daily'] as const).map((mode) => {
          const selected = viewMode === mode;
          return (
            <ScalePressable
              key={mode}
              scaleTo={0.96}
              onPress={() => setViewMode(mode)}
              style={styles.segmentWrap}
            >
              <View
                style={[
                  styles.segmentBtn,
                  selected && {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    {
                      color: selected
                        ? colors.textPrimary
                        : colors.textSecondary,
                      fontWeight: selected ? '700' : '500',
                    },
                  ]}
                >
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </Text>
              </View>
            </ScalePressable>
          );
        })}
      </View>

      {viewMode === 'monthly' ? (
        <MonthlyHeatmap
          year={monthCursor.year}
          monthIndex={monthCursor.monthIndex}
          cells={monthCells}
          todayStr={todayStr}
          selectedDate={selectedDate}
          restDaysByDate={restDaysByDate}
          compact={isWide}
          onSelectDate={selectDateAndSyncCursors}
          onPreviousMonth={() =>
            setMonthCursor((prev) =>
              prev.monthIndex === 0
                ? { year: prev.year - 1, monthIndex: 11 }
                : { year: prev.year, monthIndex: prev.monthIndex - 1 }
            )
          }
          onNextMonth={() =>
            setMonthCursor((prev) =>
              prev.monthIndex === 11
                ? { year: prev.year + 1, monthIndex: 0 }
                : { year: prev.year, monthIndex: prev.monthIndex + 1 }
            )
          }
        />
      ) : null}

      {viewMode === 'weekly' || viewMode === 'daily' ? (
        <WeeklyHeatmap
          todayStr={todayStr}
          selectedDate={selectedDate}
          weekAnchorDate={weekAnchorDate}
          restDaysByDate={restDaysByDate}
          getDaySummary={getDaySummary}
          onSelectDate={selectDateAndSyncCursors}
          onPreviousWeek={() => {
            const prev = addDays(weekAnchorDate, -7);
            setWeekAnchorDate(prev);
            setSelectedDate(getMondayWeekDates(parseLocalDate(prev))[0]);
          }}
          onNextWeek={() => {
            if (!canGoNextWeek) return;
            const next = addDays(weekAnchorDate, 7);
            const nextMon = getMondayWeekDates(parseLocalDate(next))[0];
            setWeekAnchorDate(next);
            setSelectedDate(nextMon === currentMonday ? todayStr : nextMon);
          }}
          onJumpToToday={() => selectDateAndSyncCursors(todayStr)}
          canGoNextWeek={canGoNextWeek}
        />
      ) : null}

      <RestDayCard
        dateStr={selectedDate}
        isFuture={isViewingFuture}
        existing={restDays.find((r) => r.restDate === selectedDate) ?? null}
        onSave={async (input) => {
          await saveRestDay(input);
        }}
        onRemove={removeRestDay}
      />

      {dueRoadmapSteps.length > 0 ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.xs }}>
            <Target size={15} color={colors.accent} />
            <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
              Roadmap Deadlines ({dueRoadmapSteps.length})
            </Text>
          </View>
          <View style={{ gap: spacing.xs }}>
            {dueRoadmapSteps.map(({ step, resolutionTitle }) => (
              <View
                key={step.id}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 4,
                  borderTopWidth: 1,
                  borderTopColor: colors.borderSubtle,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: step.isCompleted ? colors.textMuted : colors.textPrimary,
                        textDecorationLine: step.isCompleted ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {step.title}
                  </Text>
                  <Text style={[typography.micro, { color: colors.textMuted }]}>
                    {resolutionTitle}
                    {step.targetLabel ? ` · ${step.targetLabel}` : ''}
                  </Text>
                </View>
                <Text
                  style={[
                    typography.micro,
                    { color: step.isCompleted ? colors.success : colors.accent },
                  ]}
                >
                  {step.isCompleted ? 'Done' : step.mode === 'numeric' ? `${step.targetValue} ${step.targetUnit}` : 'Due'}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </View>
  );

  const tasksColumn = (
    <View style={isWide ? styles.rightCol : styles.stackCol}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(
          [
            { key: 'all', label: `All (${counts.all})` },
            { key: 'completed', label: `Completed (${counts.completed})` },
            { key: 'pending', label: `Pending (${counts.pending})` },
            { key: 'historical', label: `Historical (${counts.historical})` },
          ] as const
        ).map((tab) => {
          const selected = recordFilter === tab.key;
          return (
            <ScalePressable
              key={tab.key}
              scaleTo={0.94}
              onPress={() => setRecordFilter(tab.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selected
                    ? colors.accentSoft
                    : colors.surface,
                  borderColor: selected ? colors.accent : colors.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  {
                    color: selected ? colors.accent : colors.textPrimary,
                    fontWeight: selected ? '700' : '500',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </ScalePressable>
          );
        })}
      </ScrollView>

      <View style={styles.sectionTitleRow}>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          {formattedSelectedDate}
        </Text>
        <View style={styles.editableHint}>
          <Sparkles size={13} color={colors.accent} />
          <Text style={[typography.micro, { color: colors.textSecondary }]}>
            {isViewingFuture ? 'Future date' : 'Editable with audit trail'}
          </Text>
        </View>
      </View>

      <FadeSlideIn key={`${selectedDate}-${recordFilter}`} offsetY={8}>
        {dayItems.length === 0 ? (
          <Card>
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              No {recordFilter === 'all' ? 'scheduled' : recordFilter}{' '}
              activities for this date.
            </Text>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {dayItems.map((item) => {
              const progress = getProgressForActivity(item, selectedDate);
              return (
                <View key={item.activity.id} style={styles.itemWrapper}>
                  <ActivityCard
                    activity={item.activity}
                    category={
                      item.activity.categoryId
                        ? (categoryById.get(item.activity.categoryId) ?? null)
                        : null
                    }
                    progress={progress}
                    onQuickToggleOrIncrement={() =>
                      void handleQuickToggleOrIncrement(item)
                    }
                    onToggleComplete={() => void handleToggleComplete(item)}
                    onOpenLogModal={() => {
                      if (!isViewingFuture) setModalItem(item);
                    }}
                  />
                  {progress.todayLog ? (
                    <ScalePressable
                      scaleTo={0.95}
                      onPress={() =>
                        void openRevisionHistory(
                          item.activity.title,
                          progress.todayLog!.id
                        )
                      }
                      style={[
                        styles.auditButton,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <History size={14} color={colors.textSecondary} />
                      <Text
                        style={[
                          typography.micro,
                          { color: colors.textSecondary },
                        ]}
                      >
                        View Edit Audit Trail
                      </Text>
                    </ScalePressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </FadeSlideIn>
    </View>
  );

  return (
    <ScreenContainer maxWidth={isWide ? 1120 : 820}>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Calendar
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Select any date to inspect or edit progress with full revision history.
        </Text>
      </View>

      {isWide ? (
        <View style={styles.splitLayout}>
          {calendarColumn}
          {tasksColumn}
        </View>
      ) : (
        <>
          {calendarColumn}
          {tasksColumn}
        </>
      )}

      <ProgressLogModal
        visible={modalItem !== null}
        activity={modalItem?.activity ?? null}
        progress={modalProgress}
        logDate={selectedDate}
        roadmapStepOptions={modalStepOptions}
        onClose={() => setModalItem(null)}
        onSave={async (value, note, roadmapStepId) => {
          if (!modalItem || isViewingFuture) return;
          await logProgress({
            activityId: modalItem.activity.id,
            roadmapStepId,
            logDate: selectedDate,
            value,
            note,
            reason:
              selectedDate < todayStr
                ? 'Historical record updated from Calendar'
                : null,
          });
        }}
      />

      <Modal
        visible={revisions !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRevisions(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              Audit Trail · {revisionTitle}
            </Text>
            <Text
              style={[
                typography.caption,
                { color: colors.textSecondary, marginTop: 2 },
              ]}
            >
              {selectedDate}
            </Text>

            {revisions && revisions.length === 0 ? (
              <Text
                style={[
                  typography.body,
                  { color: colors.textSecondary, marginTop: spacing.md },
                ]}
              >
                No edits recorded yet — original entry intact.
              </Text>
            ) : (
              <ScrollView style={styles.revisionScroll}>
                {revisions?.map((rev) => (
                  <View
                    key={rev.id}
                    style={[
                      styles.revRow,
                      { borderTopColor: colors.borderSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {rev.previousValue} → {rev.newValue}
                    </Text>
                    <Text
                      style={[typography.micro, { color: colors.textMuted }]}
                    >
                      {new Date(rev.createdAt).toLocaleString()}
                      {rev.reason ? ` · ${rev.reason}` : ''}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <ScalePressable
              scaleTo={0.96}
              onPress={() => setRevisions(null)}
              style={[styles.closeBtn, { backgroundColor: colors.accent }]}
            >
              <Text
                style={[typography.bodyMedium, { color: colors.accentText }]}
              >
                Close
              </Text>
            </ScalePressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  splitLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
  },
  leftCol: {
    flex: 0.92,
    maxWidth: 440,
    gap: spacing.md,
  },
  rightCol: {
    flex: 1.15,
    gap: spacing.md,
  },
  stackCol: {
    gap: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heroTitleCol: {
    flex: 1,
    gap: 4,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginBottom: 2,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  todayJumpBtn: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  heroNavRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentWrap: {
    flex: 1,
  },
  segmentBtn: {
    paddingVertical: spacing.sm,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  editableHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  listGap: {
    gap: spacing.md,
  },
  itemWrapper: {
    gap: 6,
  },
  auditButton: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    maxHeight: '75%',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  revisionScroll: {
    marginTop: spacing.md,
  },
  revRow: {
    borderTopWidth: 1,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  closeBtn: {
    marginTop: spacing.lg,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
