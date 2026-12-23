import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Flame, Plus, PlusCircle } from 'lucide-react-native';
import {
  getMondayWeekDates,
  parseLocalDate,
  resolveHeatmapCellState,
  toLocalDateString,
  type HeatmapCellState,
} from '@routinely/shared';
import {
  ActivityCard,
  Card,
  ProgressLogModal,
  ScreenContainer,
} from '../../src/components';
import type { ActivityWithSchedule } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const {
    categories,
    getScheduledForDate,
    getProgressForActivity,
    logProgress,
  } = useActivities();
  const [modalItem, setModalItem] = useState<ActivityWithSchedule | null>(null);

  const { greeting, formattedDate, todayStr, weekDates } = useMemo(() => {
    const now = new Date();
    const dateFormatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    return {
      greeting: getGreeting(now.getHours()),
      formattedDate: dateFormatter.format(now),
      todayStr: toLocalDateString(now),
      weekDates: getMondayWeekDates(now),
    };
  }, []);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const todayItems = useMemo(
    () => getScheduledForDate(todayStr),
    [getScheduledForDate, todayStr]
  );

  const todaySummary = useMemo(() => {
    if (todayItems.length === 0) {
      return { completed: 0, pending: 0, scheduled: 0, percentage: 0 };
    }
    let ratioSum = 0;
    let completed = 0;
    for (const item of todayItems) {
      const p = getProgressForActivity(item, todayStr);
      ratioSum += p.ratio;
      if (p.isCompleted) completed += 1;
    }
    return {
      completed,
      pending: todayItems.length - completed,
      scheduled: todayItems.length,
      percentage: Math.round((ratioSum / todayItems.length) * 100),
    };
  }, [getProgressForActivity, todayItems, todayStr]);

  const heatmapColorForState = (state: HeatmapCellState): string => {
    switch (state) {
      case 'future':
        return colors.heatmap.future;
      case 'unscheduled':
        return colors.heatmap.unscheduled;
      case 'level_0':
        return colors.heatmap.level0;
      case 'level_1':
        return colors.heatmap.level1;
      case 'level_2':
        return colors.heatmap.level2;
      case 'level_3':
        return colors.heatmap.level3;
      case 'level_4':
        return colors.heatmap.level4;
    }
  };

  const handleQuickToggleOrIncrement = async (item: ActivityWithSchedule) => {
    const progress = getProgressForActivity(item, todayStr);
    if (item.activity.trackingType === 'checkbox') {
      await logProgress({
        activityId: item.activity.id,
        logDate: todayStr,
        value: progress.todayValue >= 1 ? 0 : 1,
      });
    } else {
      await logProgress({
        activityId: item.activity.id,
        logDate: todayStr,
        value: Number((progress.todayValue + 1).toFixed(2)),
      });
    }
  };

  const modalProgress = modalItem
    ? getProgressForActivity(modalItem, todayStr)
    : null;

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {formattedDate}
          </Text>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
            {greeting}
          </Text>
        </View>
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
            0d streak
          </Text>
        </View>
      </View>

      <Card>
        <View style={styles.cardHeader}>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Today&apos;s Progress
          </Text>
          <Text style={[typography.titleSm, { color: colors.accent }]}>
            {todaySummary.percentage}%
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
                width: `${todaySummary.percentage}%`,
              },
            ]}
          />
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              {todaySummary.completed}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Completed
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              {todaySummary.pending}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Pending
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              {todaySummary.scheduled}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Scheduled
            </Text>
          </View>
        </View>
      </Card>

      <Card>
        <View style={styles.cardHeader}>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            This Week
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Mon – Sun
          </Text>
        </View>
        <View style={styles.weekGrid}>
          {weekDates.map((dateStr, index) => {
            const isToday = dateStr === todayStr;
            const dayNum = parseLocalDate(dateStr).getDate();
            const dayItems = getScheduledForDate(dateStr);
            const ratio =
              dayItems.length > 0
                ? dayItems.reduce(
                    (acc, item) =>
                      acc + getProgressForActivity(item, dateStr).ratio,
                    0
                  ) / dayItems.length
                : 0;

            const state = resolveHeatmapCellState({
              date: dateStr,
              today: todayStr,
              scheduledCount: dayItems.length,
              completionRatio: ratio,
            });
            const cellColor = heatmapColorForState(state);
            const onDarkCell = state === 'level_3' || state === 'level_4';

            return (
              <View key={dateStr} style={styles.dayColumn}>
                <Text
                  style={[
                    typography.micro,
                    {
                      color: isToday ? colors.accent : colors.textSecondary,
                    },
                  ]}
                >
                  {WEEKDAY_LABELS[index]}
                </Text>
                <View
                  style={[
                    styles.heatmapSquare,
                    {
                      backgroundColor: cellColor,
                      borderColor: isToday ? colors.accent : colors.borderSubtle,
                      borderWidth: isToday ? 2 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: onDarkCell
                          ? '#FFFFFF'
                          : isToday
                            ? colors.accent
                            : colors.textSecondary,
                        fontWeight: isToday ? '700' : '500',
                      },
                    ]}
                  >
                    {dayNum}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Today&apos;s Activities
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

      {todayItems.length === 0 ? (
        <Card>
          <Pressable
            onPress={() => router.push('/activity/new')}
            style={styles.emptyState}
          >
            <PlusCircle size={28} color={colors.accent} />
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              Add your first activity
            </Text>
            <Text
              style={[
                typography.body,
                styles.emptyDescription,
                { color: colors.textSecondary },
              ]}
            >
              Tap here to create a daily, weekly, monthly, or yearly habit and
              start tracking offline.
            </Text>
          </Pressable>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {todayItems.map((item) => (
            <ActivityCard
              key={item.activity.id}
              activity={item.activity}
              category={
                item.activity.categoryId
                  ? (categoryById.get(item.activity.categoryId) ?? null)
                  : null
              }
              progress={getProgressForActivity(item, todayStr)}
              onQuickToggleOrIncrement={() =>
                void handleQuickToggleOrIncrement(item)
              }
              onOpenLogModal={() => setModalItem(item)}
            />
          ))}
        </View>
      )}

      <ProgressLogModal
        visible={modalItem !== null}
        activity={modalItem?.activity ?? null}
        progress={modalProgress}
        logDate={todayStr}
        onClose={() => setModalItem(null)}
        onSave={async (value, note) => {
          if (!modalItem) return;
          await logProgress({
            activityId: modalItem.activity.id,
            logDate: todayStr,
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
  weekGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  dayColumn: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  heatmapSquare: {
    width: '100%',
    aspectRatio: 1,
    maxWidth: 42,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
