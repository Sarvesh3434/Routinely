import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flame, PlusCircle } from 'lucide-react-native';
import {
  getMondayWeekDates,
  parseLocalDate,
  resolveHeatmapCellState,
  toLocalDateString,
} from '@routinely/shared';
import { Card, ScreenContainer } from '../../src/components';
import { radius, spacing, typography, useTheme } from '../../src/theme';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { colors } = useTheme();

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
          <Text style={[typography.titleSm, { color: colors.accent }]}>0%</Text>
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
              { backgroundColor: colors.accent, width: '0%' },
            ]}
          />
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              0
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Completed
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              0
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Pending
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              0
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
            const state = resolveHeatmapCellState({
              date: dateStr,
              today: todayStr,
              scheduledCount: 0,
              completionRatio: 0,
            });
            const cellColor =
              state === 'future'
                ? colors.heatmap.future
                : colors.heatmap.unscheduled;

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
                        color: isToday ? colors.accent : colors.textSecondary,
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

      <Card>
        <View style={styles.emptyState}>
          <PlusCircle size={28} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Ready for Phase 2
          </Text>
          <Text
            style={[
              typography.body,
              styles.emptyDescription,
              { color: colors.textSecondary },
            ]}
          >
            Your offline SQLite workspace is initialized. Activity creation,
            scheduling, and daily tracking arrive next in Phase 2.
          </Text>
        </View>
      </Card>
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
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  emptyDescription: {
    textAlign: 'center',
  },
});
