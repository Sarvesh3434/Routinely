import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import {
  getMondayWeekDates,
  parseLocalDate,
  type DaySummary,
} from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import {
  FadeSlideIn,
  PulsingDot,
  ScalePressable,
} from './AnimatedPrimitives';
import { Card } from './Card';
import { getHeatmapCellColor } from './heatmapColors';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface WeeklyHeatmapProps {
  todayStr: string;
  selectedDate: string;
  weekAnchorDate: string;
  getDaySummary: (dateStr: string) => DaySummary;
  onSelectDate: (dateStr: string) => void;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onJumpToToday: () => void;
  canGoNextWeek: boolean;
}

function DayCell({
  dateStr,
  weekdayLabel,
  dayNumber,
  isToday,
  isSelected,
  summary,
  onPress,
}: {
  dateStr: string;
  weekdayLabel: string;
  dayNumber: number;
  isToday: boolean;
  isSelected: boolean;
  summary: DaySummary;
  onPress: (dateStr: string) => void;
}) {
  const { colors } = useTheme();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(isSelected ? 1.06 : 1, { damping: 15 }) }],
  }));

  const cellColor = getHeatmapCellColor(colors, summary.cellState);

  const highIntensity =
    summary.cellState === 'level_3' || summary.cellState === 'level_4';
  const isFuture = summary.cellState === 'future';

  return (
    <ScalePressable
      onPress={() => onPress(dateStr)}
      scaleTo={0.92}
      accessibilityRole="button"
      accessibilityLabel={`${weekdayLabel} ${dayNumber}, ${summary.percentage}% complete`}
      accessibilityState={{ selected: isSelected }}
      style={styles.dayColumn}
    >
      <Text
        style={[
          typography.micro,
          {
            color: isSelected
              ? colors.accent
              : isToday
                ? colors.textPrimary
                : colors.textSecondary,
            fontWeight: isSelected || isToday ? '700' : '600',
          },
        ]}
      >
        {weekdayLabel}
      </Text>

      <Animated.View
        style={[
          styles.heatmapSquare,
          animatedStyle,
          {
            backgroundColor: cellColor,
            borderColor: isSelected
              ? colors.textPrimary
              : isToday
                ? colors.accent
                : colors.borderSubtle,
            borderWidth: isSelected ? 2 : isToday ? 1.5 : 1,
            opacity: isFuture ? 0.65 : 1,
          },
        ]}
      >
        <Text
          style={[
            typography.caption,
            {
              color: highIntensity
                ? '#FFFFFF'
                : isToday
                  ? colors.accent
                  : colors.textPrimary,
              fontWeight: isSelected || isToday ? '700' : '500',
            },
          ]}
        >
          {dayNumber}
        </Text>
      </Animated.View>

      {isToday ? (
        <PulsingDot color={colors.accent} size={6} active />
      ) : (
        <View style={styles.todayIndicator} />
      )}
    </ScalePressable>
  );
}

export function WeeklyHeatmap({
  todayStr,
  selectedDate,
  weekAnchorDate,
  getDaySummary,
  onSelectDate,
  onPreviousWeek,
  onNextWeek,
  onJumpToToday,
  canGoNextWeek,
}: WeeklyHeatmapProps) {
  const { colors } = useTheme();

  const weekDates = useMemo(
    () => getMondayWeekDates(parseLocalDate(weekAnchorDate)),
    [weekAnchorDate]
  );

  const rangeLabel = useMemo(() => {
    const fmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const start = fmt.format(parseLocalDate(weekDates[0]));
    const end = fmt.format(parseLocalDate(weekDates[6]));
    return `${start} – ${end}`;
  }, [weekDates]);

  const selectedSummary = getDaySummary(selectedDate);
  const showTodayPill = selectedDate !== todayStr || canGoNextWeek;

  const statusText = useMemo(() => {
    if (selectedSummary.cellState === 'future') {
      return `${selectedSummary.scheduledCount} scheduled · Upcoming`;
    }
    if (selectedSummary.scheduledCount === 0) {
      return 'No activities scheduled for this day';
    }
    return `${selectedSummary.completedCount} of ${selectedSummary.scheduledCount} completed · ${selectedSummary.percentage}%`;
  }, [selectedSummary]);

  return (
    <Card>
      <View style={styles.headerRow}>
        <View>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Weekly Activity
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {rangeLabel}
          </Text>
        </View>

        <View style={styles.navControls}>
          {showTodayPill ? (
            <ScalePressable
              onPress={onJumpToToday}
              scaleTo={0.94}
              style={[
                styles.todayPill,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text style={[typography.micro, { color: colors.accent }]}>
                Today
              </Text>
            </ScalePressable>
          ) : null}

          <ScalePressable
            onPress={onPreviousWeek}
            scaleTo={0.9}
            accessibilityLabel="Previous week"
            style={[
              styles.navButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <ChevronLeft size={18} color={colors.textPrimary} />
          </ScalePressable>

          <ScalePressable
            disabled={!canGoNextWeek}
            onPress={onNextWeek}
            scaleTo={0.9}
            accessibilityLabel="Next week"
            style={[
              styles.navButton,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
                opacity: canGoNextWeek ? 1 : 0.4,
              },
            ]}
          >
            <ChevronRight size={18} color={colors.textPrimary} />
          </ScalePressable>
        </View>
      </View>

      <FadeSlideIn key={weekDates[0]} offsetY={6}>
        <View style={styles.weekGrid}>
          {weekDates.map((dateStr, index) => {
            const dayNum = parseLocalDate(dateStr).getDate();
            const summary = getDaySummary(dateStr);
            return (
              <DayCell
                key={dateStr}
                dateStr={dateStr}
                weekdayLabel={WEEKDAY_LABELS[index]}
                dayNumber={dayNum}
                isToday={dateStr === todayStr}
                isSelected={dateStr === selectedDate}
                summary={summary}
                onPress={onSelectDate}
              />
            );
          })}
        </View>
      </FadeSlideIn>

      <View
        style={[styles.footerRow, { borderTopColor: colors.borderSubtle }]}
      >
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          {statusText}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  todayPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.full,
    borderWidth: 1,
    marginRight: 2,
  },
  navButton: {
    width: 32,
    height: 32,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    maxWidth: 44,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayIndicator: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
  },
  footerRow: {
    borderTopWidth: 1,
    marginTop: spacing.sm + 2,
    paddingTop: spacing.sm + 2,
  },
});
