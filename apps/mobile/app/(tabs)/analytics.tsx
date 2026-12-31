import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Award,
  CheckCircle2,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react-native';
import {
  computeDaySummary,
  computeMilestones,
  computeOverallAnalytics,
  computeWeeklyCoachSummary,
  getMonthCalendarCells,
  getYearlyContributionGrid,
  indexLogsByActivity,
  isActivityScheduledOnDate,
  parseLocalDate,
  toLocalDateString,
} from '@routinely/shared';
import {
  AnimatedProgressBar,
  Card,
  MonthlyHeatmap,
  ProgressChart,
  ScreenContainer,
  YearlyHeatmap,
} from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';

export default function AnalyticsScreen() {
  const { colors } = useTheme();
  const {
    activities,
    categories,
    logs,
    draftLogIds,
    restDays,
    restDates,
    resolutions,
    resolutionSteps,
    getProgressForActivity,
  } = useActivities();

  const roadmapStats = useMemo(() => {
    const completed = resolutionSteps.filter((s) => s.isCompleted);
    const recent = [...completed]
      .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt))
      .slice(0, 5);
    const resTitleById = new Map(
      resolutions.map((r) => [r.resolution.id, r.resolution.title])
    );
    return {
      completedCount: completed.length,
      totalCount: resolutionSteps.length,
      pct:
        resolutionSteps.length > 0
          ? Math.round((completed.length / resolutionSteps.length) * 100)
          : 0,
      recent: recent.map((s) => ({
        step: s,
        resolutionTitle: resTitleById.get(s.resolutionId) ?? 'Goal',
      })),
    };
  }, [resolutionSteps, resolutions]);

  const restDaysByDate = useMemo(
    () => new Map(restDays.map((r) => [r.restDate, r.dayType])),
    [restDays]
  );

  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => toLocalDateString(today), [today]);

  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [monthCursor, setMonthCursor] = useState({
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
  });
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterActivityId, setFilterActivityId] = useState<string | null>(null);

  const logsByActivity = useMemo(() => indexLogsByActivity(logs), [logs]);

  const analytics = useMemo(
    () =>
      computeOverallAnalytics({
        items: activities,
        logs,
        categories,
        todayStr,
        selectedYear,
        filterActivityId,
      }),
    [activities, logs, categories, todayStr, selectedYear, filterActivityId]
  );

  const weeklyCoach = useMemo(
    () => computeWeeklyCoachSummary({ items: activities, logs, todayStr }),
    [activities, logs, todayStr]
  );

  const milestones = useMemo(
    () =>
      computeMilestones({
        items: activities,
        logs,
        resolutions: resolutions.map((r) => r.resolution),
        resolutionSteps,
        restDays,
        todayStr,
      }),
    [activities, logs, resolutionSteps, resolutions, restDays, todayStr]
  );

  const unlockedCount = useMemo(
    () => milestones.filter((m) => m.unlocked).length,
    [milestones]
  );

  const monthCells = useMemo(
    () =>
      getMonthCalendarCells({
        year: monthCursor.year,
        monthIndex: monthCursor.monthIndex,
        items: activities,
        logsByActivity,
        todayStr,
        filterActivityId,
        restDates,
      }),
    [
      monthCursor.year,
      monthCursor.monthIndex,
      activities,
      logsByActivity,
      todayStr,
      filterActivityId,
      restDates,
    ]
  );

  const yearlyGrid = useMemo(
    () =>
      getYearlyContributionGrid({
        year: selectedYear,
        items: activities,
        logsByActivity,
        todayStr,
        filterActivityId,
        restDates,
      }),
    [
      selectedYear,
      activities,
      logsByActivity,
      todayStr,
      filterActivityId,
      restDates,
    ]
  );

  const selectedDayItems = useMemo(() => {
    const scoped = filterActivityId
      ? activities.filter((i) => i.activity.id === filterActivityId)
      : activities;
    return scoped.filter((item) =>
      isActivityScheduledOnDate(item.activity, item.schedule, selectedDate)
    );
  }, [activities, filterActivityId, selectedDate]);

  const selectedDaySummary = useMemo(
    () =>
      computeDaySummary({
        items: filterActivityId
          ? activities.filter((i) => i.activity.id === filterActivityId)
          : activities,
        logsByActivity,
        dateStr: selectedDate,
        todayStr,
        draftLogIds,
        restDates,
      }),
    [
      activities,
      draftLogIds,
      filterActivityId,
      logsByActivity,
      restDates,
      selectedDate,
      todayStr,
    ]
  );

  const selectedDateFormatted = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(parseLocalDate(selectedDate));
  }, [selectedDate]);

  const handlePreviousMonth = () => {
    setMonthCursor((prev) =>
      prev.monthIndex === 0
        ? { year: prev.year - 1, monthIndex: 11 }
        : { year: prev.year, monthIndex: prev.monthIndex - 1 }
    );
  };

  const handleNextMonth = () => {
    setMonthCursor((prev) =>
      prev.monthIndex === 11
        ? { year: prev.year + 1, monthIndex: 0 }
        : { year: prev.year, monthIndex: prev.monthIndex + 1 }
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Analytics
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Contribution heatmaps, streaks, and performance from your records.
        </Text>
      </View>

      {activities.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          <Pressable
            onPress={() => setFilterActivityId(null)}
            style={[
              styles.filterChip,
              {
                backgroundColor:
                  filterActivityId === null ? colors.accentSoft : colors.surface,
                borderColor:
                  filterActivityId === null
                    ? colors.accent
                    : colors.borderSubtle,
              },
            ]}
          >
            <Text
              style={[
                typography.caption,
                {
                  color:
                    filterActivityId === null
                      ? colors.accent
                      : colors.textPrimary,
                },
              ]}
            >
              All Activities
            </Text>
          </Pressable>
          {activities.map((item) => {
            const selected = filterActivityId === item.activity.id;
            return (
              <Pressable
                key={item.activity.id}
                onPress={() =>
                  setFilterActivityId(selected ? null : item.activity.id)
                }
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
                    { color: selected ? colors.accent : colors.textPrimary },
                  ]}
                >
                  {item.activity.title}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={styles.kpiGrid}>
        <Card style={styles.kpiCard}>
          <CheckCircle2 size={18} color={colors.accent} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.totalCompleted}
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Total Completed
          </Text>
        </Card>

        <Card style={styles.kpiCard}>
          <TrendingUp size={18} color={colors.accent} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.overallCompletionPct}%
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Overall Rate
          </Text>
        </Card>

        <Card style={styles.kpiCard}>
          <Flame size={18} color={colors.warning} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.streaks.currentStreak}d
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Current Streak
          </Text>
        </Card>

        <Card style={styles.kpiCard}>
          <Award size={18} color={colors.success} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.streaks.longestStreak}d
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Longest Streak
          </Text>
        </Card>
      </View>

      <Card>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Period Performance
        </Text>
        <View style={styles.periodRow}>
          <View
            style={[
              styles.periodBox,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text style={[typography.titleMd, { color: colors.accent }]}>
              {analytics.weeklyPerformancePct}%
            </Text>
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              This Week
            </Text>
          </View>
          <View
            style={[
              styles.periodBox,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text style={[typography.titleMd, { color: colors.accent }]}>
              {analytics.monthlyPerformancePct}%
            </Text>
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              This Month
            </Text>
          </View>
          <View
            style={[
              styles.periodBox,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text style={[typography.titleMd, { color: colors.accent }]}>
              {analytics.yearlyPerformancePct}%
            </Text>
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              {selectedYear}
            </Text>
          </View>
        </View>
      </Card>

      <Card>
        <View style={styles.coachHeader}>
          <Sparkles size={17} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary, flex: 1 }]}>
            Weekly Habit Coach
          </Text>
          <View
            style={[styles.coachPill, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={[typography.micro, { color: colors.accent }]}>
              {weeklyCoach.completedLast7}/{weeklyCoach.scheduledLast7} (7d)
            </Text>
          </View>
        </View>
        <Text
          style={[
            typography.bodyMedium,
            { color: colors.textPrimary, marginTop: spacing.xs },
          ]}
        >
          {weeklyCoach.headline}
        </Text>
        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: 2 },
          ]}
        >
          {weeklyCoach.tip}
        </Text>
        <View style={styles.coachChips}>
          {weeklyCoach.bestWeekday ? (
            <View
              style={[
                styles.coachMetaChip,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <Text style={[typography.micro, { color: colors.textSecondary }]}>
                Best day: {weeklyCoach.bestWeekday.label} ({weeklyCoach.bestWeekday.pct}%)
              </Text>
            </View>
          ) : null}
          {weeklyCoach.topHabitTitle ? (
            <View
              style={[
                styles.coachMetaChip,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <Text style={[typography.micro, { color: colors.textSecondary }]}>
                Top: {weeklyCoach.topHabitTitle}
              </Text>
            </View>
          ) : null}
        </View>
      </Card>

      <Card>
        <View style={styles.coachHeader}>
          <Award size={17} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary, flex: 1 }]}>
            Milestones & Badges
          </Text>
          <Text style={[typography.caption, { color: colors.accent }]}>
            {unlockedCount}/{milestones.length} unlocked
          </Text>
        </View>
        {roadmapStats.totalCount > 0 ? (
          <View
            style={{
              marginTop: spacing.sm,
              padding: spacing.sm + 2,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceSubtle,
              borderWidth: 1,
              borderColor: colors.borderSubtle,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
                Roadmap Milestones Cleared
              </Text>
              <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>
                {roadmapStats.completedCount}/{roadmapStats.totalCount} ({roadmapStats.pct}%)
              </Text>
            </View>
            <AnimatedProgressBar
              percentage={roadmapStats.pct}
              color={colors.accent}
              trackColor={colors.surface}
              height={5}
            />
            {roadmapStats.recent.map(({ step, resolutionTitle }) => (
              <Text
                key={step.id}
                numberOfLines={1}
                style={[typography.micro, { color: colors.textSecondary }]}
              >
                ✓ {step.title} · {resolutionTitle}
                {step.completedAt ? ` (${step.completedAt.slice(0, 10)})` : ''}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.badgeGrid}>
          {milestones.map((badge) => {
            const pct = Math.round((badge.current / badge.target) * 100);
            return (
              <View
                key={badge.id}
                style={[
                  styles.badgeTile,
                  {
                    backgroundColor: badge.unlocked
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
                    borderColor: badge.unlocked
                      ? colors.accent
                      : colors.borderSubtle,
                    opacity: badge.unlocked ? 1 : 0.72,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    {
                      color: badge.unlocked
                        ? colors.accent
                        : colors.textPrimary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {badge.title}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[typography.micro, { color: colors.textSecondary }]}
                >
                  {badge.description}
                </Text>
                <AnimatedProgressBar
                  percentage={pct}
                  color={badge.unlocked ? colors.accent : colors.textMuted}
                  trackColor={colors.surface}
                  height={4}
                />
                <Text style={[typography.micro, { color: colors.textMuted }]}>
                  {badge.current}/{badge.target}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      <YearlyHeatmap
        grid={yearlyGrid}
        todayStr={todayStr}
        selectedDate={selectedDate}
        restDaysByDate={restDaysByDate}
        onSelectDate={(dateStr) => {
          setSelectedDate(dateStr);
          const parsed = parseLocalDate(dateStr);
          setMonthCursor({
            year: parsed.getFullYear(),
            monthIndex: parsed.getMonth(),
          });
        }}
        onPreviousYear={() => setSelectedYear((y) => y - 1)}
        onNextYear={() => setSelectedYear((y) => y + 1)}
      />

      <MonthlyHeatmap
        year={monthCursor.year}
        monthIndex={monthCursor.monthIndex}
        cells={monthCells}
        todayStr={todayStr}
        selectedDate={selectedDate}
        restDaysByDate={restDaysByDate}
        onSelectDate={setSelectedDate}
        onPreviousMonth={handlePreviousMonth}
        onNextMonth={handleNextMonth}
      />

      <Card>
        <View style={styles.inspectorHeader}>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            {selectedDateFormatted}
          </Text>
          <Text style={[typography.caption, { color: colors.accent }]}>
            {selectedDaySummary.cellState === 'future'
              ? 'Upcoming'
              : selectedDaySummary.scheduledCount === 0
                ? 'Unscheduled'
                : `${selectedDaySummary.completedCount}/${selectedDaySummary.scheduledCount} · ${selectedDaySummary.percentage}%`}
          </Text>
        </View>

        {selectedDayItems.length === 0 ? (
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            No scheduled activities on this date.
          </Text>
        ) : (
          <View style={styles.inspectorList}>
            {selectedDayItems.map((item) => {
              const p = getProgressForActivity(item, selectedDate);
              return (
                <View
                  key={item.activity.id}
                  style={[
                    styles.inspectorRow,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                >
                  <Text
                    style={[
                      typography.bodyMedium,
                      { color: colors.textPrimary, flex: 1 },
                    ]}
                  >
                    {item.activity.title}
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: p.isCompleted
                          ? colors.success
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {item.activity.trackingType === 'checkbox'
                      ? p.isCompleted
                        ? 'Done'
                        : 'Pending'
                      : `${p.currentValue}/${p.targetValue} ${p.targetUnit} (${p.percentage}%)`}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <ProgressChart charts={analytics.charts} />

      {analytics.categoryStats.length > 0 ? (
        <Card>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Category Breakdown
          </Text>
          <View style={styles.breakdownList}>
            {analytics.categoryStats.map((cat) => (
              <View key={cat.categoryId ?? 'uncategorized'} style={styles.barItem}>
                <View style={styles.barHeader}>
                  <View style={styles.catLabel}>
                    <View
                      style={[styles.dot, { backgroundColor: cat.color }]}
                    />
                    <Text
                      style={[typography.caption, { color: colors.textPrimary }]}
                    >
                      {cat.name} ({cat.activityCount})
                    </Text>
                  </View>
                  <Text
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {cat.completionPct}%
                  </Text>
                </View>
                <AnimatedProgressBar
                  percentage={cat.completionPct}
                  color={cat.color}
                  trackColor={colors.surfaceSubtle}
                  height={7}
                />
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {analytics.activityStats.length > 0 ? (
        <Card>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Individual Activity Performance
          </Text>
          <View style={styles.breakdownList}>
            {analytics.activityStats.map((stat) => (
              <View key={stat.activityId} style={styles.barItem}>
                <View style={styles.barHeader}>
                  <Text
                    style={[
                      typography.caption,
                      { color: colors.textPrimary, flex: 1 },
                    ]}
                  >
                    {stat.title}
                  </Text>
                  <Text
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {stat.completedCount}/{stat.scheduledCount} ·{' '}
                    {stat.completionPct}%
                  </Text>
                </View>
                <AnimatedProgressBar
                  percentage={stat.completionPct}
                  color={colors.accent}
                  trackColor={colors.surfaceSubtle}
                  height={7}
                />
                <Text style={[typography.micro, { color: colors.textMuted }]}>
                  Total logged in {selectedYear}: {stat.totalLoggedValue}{' '}
                  {stat.targetUnit} ({stat.frequency})
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  filterScroll: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  kpiCard: {
    width: '47.5%',
    gap: 4,
  },
  periodRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  periodBox: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  inspectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  inspectorList: {
    marginTop: spacing.xs,
  },
  inspectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  breakdownList: {
    marginTop: spacing.md,
    gap: spacing.md,
  },
  barItem: {
    gap: 6,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  catLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  barTrack: {
    height: 6,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  coachPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  coachChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: spacing.sm,
  },
  coachMetaChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  badgeTile: {
    width: '48%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: 5,
  },
});
