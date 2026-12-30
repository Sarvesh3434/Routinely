import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Flame, Plus, PlusCircle, Target, User } from 'lucide-react-native';
import {
  addDays,
  calculateStreaks,
  computeDaySummary,
  getMondayWeekDates,
  indexLogsByActivity,
  parseLocalDate,
  toLocalDateString,
  type DaySummary,
} from '@routinely/shared';
import {
  ActivityCard,
  AnimatedProgressBar,
  Card,
  FadeSlideIn,
  ProgressLogModal,
  PulsingDot,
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
    resolutions,
    getScheduledForDate,
    getProgressForActivity,
    logProgress,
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
      }),
    [activities, logs, todayStr]
  );

  const getDaySummary = useCallback(
    (dateStr: string): DaySummary =>
      computeDaySummary({
        items: activities,
        logsByActivity,
        dateStr,
        todayStr,
        draftLogIds,
      }),
    [activities, draftLogIds, logsByActivity, todayStr]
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
              {isViewingFuture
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
          getDaySummary={getDaySummary}
          onSelectDate={setSelectedDate}
          onPreviousWeek={handlePreviousWeek}
          onNextWeek={handleNextWeek}
          onJumpToToday={handleJumpToToday}
          canGoNextWeek={canGoNextWeek}
        />
      </FadeSlideIn>

      <FadeSlideIn delayMs={110}>
        <ScalePressable onPress={() => router.push('/resolutions')} scaleTo={0.985}>
          <Card>
            <View style={styles.resolutionsRow}>
              <View style={styles.resolutionsLeft}>
                <Target size={18} color={colors.accent} />
                <View>
                  <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
                    Resolutions & Long-Term Goals
                  </Text>
                  <Text
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {resolutions.length === 0
                      ? 'Set milestones & link habits'
                      : `${resolutions.length} active resolution${resolutions.length === 1 ? '' : 's'}`}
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
          {selectedItems.map((item, index) => (
            <FadeSlideIn key={item.activity.id} delayMs={Math.min(index * 45, 220)}>
              <ActivityCard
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
            </FadeSlideIn>
          ))}
        </View>
      )}

      <ProgressLogModal
        visible={modalItem !== null}
        activity={modalItem?.activity ?? null}
        progress={modalProgress}
        logDate={selectedDate}
        onClose={() => setModalItem(null)}
        onSave={async (value, note) => {
          if (!modalItem || isViewingFuture) return;
          await logProgress({
            activityId: modalItem.activity.id,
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
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  emptyDescription: {
    textAlign: 'center',
  },
});
