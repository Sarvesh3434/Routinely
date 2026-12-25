import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  Card,
  ProgressLogModal,
  ScreenContainer,
  WeeklyHeatmap,
} from '../../src/components';
import type { ActivityWithSchedule } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const {
    activities,
    categories,
    logs,
    resolutions,
    getScheduledForDate,
    getProgressForActivity,
    logProgress,
  } = useActivities();

  const { greeting, formattedToday, todayStr, currentMonday } = useMemo(() => {
    const now = new Date();
    const dateFormatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    const today = toLocalDateString(now);
    return {
      greeting: getGreeting(now.getHours()),
      formattedToday: dateFormatter.format(now),
      todayStr: today,
      currentMonday: getMondayWeekDates(now)[0],
    };
  }, []);

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [weekAnchorDate, setWeekAnchorDate] = useState(todayStr);
  const [modalItem, setModalItem] = useState<ActivityWithSchedule | null>(null);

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
      }),
    [activities, logsByActivity, todayStr]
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
    if (item.activity.trackingType === 'checkbox') {
      await logProgress({
        activityId: item.activity.id,
        logDate: selectedDate,
        value: progress.todayValue >= 1 ? 0 : 1,
      });
    } else {
      await logProgress({
        activityId: item.activity.id,
        logDate: selectedDate,
        value: Number((progress.todayValue + 1).toFixed(2)),
      });
    }
  };

  const modalProgress = modalItem
    ? getProgressForActivity(modalItem, selectedDate)
    : null;

  return (
    <ScreenContainer>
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
            <Flame size={16} color={colors.accent} />
            <Text style={[typography.caption, { color: colors.accent }]}>
              {streaks.currentStreak}d streak
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/profile')}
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
          </Pressable>
        </View>
      </View>

      <Card>
        <View style={styles.cardHeader}>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            {selectedHeading}
          </Text>
          <Text style={[typography.titleSm, { color: colors.accent }]}>
            {isViewingFuture ? 'Upcoming' : `${selectedSummary.percentage}%`}
          </Text>
        </View>
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: colors.surfaceSubtle },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.accent,
                width: isViewingFuture ? '0%' : `${selectedSummary.percentage}%`,
              },
            ]}
          />
        </View>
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

      <Pressable onPress={() => router.push('/resolutions')}>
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
      </Pressable>

      <View style={styles.sectionHeader}>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          {selectedListTitle}
        </Text>
        <Pressable
          onPress={() => router.push('/activity/new')}
          style={[styles.quickAddBtn, { backgroundColor: colors.accentSoft }]}
        >
          <Plus size={15} color={colors.accent} />
          <Text style={[typography.caption, { color: colors.accent }]}>
            Quick Add
          </Text>
        </Pressable>
      </View>

      {selectedItems.length === 0 ? (
        <Card>
          <Pressable
            onPress={() => router.push('/activity/new')}
            style={styles.emptyState}
          >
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
          </Pressable>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {selectedItems.map((item) => (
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
              onOpenLogModal={() => {
                if (!isViewingFuture) {
                  setModalItem(item);
                }
              }}
            />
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
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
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
