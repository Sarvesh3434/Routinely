import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Plus,
  PlusCircle,
  Target,
  User,
} from 'lucide-react-native';
import {
  addDays,
  calculateStreaks,
  computeDaySummary,
  getMondayWeekDates,
  indexLogsByActivity,
  parseLocalDate,
  type DaySummary,
  type QuickLogMatch,
} from '@routinely/shared';
import {
  ActivityCard,
  AnimatedProgressBar,
  Card,
  FadeSlideIn,
  FocusTimerModal,
  ProgressLogModal,
  PulsingDot,
  QuickLogBar,
  RestDayCard,
  ScalePressable,
  ScreenContainer,
  WeeklyHeatmap,
} from '../../src/components';
import type { ActivityWithSchedule } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { useSync } from '../../src/hooks/SyncContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';
import {
  computeQuickIncrementValue,
  computeToggleCompleteValue,
} from '../../src/utils/activityActions';

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const { isSyncing, syncNow } = useSync();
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
    getFocusStepForActivity,
    logProgress,
    saveRestDay,
    removeRestDay,
  } = useActivities();

  const { greeting, formattedToday, currentMonday } = useMemo(() => {
    const todayDate = parseLocalDate(todayStr);
    const now = new Date();
    const dateFormatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    return {
      greeting: getGreeting(now.getHours()),
      formattedToday: dateFormatter.format(todayDate),
      currentMonday: getMondayWeekDates(todayDate)[0],
    };
  }, [todayStr]);

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [weekAnchorDate, setWeekAnchorDate] = useState(todayStr);
  const prevTodayRef = useRef(todayStr);
  const [modalItem, setModalItem] = useState<ActivityWithSchedule | null>(null);
  const [timerItem, setTimerItem] = useState<ActivityWithSchedule | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);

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

  const logsByActivity = useMemo(() => indexLogsByActivity(logs), [logs]);

  const streaks = useMemo(
    () =>
      calculateStreaks({
        items: activities,
        logs,
        todayStr,
        restDates,
      }),
    [activities, logs, restDates, todayStr]
  );

  const resolutionsSubtitle = useMemo(() => {
    if (resolutions.length === 0) return 'Set milestones & link habits';

    for (const item of resolutions) {
      const tree = getRoadmapTree(item.resolution.id);
      if (!tree || !tree.hasSteps) continue;
      if (tree.activeFocusStep) {
        return `${item.resolution.title} (${tree.percentage}%) · Next: ${tree.activeFocusStep.step.title}`;
      }
    }

    const firstWithSteps = resolutions.find(
      (item) => (getRoadmapTree(item.resolution.id)?.totalStepCount ?? 0) > 0
    );
    if (firstWithSteps) {
      const tree = getRoadmapTree(firstWithSteps.resolution.id)!;
      return `${firstWithSteps.resolution.title} · All ${tree.totalStepCount}/${tree.totalStepCount} complete`;
    }

    return `${resolutions.length} active resolution${resolutions.length === 1 ? '' : 's'}`;
  }, [getRoadmapTree, resolutionSteps, resolutions]);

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

  const selectedItems = useMemo(
    () => getScheduledForDate(selectedDate),
    [getScheduledForDate, selectedDate]
  );

  const selectedMonday = useMemo(
    () => getMondayWeekDates(parseLocalDate(weekAnchorDate))[0],
    [weekAnchorDate]
  );

  const canGoNextWeek = selectedMonday < currentMonday;
  const isViewingFuture = selectedDate > todayStr;

  const selectedHeading = useMemo(() => {
    if (selectedDate === todayStr) return "Today's Progress";
    const fmt = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    return `${fmt.format(parseLocalDate(selectedDate))} Progress`;
  }, [selectedDate, todayStr]);

  const selectedListTitle = useMemo(() => {
    if (selectedDate === todayStr) return "Today's Activities";
    const fmt = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    return `Activities · ${fmt.format(parseLocalDate(selectedDate))}`;
  }, [selectedDate, todayStr]);

  const handlePreviousWeek = () => {
    const prevAnchor = addDays(weekAnchorDate, -7);
    setWeekAnchorDate(prevAnchor);
    setSelectedDate(getMondayWeekDates(parseLocalDate(prevAnchor))[0]);
  };

  const handleNextWeek = () => {
    if (!canGoNextWeek) return;
    const nextAnchor = addDays(weekAnchorDate, 7);
    const nextMonday = getMondayWeekDates(parseLocalDate(nextAnchor))[0];
    setWeekAnchorDate(nextAnchor);
    setSelectedDate(nextMonday === currentMonday ? todayStr : nextMonday);
  };

  const handleJumpToToday = () => {
    setWeekAnchorDate(todayStr);
    setSelectedDate(todayStr);
  };

  const handleQuickToggleOrIncrement = async (item: ActivityWithSchedule) => {
    if (isViewingFuture) return;
    const progress = getProgressForActivity(item, selectedDate);
    await logProgress({
      activityId: item.activity.id,
      logDate: selectedDate,
      value: computeQuickIncrementValue(item, progress),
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
    });
  };

  const selectedRestDay = useMemo(
    () => restDays.find((r) => r.restDate === selectedDate) ?? null,
    [restDays, selectedDate]
  );

  const restDaysByDate = useMemo(
    () => new Map(restDays.map((r) => [r.restDate, r.dayType])),
    [restDays]
  );

  const { pendingItems, completedItems } = useMemo(() => {
    const pending: ActivityWithSchedule[] = [];
    const completed: ActivityWithSchedule[] = [];
    for (const item of selectedItems) {
      if (getProgressForActivity(item, selectedDate).isCompleted) {
        completed.push(item);
      } else {
        pending.push(item);
      }
    }
    return { pendingItems: pending, completedItems: completed };
  }, [getProgressForActivity, selectedDate, selectedItems]);

  const handleApplyQuickMatches = async (matches: QuickLogMatch[]) => {
    if (isViewingFuture) return;
    for (const m of matches) {
      const target = activities.find((a) => a.activity.id === m.activityId);
      if (!target) continue;
      const progress = getProgressForActivity(target, selectedDate);
      const nextValue =
        m.trackingType === 'checkbox'
          ? 1
          : Number((progress.todayValue + m.value).toFixed(2));
      await logProgress({
        activityId: m.activityId,
        logDate: selectedDate,
        value: nextValue,
        reason: 'Logged via Quick Log',
        isExplicit: true,
      });
    }
  };

  const modalProgress = modalItem
    ? getProgressForActivity(modalItem, selectedDate)
    : null;

  return (
    <ScreenContainer
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={isSyncing}
            onRefresh={() => void syncNow()}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        ),
      }}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {formattedToday}
          </Text>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
            {greeting}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <View
            style={[
              styles.streakBadge,
              {
                backgroundColor: colors.accentSoft,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            {streaks.currentStreak > 0 ? (
              <PulsingDot color={colors.accent} size={6} active />
            ) : null}
            <Flame size={16} color={colors.accent} />
            <Text style={[typography.caption, { color: colors.accent }]}>
              {streaks.currentStreak}d streak
            </Text>
          </View>
          <ScalePressable
            onPress={() => router.push('/profile')}
            scaleTo={0.9}
            accessibilityLabel="Open profile"
            accessibilityRole="button"
            style={[
              styles.profileBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <User size={18} color={colors.textPrimary} />
          </ScalePressable>
        </View>
      </View>

      <FadeSlideIn delayMs={30}>
        <Card>
          <View style={styles.cardHeader}>
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              {selectedHeading}
            </Text>
            <Text style={[typography.titleSm, { color: colors.accent }]}>
              {selectedRestDay
                ? selectedRestDay.dayType === 'rest'
                  ? 'Rest Day'
                  : 'Cheat Day'
                : isViewingFuture
                  ? 'Upcoming'
                  : `${selectedSummary.completedCount}/${selectedSummary.scheduledCount} tasks completed`}
            </Text>
          </View>
          <AnimatedProgressBar
            percentage={isViewingFuture ? 0 : selectedSummary.percentage}
            color={
              selectedSummary.percentage >= 100 ? colors.success : colors.accent
            }
            trackColor={colors.surfaceSubtle}
            height={8}
            style={styles.progressBarSpacing}
          />
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                {selectedSummary.completedCount}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Completed
              </Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                {selectedSummary.pendingCount}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Pending
              </Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                {selectedSummary.scheduledCount}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Scheduled
              </Text>
            </View>
          </View>
        </Card>
      </FadeSlideIn>

      <FadeSlideIn delayMs={70}>
        <WeeklyHeatmap
          todayStr={todayStr}
          selectedDate={selectedDate}
          weekAnchorDate={weekAnchorDate}
          restDaysByDate={restDaysByDate}
          getDaySummary={getDaySummary}
          onSelectDate={setSelectedDate}
          onPreviousWeek={handlePreviousWeek}
          onNextWeek={handleNextWeek}
          onJumpToToday={handleJumpToToday}
          canGoNextWeek={canGoNextWeek}
        />
      </FadeSlideIn>

      <FadeSlideIn delayMs={95}>
        <RestDayCard
          dateStr={selectedDate}
          isFuture={isViewingFuture}
          existing={selectedRestDay}
          onSave={async (input) => {
            await saveRestDay(input);
          }}
          onRemove={removeRestDay}
        />
      </FadeSlideIn>

      <FadeSlideIn delayMs={110}>
        <ScalePressable onPress={() => router.push('/resolutions')} scaleTo={0.985}>
          <Card>
            <View style={styles.resolutionsRow}>
              <View style={styles.resolutionsLeft}>
                <Target size={18} color={colors.accent} />
                <View style={styles.resolutionsTextWrap}>
                  <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
                    Resolutions & Long-Term Goals
                  </Text>
                  <Text
                    style={[typography.caption, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {resolutionsSubtitle}
                  </Text>
                </View>
              </View>
              <Text style={[typography.caption, { color: colors.accent }]}>
                Manage →
              </Text>
            </View>
          </Card>
        </ScalePressable>
      </FadeSlideIn>

      <View style={styles.sectionHeader}>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          {selectedListTitle}
        </Text>
        <ScalePressable
          scaleTo={0.94}
          onPress={() => router.push('/activity/new')}
          style={[styles.quickAddBtn, { backgroundColor: colors.accentSoft }]}
        >
          <Plus size={15} color={colors.accent} />
          <Text style={[typography.caption, { color: colors.accent }]}>
            Quick Add
          </Text>
        </ScalePressable>
      </View>

      {!isViewingFuture && activities.length > 0 ? (
        <QuickLogBar
          activities={activities.map((a) => a.activity)}
          disabled={isViewingFuture}
          onApplyMatches={handleApplyQuickMatches}
        />
      ) : null}

      {selectedItems.length === 0 ? (
        <FadeSlideIn delayMs={140}>
          <ScalePressable onPress={() => router.push('/activity/new')} scaleTo={0.985}>
            <Card>
              <View style={styles.emptyState}>
                <PlusCircle size={28} color={colors.accent} />
                <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
                  {selectedDate === todayStr
                    ? 'Add your first activity'
                    : 'No scheduled activities'}
                </Text>
                <Text
                  style={[
                    typography.body,
                    styles.emptyDescription,
                    { color: colors.textSecondary },
                  ]}
                >
                  {selectedDate === todayStr
                    ? 'Tap here to create a daily, weekly, monthly, or yearly habit and start tracking offline.'
                    : 'Nothing was scheduled on this date. Tap Quick Add to create a new habit.'}
                </Text>
              </View>
            </Card>
          </ScalePressable>
        </FadeSlideIn>
      ) : (
        <View style={styles.listGap}>
          {pendingItems.map((item, index) => {
            const focus = getFocusStepForActivity(item.activity.id);
            const focusLabel = focus
              ? focus.step.step.mode === 'numeric'
                ? `Focus: ${focus.step.step.title} (${focus.step.loggedValue}/${focus.step.effectiveTarget} ${focus.step.step.targetUnit})`
                : `Focus: ${focus.step.step.title}`
              : null;
            return (
              <FadeSlideIn key={item.activity.id} delayMs={Math.min(index * 40, 180)}>
                <ActivityCard
                  activity={item.activity}
                  category={
                    item.activity.categoryId
                      ? (categoryById.get(item.activity.categoryId) ?? null)
                      : null
                  }
                  progress={getProgressForActivity(item, selectedDate)}
                  focusLabel={focusLabel}
                  onQuickToggleOrIncrement={() => {
                    if (!isViewingFuture) {
                      void handleQuickToggleOrIncrement(item);
                    }
                  }}
                  onToggleComplete={() => {
                    if (!isViewingFuture) {
                      void handleToggleComplete(item);
                    }
                  }}
                  onOpenLogModal={() => {
                    if (!isViewingFuture) {
                      setModalItem(item);
                    }
                  }}
                  onOpenTimer={() => {
                    if (!isViewingFuture) {
                      setTimerItem(item);
                    }
                  }}
                />
              </FadeSlideIn>
            );
          })}

          {completedItems.length > 0 ? (
            <View style={styles.completedSection}>
              <ScalePressable
                scaleTo={0.97}
                onPress={() => setShowCompleted((v) => !v)}
                style={[
                  styles.completedToggle,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  Completed ({completedItems.length})
                </Text>
                {showCompleted ? (
                  <ChevronUp size={16} color={colors.textMuted} />
                ) : (
                  <ChevronDown size={16} color={colors.textMuted} />
                )}
              </ScalePressable>

              {showCompleted
                ? completedItems.map((item) => (
                    <ActivityCard
                      key={item.activity.id}
                      activity={item.activity}
                      category={
                        item.activity.categoryId
                          ? (categoryById.get(item.activity.categoryId) ?? null)
                          : null
                      }
                      progress={getProgressForActivity(item, selectedDate)}
                      onQuickToggleOrIncrement={() => {
                        if (!isViewingFuture) {
                          void handleQuickToggleOrIncrement(item);
                        }
                      }}
                      onToggleComplete={() => {
                        if (!isViewingFuture) {
                          void handleToggleComplete(item);
                        }
                      }}
                      onOpenLogModal={() => {
                        if (!isViewingFuture) {
                          setModalItem(item);
                        }
                      }}
                    />
                  ))
                : null}
            </View>
          ) : null}
        </View>
      )}

      <FocusTimerModal
        visible={timerItem !== null}
        activity={timerItem?.activity ?? null}
        onClose={() => setTimerItem(null)}
        onLogElapsed={async (elapsedMinutes) => {
          if (!timerItem || isViewingFuture) return;
          const progress = getProgressForActivity(timerItem, selectedDate);
          const unitLower = timerItem.activity.targetUnit.toLowerCase();
          const delta = unitLower.startsWith('h')
            ? Number((elapsedMinutes / 60).toFixed(2))
            : elapsedMinutes;
          await logProgress({
            activityId: timerItem.activity.id,
            logDate: selectedDate,
            value: Number((progress.todayValue + delta).toFixed(2)),
            reason: `Focus session (${elapsedMinutes} min)`,
            isExplicit: true,
          });
        }}
      />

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
          });
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  profileBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  progressBarSpacing: {
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resolutionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  resolutionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  resolutionsTextWrap: {
    flex: 1,
  },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  listGap: {
    gap: spacing.md,
  },
  completedSection: {
    gap: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  emptyDescription: {
    textAlign: 'center',
  },
});
